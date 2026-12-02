#!/usr/bin/env python3
"""Motion extraction tools (animation-motion.md §4-5). Owner: ART (R3), TOOLS (R4).

Run through the isolated wrapper (numpy + Pillow only, plus /opt/homebrew/bin/ffmpeg + ffprobe):
    tools/py tools/motion/motion.py <command> ...
Never calls fal: generations go through tools/fal.mjs; these tools only read local files.
Video pixels never reach the game: only numbers leave (angles, root offsets, contacts, timing).

Commands (R4 additions marked +; tools/motion/README.md has the chain and what each flag is for)
  probe    <video>                                          fps, frames, w, h, duration (JSON)
  extract  <video> --out DIR [--start s] [--end s] [--alpha alpha.mp4]
                                                            DIR/f_0001.png ... + meta.json {fps,n,w,h,src_sha256}
  sheet    <frames_dir> --out sheet.png [--cols 8] [--every 1] [--height 160] [--frames 3,7,12]
           [--annotate --grid 16]                           numbered contact sheet; --annotate = tight crop per
                                                            frame, 512 px tall, labelled px grid
+ canon    <frames_dir> --out DIR [--classes mannequin|preta|pole] [--open r] [--bg auto|#hex] [--maxd 0.16]
                                                            flat class-colour frames + canon.json (a look at what
                                                            segment sees; segment does the same snap itself)
  segment  <frames_dir> --out MASKS [--bg auto|median|#d4d4d4] [--tol 0.06] [--classes mannequin|preta|pole]
           [--work 320] [--min-area 12] [--open r] [--maxd 0.16] [--raw]
                                                            masks + track.json. With --classes every pixel is
                                                            snapped to its nearest class (or background) at full
                                                            size and each class is opened by r px BEFORE the
                                                            masks are cut, so anti-aliased limb edges cannot
                                                            become another class. --raw = the R3 behaviour.
  loop     <masks_dir> [--min 12] [--max 60] [--top 5] [--mode auto|class|silhouette]
                                                            best periods / [a,b] windows. With class masks the
                                                            score is the mean IoU of the four limb classes, which
                                                            tells a full stride from a half stride; silhouette mode
                                                            reports half_stride_suspect when it cannot
  pose     <masks_dir> --from mannequin --out keypoints.json [--method shape|profile] [--frames-dir DIR]
                                                            joints from the mask shape (geodesic centrelines, limb
                                                            lengths calibrated on the clip's own near limbs);
                                                            a hidden limb gives NO joint and a flag. --method
                                                            profile = the R3 fixed-length circles (control).
+ qa       keypoints.json [--window a,b] [--out qa.json]    bone medians, off-median share, far/near and thigh/shin
                                                            ratios, reversed knees, scale drift, foot slide
+ truth    keypoints.json truth2d.json [--height px]        joint error against known 2D joints (% of figure height)
+ analyze  <masks_dir> --frames DIR [--out metrics.json]    camera drift, class dropouts, unmatched colour, class loop
  retarget keypoints.json --rig rig.json --clip-id ID --out clip.json [--keys 8 | --frames 12,19,22]
           [--key-ticks 3,4,4] [--cycle] [--ticks 20] [--window a,b] [--stand a,b] [--fps 60] [--tempo 1]
           [--truth truth.json] [--speed px/s] [--events contacts] [--fill none|mirror|hold] [--min-conf 0.75]
           [--root video|fk] [--drop k1:hip_f,knee_f] [--prefer-clean N]
                                                            clip JSON (joint angles, ankles included) + report;
                                                            rotations that were not measured are left out and
                                                            listed under source.hand_key, never invented
  overlay  <frames_dir> keypoints.json --out overlay.png [--clip clip.json --rig rig.json] [--frames ...] [--crop]
                                                            joints (dots, labels) + retargeted rig sticks per key
Every output is deterministic for the same input; meta files record input hashes.
"""
import argparse, hashlib, json, math, os, subprocess, sys
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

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
# class tables by profile. The preta's neck green and the hero's pole green are too close to share a table.
CLASS_TABLES = {'mannequin': MANNEQUIN, 'preta': {**MANNEQUIN, 'neck': '#20c040'}, 'pole': {**MANNEQUIN, 'pole': '#10b040'}}
LIMBS = ['near_arm', 'near_leg', 'far_arm', 'far_leg']

def class_lut(table, bg_lab, maxd=0.16):
    """6-bit-per-channel lookup: rgb -> 0 (background or no class within maxd) or 1 + class index.
    Nearest of {background, classes} in OKLab, so an edge pixel blended with the background goes to
    whichever it is nearer to, never to a third class that happens to sit between them."""
    q = (np.arange(64, dtype=np.uint8) * 4 + 2)
    g = np.stack(np.meshgrid(q, q, q, indexing='ij'), -1).reshape(-1, 3)
    L = oklab(g); P = np.concatenate([np.asarray(bg_lab, float)[None], np.stack([oklab(hexrgb(c)[None, :])[0] for c in table.values()])])
    d = np.linalg.norm(L[:, None, :] - P[None], axis=-1); lab = np.argmin(d, -1); lab[d[np.arange(len(lab)), lab] > maxd] = 0
    return lab.astype(np.uint8)

def snap_labels(rgb, lut):
    idx = ((rgb[..., 0] >> 2).astype(np.int32) << 12) | ((rgb[..., 1] >> 2).astype(np.int32) << 6) | (rgb[..., 2] >> 2)
    return lut[idx]

def open_mask(m, r):
    """morphological opening (erode then dilate, square of radius r), kept inside m: drops fringes and specks"""
    if r <= 0 or not m.any(): return m
    im = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(2 * r + 1)).filter(ImageFilter.MaxFilter(2 * r + 1))
    return (np.asarray(im) > 127) & m

def bg_lab_of(first_rgb, bg):
    if bg in ('auto', 'median'):
        L = oklab(first_rgb[::2, ::2]); return np.median(np.concatenate([L[0], L[-1], L[:, 0], L[:, -1]]), 0)
    return oklab(hexrgb(bg)[None, None, :])[0, 0]

def snapped_classes(rgb, lut, names, r):
    """{class: full-size bool mask} after the snap and the opening"""
    lab = snap_labels(rgb, lut)
    return {n: open_mask(lab == (i + 1), r) for i, n in enumerate(names)}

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

# ---- canon / segment -------------------------------------------------------------------------------

def class_setup(a, first):
    if a.classes not in CLASS_TABLES: sys.exit(f'unknown --classes {a.classes} (have: {", ".join(CLASS_TABLES)})')
    table = CLASS_TABLES[a.classes]; r = a.open if a.open is not None else max(1, round(first.shape[1] / 640))
    return table, list(table), class_lut(table, bg_lab_of(first, a.bg), a.maxd), r

def cmd_canon(a):
    files = frames_in(a.frames_dir); os.makedirs(a.out, exist_ok=True)
    table, names, lut, r = class_setup(a, load_rgb(files[0])); stats = []
    for f in files:
        rgb = load_rgb(f); cls = snapped_classes(rgb, lut, names, r); out = np.full_like(rgb, 212); rec = {'f': os.path.basename(f)}   # flat #d4d4d4
        for n in names: out[cls[n]] = hexrgb(table[n]); rec[n] = int(cls[n].sum())
        Image.fromarray(out).save(os.path.join(a.out, os.path.basename(f))); stats.append(rec)
    out_json(os.path.join(a.out, 'canon.json'), {'src': a.frames_dir, 'classes': a.classes, 'r': r, 'maxd': a.maxd, 'frames': stats})
    print(f'{len(files)} canonical frames (classes {a.classes}, open {r} px) -> {a.out}')

