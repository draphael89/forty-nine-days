#!/usr/bin/env python3
"""Motion extraction tools (animation-motion.md §4-5). Owner: ART (R3).

Run through the isolated wrapper (numpy + Pillow only, plus /opt/homebrew/bin/ffmpeg + ffprobe):
    tools/py tools/motion/motion.py <command> ...
Never calls fal: generations go through tools/fal.mjs; these tools only read local files.
Video pixels never reach the game: only numbers leave (angles, root offsets, contacts, timing).

Commands
  probe    <video>                                          fps, frames, w, h, duration (JSON)
  extract  <video> --out DIR [--start s] [--end s] [--alpha alpha.mp4]
                                                            DIR/f_0001.png ... + meta.json {fps,n,w,h,src_sha256}
  sheet    <frames_dir> --out sheet.png [--cols 8] [--every 1] [--height 160] [--frames 3,7,12]
           [--annotate --grid 16]                           numbered contact sheet; --annotate = tight crop per
                                                            frame, 512 px tall, labelled px grid
  segment  <frames_dir> --out MASKS [--bg auto|median|#d4d4d4] [--tol 0.06] [--classes mannequin]
           [--work 320] [--min-area 12]                     OKLab key -> masks + track.json
  loop     <masks_dir> [--min 12] [--max 60] [--top 5]      best periods / [a,b] windows by silhouette IoU
  pose     <masks_dir> --from mannequin --out keypoints.json   colour-keyed mannequin joints
  retarget keypoints.json --rig rig.json --clip-id ID --out clip.json [--keys 8] [--cycle] [--ticks 20]
           [--window a,b] [--fps 60] [--tempo 1] [--truth truth.json] [--speed px/s]
                                                            clip JSON (joint angles) + report
  overlay  <frames_dir> keypoints.json --out overlay.png [--clip clip.json --rig rig.json] [--frames ...]
                                                            joints (dots, labels) + retargeted rig sticks per key
Every output is deterministic for the same input; meta files record input hashes.
"""
import argparse, hashlib, json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FFMPEG = os.environ.get('FFMPEG', '/opt/homebrew/bin/ffmpeg')
FFPROBE = os.environ.get('FFPROBE', '/opt/homebrew/bin/ffprobe')
FONT = ImageFont.load_default()

# ---- colour ------------------------------------------------------------------------------------

def oklab(rgb):
    """numpy port of core/math.js oklab: rgb uint8 (...,3) -> (...,3) float"""
    c = rgb.astype(np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = np.cbrt(l), np.cbrt(m), np.cbrt(s)
    return np.stack([0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
                     1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
                     0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s], -1)

def hexrgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.uint8)

# keep in sync with MANNEQUIN in src/engine/anim/hero.js (render-clip --mannequin)
MANNEQUIN = {'near_arm': '#ff8c1a', 'near_leg': '#e0201a', 'far_arm': '#20c0ff', 'far_leg': '#2040ff', 'torso': '#808080', 'head': '#ffffff'}

# ---- small utils -------------------------------------------------------------------------------

def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''): h.update(chunk)
    return h.hexdigest()

def frames_in(d):
    return sorted(os.path.join(d, f) for f in os.listdir(d) if f.startswith('f_') and f.endswith('.png'))

def load_rgb(p):
    return np.asarray(Image.open(p).convert('RGB'))

def label(mask):
    """4-connected components without scipy: min-label propagation with pointer jumping.
    Returns (labels: 0 = background, sizes: {label: px})."""
    h, w = mask.shape; BIG = h * w
    L = np.where(mask, np.arange(h * w).reshape(h, w), BIG)
    while True:
        M = L.copy()
        M[1:, :] = np.minimum(M[1:, :], L[:-1, :]); M[:-1, :] = np.minimum(M[:-1, :], L[1:, :])
        M[:, 1:] = np.minimum(M[:, 1:], L[:, :-1]); M[:, :-1] = np.minimum(M[:, :-1], L[:, 1:])
        M = np.where(mask, M, BIG)
        flat = M.ravel(); fg = flat < BIG; j = flat.copy(); j[fg] = flat[flat[fg]]   # labels are pixel indices of fg pixels
        M = j.reshape(h, w)
        if np.array_equal(M, L): break
        L = M
    lab = np.where(mask, L + 1, 0)
    ids, counts = np.unique(lab[lab > 0], return_counts=True)
    return lab, dict(zip(ids.tolist(), counts.tolist()))

