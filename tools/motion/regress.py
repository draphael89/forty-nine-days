#!/usr/bin/env python3
"""Regression of tools/motion on the R2c reference videos, against the numbers the R2c critics measured
(refs/motion/BAKEOFF.md and refs/motion/*/CRITIQUE.md). Owner: TOOLS (R4).

    tools/py tools/motion/regress.py [--only run,stillness] [--fresh] [--out out/motion/regress]

Per clip: frames (refs/motion/<clip>/<route>/frames, or extracted from refs/video/<clip>/<route>-0.mp4)
-> segment --classes (snap) -> pose (shape) [-> loop / truth / retarget]. Masks are cached per clip
(--fresh rebuilds them). Each row says what the critics measured with the R2c scripts ("was"), what this
tool measures now, and whether the fault is gone. Rows marked control must FAIL their test with the old
behaviour (raw segmentation, silhouette loop, fixed-length pose): a control that passes means the test
cannot see the fault, and the row fails.

Videos and frames are gitignored: on a checkout without them every clip prints SKIP and the exit code is 0.
Writes <out>/report.json {tool_sha256, rows, pass, fail, skip} (tools/checks/tools.mjs reads it when fresh).
"""
import argparse, json, math, os, subprocess, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import numpy as np
import motion  # noqa: E402

SEG_VERSION = 'seg-r4-3'   # bump when segment's output changes, so cached masks are rebuilt
PY = [os.path.join(ROOT, 'tools', 'py'), os.path.join(HERE, 'motion.py')]

def run(*args):
    r = subprocess.run(PY + [str(a) for a in args], capture_output=True, text=True, cwd=ROOT)
    if r.returncode != 0: raise RuntimeError(f'motion.py {" ".join(map(str, args))}\n{r.stderr[-2000:]}')
    return r.stdout

class Clip:
    def __init__(self, out, name, route, classes='mannequin'):
        self.name, self.route, self.classes = name, route, classes
        self.dir = os.path.join(out, f'{name}--{route}'); self.frames = os.path.join(ROOT, 'refs', 'motion', name, route, 'frames')
        self.video = os.path.join(ROOT, 'refs', 'video', name, f'{route}-0.mp4'); self._kp = {}
    def available(self):
        return (os.path.isdir(self.frames) and len(os.listdir(self.frames)) > 10) or os.path.exists(self.video)
    def ensure_frames(self):
        if os.path.isdir(self.frames) and len(os.listdir(self.frames)) > 10: return self.frames
        d = os.path.join(self.dir, 'frames')
        if not os.path.isdir(d) or len(os.listdir(d)) < 10: os.makedirs(d, exist_ok=True); run('extract', self.video, '--out', d)
        self.frames = d; return d
    def masks(self, raw=False, fresh=False):
        d = os.path.join(self.dir, 'masks-raw' if raw else 'masks'); stamp = os.path.join(d, '.stamp'); want = f'{SEG_VERSION} {self.classes} {"raw" if raw else "snap"}'
        if fresh or not os.path.exists(stamp) or open(stamp).read() != want:
            os.makedirs(d, exist_ok=True)
            for f in os.listdir(d): os.remove(os.path.join(d, f))
            run('segment', self.ensure_frames(), '--out', d, '--classes', self.classes, *(['--raw', '--bg', '#d4d4d4'] if raw else []))
            open(stamp, 'w').write(want)
        return d
    def kp(self, method='shape', raw=False):
        key = (method, raw)
        if key not in self._kp:
            out = os.path.join(self.dir, f'keypoints-{method}{"-raw" if raw else ""}.json'); run('pose', self.masks(raw), '--out', out, '--method', method)
            self._kp[key] = json.load(open(out)); self._kp[key]['_path'] = out
        return self._kp[key]
    def loop(self, mode, lo=8, hi=40):
        return json.loads(run('loop', self.masks(), '--min', lo, '--max', hi, '--mode', mode))

# ---- helpers over a keypoints file ----
def F(kpj, i): return next((f for f in kpj['frames'] if f['i'] == i), {'kp': {}, 'flags': []})
def blen(f, a, b): return math.hypot(f['kp'][b][0] - f['kp'][a][0], f['kp'][b][1] - f['kp'][a][1]) if a in f['kp'] and b in f['kp'] else None
def med(kpj, a, b, frames=None, min_conf=0.75):
    v = [blen(f, a, b) for f in kpj['frames'] if f['kp'] and (frames is None or f['i'] in frames) and a in f['kp'] and b in f['kp'] and min(motion.kconf(f['kp'][a]), motion.kconf(f['kp'][b])) >= min_conf]
    return float(np.median(v)) if v else None