def cmd_segment(a):
    files = frames_in(a.frames_dir); os.makedirs(a.out, exist_ok=True)
    first = load_rgb(files[0]); H, W = first.shape[:2]
    k = max(1, round(W / a.work)) if a.work else 1          # working downscale for the key + components
    def small(rgb): return rgb[::k, ::k]
    snap = bool(a.classes) and not a.raw
    if a.classes and a.classes not in CLASS_TABLES: sys.exit(f'unknown --classes {a.classes} (have: {", ".join(CLASS_TABLES)})')
    if a.bg == 'median':
        stack = np.stack([small(load_rgb(f)) for f in files[::max(1, len(files) // 40)]])
        bg_lab = oklab(np.median(stack, 0).astype(np.uint8))
    elif a.bg == 'auto':
        s0 = small(first); border = np.concatenate([s0[0], s0[-1], s0[:, 0], s0[:, -1]])
        bg_lab = oklab(np.median(border, 0).astype(np.uint8)[None, None, :])
    else:
        bg_lab = oklab(hexrgb(a.bg)[None, None, :])
    table = CLASS_TABLES[a.classes] if a.classes else None
    cls_lab = {n: oklab(hexrgb(c)[None, None, :])[0, 0] for n, c in table.items()} if table else None
    if snap: table, names, lut, r = class_setup(a, first)
    track = {'src': a.frames_dir, 'k': k, 'bg': a.bg, 'tol': a.tol, 'classes': a.classes, 'snap': snap, 'open': r if snap else 0, 'frames': []}
    for i, f in enumerate(files, 1):
        full_rgb = load_rgb(f)
        if snap:
            fullc = snapped_classes(full_rgb, lut, names, r); cm = {n: fullc[n][::k, ::k].copy() for n in names}
            islands = 0 if a.no_islands else fix_islands(cm, names, oklab(small(full_rgb)), cls_lab)
            fg = np.zeros(cm[names[0]].shape, bool)
            for n in names: fg |= cm[n]
        else:
            rgb = small(full_rgb); lab = oklab(rgb)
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
        if snap:
            rec['classes'] = {}; rec['class_px'] = {n: int(fullc[n].sum()) for n in names}; rec['islands_px'] = islands
            for n in names:
                m = cm[n] & fg
                Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(a.out, f'c_{n}_{i:04d}.png'))
                yy, xx = np.nonzero(m)
                rec['classes'][n] = [int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1] if len(xx) else None
        elif cls_lab is not None:
            names = list(cls_lab); d = np.stack([np.linalg.norm(lab - cls_lab[n], axis=-1) for n in names], -1)
            cls = np.argmin(d, -1); rec['classes'] = {}
            for ci, n in enumerate(names):
                cm = fg & (cls == ci) & (d[..., ci] < 0.12)
                Image.fromarray((cm * 255).astype(np.uint8)).save(os.path.join(a.out, f'c_{n}_{i:04d}.png'))
                yy, xx = np.nonzero(cm)
                rec['classes'][n] = [int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1] if len(xx) else None
        track['frames'].append(rec)
    out_json(os.path.join(a.out, 'track.json'), track)
    areas = [r_['area'] for r_ in track['frames']]
    how = f'classes {a.classes} snapped, opened {r} px' if snap else (f'classes {a.classes} RAW (no snap)' if a.classes else 'silhouette')
    print(f'{len(files)} masks (work scale 1/{k}, {how}) -> {a.out}; area median {int(np.median(areas))}, min {min(areas)}, max {max(areas)}')

# ---- loop ----------------------------------------------------------------------------------------

def mask_files(d, prefix):
    return sorted(os.path.join(d, f) for f in os.listdir(d) if f.startswith(prefix) and f.endswith('.png'))

def silhouette_iou(masks, R=64):
    """IoU matrix of silhouettes aligned on their bottom-centre, so a figure that travels still compares by shape"""
    crops = []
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
    inter = F @ F.T; area = F.sum(1); return inter / np.maximum(1, area[:, None] + area[None, :] - inter)

def class_iou(masks_dir, n, classes=LIMBS):
    """mean IoU of the limb classes, each compared with itself only. A half stride swaps near and far legs,
    so it scores low here while the silhouette still matches."""
    iou = np.zeros((n, n))
    for c in classes:
        X = np.stack([np.asarray(Image.open(f)) > 127 for f in mask_files(masks_dir, f'c_{c}_')]).reshape(n, -1).astype(np.float32)
        inter = X @ X.T; ar = X.sum(1); iou += inter / np.maximum(1, ar[:, None] + ar[None, :] - inter)
    return iou / len(classes)

def lag_table(iou, lo, hi):
    n = len(iou); out = []
    for L in range(lo, min(hi, n - 1) + 1): out.append((float(np.mean([iou[i, i + L] for i in range(n - L)])), L))
    return sorted(out, reverse=True)

def loop_result(masks_dir, lo, hi, top, mode='auto'):
    files = mask_files(masks_dir, 'm_'); masks = [np.asarray(Image.open(f)) > 127 for f in files]; n = len(masks)
    have_cls = all(len(mask_files(masks_dir, f'c_{c}_')) == n for c in LIMBS)
    if mode == 'auto': mode = 'class' if have_cls else 'silhouette'
    if mode == 'class' and not have_cls: sys.exit('loop --mode class needs class masks (segment --classes ...)')
    sil = silhouette_iou(masks); sil_lags = lag_table(sil, lo, hi)
    iou = class_iou(masks_dir, n) if mode == 'class' else sil
    lags = lag_table(iou, lo, hi)
    # a motionless control: a clip whose frames never change scores 1.0 at every lag -> flag it
    adj = float(np.mean([sil[i, i + 1] for i in range(n - 1)])) if n > 1 else 1.0
    if mode == 'class' and lags:
        # two strides loop as well as one: of the lags that score within 0.02 of the best, the shortest is the stride.
        # (Class masks only: on a silhouette the shortest good lag is the half stride.)
        top = min(L for s_, L in lags if s_ >= lags[0][0] - 0.02); lags.sort(key=lambda t: (t[1] != top, -t[0]))
    best_L = lags[0][1] if lags else None; wins = []
    if best_L:
        wins = sorted(((float(iou[i, i + best_L]), i + 1, i + 1 + best_L) for i in range(n - best_L)), reverse=True)
    res = {'frames': n, 'mode': mode, 'periods': [{'lag': L, 'mean_iou': round(s, 4)} for s, L in lags[:top]],
           'windows': [{'a': x, 'b': y, 'iou': round(s, 4)} for s, x, y in wins[:top]],
           'adjacent_iou': round(adj, 4), 'static': adj > 0.995}
    if best_L:
        half = best_L // 2
        if half >= 1: res['iou_at_half_lag'] = round(float(np.mean([iou[i, i + half] for i in range(n - half)])), 4)
        if mode == 'silhouette':
            # a silhouette cannot tell near from far: a half stride matches as well as a full one. Say so when the
            # double lag scores about the same (or cannot be tested), so nobody keys half a cycle from this number.
            dbl = [s for s, L in sil_lags if abs(L - 2 * best_L) <= 1]
            res['half_stride_suspect'] = bool((dbl and max(dbl) >= 0.85 * lags[0][0]) or (not dbl and 2 * best_L > min(hi, n - 1)))
            if res['half_stride_suspect']: res['note'] = f'lag {best_L} may be HALF a stride (lag {2 * best_L} scores about the same); segment with --classes and rerun to decide'
        else:
            res['silhouette_best_lag'] = sil_lags[0][1] if sil_lags else None
            res['silhouette_would_pick_half'] = bool(sil_lags and best_L >= 2 * sil_lags[0][1] - 2 and sil_lags[0][1] <= best_L * 0.6)
    return res

def cmd_loop(a):
    res = loop_result(a.masks_dir, a.min, a.max, a.top, a.mode)
    print(json.dumps(res, indent=1))
    if a.out: out_json(a.out, res)

# ---- analyze (camera, colour, loop: the R2c bake-off metrics) ------------------------------------------

def rng_stats(v):
    v = np.asarray(v, float); return {'min': round(float(v.min()), 2), 'max': round(float(v.max()), 2), 'range': round(float(v.max() - v.min()), 2), 'std': round(float(v.std()), 2)}

def cmd_analyze(a):
    track = json.load(open(os.path.join(a.masks_dir, 'track.json'))); k = track['k']; fr = track['frames']; n = len(fr)
    files = frames_in(a.frames); res = {'masks': a.masks_dir, 'frames': n}
    def band(p):   # border band: the figure never reaches it in a usable clip
        g = np.asarray(Image.open(p).convert('L'), float); b = 24
        return np.concatenate([g[:b].ravel(), g[-b:].ravel(), g[:, :b].ravel(), g[:, -b:].ravel()])
    b0 = band(files[0]); drift = [float(np.abs(band(f) - b0).mean()) for f in files[::4]]
    ok = [f for f in fr if 'bbox' in f]
    top = [f['bbox'][1] * k for f in ok]; low = [f['lowest_row'] * k for f in ok]; heights = [l - t for t, l in zip(top, low)]
    res['camera'] = {'border_luma_drift_max': round(max(drift), 2), 'figure_height_px': rng_stats(heights), 'head_top_px': rng_stats(top), 'lowest_row_px': rng_stats(low),
                     'centroid_x_px': rng_stats([f['centroid'][0] * k for f in ok]), 'centroid_y_px': rng_stats([f['centroid'][1] * k for f in ok]), 'frame_h': int(load_rgb(files[0]).shape[0])}
    if track.get('classes'):
        table = CLASS_TABLES[track['classes']]; col = {}
        for c in table:
            v = np.array([f.get('class_px', {}).get(c, 0) for f in fr], float); med = float(np.median(v))
            col[c] = {'median': int(med), 'min': int(v.min()), 'max': int(v.max()), 'cv': round(float(v.std() / max(med, 1)), 3), 'dropout_frames': [f['i'] for f, x in zip(fr, v) if x < 0.35 * med]}
        P = np.stack([oklab(hexrgb(h)[None, None, :])[0, 0] for h in table.values()]); un = []
        for p in files[::4]:
            L = oklab(load_rgb(p)[::2, ::2]); bg = np.median(np.concatenate([L[0], L[-1], L[:, 0], L[:, -1]]), 0)
            fg = np.linalg.norm(L - bg, axis=-1) > 0.08
            dmin = np.min(np.linalg.norm(L[..., None, :] - P[None, None], axis=-1), -1)
            un.append(float((fg & (dmin > 0.12)).sum() / max(1, fg.sum())))
        res['colour'] = {'classes': col, 'unmatched_fg_share': {'median': round(float(np.median(un)), 4), 'max': round(float(max(un)), 4)}}
        res['loop'] = loop_result(a.masks_dir, a.min, a.max, 5, 'class')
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

def pose_profile(a):
    """R3 method, kept as --method profile and as the control in tools/checks/tools.mjs: knees and elbows are
    circle intersections with FIXED rig-profile bone lengths, so they miss a mannequin with other proportions"""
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
    out_json(a.out, {'source': 'mannequin', 'method': 'profile', 'masks': a.masks_dir, 'profile': PROFILE, 'joints': joints, 'frames': frames})
    nflag = sum(1 for f in frames if f['flags'])
    print(f'{len(frames)} frames, {len(joints)} joints -> {a.out}; {nflag} frames flagged')

# ---- pose (shape method, R4): joints from the mask shape -------------------------------------------------
#
# Folds the R2c workarounds (bakeoff/pose2.py, r2c/pose3.py, hd/pose3.py, preta/pose_preta.py) into one
# extractor. Per limb class: largest component -> its two geodesic extremes -> the one nearer the body is
# the root end -> a centreline (mean position per geodesic step, smoothed) with arc length. Then:
#   - limb lengths come from the clip itself: the near leg / near arm at their 75th percentile, scaled per
#     frame by head size (pose-invariant, follows a figure that grows), split at the knee / ankle / elbow
#     by where those limbs bend in the frames that bend clearly (rig-profile ratios only as a fallback);
#   - a limb seen at full length gets its joints where the centreline bends (two-segment fit), measured
#     from its OWN root, not from a shared hip (the "far knee a third of the way down" fault);
#   - a limb seen only in part (far leg behind the near leg or under a belly) is read from its TIP back
#     with the calibrated lengths (the "far leg shifted one bone down" fault);
#   - a limb with too little showing gets NO joint and a flag. Nothing is invented: the third keypoint
#     slot is a confidence (1 measured, 0.8 measured from the tip, 0.4 inferred) and retarget leaves
#     out anything under --min-conf.

def components8(mask):
    """8-connected components as (ys, xs) index arrays, largest first (masks are small at work scale)"""
    h, w = mask.shape; seen = np.zeros_like(mask); out = []
    for y, x in zip(*np.nonzero(mask)):
        if seen[y, x]: continue
        comp = []; q = deque([(y, x)]); seen[y, x] = True
        while q:
            cy, cx = q.popleft(); comp.append((cy, cx))
            for yy in (cy - 1, cy, cy + 1):
                for xx in (cx - 1, cx, cx + 1):
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; q.append((yy, xx))
        ys, xs = zip(*comp); out.append((np.array(ys), np.array(xs)))
    return sorted(out, key=lambda c: -len(c[0]))

def biggest8(mask):
    out = np.zeros_like(mask); comps = components8(mask)
    if comps: out[comps[0]] = True
    return out

def fix_islands(cm, names, lab, cls_lab):
    """A small island of one class sitting inside another class, whose colour is nearly as close to that other
    class, is a shaded joint ball or a seam, not a limb: give it to the class around it. Generated mannequins
    draw darker balls at the wrist and elbow that snap to the leg colour and cut the arm in three."""
    moved = 0
    for n in names:
        comps = components8(cm[n])
        for ys, xs in comps[1:]:
            if len(ys) > 0.25 * len(comps[0][0]): continue
            isl = np.zeros_like(cm[n]); isl[ys, xs] = True; ring = dilate_mask(isl, 1) & ~isl
            counts = {o: int((cm[o] & ring).sum()) for o in names if o != n}
            if not counts: continue
            tot = sum(counts.values()) + int((cm[n] & ring).sum()); px = lab[ys, xs]
            # of the classes that make up a real part of its border, the one its colour is nearest to
            cand = [o for o, c in counts.items() if c >= 3 and c >= 0.2 * tot]
            if not cand: continue
            dist = {o: float(np.linalg.norm(px - cls_lab[o], axis=-1).mean()) for o in cand}; o = min(dist, key=dist.get)
            d_own = float(np.linalg.norm(px - cls_lab[n], axis=-1).mean())
            if dist[o] < d_own + 0.06: cm[o] = cm[o] | isl; cm[n] = cm[n] & ~isl; moved += len(ys)
    return moved

def close_mask(m, r):
    """closing (dilate then erode): bridges seams up to 2r px wide between pieces of one limb"""
    if r <= 0 or not m.any(): return m
    p = np.pad(m, r); im = Image.fromarray((p * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1)).filter(ImageFilter.MinFilter(2 * r + 1))
    return (np.asarray(im) > 127)[r:-r, r:-r] | m

def geodesic(mask, seed):
    """distance inside the mask from seed, in HALF pixels: a straight step costs 2, a diagonal step 3 (about
    sqrt 2), by bucketed Dijkstra. Plain 8-connected BFS counts a diagonal as 1, which makes the bottom of a heel
    "farther" from the hip than the toe and slants every distance band across a diagonal limb."""
    h, w = mask.shape; D = np.full((h, w), -1, int); sy, sx = seed; D[sy, sx] = 0
    buckets = [[(sy, sx)], [], [], []]; d = 0; live = 1
    while live:
        cur = buckets[d & 3]; buckets[d & 3] = []
        for y, x in cur:
            live -= 1
            if D[y, x] != d: continue
            for yy, xx, c in ((y + 1, x, 2), (y - 1, x, 2), (y, x + 1, 2), (y, x - 1, 2), (y + 1, x + 1, 3), (y - 1, x - 1, 3), (y + 1, x - 1, 3), (y - 1, x + 1, 3)):
                if 0 <= yy < h and 0 <= xx < w and mask[yy, xx]:
                    nd = d + c
                    if D[yy, xx] < 0 or nd < D[yy, xx]: D[yy, xx] = nd; buckets[nd & 3].append((yy, xx)); live += 1
        d += 1
    return D

def centreline(mask, anchor):
    """{C: (m,2) points root->tip, arc: cumulative length, L, area, width} of the largest component, or None"""
    m = biggest8(close_mask(mask, 2)); area = int(m.sum())
    if area < 6: return None
    ys, xs = np.nonzero(m)
    far = lambda D: np.unravel_index(int(np.argmax(np.where(m, D, -1))), m.shape)
    # root side: the limb pixel nearest the body anchor. The tip is the pixel farthest from it along the limb, and the
    # root END is the pixel farthest from that tip, unless the limb is folded so hard that its attached end is not an
    # extreme at all (a kneel: thigh over shin), in which case the anchor-nearest pixel itself is the root.
    j0 = int(np.argmin(np.hypot(xs - anchor[0], ys - anchor[1]))); n0 = (int(ys[j0]), int(xs[j0]))
    D0 = geodesic(m, n0); tip = far(D0); DT = geodesic(m, tip); e2 = far(DT)
    w_est = area / max(1.0, DT[e2] / 2.0)
    D = geodesic(m, e2) if D0[e2] / 2.0 <= 1.0 * w_est else D0
    g = D[ys, xs] // 2; G = int(g.max())          # one band per pixel of distance
    if G < 4: return None
    sums = np.zeros((G + 1, 2)); cnt = np.zeros(G + 1)
    np.add.at(sums, g, np.stack([xs, ys], 1).astype(float)); np.add.at(cnt, g, 1)
    C = sums[cnt > 0] / cnt[cnt > 0][:, None]; band_idx = np.cumsum(cnt > 0) - 1     # band -> index into C (a band can be empty)
    if len(C) >= 7:   # 5-tap smoothing, ends kept
        Cs = C.copy(); ker = np.ones(5) / 5
        Cs[2:-2, 0] = np.convolve(C[:, 0], ker, 'valid'); Cs[2:-2, 1] = np.convolve(C[:, 1], ker, 'valid'); C = Cs
    arc = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(C, axis=0).T))])
    return {'C': C, 'arc': arc, 'L': float(arc[-1]), 'area': area, 'width': area / max(1.0, float(arc[-1])), 'pts': np.stack([xs, ys], 1).astype(float), 'parc': arc[band_idx[g]]}