def out_json(path, obj):
    with open(path, 'w') as f: json.dump(obj, f, indent=1)

# ---- probe / extract -----------------------------------------------------------------------------

def probe(video):
    r = subprocess.run([FFPROBE, '-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
                        'stream=r_frame_rate,nb_read_frames,width,height', '-of', 'json', video], capture_output=True, text=True, check=True)
    s = json.loads(r.stdout)['streams'][0]
    num, den = (int(x) for x in s['r_frame_rate'].split('/'))
    fps = num / den; n = int(s['nb_read_frames'])
    return {'fps': fps, 'frames': n, 'w': int(s['width']), 'h': int(s['height']), 'duration': round(n / fps, 4), 'src': video}

def cmd_probe(a):
    print(json.dumps(probe(a.video)))

def cmd_extract(a):
    os.makedirs(a.out, exist_ok=True)
    for f in frames_in(a.out): os.remove(f)
    trim = (['-ss', str(a.start)] if a.start is not None else []) + (['-to', str(a.end)] if a.end is not None else [])
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', a.video] + trim + ['-fps_mode', 'passthrough', os.path.join(a.out, 'f_%04d.png')], check=True)
    files = frames_in(a.out)
    if a.alpha:
        tmp = a.out + '/_alpha'; os.makedirs(tmp, exist_ok=True)
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', a.alpha] + trim + ['-fps_mode', 'passthrough', os.path.join(tmp, 'f_%04d.png')], check=True)
        for f, af in zip(files, frames_in(tmp)):
            rgb = Image.open(f).convert('RGB'); al = Image.open(af).convert('L'); rgb.putalpha(al); rgb.save(f)
    p = probe(a.video); im = Image.open(files[0])
    meta = {'fps': p['fps'], 'n': len(files), 'w': im.width, 'h': im.height, 'src': a.video, 'src_sha256': sha256(a.video), 'start': a.start, 'end': a.end}
    out_json(os.path.join(a.out, 'meta.json'), meta)
    print(json.dumps(meta))

# ---- sheet ---------------------------------------------------------------------------------------

def bbox_of(rgb, bg=None, tol=0.06):
    lab = oklab(rgb); bgc = oklab(bg[None, None, :])[0, 0] if bg is not None else np.median(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]), 0)
    m = np.linalg.norm(lab - bgc, axis=-1) > tol
    ys, xs = np.nonzero(m)
    if not len(xs): return (0, 0, rgb.shape[1], rgb.shape[0])
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