def bends(kpj, side, frames): return [(f['i'], motion.knee_bend(f['kp'], side)) for f in kpj['frames'] if f['i'] in frames and f['kp'] and motion.knee_bend(f['kp'], side) is not None]
def share(kpj, frames, pred):
    fr = [f for f in kpj['frames'] if f['i'] in frames]; return sum(1 for f in fr if pred(f)) / max(1, len(fr))
R = lambda a, b: range(a, b + 1)
r1 = lambda v: None if v is None else round(v, 1)

ROWS = []
def row(clip, what, was, now, ok, control=None):
    """control = (description, value, control_fails): the old behaviour, which must fail the same test"""
    r = {'clip': clip, 'test': what, 'critics_measured': was, 'now': now, 'pass': bool(ok)}
    if control is not None:
        r['control'] = {'what': control[0], 'value': control[1], 'fails_as_it_must': bool(control[2])}
        if not control[2]: r['pass'] = False; r['note'] = 'the control passed: this test cannot see the fault'
    ROWS.append(r)
    print(f"{'PASS' if r['pass'] else 'FAIL'} {clip}: {what} | was {was} | now {now}" + (f" | control ({control[0]}) {control[1]} {'fails as it must' if control[2] else 'PASSED (bad)'}" if control else ''))

def tests(out, only, fresh):
    C = lambda n, r, c='mannequin': Clip(out, n, r, c)
    skipped = []
    def use(c):
        if only and c.name not in only: return False
        if not c.available(): skipped.append(f'{c.name}/{c.route}'); print(f'SKIP {c.name}/{c.route}: no frames and no video on this checkout'); return False
        c.masks(fresh=fresh); return True

    # ---------------- run: loop finder, raw segmentation, truth (BAKEOFF.md) ----------------
    for route, lag, sil in (('h3max-mq-s202', 20, 10), ('hunyuan-proj-s101', 23, 12), ('flux3max-kf-mq-s101', 20, 20), ('flux3max-kf-mq-s202', 20, 20), ('h3max-mq-s101', 20, 20)):
        c = C('run', route)
        if not use(c): continue
        lc, ls = c.loop('class'), c.loop('silhouette'); got, gs = lc['periods'][0]['lag'], ls['periods'][0]['lag']
        if sil != lag:   # the half-stride trap: the silhouette finder is the control
            row(f'run/{route}', 'loop: full stride, never the half stride', f'class-aware lag {lag}; silhouette picked {sil}', f"lag {got} (IoU at half lag {lc.get('iou_at_half_lag')})", abs(got - lag) <= 1,
                ('silhouette loop', f"lag {gs}, half_stride_suspect {ls.get('half_stride_suspect')}", abs(gs - lag) > 1))
            row(f'run/{route}', 'loop: silhouette mode warns when it may have half a stride', 'no warning in R3', f"half_stride_suspect {ls.get('half_stride_suspect')}", ls.get('half_stride_suspect') is True)
        else:
            row(f'run/{route}', 'loop: class-aware lag', f'lag {lag}', f"lag {got}, best window {lc['windows'][0]}", abs(got - lag) <= 1)
        if route.startswith('flux'):
            row(f'run/{route}', 'loop: a clean window exists inside the clip', 'best window IoU 0.98-0.99', lc['windows'][0], lc['windows'][0]['iou'] >= 0.9)
    c = C('run', 'hunyuan-proj-s101')
    if use(c):
        truth = json.load(open(os.path.join(ROOT, 'refs/motion/run/hunyuan-proj-s101/truth2d.json'))); H = 450.0   # the H the R2c numbers used
        es = motion.truth_error(c.kp('shape'), truth, H, 0.75); ep = motion.truth_error(c.kp('profile'), truth, H)
        row('run/hunyuan-proj-s101', 'pose against known 2D joints: median error, % of figure height', 'tool 4.6 %, pose2 3.35 %', f"{es['median_err_pct_of_H']} % (p90 {es['p90_err_pct_of_H']} %), n {es['n']}", es['median_err_pct_of_H'] <= 3.35,
            ('fixed-length pose (--method profile)', f"{ep['median_err_pct_of_H']} %", ep['median_err_pct_of_H'] > 3.35))
        row('run/hunyuan-proj-s101', 'pose: p90 error', 'tool 17.3 %, pose2 15.6 %', f"{es['p90_err_pct_of_H']} %", es['p90_err_pct_of_H'] <= 15.6)
        row('run/hunyuan-proj-s101', 'pose: far knee error', 'pose2 4.2 %, tool 4.4 %', f"{es['per_joint_median_pct'].get('knee_f')} %", (es['per_joint_median_pct'].get('knee_f') or 99) <= 4.2)
        row('run/hunyuan-proj-s101', 'pose: elbows', 'pose2 6 %, tool 9-12 %', f"near {es['per_joint_median_pct'].get('elbow_n')} %, far {es['per_joint_median_pct'].get('elbow_f')} %", max(es['per_joint_median_pct'].get('elbow_n') or 99, es['per_joint_median_pct'].get('elbow_f') or 99) <= 6.5)
    c = C('run', 'flux3max-kf-mq-s101')
    if use(c):
        # stray arm-class pixels on the leg edges: arm-class area below the knee line, raw against snapped
        def stray(d):
            tot = 0
            for i in R(1, 24):
                na = np.asarray(motion.Image.open(os.path.join(d, f'c_near_arm_{i:04d}.png'))) > 127; fa = np.asarray(motion.Image.open(os.path.join(d, f'c_far_arm_{i:04d}.png'))) > 127
                nl = np.asarray(motion.Image.open(os.path.join(d, f'c_near_leg_{i:04d}.png'))) > 127; ys = np.nonzero(nl)[0]
                if len(ys): cut = int(ys.min() + 0.5 * (ys.max() - ys.min())); tot += int(na[cut:].sum() + fa[cut:].sum())
            return tot
        s_snap, s_raw = stray(c.masks()), stray(c.masks(raw=True))
        row('run/flux3max-kf-mq-s101', 'segment: no arm-class pixels on the leg edges (frames 1-24, work px below the knee line)', 'raw frames: edge pixels became arm classes, hands landed at the feet', f'{s_snap} px', s_snap == 0, ('segment --raw', f'{s_raw} px', s_raw > 0))

    # ---------------- stillness: standing, overlapped legs, far arm hidden ----------------
    c = C('stillness', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); tn, tf, sn, sf = med(k, 'hip_n', 'knee_n'), med(k, 'hip_f', 'knee_f'), med(k, 'knee_n', 'ankle_n'), med(k, 'knee_f', 'ankle_f')
        ok = None not in (tn, tf, sn, sf) and 0.75 <= tf / tn <= 1.3 and 0.75 <= sf / sn <= 1.3
        row('stillness', 'far knee on overlapped standing legs: far thigh / shin against near', 'far thigh 62 px, far shin 161 px (near 113 / 108)', f'far {r1(tf)} / {r1(sf)} px, near {r1(tn)} / {r1(sn)} px', ok)
        emitted = share(k, R(1, 121), lambda f: 'hand_f' in f['kp'] and 'elbow_f' in f['kp'])
        row('stillness', 'hidden far forearm gives no joint (flagged), not a noise bone', 'elbow_f-hand_f 8-9 px in every key, elbow_f swinging 28 deg', f'far forearm emitted in {round(100 * emitted)} % of frames', emitted <= 0.05)

    # ---------------- preta-idle: far leg under the belly, arm cut by joint balls ----------------
    c = C('preta-idle', 'flux3max-kf-mq-s101', 'preta')
    if use(c):
        k = c.kp(); sn, sf = med(k, 'knee_n', 'ankle_n'), med(k, 'knee_f', 'ankle_f')
        row('preta-idle', 'far leg not shifted one bone down: far shin length', 'far shin 21-28 px (near 110-118)', f'far {r1(sf)} px, near {r1(sn)} px', sf is not None and 0.8 <= sf / sn <= 1.25)
        bf = [b for _, b in bends(k, 'f', R(1, 121))]; bn = [b for _, b in bends(k, 'n', R(1, 121))]
        row('preta-idle', 'far knee bends the same way as the near knee', 'knee_f -33..-44 deg against knee_n +42..+52', f'median far {r1(float(np.median(bf))) if bf else None} deg, near {r1(float(np.median(bn)))} deg', bool(bf) and np.median(bf) * np.median(bn) > 0)
        u = {i: blen(F(k, i), 'shoulder_n', 'elbow_n') for i in (1, 13, 22, 31)}
        row('preta-idle', 'near arm whole on f22 / f31 (wrist and elbow balls no longer cut it)', 'near upper arm 29 px (f22), 33 px (f31) against 146 (f1), 145 (f13)', {i: r1(v) for i, v in u.items()}, all(v is not None and v >= 0.6 * u[1] for v in u.values()))

    # ---------------- jump: tuck hides the far shin; land_2 has no far limbs ----------------
    c = C('jump', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); rev = [(i, round(b)) for i, b in bends(k, 'f', list(R(27, 34)) + list(R(98, 105))) if b < -25 and motion.kconf(F(k, i)['kp']['knee_f']) >= 0.75]
        row('jump', 'tuck (f27-34, f98-105): no reversed far knee reaches a key', 'knee_f -79..-103 deg, far shin 0.6-2.3 rig px', f'reversed far knees emitted: {rev}', not rev)
        rig = os.path.join(c.dir, 'rig.json'); subprocess.run(['node', os.path.join(HERE, 'render-clip.mjs'), '--rig-json', rig], check=True, capture_output=True, cwd=ROOT)
        rep = json.loads(run('retarget', k['_path'], '--rig', rig, '--clip-id', 't', '--out', os.path.join(c.dir, 'land.json'), '--frames', '27,121', '--key-ticks', '4,3'))
        hk = rep['hand_key']
        row('jump', 'f121 (far limbs hidden): the missing rotations are listed for hand-keying', 'far leg fell back to rest silently; near foot floated 2.6 px', f"hand_key k1 = {hk.get('k1')}", {'hip_f', 'knee_f'} <= set(hk.get('k1', [])))

    # ---------------- plunge ----------------
    c = C('plunge', 'flux3max-kf-mq-s101', 'pole')
    if use(c):
        k = c.kp(); f23 = F(k, 23); b = motion.knee_bend(f23['kp'], 'f')
        row('plunge', 'impact f23: no reversed far knee', 'knee_f -93.56 deg, far shin 3.2 rig px', f"knee_f bend {r1(b)} deg, flags {f23['flags']}", b is None or b >= -25)
        f56 = F(k, 56)['kp']; ok = all(j in f56 for j in ('hip', 'neck', 'ankle_n')) and f56['neck'][1] < f56['hip'][1] < f56['ankle_n'][1]
        row('plunge', 'f56: skeleton the right way up', 'pose3 put the hip at the feet and the shoulder at knee height', {j: f56.get(j, [None, None])[:2] for j in ('neck', 'hip', 'ankle_n')}, ok)
        fm = med(k, 'elbow_f', 'hand_f'); bad = [(i, r1(blen(F(k, i), 'elbow_f', 'hand_f'))) for i in (20, 46) if blen(F(k, i), 'elbow_f', 'hand_f') is not None and fm and blen(F(k, i), 'elbow_f', 'hand_f') < 0.4 * fm]
        row('plunge', 'f20 / f46: no degenerate far forearm', 'far forearm 0.8 rig px on both', f'degenerate far forearms emitted: {bad}', not bad)
        pl = [blen(f, 'pole_top', 'pole_bot') for f in k['frames'] if 'pole_top' in f['kp']]
        row('plunge', 'pole ends found (rod cut by the hands is read whole)', 'separate pole script', f'{len(pl)} of {len(k["frames"])} frames, length median {r1(float(np.median(pl))) if pl else None} px', len(pl) >= 0.9 * len(k['frames']))

    # ---------------- death: kneel, scale drift, far leg mislabels, contact ----------------
    c = C('death', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); sd = k['scale_drift']; sc = lambda lo, hi: float(np.median([f['scale'] for f in k['frames'] if f['i'] in R(lo, hi) and f['kp']]))
        early, late = sc(1, 30), sc(44, 66); fl = share(k, R(1, 121), lambda f: 'scale-drift' in f['flags'])
        row('death', 'the figure growing from f42 is reported', 'head 20 % larger f44-56, torso 190 -> 287 px; unflagged', f"scale (head size against the clip median) f1-30 {early:.2f}, f44-66 {late:.2f}; range {sd['min']}..{sd['max']}; scale-drift flag on {round(100 * fl)} % of frames", late / early >= 1.15 and fl > 0.1)
        f42 = F(k, 42); s42 = blen(f42, 'knee_f', 'ankle_f')
        row('death', 'f42: far knee not dropped onto the foot', 'far shin 36 px (100-130 in neighbours)', f"far shin {r1(s42)} px, flags {f42['flags']}", s42 is None or s42 >= 80)
        fwd = [(f['i'], round(f['kp']['toe_f'][0] - f['kp']['toe_n'][0])) for f in k['frames'] if f['i'] in R(57, 66) and 'toe_f' in f['kp'] and 'toe_n' in f['kp'] and f['kp']['toe_f'][0] - f['kp']['toe_n'][0] > 150]
        row('death', 'f57-66: blue patch at the near knee is not read as a far foot planted forward', 'toe_f x 640-660 against toe_n 340-360', f'far toes planted forward: {fwd}', not fwd)
        rig = os.path.join(c.dir, 'rig.json'); subprocess.run(['node', os.path.join(HERE, 'render-clip.mjs'), '--rig-json', rig], check=True, capture_output=True, cwd=ROOT)
        rep = json.loads(run('retarget', k['_path'], '--rig', rig, '--clip-id', 't', '--out', os.path.join(c.dir, 'kneel.json'), '--frames', '1,42,50', '--key-ticks', '4,4,4', '--stand', '1,6', '--root', 'fk'))
        ki = rep['keys_info']
        row('death', 'kneel keys rest on the knee (root from the contact joint, not the lowest ankle)', 'draft hips 4-7 rig px too high: root snapped to the toe tip', f"contact k1 {ki['k1']['contact']}, k2 {ki['k2']['contact']}; root y {[json.load(open(os.path.join(c.dir, 'kneel.json')))['poses'][n]['root'][1] for n in ('k0', 'k1', 'k2')]}", ki['k1']['contact'] == 'knee_n' and ki['k2']['contact'] == 'knee_n')
        qa = motion.qa_report(k, 14, 37); sl = max([r['x_range_px'] for r in qa['foot_slide']['n']] or [0])
        row('death', 'foot slide before the knee plant is measured (f14-36)', 'toe_n x 728 -> 656 (72 px), found by hand', f'near toe x range {sl} px on the ground', sl >= 40)

    # ---------------- skill_cast / wall_jump / dash / atk: elbows and far limbs ----------------
    c = C('skill_cast', 'flux3max-kf-mq-s101', 'pole')
    if use(c):
        k = c.kp(); um = med(k, 'shoulder_n', 'elbow_n', min_conf=1); res = {}
        for i in (45, 49): res[i] = (r1(blen(F(k, i), 'shoulder_n', 'elbow_n')), r1(blen(F(k, i), 'elbow_n', 'hand_n')))
        ok = all(v[0] is None or (v[1] is not None and v[0] >= 0.6 * um and v[1] / v[0] <= 2.6) for v in res.values())
        row('skill_cast', 'thrust f45 / f49: near elbow not at the deltoid', 'upper arm 61-65 px, forearm 184-188 px (elsewhere about 70 and 120-135)', f'upper / fore {res}, clip upper median {r1(um)}', ok)
        em = [i for i in R(77, 79) if 'hand_f' in F(k, i)['kp'] and 'elbow_f' in F(k, i)['kp']]
        row('skill_cast', 'f77-79: far arm with no class pixels is not invented', 'far forearm 9 px, magenta arm on nothing', f'far arm emitted on frames {em}', not em)
    c = C('wall_jump', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); bad = []
        for i in R(1, 22):
            u, fo = blen(F(k, i), 'shoulder_f', 'elbow_f'), blen(F(k, i), 'elbow_f', 'hand_f')
            if u is not None and fo is not None and fo < 0.3 * u: bad.append((i, r1(u), r1(fo)))
        row('wall_jump', 'slide f1-22: far elbow not almost at the hand', 'far upper arm 9.8-11.4 rig px, forearm 1.0-2.9', f'frames with forearm < 30 % of upper arm: {bad[:6]}{" ..." if len(bad) > 6 else ""} ({len(bad)})', len(bad) <= 2)
    c = C('dash', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); tn, tf = med(k, 'hip_n', 'knee_n', R(1, 6)), med(k, 'hip_f', 'knee_f', R(1, 6))
        row('dash', 'standing far knee (f1-6)', 'far thigh 64 px against near 108', f'far {r1(tf)} px, near {r1(tn)} px', tf is None or 0.75 <= tf / tn <= 1.3)
    c = C('atk', 'flux3max-kf-mq-s101', 'pole')
    if use(c):
        k = c.kp(); u7, um = blen(F(k, 7), 'shoulder_n', 'elbow_n'), med(k, 'shoulder_n', 'elbow_n', min_conf=1); fo7 = blen(F(k, 7), 'elbow_n', 'hand_n')
        row('atk', 'atk1 k1 (f7): near elbow not on the shoulder', 'upper arm zero length, forearm 149 px against a 79 px median', f"upper {r1(u7)} px (median {r1(um)}), fore {r1(fo7)} px, flags {F(k, 7)['flags']}", u7 is None or u7 >= 0.5 * um)

    # ---------------- atk: the pole's ends keep their names through level (atk3 critique) ----------------
    c = C('atk', 'flux3max-kf-mq-s101', 'pole')
    if use(c):
        def flips(kpj):   # frames where the pole's direction (bottom -> top) reverses against the frame before
            out, prev = [], None
            for f in kpj['frames']:
                t, b = f['kp'].get('pole_top'), f['kp'].get('pole_bot')
                if t and b:
                    d = (t[0] - b[0], t[1] - b[1])
                    if prev and d[0] * prev[0] + d[1] * prev[1] < 0: out.append(f['i'])
                    prev = d
            return out
        k = c.kp(); legacy = os.path.join(c.dir, 'keypoints-ysorted.json'); run('pose', c.masks(), '--out', legacy, '--legacy-partial')
        fl, fl0 = flips(k), flips(json.load(open(legacy)))
        row('atk', 'pole ends keep their identity while the pole swings through level', 'pole.json swapped tip and butt at f70 -> f71 and back at f88: a 180 deg weapon flip with no pixel change', f'end swaps at frames {fl}', not fl,
            ('ends sorted by height each frame', f'swaps at {fl0[:8]}', bool(fl0)))

    # ---------------- hurt: a clean, planted clip must stay clean (no false alarms) ----------------
    c = C('hurt', 'flux3max-kf-mq-s101')
    if use(c):
        k = c.kp(); qa = motion.qa_report(k, 1, 14); sl = max([r['x_range_px'] for r in qa['foot_slide']['n']] or [0]); th = qa['bones'].get('thigh_n', {})
        dq = motion.qa_report(C('death', 'flux3max-kf-mq-s101').kp(), 14, 37) if C('death', 'flux3max-kf-mq-s101').available() else None
        dsl = max([r['x_range_px'] for r in dq['foot_slide']['n']] or [0]) if dq else None
        row('hurt', 'planted feet read as planted (f1-13), stable near thigh', 'toe_n x 710-728 (18 px), near thigh 118-127 px; extraction clean', f"near toe x range {sl} px, near thigh median {th.get('median_px')} px with {round(100 * th.get('off20', 1))} % of frames off by 20 %", sl <= 30 and th.get('off20', 1) <= 0.1,
            ('the same measure on the death buckle f14-36, which does slide', f'{dsl} px', dsl is not None and dsl > 30))
        rig = os.path.join(c.dir, 'rig.json'); subprocess.run(['node', os.path.join(HERE, 'render-clip.mjs'), '--rig-json', rig], check=True, capture_output=True, cwd=ROOT)
        rep = json.loads(run('retarget', k['_path'], '--rig', rig, '--clip-id', 't', '--out', os.path.join(c.dir, 'hurt.json'), '--frames', '7,11', '--key-ticks', '3,8', '--stand', '1,3', '--fill', 'hold'))
        clip = json.load(open(os.path.join(c.dir, 'hurt.json'))); r0, r1_ = clip['poses']['k0']['rot'], clip['poses']['k1']['rot']
        pops = [j for j in ('shoulder_f', 'elbow_f', 'shoulder_n', 'elbow_n') if j in r0 and j not in r1_]
        row('hurt', 'no arm drops to rest between the two keys (f7 -> f11)', 'k1 dropped shoulder_f and elbow_f: the far arm snapped from -89 deg to hanging in one tick', f"arm joints keyed on k0 but absent on k1: {pops}; hand_key {rep['hand_key']}; held {rep.get('held_from_previous_key', {})}; neck keyed: {'neck' in r0}", not pops and 'neck' in r0)

    # ---------------- preta-hurt: the oversized still, and the far leg again ----------------
    c = C('preta-hurt', 'flux3max-kf-mq-s101', 'preta')
    if use(c):
        k = c.kp(); sc = lambda lo, hi: float(np.median([f['scale'] for f in k['frames'] if f['i'] in R(lo, hi) and f['kp']]))
        idle, hit = sc(1, 10), sc(12, 16); flagged = share(k, R(12, 16), lambda f: 'scale-drift' in f['flags']); calm = share(k, R(1, 10), lambda f: 'scale-drift' in f['flags'])
        row('preta-hurt', 'the oversized recoil still shows as a scale pop (f12-16 against f1-10)', 'figure height 448 -> 560 px (+25 %) in one frame; unflagged', f'scale {idle:.2f} -> {hit:.2f}; scale-drift on {round(100 * flagged)} % of f12-16 and {round(100 * calm)} % of f1-10', hit / idle >= 1.1 and flagged >= 0.8,
            ('the idle frames f1-10', f'{round(100 * calm)} % flagged', calm < 0.8))
        sn, sf = med(k, 'knee_n', 'ankle_n', R(1, 10)), med(k, 'knee_f', 'ankle_f', R(1, 10))
        row('preta-hurt', 'far leg not one bone down (f1-10)', 'far shin 21-28 px, as in idle', f'far shin {r1(sf)} px, near {r1(sn)} px', sf is None or 0.75 <= sf / sn <= 1.3)

    # ---------------- preta lunge / death: far leg labels ----------------
    c = C('preta-lunge', 'flux3max-kf-mq-s101', 'preta')
    if use(c):
        k = c.kp(); b1 = [b for _, b in bends(k, 'f', R(13, 66))]; b2 = [b for _, b in bends(k, 'f', R(72, 95))]
        neg = sum(1 for b in b1 + b2 if b < -25)
        row('preta-lunge', 'far leg keeps one reading through stance (f13-66) and stand (f72-95)', 'stance: thigh 32-60 px, shin 99-110; stand: 94-97 and 21; knee_f flips +49..+63 to -44', f'median far knee bend stance {r1(float(np.median(b1))) if b1 else None}, stand {r1(float(np.median(b2))) if b2 else None} deg; {neg} reversed of {len(b1) + len(b2)}', neg <= 0.05 * max(1, len(b1) + len(b2)))
    c = C('preta-death', 'flux3max-kf-mq-s101', 'preta')
    if use(c):
        k = c.kp(); a55, a57 = F(k, 55)['kp'].get('ankle_f'), F(k, 57)['kp'].get('ankle_f')
        jump = abs(a57[0] - a55[0]) if a55 and a57 else None
        how = 'tracked' if jump is not None else f"not tracked: the far leg is dropped on {'f55' if not a55 else ''}{' and ' if not a55 and not a57 else ''}{'f57' if not a57 else ''} (flags {F(k, 55)['flags']} / {F(k, 57)['flags']})"
        row('preta-death', 'f55 -> f57: the far ankle is not relabelled across the body', 'ankle_f (244, 598) -> (404, 642): the corpse slides 3.4 px in its still key', f'ankle_f x jump {r1(jump)} px, {how}', jump is None or jump < 100)
    return skipped

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--fresh', action='store_true'); ap.add_argument('--out', default=os.path.join(ROOT, 'out', 'motion', 'regress'))
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    skipped = tests(a.out, set(a.only.split(',')) if a.only else None, a.fresh)
    npass = sum(1 for r in ROWS if r['pass']); nfail = len(ROWS) - npass
    rep = {'tool_sha256': motion.sha256(os.path.join(HERE, 'motion.py')), 'only': a.only, 'rows': ROWS, 'pass': npass, 'fail': nfail, 'skip': skipped}
    json.dump(rep, open(os.path.join(a.out, 'report-partial.json' if a.only else 'report.json'), 'w'), indent=1)
    print(f'\n{npass} passed, {nfail} failed, {len(skipped)} clip(s) skipped -> {os.path.join(a.out, "report-partial.json" if a.only else "report.json")}')
    sys.exit(1 if nfail else 0)

if __name__ == '__main__':
    main()