def at_arc(cl, d):
    arc, C = cl['arc'], cl['C']; d = min(max(d, 0.0), cl['L'])
    i = int(np.searchsorted(arc, d)); i = min(max(i, 1), len(arc) - 1)
    t = (d - arc[i - 1]) / max(1e-9, arc[i] - arc[i - 1]); return C[i - 1] + (C[i] - C[i - 1]) * t

def seg_d2(P, A, B):
    ab = B - A; L2 = float(ab @ ab) or 1.0
    t = np.clip(((P - A) @ ab) / L2, 0, 1); Q = A + t[:, None] * ab; return ((P - Q) ** 2).sum(1)

def find_bend(cl, d0, d1, lo, hi):
    """two-segment fit of the centreline between arc d0 and d1 with the corner between lo and hi.
    Returns (arc of the corner or None when the stretch is straight, deviation of the straight fit / chord)."""
    arc, C = cl['arc'], cl['C']; idx = np.nonzero((arc >= d0) & (arc <= d1))[0]
    if len(idx) < 5: return None, 0.0
    P = C[idx]; A, B = P[0], P[-1]; chord = float(np.hypot(*(B - A))) or 1.0
    base = math.sqrt(float(seg_d2(P, A, B).mean())); best, bj = 1e18, None
    for j in range(1, len(P) - 1):
        if lo <= arc[idx[j]] <= hi:
            c = float(seg_d2(P[:j + 1], A, P[j]).sum() + seg_d2(P[j:], P[j], B).sum())
            if c < best: best, bj = c, j
    if bj is None: return None, base / chord
    bent = base > max(0.6, 0.035 * chord) and math.sqrt(best / len(P)) < 0.6 * base
    return (float(arc[idx[bj]]) if bent else None), base / chord

def fold_apex(cl, A, B, d0, d1, raw=False):
    """A tightly folded limb is one blob: the geodesic centreline cuts the corner, so the knee is not on it.
    The joint is then the mask point farthest from the chord A->B, pulled half a limb width back inside.
    Returns the point, or None when the limb is not folded that hard (the centreline corner is better)."""
    sel = (cl['parc'] >= d0) & (cl['parc'] <= d1); P = cl['pts'][sel]
    if len(P) < 6: return None
    ab = np.asarray(B, float) - A; chord = float(np.hypot(*ab)) or 1.0; n = np.array([-ab[1], ab[0]]) / chord
    d = (P - A) @ n; j = int(np.argmax(np.abs(d)))
    if abs(d[j]) < max(1.2 * cl['width'], 0.3 * chord): return None
    pt = P[j] - n * math.copysign(0.5 * cl['width'], d[j]); return (pt, P[j]) if raw else pt

def toe_point(cl):
    """the toe joint: half a limb width back from the tip of the foot, on the centreline. The extreme tip sits on
    the sole line, below the ankle's height, so ankle -> tip points about 25 degrees down on a flat foot."""
    return at_arc(cl, cl['L'] - 0.5 * cl['width'])