def cmd_sheet(a):
    files = frames_in(a.frames_dir)
    idx = [int(x) for x in a.frames.split(',')] if a.frames else list(range(1, len(files) + 1, a.every))
    tiles = []
    for i in idx:
        im = Image.open(files[i - 1]).convert('RGB')
        if a.annotate:
            x0, y0, x1, y1 = bbox_of(np.asarray(im))
            px, py = int((x1 - x0) * 0.1) + 2, int((y1 - y0) * 0.1) + 2
            box = (max(0, x0 - px), max(0, y0 - py), min(im.width, x1 + px), min(im.height, y1 + py))
            crop = im.crop(box); k = 512 / crop.height
            big = crop.resize((max(1, round(crop.width * k)), 512), Image.NEAREST); d = ImageDraw.Draw(big)
            g = a.grid
            for gx in range((box[0] // g + 1) * g, box[2], g):
                X = round((gx - box[0]) * k); d.line([(X, 0), (X, 511)], fill=(255, 0, 255), width=1); d.text((X + 2, 2), str(gx), fill=(255, 0, 255), font=FONT)
            for gy in range((box[1] // g + 1) * g, box[3], g):
                Y = round((gy - box[1]) * k); d.line([(0, Y), (big.width, Y)], fill=(0, 200, 255), width=1); d.text((2, Y + 2), str(gy), fill=(0, 200, 255), font=FONT)
            tile = big
        else:
            k = a.height / im.height; tile = im.resize((max(1, round(im.width * k)), a.height), Image.NEAREST if k >= 1 else Image.BOX)
        d = ImageDraw.Draw(tile); d.rectangle([0, tile.height - 14, 44, tile.height], fill=(0, 0, 0)); d.text((3, tile.height - 13), f'#{i}', fill=(255, 255, 0), font=FONT)
        tiles.append(tile)
    cols = min(a.cols, len(tiles)); tw = max(t.width for t in tiles); th = max(t.height for t in tiles)
    sheet = Image.new('RGB', (cols * (tw + 4) + 4, ((len(tiles) + cols - 1) // cols) * (th + 4) + 4), (20, 19, 26))
    for k, t in enumerate(tiles): sheet.paste(t, (4 + (k % cols) * (tw + 4), 4 + (k // cols) * (th + 4)))
    sheet.save(a.out); print(f'{len(tiles)} frames -> {a.out} ({sheet.width}x{sheet.height})')

# ---- segment -------------------------------------------------------------------------------------

def cmd_segment(a):
    files = frames_in(a.frames_dir); os.makedirs(a.out, exist_ok=True)
    first = load_rgb(files[0]); H, W = first.shape[:2]
    k = max(1, round(W / a.work)) if a.work else 1          # working downscale for the key + components
    def small(rgb): return rgb[::k, ::k]
    if a.bg == 'median':
        stack = np.stack([small(load_rgb(f)) for f in files[::max(1, len(files) // 40)]])
        bg_lab = oklab(np.median(stack, 0).astype(np.uint8))
    elif a.bg == 'auto':
        s0 = small(first); border = np.concatenate([s0[0], s0[-1], s0[:, 0], s0[:, -1]])
        bg_lab = oklab(np.median(border, 0).astype(np.uint8)[None, None, :])
    else:
        bg_lab = oklab(hexrgb(a.bg)[None, None, :])
    cls_lab = {n: oklab(hexrgb(c)[None, None, :])[0, 0] for n, c in MANNEQUIN.items()} if a.classes == 'mannequin' else None
    track = {'src': a.frames_dir, 'k': k, 'bg': a.bg, 'tol': a.tol, 'frames': []}
    for i, f in enumerate(files, 1):
        rgb = small(load_rgb(f)); lab = oklab(rgb)
        fg = np.linalg.norm(lab - bg_lab, axis=-1) > a.tol
        lb, sizes = label(fg)
        keep = [l for l, n in sizes.items() if n >= a.min_area]
        if a.largest and keep: keep = [max(keep, key=lambda l: sizes[l])]
        fg = np.isin(lb, keep) if keep else np.zeros_like(fg)
        Image.fromarray((fg * 255).astype(np.uint8)).save(os.path.join(a.out, f'm_{i:04d}.png'))
        ys, xs = np.nonzero(fg)
        rec = {'i': i, 'area': int(fg.sum())}
        if len(xs):
            rec.update(bbox=[int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1], centroid=[round(float(xs.mean()), 2), round(float(ys.mean()), 2)], lowest_row=int(ys.max()))
        if cls_lab is not None:
            names = list(cls_lab); d = np.stack([np.linalg.norm(lab - cls_lab[n], axis=-1) for n in names], -1)
            cls = np.argmin(d, -1); rec['classes'] = {}
            for ci, n in enumerate(names):
                cm = fg & (cls == ci) & (d[..., ci] < 0.12)
                Image.fromarray((cm * 255).astype(np.uint8)).save(os.path.join(a.out, f'c_{n}_{i:04d}.png'))
                yy, xx = np.nonzero(cm)
                rec['classes'][n] = [int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1] if len(xx) else None
        track['frames'].append(rec)
    out_json(os.path.join(a.out, 'track.json'), track)
    areas = [r['area'] for r in track['frames']]
    print(f'{len(files)} masks (work scale 1/{k}) -> {a.out}; area median {int(np.median(areas))}, min {min(areas)}, max {max(areas)}')

# ---- loop ----------------------------------------------------------------------------------------

def cmd_loop(a):
    files = sorted(os.path.join(a.masks_dir, f) for f in os.listdir(a.masks_dir) if f.startswith('m_'))
    masks = [np.asarray(Image.open(f)) > 127 for f in files]
    # align each silhouette on its bottom-centre so a figure that travels still compares by shape
    crops = []
    R = 64
    for m in masks:
        ys, xs = np.nonzero(m)
        c = np.zeros((R * 2, R * 2), bool)
        if len(xs):
            cx, by = int(round(xs.mean())), int(ys.max())
            sub = m[max(0, by - 2 * R + 1):by + 1, max(0, cx - R):cx + R]
            c[2 * R - sub.shape[0]:, :sub.shape[1]] = sub if cx - R >= 0 else 0
            if cx - R < 0: c[2 * R - sub.shape[0]:, R - cx:R - cx + sub.shape[1]] = sub
        crops.append(c)
    n = len(crops); F = np.stack(crops).reshape(n, -1).astype(np.float32)
    inter = F @ F.T; area = F.sum(1); iou = inter / np.maximum(1, area[:, None] + area[None, :] - inter)
    lags = []
    for L in range(a.min, min(a.max, n - 1) + 1):
        v = np.array([iou[i, i + L] for i in range(n - L)])
        lags.append((float(v.mean()), L))
    lags.sort(reverse=True)
    # a motionless control: a clip whose frames never change scores 1.0 at every lag -> flag it
    adj = float(np.mean([iou[i, i + 1] for i in range(n - 1)])) if n > 1 else 1.0
    best_L = lags[0][1] if lags else None
    wins = []
    if best_L:
        for i in range(n - best_L): wins.append((float(iou[i, i + best_L]), i + 1, i + 1 + best_L))
        wins.sort(reverse=True)
    res = {'frames': n, 'periods': [{'lag': L, 'mean_iou': round(s, 4)} for s, L in lags[:a.top]],
           'windows': [{'a': x, 'b': y, 'iou': round(s, 4)} for s, x, y in wins[:a.top]],
           'adjacent_iou': round(adj, 4), 'static': adj > 0.995}
    print(json.dumps(res, indent=1))
    if a.out: out_json(a.out, res)

# ---- pose (route A: colour-keyed mannequin) ---------------------------------------------------------

def far_point(pts, origin):
    d = np.hypot(pts[:, 0] - origin[0], pts[:, 1] - origin[1]); return pts[int(np.argmax(d))]

def mid_joint(pts, a, b):
    """point of the mask farthest from the chord a-b (the bend); falls back to the midpoint when straight"""
    ab = np.array(b, float) - a; L = np.hypot(*ab) or 1.0
    t = ((pts - a) @ ab) / (L * L)
    sel = pts[(t > 0.25) & (t < 0.75)]
    if not len(sel): return (np.array(a, float) + b) / 2, 0.0
    d = np.abs((sel[:, 0] - a[0]) * ab[1] - (sel[:, 1] - a[1]) * ab[0]) / L
    i = int(np.argmax(d)); return sel[i].astype(float), float(d[i])

# body profile for route A: bone lengths in units of the rig height H (humanoid.v1, 32 px)
PROFILE = {'H': 32, 'spine': 8.5, 'shoulder': 7.5, 'torso_r': 2.8, 'upper_arm': 5.0, 'forearm': 4.5, 'thigh': 7.0, 'shin': 7.0, 'foot': 3.0}

def circle_joint(root, end, l1, l2, mask_pts, prefer_dx):
    """the middle joint: intersection of circles (root, l1) and (end, l2); pick the candidate that sits
    inside the mask, ties broken by the bend prior (knees forward: +x, elbows back: -x)"""
    R, E = np.asarray(root, float), np.asarray(end, float); d = float(np.hypot(*(E - R)))
    if d < 1e-6: return R.copy(), 0.0
    d2 = min(d, l1 + l2 - 1e-6)
    a = (l1 * l1 - l2 * l2 + d2 * d2) / (2 * d2); h = math.sqrt(max(0.0, l1 * l1 - a * a))
    u = (E - R) / d; P = R + u * a; n = np.array([-u[1], u[0]])
    best, score = None, -1e9
    for c in (P + n * h, P - n * h):
        near = np.sum(np.hypot(mask_pts[:, 0] - c[0], mask_pts[:, 1] - c[1]) < max(2.0, l1 * 0.18))
        sc = near + (0.5 if (c[0] - P[0]) * prefer_dx > 0 else 0)
        if sc > score: best, score = c, sc
    return best, float(h)

def cmd_pose(a):
    if a.source != 'mannequin': sys.exit('only --from mannequin is implemented in R3 (dwpose and annot routes: see animation-motion.md §4.5)')
    track = json.load(open(os.path.join(a.masks_dir, 'track.json'))); k = track['k']; PF = PROFILE
    frames = []
    for rec in track['frames']:
        i = rec['i']; ld = lambda n: np.asarray(Image.open(os.path.join(a.masks_dir, f'c_{n}_{i:04d}.png'))) > 127
        torso, head = ld('torso'), ld('head')
        kp, flags = {}, []
        hy, hx = np.nonzero(head)
        pts_of = lambda m: np.stack(np.nonzero(m)[::-1], 1).astype(float)
        legs = [pts_of(ld('near_leg')), pts_of(ld('far_leg'))]
        if not len(hx) or 'bbox' not in rec or not len(legs[0]): frames.append({'i': i, 'kp': {}, 'flags': ['no-head-or-near-leg']}); continue
        ground = rec['lowest_row'] + 1; s = (ground - hy.min()) / PF['H']          # px per rig px
        # hip: top of the near leg (the thigh capsule's top sits one thigh radius above the hip)
        nl = legs[0]; top = nl[:, 1].min(); band = nl[nl[:, 1] <= top + 2 * s]
        hip = np.array([band[:, 0].mean(), top + 2.0 * s])
        headc = np.array([hx.mean(), hy.mean()]); u = headc - hip; u = u / (np.hypot(*u) or 1)
        neck = hip + u * PF['spine'] * s; shoulder = hip + u * PF['shoulder'] * s
        kp['hip'], kp['neck'], kp['head'] = hip.tolist(), neck.tolist(), headc.tolist()
        for side, arm, leg in (('n', pts_of(ld('near_arm')), legs[0]), ('f', pts_of(ld('far_arm')), legs[1])):
            if len(arm) >= 4:
                hand = far_point(arm, shoulder)
                elbow, _ = circle_joint(shoulder, hand, PF['upper_arm'] * s, PF['forearm'] * s, arm, -1)
                kp['shoulder_' + side], kp['elbow_' + side], kp['hand_' + side] = shoulder.tolist(), elbow.tolist(), hand.tolist()
                if len(arm) < 6 * s * s: flags.append(f'arm-{side}-occluded')
            else: flags.append(f'arm-{side}-hidden')
            if len(leg) >= 4:
                toe = far_point(leg, hip)
                dT = np.hypot(leg[:, 0] - toe[0], leg[:, 1] - toe[1])
                cand = leg[np.abs(dT - PF['foot'] * s) < s]
                ankle = cand[int(np.argmin(np.hypot(cand[:, 0] - hip[0], cand[:, 1] - hip[1])))] if len(cand) else toe
                knee, _ = circle_joint(hip, ankle, PF['thigh'] * s, PF['shin'] * s, leg, 1)
                kp['hip_' + side], kp['knee_' + side], kp['ankle_' + side] = hip.tolist(), knee.tolist(), ankle.tolist()
                if len(leg) < 12 * s * s: flags.append(f'leg-{side}-occluded')
            else: flags.append(f'leg-{side}-hidden')
        if 'ankle_n' in kp and 'ankle_f' in kp and math.hypot(kp['ankle_n'][0] - kp['ankle_f'][0], kp['ankle_n'][1] - kp['ankle_f'][1]) < 3 * s: flags.append('ankles-cross')
        frames.append({'i': i, 'kp': {n: [round(float(v[0]) * k, 2), round(float(v[1]) * k, 2), 1] for n, v in kp.items()}, 'flags': flags})
    joints = sorted({n for f in frames for n in f['kp']})
    out_json(a.out, {'source': 'mannequin', 'masks': a.masks_dir, 'profile': PROFILE, 'joints': joints, 'frames': frames})
    nflag = sum(1 for f in frames if f['flags'])
    print(f'{len(frames)} frames, {len(joints)} joints -> {a.out}; {nflag} frames flagged')

# ---- retarget ------------------------------------------------------------------------------------

BONES = {  # rig joint whose WORLD angle is measured: (from keypoint, to keypoint)
    'spine': ('hip', 'neck'), 'shoulder_n': ('shoulder_n', 'elbow_n'), 'elbow_n': ('elbow_n', 'hand_n'),
    'shoulder_f': ('shoulder_f', 'elbow_f'), 'elbow_f': ('elbow_f', 'hand_f'),
    'hip_n': ('hip_n', 'knee_n'), 'knee_n': ('knee_n', 'ankle_n'), 'hip_f': ('hip_f', 'knee_f'), 'knee_f': ('knee_f', 'ankle_f'),
}

def wrap(a): return (a + 180) % 360 - 180

def world_angles(kp):
    w = {}
    for j, (p, c) in BONES.items():
        if p in kp and c in kp: w[j] = math.degrees(math.atan2(kp[c][1] - kp[p][1], kp[c][0] - kp[p][0]))
    return w

def to_local(rig, world):
    """local rot (from rest) per joint given measured world angles; unmeasured joints keep rot 0"""
    parent = {j['name']: j['parent'] for j in rig['joints']}; rest = {j['name']: j['rest'] for j in rig['joints']}
    W, rot = {}, {}
    for j in rig['joints']:
        n = j['name']; pw = W[parent[n]] if parent[n] else 0.0
        if n == 'chest' and 'spine' in world: W[n] = W['spine']; rot[n] = 0.0; continue
        if n in world: W[n] = world[n]; rot[n] = round(wrap(world[n] - pw - rest[n]), 2)
        else: W[n] = pw + rest[n]
    return rot, W

def cmd_retarget(a):
    kpj = json.load(open(a.keypoints)); rig = json.load(open(a.rig))
    frames = [f for f in kpj['frames'] if f['kp']]
    if a.window:
        lo, hi = (int(x) for x in a.window.split(',')); frames = [f for f in frames if lo <= f['i'] < hi]
    # normalise: ground = median lowest ankle, scale = rig H / median figure height (head top ~ head centre + r)
    ground = float(np.median([max(f['kp'].get('ankle_n', [0, 0])[1], f['kp'].get('ankle_f', [0, 0])[1]) for f in frames]))
    heights = [ground - f['kp']['head'][1] for f in frames if 'head' in f['kp']]
    scale = (rig['H'] * 0.89) / float(np.median(heights)) if heights else 1.0   # head centre sits at ~0.89 H
    # bone-length sanity: flag frames whose bone differs > 20% from its median
    lens = {j: [] for j in BONES}
    for f in frames:
        for j, (p, c) in BONES.items():
            if p in f['kp'] and c in f['kp']: lens[j].append(math.hypot(f['kp'][c][0] - f['kp'][p][0], f['kp'][c][1] - f['kp'][p][1]))
    med = {j: float(np.median(v)) for j, v in lens.items() if v}
    flagged = []
    for f in frames:
        for j, (p, c) in BONES.items():
            if j in med and p in f['kp'] and c in f['kp']:
                L = math.hypot(f['kp'][c][0] - f['kp'][p][0], f['kp'][c][1] - f['kp'][p][1])
                if abs(L - med[j]) > 0.2 * med[j] and med[j] > 2: flagged.append({'i': f['i'], 'bone': j, 'len': round(L, 1), 'median': round(med[j], 1)})
    n = len(frames); K = min(a.keys, n)
    picks = [round(q * n / K) for q in range(K)] if a.cycle else [round(q * (n - 1) / max(1, K - 1)) for q in range(K)]
    # retime: cumulative rounding so the total is exact
    total = a.ticks if a.ticks else round(n / kpj.get('fps', a.fps) * 60 * a.tempo) if False else (a.ticks or round(n * 60 / a.fps * a.tempo))
    bounds = [round(total * q / K) for q in range(K + 1)]
    poses, fr, errs = {}, [], []
    truth = json.load(open(a.truth)) if a.truth else None
    tframes = {t['i']: t for t in truth['frames']} if truth else {}
    for q, idx in enumerate(picks):
        f = frames[idx % n]; world = world_angles(f['kp']); rot, W = to_local(rig, world)
        hip = f['kp'].get('hip', [0, ground]); root = [0, round((hip[1] - ground) * scale, 2)]
        poses[f'k{q}'] = {'root': root, 'rot': {j: v for j, v in rot.items() if abs(v) > 1e-9}}
        fr.append({'pose': f'k{q}', 'ticks': bounds[q + 1] - bounds[q], 'ease': 'step'})
        if truth and f['i'] in tframes:
            tw = tframes[f['i']]['world']
            for j, v in world.items():
                if j in tw: errs.append((j, abs(wrap(v - tw[j]))))
    contacts = []
    if a.events == 'contacts':
        t = 0
        for q, idx in enumerate(picks):
            f = frames[idx % n]
            for side in ('n', 'f'):
                an = f['kp'].get('ankle_' + side)
                if an and abs(an[1] - ground) <= 2 / max(scale, 1e-6) * 1.0 + 2:
                    prev = frames[picks[q - 1] % n]['kp'].get('ankle_' + side) if q else None
                    if not prev or abs(prev[1] - ground) > 2: contacts.append({'tick': t, 'type': 'footstep', 'foot': side})
            t += fr[q]['ticks']
    clip = {'id': a.clip_id, 'rig': rig['id'], 'loop': bool(a.cycle), 'poses': poses, 'frames': fr, 'events': contacts,
            'source': {'keypoints': a.keypoints, 'keypoints_sha256': sha256(a.keypoints), 'frames': [frames[p % n]['i'] for p in picks], 'cleaned': False}}
    out_json(a.out, clip)
    report = {'keys': K, 'ticks': total, 'ground': ground, 'scale': round(scale, 4), 'bone_flags': flagged[:20], 'n_bone_flags': len(flagged)}
    if a.speed:
        leg = 15.0; T = total / 60; stride = a.speed * T / 2
        report['stride'] = {'v*T/2': round(stride, 2), 'leg*1.6': leg * 1.6, 'ok': stride <= leg * 1.6}
    if errs:
        by = {}
        for j, e in errs: by.setdefault(j, []).append(e)
        report['truth_mean_abs_err_deg'] = {j: round(float(np.mean(v)), 2) for j, v in sorted(by.items())}
        report['truth_mean_abs_err_all'] = round(float(np.mean([e for _, e in errs])), 2)
    print(json.dumps(report, indent=1))
    out_json(os.path.splitext(a.out)[0] + '.report.json', report)

# ---- overlay -------------------------------------------------------------------------------------

STICKS = [('hip', 'neck'), ('neck', 'head'), ('shoulder_n', 'elbow_n'), ('elbow_n', 'hand_n'), ('shoulder_f', 'elbow_f'), ('elbow_f', 'hand_f'),
          ('hip_n', 'knee_n'), ('knee_n', 'ankle_n'), ('hip_f', 'knee_f'), ('knee_f', 'ankle_f')]

def fk_rig(rig, pose):
    J = {j['name']: j for j in rig['joints']}; pos, W = {}, {}
    for j in rig['joints']:
        n = j['name']; r = pose.get('rot', {}).get(n, 0.0)
        if not j['parent']: pos[n] = list(pose.get('root', [0, 0])); W[n] = j['rest'] + r; continue
        p = j['parent']; a = math.radians(W[p]); ox, oy = j['off']
        pos[n] = [pos[p][0] + ox * math.cos(a) - oy * math.sin(a), pos[p][1] + ox * math.sin(a) + oy * math.cos(a)]
        W[n] = W[p] + j['rest'] + r
    return pos

def cmd_overlay(a):
    files = frames_in(a.frames_dir); kpj = json.load(open(a.keypoints)); byi = {f['i']: f for f in kpj['frames']}
    clip = json.load(open(a.clip)) if a.clip else None; rig = json.load(open(a.rig)) if a.rig else None
    if a.frames: idx = [int(x) for x in a.frames.split(',')]
    elif clip: idx = clip['source']['frames']
    else: idx = list(range(1, len(files) + 1, max(1, len(files) // 8)))
    tiles = []
    ground = None
    if clip:
        ank = [max(byi[i]['kp'].get('ankle_n', [0, 0])[1], byi[i]['kp'].get('ankle_f', [0, 0])[1]) for i in idx if i in byi]
        ground = float(np.median(ank)) if ank else None
    for q, i in enumerate(idx):
        im = Image.open(files[i - 1]).convert('RGB'); d = ImageDraw.Draw(im); kp = byi.get(i, {}).get('kp', {})
        for p, c in STICKS:
            if p in kp and c in kp: d.line([tuple(kp[p][:2]), tuple(kp[c][:2])], fill=(0, 255, 0), width=2)
        for n, v in kp.items():
            d.ellipse([v[0] - 3, v[1] - 3, v[0] + 3, v[1] + 3], outline=(0, 0, 0), fill=(255, 255, 0)); d.text((v[0] + 4, v[1] - 6), n, fill=(0, 0, 0), font=FONT)
        if clip and rig and ground is not None and q < len(clip['frames']):
            pose = clip['poses'][clip['frames'][q]['pose']]; pos = fk_rig(rig, pose)
            hip = kp.get('hip'); s = (hip and (ground - hip[1]) / max(1e-6, -pose['root'][1])) or 8
            ox = hip[0] if hip else im.width / 2
            P = lambda n: (ox + (pos[n][0] - pos['root'][0]) * s, ground + pos[n][1] * s)
            for p, c in [('root', 'neck'), ('neck', 'head'), ('shoulder_n', 'elbow_n'), ('elbow_n', 'hand_n'), ('shoulder_f', 'elbow_f'), ('elbow_f', 'hand_f'),
                         ('hip_n', 'knee_n'), ('knee_n', 'ankle_n'), ('hip_f', 'knee_f'), ('knee_f', 'ankle_f')]:
                d.line([P(p), P(c)], fill=(255, 0, 255), width=1)
        d.rectangle([0, 0, 40, 12], fill=(0, 0, 0)); d.text((2, 1), f'#{i}', fill=(255, 255, 0), font=FONT)
        tiles.append(im)
    cols = min(4, len(tiles)); tw, th = tiles[0].size
    sheet = Image.new('RGB', (cols * (tw + 4) + 4, ((len(tiles) + cols - 1) // cols) * (th + 4) + 4), (20, 19, 26))
    for k, t in enumerate(tiles): sheet.paste(t, (4 + (k % cols) * (tw + 4), 4 + (k // cols) * (th + 4)))
    sheet.save(a.out); print(f'{len(tiles)} overlays -> {a.out} (green: detected, magenta: retargeted rig)')

# ---- cli -----------------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('probe'); p.add_argument('video'); p.set_defaults(fn=cmd_probe)
    p = sp.add_parser('extract'); p.add_argument('video'); p.add_argument('--out', required=True); p.add_argument('--start', type=float); p.add_argument('--end', type=float); p.add_argument('--alpha'); p.set_defaults(fn=cmd_extract)
    p = sp.add_parser('sheet'); p.add_argument('frames_dir'); p.add_argument('--out', required=True); p.add_argument('--cols', type=int, default=8); p.add_argument('--every', type=int, default=1)
    p.add_argument('--height', type=int, default=160); p.add_argument('--grid', type=int, default=16); p.add_argument('--annotate', action='store_true'); p.add_argument('--frames'); p.set_defaults(fn=cmd_sheet)
    p = sp.add_parser('segment'); p.add_argument('frames_dir'); p.add_argument('--out', required=True); p.add_argument('--bg', default='auto'); p.add_argument('--tol', type=float, default=0.06)
    p.add_argument('--classes'); p.add_argument('--work', type=int, default=320); p.add_argument('--min-area', type=int, default=12); p.add_argument('--largest', action='store_true'); p.set_defaults(fn=cmd_segment)
    p = sp.add_parser('loop'); p.add_argument('masks_dir'); p.add_argument('--min', type=int, default=12); p.add_argument('--max', type=int, default=60); p.add_argument('--top', type=int, default=5); p.add_argument('--out'); p.set_defaults(fn=cmd_loop)
    p = sp.add_parser('pose'); p.add_argument('masks_dir'); p.add_argument('--from', dest='source', default='mannequin'); p.add_argument('--out', required=True); p.set_defaults(fn=cmd_pose)
    p = sp.add_parser('retarget'); p.add_argument('keypoints'); p.add_argument('--rig', required=True); p.add_argument('--clip-id', required=True); p.add_argument('--out', required=True)
    p.add_argument('--keys', type=int, default=8); p.add_argument('--cycle', action='store_true'); p.add_argument('--ticks', type=int); p.add_argument('--window'); p.add_argument('--fps', type=float, default=60)
    p.add_argument('--tempo', type=float, default=1.0); p.add_argument('--events'); p.add_argument('--truth'); p.add_argument('--speed', type=float); p.set_defaults(fn=cmd_retarget)
    p = sp.add_parser('overlay'); p.add_argument('frames_dir'); p.add_argument('keypoints'); p.add_argument('--out', required=True); p.add_argument('--clip'); p.add_argument('--rig'); p.add_argument('--frames'); p.set_defaults(fn=cmd_overlay)
    a = ap.parse_args(); a.fn(a)

if __name__ == '__main__':
    main()