def heel_ankle(cl, knee, toe, ank, d0, d1, others=None):
    """the ankle from the heel corner (fold_apex), or None when no heel shows. A real heel lies behind the ankle,
    farther from the toe than the centreline's own ankle is, and its corner borders the background. A far foot
    whose heel is hidden behind the near foot offers its sole, or the edge where the near leg cuts it, instead:
    `others` (every other class) touching the corner means it is an occlusion edge, not a heel."""
    r = fold_apex(cl, knee, toe, d0, d1, raw=True)
    if r is None: return None
    h, px = r
    if np.hypot(*(h - toe)) < 0.95 * np.hypot(*(ank - toe)) or np.hypot(*(h - ank)) > 0.6 * max(1.0, cl['L'] - d0): return None
    if others is not None:
        x, y = int(px[0]), int(px[1])
        if others[max(0, y - 2):y + 3, max(0, x - 2):x + 3].any(): return None
    return h

def back_to_dist(cl, from_d, P, r, with_arc=False):
    """walking the centreline back toward the root from arc from_d: the first point at straight distance r from P
    (None if the centreline ends first). Bones are straight; arc length along a centreline that cuts corners is not."""
    arc, C = cl['arc'], cl['C']; i = int(np.searchsorted(arc, from_d))
    for j in range(min(i, len(C) - 1), -1, -1):
        if np.hypot(*(C[j] - P)) >= r: return (C[j], float(arc[j])) if with_arc else C[j]
    return None

def pca_ends(pts):
    c = pts.mean(0); _, _, vt = np.linalg.svd(pts - c, full_matrices=False); ax = vt[0]
    t = (pts - c) @ ax; return c + ax * np.percentile(t, 3), c + ax * np.percentile(t, 97)

def dilate_mask(m, r):
    return np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * r + 1))) > 127

def circle_mid(R, E, l1, l2, side):
    """middle joint from two lengths; side = +1 / -1 picks which side of R->E it sits on"""
    R, E = np.asarray(R, float), np.asarray(E, float); d = float(np.hypot(*(E - R)))
    if d < 1e-6: return R.copy()
    d2 = min(d, l1 + l2 - 1e-6); a = (l1 * l1 - l2 * l2 + d2 * d2) / (2 * d2); h = math.sqrt(max(0.0, l1 * l1 - a * a))
    u = (E - R) / d; n = np.array([-u[1], u[0]]); return R + u * a + n * h * side

BONE_DEFS = {'thigh_n': ('hip_n', 'knee_n'), 'shin_n': ('knee_n', 'ankle_n'), 'foot_n': ('ankle_n', 'toe_n'), 'thigh_f': ('hip_f', 'knee_f'), 'shin_f': ('knee_f', 'ankle_f'), 'foot_f': ('ankle_f', 'toe_f'),
             'upper_n': ('shoulder_n', 'elbow_n'), 'fore_n': ('elbow_n', 'hand_n'), 'upper_f': ('shoulder_f', 'elbow_f'), 'fore_f': ('elbow_f', 'hand_f'), 'spine': ('hip', 'neck')}
# rig joints whose rotation depends on each bone (a bad bone poisons its own joint and the joint above it)
BONE_JOINTS = {'thigh_n': ['hip_n', 'knee_n'], 'shin_n': ['hip_n', 'knee_n', 'ankle_n'], 'foot_n': ['ankle_n'], 'thigh_f': ['hip_f', 'knee_f'], 'shin_f': ['hip_f', 'knee_f', 'ankle_f'], 'foot_f': ['ankle_f'],
               'upper_n': ['shoulder_n', 'elbow_n'], 'fore_n': ['shoulder_n', 'elbow_n'], 'upper_f': ['shoulder_f', 'elbow_f'], 'fore_f': ['shoulder_f', 'elbow_f'], 'spine': ['spine']}

def bone_len(kp, b):
    p, c = BONE_DEFS[b]
    return math.hypot(kp[c][0] - kp[p][0], kp[c][1] - kp[p][1]) if p in kp and c in kp else None

def knee_bend(kp, side):
    h, k, an = 'hip_' + side, 'knee_' + side, 'ankle_' + side
    if not all(x in kp for x in (h, k, an)): return None
    t1 = math.atan2(kp[k][1] - kp[h][1], kp[k][0] - kp[h][0]); t2 = math.atan2(kp[an][1] - kp[k][1], kp[an][0] - kp[k][0])
    return wrap(math.degrees(t2 - t1))

def pose_shape(a):
    track = json.load(open(os.path.join(a.masks_dir, 'track.json'))); k = track['k']
    ld = lambda n, i: (np.asarray(Image.open(p)) > 127) if os.path.exists(p := os.path.join(a.masks_dir, f'c_{n}_{i:04d}.png')) else None
    # ---- pass 1: per frame, the body anchors and the four limb centrelines (work px)
    M = {}
    for rec in track['frames']:
        i = rec['i']; head, torso = ld('head', i), ld('torso', i)
        if head is None or 'bbox' not in rec or not head.any(): M[i] = None; continue
        hy, hx = np.nonzero(head); headc = np.array([hx.mean(), hy.mean()]); m = {'head': headc, 'head_area': len(hx), 'head_top': int(hy.min()), 'ground': rec['lowest_row'] + 1}
        ty, tx = np.nonzero(torso) if torso is not None else ((), ())
        if len(tx) >= 8:
            tc = np.array([tx.mean(), ty.mean()]); touch = dilate_mask(head, 3) & torso
            if touch.any(): ny, nx = np.nonzero(touch); neck = np.array([nx.mean(), ny.mean()])
            else: j = int(np.argmin(np.hypot(tx - headc[0], ty - headc[1]))); neck = np.array([tx[j], ty[j]], float)
            e1, e2 = pca_ends(np.stack([tx, ty], 1).astype(float)); bot = e2 if np.hypot(*(e1 - neck)) < np.hypot(*(e2 - neck)) else e1
            m.update(torso_c=tc, neck=neck, torso_bot=bot)
        else: m.update(torso_c=headc, neck=headc, torso_bot=headc, no_torso=True)
        cls_masks = {n: ld(n, i) for n in LIMBS + ['torso', 'head']}; m['others'] = {}
        for limb, anchor in (('near_leg', m['torso_c']), ('far_leg', m['torso_c']), ('near_arm', m['neck']), ('far_arm', m['neck'])):
            lm = cls_masks[limb]; m[limb] = centreline(lm, anchor) if lm is not None and lm.any() else None
            oth = np.zeros(head.shape, bool)
            for n, om in cls_masks.items():
                if n != limb and om is not None: oth |= om
            m['others'][limb] = oth
        M[i] = m
    ok = [m for m in M.values() if m]
    if not ok: sys.exit('pose: no frame has a head class; was segment run with --classes?')
    # ---- pass 2: calibrate on the clip. scale per frame from head size; limb lengths from the near limbs
    hmed = float(np.median([m['head_area'] for m in ok]))
    for m in ok: m['s'] = math.sqrt(m['head_area'] / hmed)
    def ref_len(limb):
        v = [m[limb]['L'] / m['s'] for m in ok if m[limb]]
        return float(np.percentile(v, 75)) if len(v) >= 1 else None
    leg_ref, arm_ref = ref_len('near_leg'), ref_len('near_arm')
    P = PROFILE; kf0 = P['thigh'] / (P['thigh'] + P['shin'] + P['foot']); af0 = (P['thigh'] + P['shin']) / (P['thigh'] + P['shin'] + P['foot']); ef0 = P['upper_arm'] / (P['upper_arm'] + P['forearm'])
    def calib(limb, ref, lo, hi, d0f=0.0, d1f=1.0, default=0.5):
        fr = []
        for m in ok:
            cl = m[limb]
            if not cl or ref is None or cl['L'] / m['s'] < 0.9 * ref: continue
            d, _ = find_bend(cl, d0f * cl['L'], d1f * cl['L'], lo * cl['L'], hi * cl['L'])
            if d is not None: fr.append(d / cl['L'])
        return (float(np.median(fr)), len(fr)) if len(fr) >= max(4, len(ok) // 12) else (default, len(fr))
    af, af_n = calib('near_leg', leg_ref, 0.7, 0.95, kf0, 1.0, af0)
    if not 0.7 <= af <= 0.95: af = af0
    # no clearly bent knee in the clip (a standing clip): thigh = shin, measured from the hip joint, which sits about
    # half a limb width below the top of the leg mask
    kf, kf_n = calib('near_leg', leg_ref, 0.25, 0.6, 0.0, af, (0.06 + af) / 2)
    ef, ef_n = calib('near_arm', arm_ref, 0.3, 0.7, 0.0, 1.0, ef0)
    # ---- pass 3: joints
    frames = []; pole_prev = None
    for rec in track['frames']:
        i = rec['i']; m = M[i]
        if not m: frames.append({'i': i, 'kp': {}, 'flags': ['no-head']}); continue
        kp, conf, flags = {}, {}, []; s = m['s']
        def put(n, v, c=1.0): kp[n] = np.asarray(v, float); conf[n] = c
        put('head', m['head']); put('neck', m['neck'], 0.5 if m.get('no_torso') else 1.0)
        if m.get('no_torso'): flags.append('no-torso')
        # legs
        legE = leg_ref * s if leg_ref else None; legacy = a.legacy_partial
        nl = m['near_leg']; near_whole = bool(nl and legE and nl['L'] >= 0.75 * legE)
        hip = at_arc(nl, min(0.5 * nl['width'], 0.12 * nl['L'])) if near_whole else m['torso_bot']
        if not near_whole: flags.append('hip-from-torso')
        put('hip', hip, 1.0 if 'hip-from-torso' not in flags else 0.6)
        for side, limb in (('n', 'near_leg'), ('f', 'far_leg')):
            cl = m[limb]
            if not cl or not legE: flags.append(f'leg-{side}-hidden'); continue
            # the far leg is as long as the near leg of the SAME frame when that one is whole (generated figures stretch
            # their limbs in a lunge, which a head-size scale cannot see); otherwise the clip's calibrated length
            L = cl['L']; E = nl['L'] if side == 'f' and near_whole else legE
            foot, shin, thigh = (1 - af) * E, (af - kf) * E, kf * E
            partial_ok = L - foot - shin >= -0.15 * shin
            if legacy or L >= (0.93 if side == 'f' else 0.75) * E:      # whole leg in view: read it from its own root
                root_d = min(0.5 * cl['width'], 0.12 * L); ank_d = af * L
                root, ank = at_arc(cl, root_d), at_arc(cl, ank_d)
                knee = fold_apex(cl, root, ank, (kf - 0.2) * L, (kf + 0.2) * L)
                if knee is None:
                    d, _ = find_bend(cl, root_d, ank_d, (kf - 0.15) * L, (kf + 0.15) * L); knee = at_arc(cl, d if d is not None else kf * L)
                # the ankle is a corner the centreline cuts: where the heel shows, take it from the heel instead
                toe = toe_point(cl); heel = heel_ankle(cl, knee, cl['C'][-1], ank, ank_d - 0.6 * (L - ank_d), L, m['others'][limb])
                put('hip_' + side, root); put('knee_' + side, knee); put('ankle_' + side, heel if heel is not None else ank); put('toe_' + side, toe)
            elif not partial_ok:       # less than a shin and a foot shows: nothing that can be measured, so no joint
                flags.append(f'leg-{side}-occluded')
            else:                      # the root is hidden (a far leg behind the near one, or under a belly): read from the
                                       # tip back with the calibrated lengths; the thigh runs from the shared hip
                flags.append(f'leg-{side}-partial'); ank_d = L - foot; kd = max(0.0, L - foot - shin); tip = cl['C'][-1]
                d, _ = find_bend(cl, max(0.0, kd - 0.5 * shin), ank_d, kd - 0.15 * E, kd + 0.15 * E) if kd >= 0.5 * shin else (None, 0)   # a corner needs thigh on both sides: with less showing, a slight curve of the shin would pass for the knee
                toe = toe_point(cl); ank = at_arc(cl, ank_d); knee = at_arc(cl, d if d is not None else kd)
                # the ankle, best evidence first: the heel corner where it shows; else, for a far foot standing on the
                # same ground as a whole near foot, the near foot's own tip-to-ankle vector (feet flat on one floor are
                # parallel); else the calibrated arc back from the tip, which reads high because the centreline cuts the corner
                shin_b = None; heel = heel_ankle(cl, knee, tip, ank, ank_d - 0.6 * foot, L, m['others'][limb])
                if side == 'f' and near_whole and 'ankle_n' in kp and 'knee_n' in kp:
                    shin_b = float(np.hypot(*(kp['knee_n'] - kp['ankle_n']))); ntip = nl['C'][-1]
                    if heel is None and abs(tip[1] - ntip[1]) <= 0.25 * foot and m['ground'] - max(tip[1], ntip[1]) <= 0.5 * foot:
                        heel = tip + (kp['ankle_n'] - ntip)
                if heel is not None: ank = heel
                if d is None and (heel is not None or shin_b):
                    j0 = int(np.argmin(np.hypot(*(cl['C'] - ank).T)))          # start the walk where the centreline passes the ankle
                    k2 = back_to_dist(cl, float(cl['arc'][j0]), ank, shin_b or shin); knee = k2 if k2 is not None else cl['C'][0]
                put('toe_' + side, toe); put('ankle_' + side, ank, 0.8); put('knee_' + side, knee, 0.8); put('hip_' + side, hip, 0.8)
        # arms
        armE = arm_ref * s if arm_ref else None; na = m['near_arm']; arm_whole = bool(na and armE and na['L'] >= 0.75 * armE)
        sh = at_arc(na, min(0.5 * na['width'], 0.12 * na['L'])) if arm_whole else m['neck'] + (hip - m['neck']) * 0.12
        for side, limb in (('n', 'near_arm'), ('f', 'far_arm')):
            cl = m[limb]
            if not cl or not armE: flags.append(f'arm-{side}-hidden'); continue
            L = cl['L']; armE_f = na['L'] if side == 'f' and arm_whole else armE
            if legacy or L >= 0.75 * armE_f:
                root_d = min(0.5 * cl['width'], 0.12 * L)
                root = at_arc(cl, root_d); elbow = fold_apex(cl, root, cl['C'][-1], (ef - 0.25) * L, (ef + 0.25) * L)
                if elbow is None:
                    d, _ = find_bend(cl, root_d, L, (ef - 0.2) * L, (ef + 0.2) * L); elbow = at_arc(cl, d if d is not None else ef * L)
                put('shoulder_' + side, root); put('elbow_' + side, elbow); put('hand_' + side, cl['C'][-1])
            elif L < 0.3 * armE_f: flags.append(f'arm-{side}-occluded')
            elif np.hypot(*(cl['C'][0] - m['neck'])) <= 0.35 * armE_f:    # the shoulder end shows, the hand does not
                flags.append(f'hand-{side}-hidden'); put('shoulder_' + side, cl['C'][0], 0.8)
                if L >= 0.9 * ef * armE_f:
                    d, _ = find_bend(cl, 0.0, L, (ef - 0.2) * armE_f, (ef + 0.2) * armE_f); put('elbow_' + side, at_arc(cl, d if d is not None else ef * armE_f), 0.8)
            else:                                                          # the hand end shows
                flags.append(f'arm-{side}-partial'); put('hand_' + side, cl['C'][-1])
                if L >= 0.9 * (1 - ef) * armE_f:
                    ed = max(0.0, L - (1 - ef) * armE_f); d, _ = find_bend(cl, 0.0, L, ed - 0.2 * armE_f, ed + 0.2 * armE_f)
                    put('elbow_' + side, at_arc(cl, d if d is not None else ed), 0.8); put('shoulder_' + side, sh, 0.8)
        # extras: the preta's neck chain, the hero's pole
        nm = ld('neck', i)
        if nm is not None and nm.any():
            ncl = centreline(nm, m['torso_c'])
            if ncl:
                for q, t in enumerate(np.linspace(0, 1, 5)): put(f'nk{q}', at_arc(ncl, t * ncl['L']))
                put('neck', kp['nk0'])
                if ncl['L'] < 0.5 * math.sqrt(m['head_area']): flags.append('neck-short')   # a stub: only the head angle is signal
            else: flags.append('neck-hidden')
        pm = ld('pole', i)
        if pm is not None and pm.sum() >= 8:
            py, px_ = np.nonzero(pm); e1, e2 = pca_ends(np.stack([px_, py], 1).astype(float))
            # end identity is carried from frame to frame (named top / bottom as they stood in the first frame that showed
            # the pole). Sorting by height every frame swaps the ends when the pole swings through level: a 180 degree
            # flip of the weapon with no pixel change (atk3 critique).
            # Identity goes by direction, not position: a thrust slides the pole more than half its length in one frame.
            if pole_prev is None or a.legacy_partial: top, bot = (e1, e2) if e1[1] < e2[1] else (e2, e1)
            else: top, bot = (e1, e2) if float((e1 - e2) @ (pole_prev[0] - pole_prev[1])) >= 0 else (e2, e1)
            pole_prev = (top, bot); put('pole_top', top); put('pole_bot', bot)
        elif pm is not None: flags.append('pole-hidden')
        if abs(s - 1) > 0.13: flags.append('scale-drift')
        if kp['head'][1] > kp['hip'][1]: flags.append('head-below-hip')
        frames.append({'i': i, 'kp': {n: [round(float(v[0]) * k, 2), round(float(v[1]) * k, 2), conf[n]] for n, v in kp.items()}, 'flags': flags, 'scale': round(s, 4), 'ground': m['ground'] * k, 'head_top': m['head_top'] * k,
                       'limb_px': {l: round(m[l]['L'] * k, 1) for l in LIMBS if m[l]}})
    # ---- bone sanity over the clip (lengths normalised by the per-frame scale)
    med = {}
    for b in BONE_DEFS:
        v = [bone_len(f['kp'], b) / f['scale'] for f in frames if f['kp'] and bone_len(f['kp'], b) is not None and min(f['kp'][BONE_DEFS[b][0]][2], f['kp'][BONE_DEFS[b][1]][2]) >= 1]
        if len(v) >= 3: med[b] = float(np.median(v))
    bends = [knee_bend(f['kp'], 'n') for f in frames if f['kp']]; bends = [b for b in bends if b is not None and abs(b) > 20]
    fwd = 1.0 if not bends or np.median(bends) >= 0 else -1.0
    for f in frames:
        if not f['kp']: continue
        bad = set()
        for b, mlen in med.items():
            L = bone_len(f['kp'], b)
            if L is None or min(kconf(f['kp'][BONE_DEFS[b][0]]), kconf(f['kp'][BONE_DEFS[b][1]])) < 1: continue   # only bones measured end to end
            r = L / f['scale'] / max(mlen, 1e-6)
            if r < 0.4: f['flags'].append(f'degenerate:{b}'); bad.update(BONE_JOINTS[b])
            elif r > 1.7: f['flags'].append(f'stretched:{b}'); bad.update(BONE_JOINTS[b])
        for side in 'nf':
            kb = knee_bend(f['kp'], side)
            # a thigh drawn from the shared hip to a knee read from the tip wobbles on a straight leg: ask for more there
            lim = -25 if kb is not None and kconf(f['kp']['hip_' + side]) >= 1 else -50
            if kb is not None and kb * fwd < lim: f['flags'].append(f'reversed:knee_{side}'); bad.update(['hip_' + side, 'knee_' + side])
        if bad: f['bad'] = sorted(bad)
    H = float(np.percentile([f['ground'] - f['head_top'] for f in frames if f['kp']], 95))
    joints = sorted({n for f in frames for n in f['kp']})
    sc = [f['scale'] for f in frames if f['kp']]
    out_json(a.out, {'source': 'mannequin', 'method': 'shape', 'masks': a.masks_dir, 'profile': PROFILE, 'figure_height_px': round(H, 1),
                     'calibration': {'leg_px': round((leg_ref or 0) * k, 1), 'arm_px': round((arm_ref or 0) * k, 1), 'knee_frac': round(kf, 3), 'ankle_frac': round(af, 3), 'elbow_frac': round(ef, 3),
                                     'bent_frames': {'knee': kf_n, 'ankle': af_n, 'elbow': ef_n}, 'leg_width_px': round(float(np.median([m['near_leg']['width'] for m in ok if m['near_leg']] or [0])) * k, 1), 'bone_median_px': {b: round(v, 1) for b, v in med.items()}, 'knee_forward_sign': fwd},
                     'scale_drift': {'min': round(min(sc), 3), 'max': round(max(sc), 3)}, 'ground_px': float(np.percentile([f['ground'] for f in frames if f['kp']], 90)),
                     'joints': joints, 'frames': frames})
    nflag = sum(1 for f in frames if f['flags']); nbad = sum(1 for f in frames if f.get('bad'))
    print(f'{len(frames)} frames, {len(joints)} joints -> {a.out}; {nflag} frames flagged, {nbad} with untrusted bones; leg {leg_ref * k if leg_ref else 0:.0f} px, knee at {kf:.2f}, ankle at {af:.2f}, elbow at {ef:.2f}; scale {min(sc):.2f}..{max(sc):.2f}')

def cmd_pose(a):
    if a.source != 'mannequin': sys.exit('only --from mannequin is implemented (dwpose and annot routes: see animation-motion.md §4.5)')
    (pose_profile if a.method == 'profile' else pose_shape)(a)

# ---- qa / truth ---------------------------------------------------------------------------------------

def qa_report(kpj, lo=None, hi=None):
    frames = [f for f in kpj['frames'] if f['kp'] and (lo is None or lo <= f['i'] < hi)]
    sc = lambda f: f.get('scale', 1.0); out = {'frames': len(frames), 'bones': {}}
    for b in BONE_DEFS:
        # only bones whose two ends were measured from the limb's own root (confidence 1): a thigh drawn from a shared
        # hip to a knee read from the tip is not a bone length
        v = [(f['i'], bone_len(f['kp'], b) / sc(f)) for f in frames if bone_len(f['kp'], b) is not None and min(kconf(f['kp'][BONE_DEFS[b][0]]), kconf(f['kp'][BONE_DEFS[b][1]])) >= 1]
        if not v: continue
        L = np.array([x for _, x in v]); m = float(np.median(L))
        out['bones'][b] = {'median_px': round(m, 1), 'off20': round(float(np.mean(np.abs(L - m) > 0.2 * m)), 3), 'n': len(v), 'degenerate_frames': [i for i, x in v if x < 0.4 * m][:40]}
    B = out['bones']; ratio = lambda p, q: round(B[p]['median_px'] / B[q]['median_px'], 3) if p in B and q in B and B[q]['median_px'] else None
    out['ratios'] = {'thigh_f/thigh_n': ratio('thigh_f', 'thigh_n'), 'shin_f/shin_n': ratio('shin_f', 'shin_n'), 'thigh_n/shin_n': ratio('thigh_n', 'shin_n'), 'thigh_f/shin_f': ratio('thigh_f', 'shin_f'), 'upper_f/upper_n': ratio('upper_f', 'upper_n'), 'fore_f/fore_n': ratio('fore_f', 'fore_n')}
    fwd = kpj.get('calibration', {}).get('knee_forward_sign', 1.0)
    out['reversed_knees'] = [[f['i'], s_, round(kb)] for f in frames for s_ in 'nf' if (kb := knee_bend(f['kp'], s_)) is not None and kb * fwd < -25][:60]
    scales = [sc(f) for f in frames]; out['scale'] = {'min': round(min(scales), 3), 'max': round(max(scales), 3), 'drift_frames': [f['i'] for f in frames if abs(sc(f) - 1) > 0.13][:60]} if frames else {}
    out['missing'] = {j: sum(1 for f in frames if j not in f['kp']) for j in ('knee_n', 'knee_f', 'ankle_f', 'elbow_n', 'elbow_f', 'hand_f')}
    out['low_conf'] = {j: sum(1 for f in frames if j in f['kp'] and f['kp'][j][2] < 0.75) for j in ('hip_f', 'knee_f', 'ankle_f', 'elbow_f')}
    # foot slide: a toe that stays on the ground row should not move in x. Runs of grounded frames per foot.
    H = kpj.get('figure_height_px') or 1.0; slide = {}
    for side in 'nf':
        runs, cur = [], []
        for f in frames:
            t = f['kp'].get('toe_' + side) or f['kp'].get('ankle_' + side); g = f.get('ground')
            if t and g is not None and g - t[1] <= 0.04 * H: cur.append((f['i'], t[0]))
            else:
                if len(cur) >= 3: runs.append(cur)
                cur = []
        if len(cur) >= 3: runs.append(cur)
        slide[side] = [{'from': r[0][0], 'to': r[-1][0], 'x_range_px': round(max(x for _, x in r) - min(x for _, x in r), 1), 'pct_of_height': round(100 * (max(x for _, x in r) - min(x for _, x in r)) / H, 1)} for r in runs][:20]
    out['foot_slide'] = slide
    out['flag_counts'] = {}
    for f in frames:
        for fl in f['flags']: out['flag_counts'][fl] = out['flag_counts'].get(fl, 0) + 1
    return out

def cmd_qa(a):
    kpj = json.load(open(a.keypoints)); lo, hi = (int(x) for x in a.window.split(',')) if a.window else (None, None)
    res = qa_report(kpj, lo, hi); print(json.dumps(res, indent=1))
    if a.out: out_json(a.out, res)

def truth_error(kpj, truth, H, min_conf=0.0):
    t = {f['i']: f['kp'] for f in truth['frames']}; by = {}
    skip = ('hip', 'neck', 'head', 'hip_n', 'hip_f', 'shoulder_n', 'shoulder_f')
    for f in kpj['frames']:
        for n, v in f['kp'].items():
            if n in t.get(f['i'], {}) and n not in skip and (len(v) < 3 or v[2] >= min_conf):
                by.setdefault(n, []).append(math.hypot(v[0] - t[f['i']][n][0], v[1] - t[f['i']][n][1]))
    allv = [x for v in by.values() for x in v]
    if not allv: return {'median_err_pct_of_H': None, 'p90_err_pct_of_H': None, 'per_joint_median_pct': {}, 'n': 0}
    return {'median_err_pct_of_H': round(float(np.median(allv)) / H * 100, 2), 'p90_err_pct_of_H': round(float(np.percentile(allv, 90)) / H * 100, 2),
            'per_joint_median_pct': {n: round(float(np.median(v)) / H * 100, 1) for n, v in sorted(by.items())}, 'n': len(allv)}

def cmd_truth(a):
    kpj = json.load(open(a.keypoints)); truth = json.load(open(a.truth))
    H = a.height or truth.get('figure_height_px') or kpj.get('figure_height_px')
    if not H: sys.exit('truth: give --height (figure height in px)')
    print(json.dumps(truth_error(kpj, truth, float(H), a.min_conf)))

# ---- retarget ------------------------------------------------------------------------------------

BONES = {  # rig joint whose WORLD angle is measured: (from keypoint, to keypoint)
    'spine': ('hip', 'neck'), 'neck': ('neck', 'head'), 'shoulder_n': ('shoulder_n', 'elbow_n'), 'elbow_n': ('elbow_n', 'hand_n'),
    'shoulder_f': ('shoulder_f', 'elbow_f'), 'elbow_f': ('elbow_f', 'hand_f'),
    'hip_n': ('hip_n', 'knee_n'), 'knee_n': ('knee_n', 'ankle_n'), 'ankle_n': ('ankle_n', 'toe_n'),
    'hip_f': ('hip_f', 'knee_f'), 'knee_f': ('knee_f', 'ankle_f'), 'ankle_f': ('ankle_f', 'toe_f'),
}
# a joint's local rotation needs its parent's measured angle: once a link is missing, the links below it go too
CHAINS = [['hip_n', 'knee_n', 'ankle_n'], ['hip_f', 'knee_f', 'ankle_f'], ['shoulder_n', 'elbow_n'], ['shoulder_f', 'elbow_f'], ['spine', 'neck']]
MIRROR = {'hip_f': 'hip_n', 'knee_f': 'knee_n', 'ankle_f': 'ankle_n', 'shoulder_f': 'shoulder_n', 'elbow_f': 'elbow_n'}
CONTACT_JOINTS = ['toe_n', 'toe_f', 'ankle_n', 'ankle_f', 'knee_n', 'knee_f', 'hand_n', 'hand_f']
CLEARANCE = {'toe': 0.5, 'ankle': 1.5, 'knee': 1.5, 'hand': 1.0}   # rig px between a contact joint and the ground line

def wrap(a): return (a + 180) % 360 - 180

def kconf(v): return v[2] if len(v) > 2 else 1.0

def world_angles(kp, min_conf=0.0, bad=()):
    """measured world angle per rig joint. Joints under min_conf, joints listed in bad, and every joint
    below a missing link of its limb are left out (never guessed)."""
    w = {}
    for j, (p, c) in BONES.items():
        if j in bad or p not in kp or c not in kp or min(kconf(kp[p]), kconf(kp[c])) < min_conf: continue
        w[j] = math.degrees(math.atan2(kp[c][1] - kp[p][1], kp[c][0] - kp[p][0]))
    for ch in CHAINS:
        for q, j in enumerate(ch):
            if j not in w:
                for below in ch[q + 1:]: w.pop(below, None)
                break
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

def fk_rig(rig, pose):
    pos, W = {}, {}
    for j in rig['joints']:
        n = j['name']; r = pose.get('rot', {}).get(n, 0.0)
        if not j['parent']: pos[n] = list(pose.get('root', [0, 0])); W[n] = j['rest'] + r; continue
        p = j['parent']; a = math.radians(W[p]); ox, oy = j['off']
        pos[n] = [pos[p][0] + ox * math.cos(a) - oy * math.sin(a), pos[p][1] + ox * math.sin(a) + oy * math.cos(a)]
        W[n] = W[p] + j['rest'] + r
    return pos

def frame_trouble(f):
    return len(f.get('bad', [])) * 2 + sum(1 for fl in f['flags'] if fl.endswith(('-hidden', '-occluded', '-inferred', '-partial')))

def cmd_retarget(a):
    kpj = json.load(open(a.keypoints)); rig = json.load(open(a.rig)); rig_names = {j['name'] for j in rig['joints']}
    allf = [f for f in kpj['frames'] if f['kp']]; byi = {f['i']: f for f in allf}
    frames = allf
    if a.window:
        lo, hi = (int(x) for x in a.window.split(',')); frames = [f for f in frames if lo <= f['i'] < hi]
    ank_low = lambda f: max(f['kp'].get('ankle_n', [0, 0])[1], f['kp'].get('ankle_f', [0, 0])[1])
    # ground and scale: from explicit standing frames (--stand, for one-shot clips where most frames kneel or fly),
    # else the lowest contact row pose recorded (clip-wide), else the R3 median-lowest-ankle of the window
    stand = [byi[i] for i in range(*(lambda v: (v[0], v[1] + 1))([int(x) for x in a.stand.split(',')])) if i in byi] if a.stand else None
    base = stand or frames
    if stand: ground = float(np.median([f.get('ground', ank_low(f)) for f in stand]))
    elif 'ground_px' in kpj: ground = float(kpj['ground_px'])
    else: ground = float(np.median([ank_low(f) for f in frames]))
    heights = [ground - f['kp']['head'][1] for f in base if 'head' in f['kp']]
    scale = (rig['H'] * 0.89) / float(np.median(heights)) if heights else 1.0   # head centre sits at ~0.89 H
    pivot_x = float(np.median([np.mean([f['kp'][j][0] for j in ('ankle_n', 'ankle_f') if j in f['kp']] or [f['kp']['hip'][0]]) for f in stand])) if stand else None
    Hpx = kpj.get('figure_height_px') or (float(np.median(heights)) / 0.89 if heights else 1.0); tol = 0.04 * Hpx
    legw = kpj.get('calibration', {}).get('leg_width_px') or 0.08 * Hpx
    # bone-length sanity: flag frames whose bone differs > 20% from its median (lengths taken out of the per-frame scale)
    blen = lambda f, p, c: math.hypot(f['kp'][c][0] - f['kp'][p][0], f['kp'][c][1] - f['kp'][p][1]) / f.get('scale', 1.0)
    lens = {j: [blen(f, p, c) for f in frames if p in f['kp'] and c in f['kp']] for j, (p, c) in BONES.items()}
    med = {j: float(np.median(v)) for j, v in lens.items() if v}
    flagged = []
    for f in frames:
        for j, (p, c) in BONES.items():
            if j in med and p in f['kp'] and c in f['kp']:
                L = blen(f, p, c)
                if abs(L - med[j]) > 0.2 * med[j] and med[j] > 2: flagged.append({'i': f['i'], 'bone': j, 'len': round(L, 1), 'median': round(med[j], 1)})
    # keys: explicit source frames, or evenly spaced through the window
    n = len(frames)
    if a.frames:
        want = [int(x) for x in a.frames.split(',')]; missing_src = [i for i in want if i not in byi]
        if missing_src: sys.exit(f'retarget: no keypoints for source frame(s) {missing_src}')
        keyf = [byi[i] for i in want]; K = len(keyf)
    else:
        K = min(a.keys, n)
        picks = [round(q * n / K) for q in range(K)] if a.cycle else [round(q * (n - 1) / max(1, K - 1)) for q in range(K)]
        keyf = [frames[idx % n] for idx in picks]
    moved = {}
    if a.prefer_clean:
        for q, f in enumerate(keyf):
            best = f
            for d in range(1, a.prefer_clean + 1):
                for cand in (byi.get(f['i'] - d), byi.get(f['i'] + d)):
                    if cand and frame_trouble(cand) < frame_trouble(best): best = cand
            if best is not f: moved[f'k{q}'] = {'from': f['i'], 'to': best['i']}; keyf[q] = best
    # retime: cumulative rounding so the total is exact
    if a.key_ticks:
        kt = [int(x) for x in a.key_ticks.split(',')]
        if len(kt) != K: sys.exit(f'retarget: --key-ticks has {len(kt)} entries for {K} keys')
        total = sum(kt); bounds = [sum(kt[:q]) for q in range(K + 1)]
    else:
        total = a.ticks or round(n * 60 / a.fps * a.tempo); bounds = [round(total * q / K) for q in range(K + 1)]
    drops = {}
    for part in (a.drop or '').split(';'):
        if ':' in part: kname, js = part.split(':'); drops[kname.strip()] = [j.strip() for j in js.split(',')]
    poses, fr, errs, hand_key, filled, held, key_info = {}, [], [], {}, {}, {}, {}
    truth = json.load(open(a.truth)) if a.truth else None
    tframes = {t['i']: t for t in truth['frames']} if truth else {}
    measurable = [j for j in BONES if j in rig_names]
    for q, f in enumerate(keyf):
        name = f'k{q}'; kp = f['kp']
        world = world_angles(kp, a.min_conf, set(f.get('bad', [])) | set(drops.get(name, [])))
        world = {j: v for j, v in world.items() if j in rig_names}
        rot, W = to_local(rig, world)
        miss = [j for j in measurable if j not in world and (j not in ('ankle_n', 'ankle_f', 'neck') or kpj.get('method') == 'shape')]
        if a.fill == 'mirror':
            for far, near in MIRROR.items():
                if far in miss and near in rot: rot[far] = rot[near]; filled.setdefault(name, []).append(far)
            miss = [j for j in miss if j not in filled.get(name, [])]
        elif a.fill == 'hold' and q:
            # the engine reads a missing rotation as rest, so a limb that drops out for one key pops to hanging and back
            # (hurt critique). Hold the previous key's value instead, and say so.
            prev = poses[f'k{q - 1}']['rot']
            for j in miss:
                if j in prev: rot[j] = prev[j]; held.setdefault(name, []).append(j)
            miss = [j for j in miss if j not in held.get(name, [])]
        if miss: hand_key[name] = miss
        # contact: the lowest joint on the ground row, if any (a kneel rests on a knee, not an ankle)
        # joints are limb centres: a knee or an ankle on the floor sits about half a limb width above the ground row.
        # The most proximal grounded leg joint carries the body (a kneel rests on the knee though the toes touch too).
        # (A knee is a wide joint and generated kneels are rarely level, so it gets most of a limb width of slack.)
        # The clip's ground row only says whether the figure is down at all; which joint touches is read against this
        # frame's own lowest row and scale (the kneel of a generated clip is often drawn larger and lower than its stand).
        fs = f.get('scale', 1.0); floor = f.get('ground', ground); down = ground - floor <= tol + 0.6 * legw
        on = [j for j in CONTACT_JOINTS if down and j in kp and kconf(kp[j]) >= a.min_conf and floor - kp[j][1] <= (tol + (0 if j.startswith('toe') else 0.9 * legw if j.startswith('knee') else 0.6 * legw)) * max(1.0, fs)]
        contact = next((j for pre in ('knee', 'ankle', 'toe', 'hand') for j in on if j.startswith(pre)), None)
        hip = kp.get('hip', [0, ground]); root = [round((hip[0] - pivot_x) * scale, 2) if pivot_x is not None else 0, round((hip[1] - ground) * scale, 2)]
        pose = {'root': root, 'rot': {j: v for j, v in rot.items() if abs(v) > 1e-9}}
        if a.root == 'fk' and contact:
            # the video's limb ratios are not the rig's: put the RIG's contact joint on the ground instead of trusting the video hip height
            rj = contact if contact in rig_names else contact.replace('toe', 'ankle')
            y = fk_rig(rig, {'root': [0, 0], 'rot': pose['rot']})[rj][1]; pose['root'][1] = round(-CLEARANCE[rj.split('_')[0]] - y, 2)
        poses[name] = pose
        fr.append({'pose': name, 'ticks': bounds[q + 1] - bounds[q], 'ease': 'step'})
        key_info[name] = {'frame': f['i'], 'contact': contact, 'flags': f['flags'], 'video_hip_height': round((ground - hip[1]) * scale, 2), 'scale': f.get('scale', 1.0)}
        if truth and f['i'] in tframes:
            tw = tframes[f['i']]['world']
            for j, v in world.items():
                if j in tw: errs.append((j, abs(wrap(v - tw[j]))))
    contacts = []
    if a.events == 'contacts':
        t = 0
        for q, f in enumerate(keyf):
            for side in ('n', 'f'):
                an = f['kp'].get('toe_' + side) or f['kp'].get('ankle_' + side)
                if an and abs(an[1] - ground) <= 2 / max(scale, 1e-6) * 1.0 + 2:
                    pv = keyf[q - 1]['kp'] if q else None; prev = (pv.get('toe_' + side) or pv.get('ankle_' + side)) if pv else None
                    if not prev or abs(prev[1] - ground) > 2: contacts.append({'tick': t, 'type': 'footstep', 'foot': side})
            t += fr[q]['ticks']
    clip = {'id': a.clip_id, 'rig': rig['id'], 'loop': bool(a.cycle), 'poses': poses, 'frames': fr, 'events': contacts,
            'source': {'keypoints': a.keypoints, 'keypoints_sha256': sha256(a.keypoints), 'frames': [f['i'] for f in keyf], 'cleaned': False,
                       'hand_key': hand_key, **({'filled_from_near': filled} if filled else {}), **({'held_from_previous_key': held} if held else {})}}
    out_json(a.out, clip)
    report = {'keys': K, 'ticks': total, 'ground': ground, 'scale': round(scale, 4), 'bone_flags': flagged[:20], 'n_bone_flags': len(flagged),
              'hand_key': hand_key, 'keys_info': key_info}
    if filled: report['filled_from_near'] = filled
    if held: report['held_from_previous_key'] = held
    if moved: report['moved_to_cleaner_frame'] = moved
    if 'scale_drift' in kpj: report['scale_drift'] = kpj['scale_drift']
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
          ('hip_n', 'knee_n'), ('knee_n', 'ankle_n'), ('ankle_n', 'toe_n'), ('hip_f', 'knee_f'), ('knee_f', 'ankle_f'), ('ankle_f', 'toe_f'),
          ('nk0', 'nk1'), ('nk1', 'nk2'), ('nk2', 'nk3'), ('nk3', 'nk4'), ('pole_top', 'pole_bot')]

def cmd_overlay(a):
    files = frames_in(a.frames_dir); kpj = json.load(open(a.keypoints)); byi = {f['i']: f for f in kpj['frames']}
    clip = json.load(open(a.clip)) if a.clip else None; rig = json.load(open(a.rig)) if a.rig else None
    if a.frames: idx = [int(x) for x in a.frames.split(',')]
    elif clip: idx = clip['source']['frames']
    else: idx = list(range(1, len(files) + 1, max(1, len(files) // 8)))
    tiles = []
    ground = None
    if clip:
        ground = kpj.get('ground_px')
        if ground is None:
            ank = [max(byi[i]['kp'].get('ankle_n', [0, 0])[1], byi[i]['kp'].get('ankle_f', [0, 0])[1]) for i in idx if i in byi]
            ground = float(np.median(ank)) if ank else None
    box = None
    if a.crop:   # one crop for every tile: the union of the drawn joints, with a margin
        pts = [v[:2] for i in idx for v in byi.get(i, {}).get('kp', {}).values()]
        if pts:
            xs, ys = zip(*pts); im0 = Image.open(files[0]); mg = 60
            box = (int(max(0, min(xs) - mg)), int(max(0, min(ys) - mg)), int(min(im0.width, max(xs) + mg)), int(min(im0.height, max(ys) + mg)))
    for q, i in enumerate(idx):
        im = Image.open(files[i - 1]).convert('RGB'); d = ImageDraw.Draw(im); rec = byi.get(i, {}); kp = rec.get('kp', {})
        for p, c in STICKS:
            if p in kp and c in kp:
                weak = min(kconf(kp[p]), kconf(kp[c])) < 0.75
                d.line([tuple(kp[p][:2]), tuple(kp[c][:2])], fill=(255, 150, 0) if weak else (0, 255, 0), width=2)
        for n, v in kp.items():
            weak = kconf(v) < 0.75
            d.ellipse([v[0] - 3, v[1] - 3, v[0] + 3, v[1] + 3], outline=(0, 0, 0), fill=(255, 150, 0) if weak else (255, 255, 0)); d.text((v[0] + 4, v[1] - 6), n, fill=(0, 0, 0), font=FONT)
        if clip and rig and ground is not None and q < len(clip['frames']):
            pose = clip['poses'][clip['frames'][q]['pose']]; pos = fk_rig(rig, pose)
            hip = kp.get('hip'); s = (hip and (ground - hip[1]) / max(1e-6, -pose['root'][1])) or 8
            ox = hip[0] if hip else im.width / 2
            P = lambda n: (ox + (pos[n][0] - pos['root'][0]) * s, ground + pos[n][1] * s)
            for p, c in [('root', 'neck'), ('neck', 'head'), ('shoulder_n', 'elbow_n'), ('elbow_n', 'hand_n'), ('shoulder_f', 'elbow_f'), ('elbow_f', 'hand_f'),
                         ('hip_n', 'knee_n'), ('knee_n', 'ankle_n'), ('ankle_n', 'toe_n'), ('hip_f', 'knee_f'), ('knee_f', 'ankle_f'), ('ankle_f', 'toe_f')]:
                if p in pos and c in pos: d.line([P(p), P(c)], fill=(255, 0, 255), width=1)
        if box: im = im.crop(box); d = ImageDraw.Draw(im)
        fl = ' '.join(rec.get('flags', []))[:int(im.width / 6.2)]
        d.rectangle([0, 0, 40, 12], fill=(0, 0, 0)); d.text((2, 1), f'#{i}', fill=(255, 255, 0), font=FONT)
        if fl: d.rectangle([0, im.height - 13, im.width, im.height], fill=(0, 0, 0)); d.text((2, im.height - 12), fl, fill=(255, 150, 0), font=FONT)
        tiles.append(im)
    cols = min(a.cols, len(tiles)); tw, th = tiles[0].size
    sheet = Image.new('RGB', (cols * (tw + 4) + 4, ((len(tiles) + cols - 1) // cols) * (th + 4) + 4), (20, 19, 26))
    for k, t in enumerate(tiles): sheet.paste(t, (4 + (k % cols) * (tw + 4), 4 + (k // cols) * (th + 4)))
    sheet.save(a.out); print(f'{len(tiles)} overlays -> {a.out} (green: measured, orange: low confidence, magenta: retargeted rig; flags along the bottom)')

# ---- cli -----------------------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('probe'); p.add_argument('video'); p.set_defaults(fn=cmd_probe)
    p = sp.add_parser('extract'); p.add_argument('video'); p.add_argument('--out', required=True); p.add_argument('--start', type=float); p.add_argument('--end', type=float); p.add_argument('--alpha'); p.set_defaults(fn=cmd_extract)
    p = sp.add_parser('sheet'); p.add_argument('frames_dir'); p.add_argument('--out', required=True); p.add_argument('--cols', type=int, default=8); p.add_argument('--every', type=int, default=1)
    p.add_argument('--height', type=int, default=160); p.add_argument('--grid', type=int, default=16); p.add_argument('--annotate', action='store_true'); p.add_argument('--frames'); p.set_defaults(fn=cmd_sheet)
    p = sp.add_parser('canon'); p.add_argument('frames_dir'); p.add_argument('--out', required=True); p.add_argument('--classes', default='mannequin'); p.add_argument('--open', type=int)
    p.add_argument('--bg', default='auto'); p.add_argument('--maxd', type=float, default=0.16); p.set_defaults(fn=cmd_canon)
    p = sp.add_parser('segment'); p.add_argument('frames_dir'); p.add_argument('--out', required=True); p.add_argument('--bg', default='auto'); p.add_argument('--tol', type=float, default=0.06)
    p.add_argument('--classes'); p.add_argument('--work', type=int, default=320); p.add_argument('--min-area', type=int, default=12); p.add_argument('--largest', action='store_true')
    p.add_argument('--open', type=int); p.add_argument('--maxd', type=float, default=0.16); p.add_argument('--raw', action='store_true')
    p.add_argument('--no-islands', action='store_true', help='control only: keep shaded joint balls as their own class'); p.set_defaults(fn=cmd_segment)
    p = sp.add_parser('loop'); p.add_argument('masks_dir'); p.add_argument('--min', type=int, default=12); p.add_argument('--max', type=int, default=60); p.add_argument('--top', type=int, default=5); p.add_argument('--out')
    p.add_argument('--mode', default='auto', choices=['auto', 'class', 'silhouette']); p.set_defaults(fn=cmd_loop)
    p = sp.add_parser('analyze'); p.add_argument('masks_dir'); p.add_argument('--frames', required=True); p.add_argument('--min', type=int, default=8); p.add_argument('--max', type=int, default=40); p.add_argument('--out'); p.set_defaults(fn=cmd_analyze)
    p = sp.add_parser('pose'); p.add_argument('masks_dir'); p.add_argument('--from', dest='source', default='mannequin'); p.add_argument('--out', required=True)
    p.add_argument('--method', default='shape', choices=['shape', 'profile'])
    p.add_argument('--legacy-partial', action='store_true', help='control only: read every limb from its visible top (the R2c pose2 behaviour)'); p.set_defaults(fn=cmd_pose)
    p = sp.add_parser('qa'); p.add_argument('keypoints'); p.add_argument('--window'); p.add_argument('--out'); p.set_defaults(fn=cmd_qa)
    p = sp.add_parser('truth'); p.add_argument('keypoints'); p.add_argument('truth'); p.add_argument('--height', type=float); p.add_argument('--min-conf', type=float, default=0.0); p.set_defaults(fn=cmd_truth)
    p = sp.add_parser('retarget'); p.add_argument('keypoints'); p.add_argument('--rig', required=True); p.add_argument('--clip-id', required=True); p.add_argument('--out', required=True)
    p.add_argument('--keys', type=int, default=8); p.add_argument('--cycle', action='store_true'); p.add_argument('--ticks', type=int); p.add_argument('--window'); p.add_argument('--fps', type=float, default=60)
    p.add_argument('--tempo', type=float, default=1.0); p.add_argument('--events'); p.add_argument('--truth'); p.add_argument('--speed', type=float)
    p.add_argument('--frames'); p.add_argument('--key-ticks'); p.add_argument('--stand'); p.add_argument('--fill', default='none', choices=['none', 'mirror', 'hold']); p.add_argument('--min-conf', type=float, default=0.75)
    p.add_argument('--root', default='video', choices=['video', 'fk']); p.add_argument('--drop'); p.add_argument('--prefer-clean', type=int, default=0); p.set_defaults(fn=cmd_retarget)
    p = sp.add_parser('overlay'); p.add_argument('frames_dir'); p.add_argument('keypoints'); p.add_argument('--out', required=True); p.add_argument('--clip'); p.add_argument('--rig'); p.add_argument('--frames')
    p.add_argument('--crop', action='store_true'); p.add_argument('--cols', type=int, default=4); p.set_defaults(fn=cmd_overlay)
    a = ap.parse_args(); a.fn(a)

if __name__ == '__main__':
    main()
