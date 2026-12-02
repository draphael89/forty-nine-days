#!/usr/bin/env python3
"""Synthetic colour-coded mannequin clips with KNOWN joints, for tools/checks/tools.mjs (hermetic: no video,
no fal). Owner: TOOLS (R4). Deterministic: no clock, no RNG.

    tools/py tools/motion/synth.py --scene run|stand|belly|kneel --out DIR [--glitch N] [--ball]

The figure has the proportions of the generated mannequins the R2c tools tripped on (big head, short legs,
thick limbs), is drawn at 3x and box-filtered down, so limb edges are anti-aliased blends exactly like video
frames. Writes DIR/f_0001.png ... and DIR/truth.json {figure_height_px, frames: [{i, kp: {joint: [x, y, 1]}}]}.

Scenes
  run    40 frames, a symmetric run cycle of period 20 (so frame t and t+10 have the same silhouette with near
         and far limbs swapped: the half-stride trap). --glitch N draws the near forearm twice as long on frame N.
  stand  12 frames, standing; the far leg stands a small step forward and shows from mid-thigh down, behind the near leg, the far arm is
         hidden behind the near arm except its fingertips (the "stillness" case).
  belly  12 frames, a bent stance under a wide torso drawn OVER the far thigh, so the far leg shows only from
         the knee down (the "preta-idle" case). --ball draws a dark shaded ball over the near wrist.
  kneel  16 frames: 8 standing, then 8 kneeling on the near knee with the shin flat behind it; the far leg is
         hidden; the last 4 frames are drawn 1.25x larger (scale drift).
"""
import argparse, json, math, os
from PIL import Image, ImageDraw

C = {'near_arm': (0xff, 0x8c, 0x1a), 'near_leg': (0xe0, 0x20, 0x1a), 'far_arm': (0x20, 0xc0, 0xff), 'far_leg': (0x20, 0x40, 0xff), 'torso': (0x80, 0x80, 0x80), 'head': (0xff, 0xff, 0xff)}
BG = (0xd4, 0xd4, 0xd4); W, H, SS = 640, 352, 3
THIGH, SHIN, FOOT, LEGW = 52.0, 52.0, 22.0, 22.0
UPPER, FORE, ARMW = 42.0, 48.0, 16.0
SPINE, TORSOW, HEADR = 90.0, 44.0, 34.0
GROUND = 322.0

def pol(p, ang_deg, length):
    """a point `length` from p; angle 0 = straight down, positive = forward (+x)"""
    a = math.radians(ang_deg); return (p[0] + math.sin(a) * length, p[1] + math.cos(a) * length)

def leg(hip, thigh_ang, knee_flex, scale=1.0, foot_ang=None):
    knee = pol(hip, thigh_ang, THIGH * scale); shin_ang = thigh_ang - knee_flex; ankle = pol(knee, shin_ang, SHIN * scale)
    toe = pol(ankle, shin_ang + 90 if foot_ang is None else foot_ang, FOOT * scale); return knee, ankle, toe

def arm(sh, upper_ang, elbow_flex, scale=1.0, fore_scale=1.0):
    el = pol(sh, upper_ang, UPPER * scale); hand = pol(el, upper_ang + elbow_flex, FORE * scale * fore_scale); return el, hand

def figure(scene, t, a):
    """returns (draw list [(class, kind, pts, width)], truth joints)"""
    kp = {}; D = []; s = 1.0
    cap = lambda cls, pts, w: D.append((cls, 'cap', pts, w))
    if scene == 'run':
        ph = 2 * math.pi * t / 20; drift = 1 + 0.012 * t          # a slow drift, as every real clip has: frames a
        # full stride apart differ MORE than frames half a stride apart, which is what fools a silhouette match
        hip = (320.0, GROUND - 100 - 4 * abs(math.sin(ph))); lean = 8
        def one(off, dx):
            th = 34 * math.sin(ph + off) * drift; kf = 38 + 34 * math.sin(ph + off - 1.3)
            h = (hip[0] + dx, hip[1]); k, an, toe = leg(h, th, kf); return h, k, an, toe
        (hn, kn, an, tn), (hf, kf_, af, tf) = one(0, 0), one(math.pi, 0)
        neck = pol(hip, 180 - lean, SPINE); head = pol(neck, 180 - lean, HEADR + 4); sh = pol(hip, 180 - lean, SPINE - 14)
        en, hdn = arm(sh, -40 * math.sin(ph) * drift, 70, fore_scale=2.0 if a.glitch == t + 1 else 1.0); ef, hdf = arm(sh, 40 * math.sin(ph) * drift, 70)
        cap('far_arm', [sh, ef, hdf], ARMW); cap('far_leg', [hf, kf_, af, tf], LEGW)
        cap('torso', [hip, neck], TORSOW); D.append(('head', 'disc', head, HEADR))
        cap('near_leg', [hn, kn, an, tn], LEGW); cap('near_arm', [sh, en, hdn], ARMW)
        kp.update(hip=hip, hip_n=hn, knee_n=kn, ankle_n=an, toe_n=tn, hip_f=hf, knee_f=kf_, ankle_f=af, toe_f=tf, neck=neck, head=head, shoulder_n=sh, elbow_n=en, hand_n=hdn, shoulder_f=sh, elbow_f=ef, hand_f=hdf)
    elif scene == 'stand':
        sway = 1.5 * math.sin(2 * math.pi * t / 12); hip = (320.0 + sway, GROUND - THIGH - SHIN - 6)
        kn, an, tn = leg(hip, 0, 0); hf = (hip[0] + 6, hip[1] + 2); kf_, af, tf = leg(hf, 12, 0, foot_ang=90)   # a small step forward
        neck = pol(hip, 180, SPINE); head = pol(neck, 180, HEADR + 4); sh = pol(hip, 180, SPINE - 14)
        en, hdn = arm(sh, -8, 85 + 2 * sway)
        ef, hdf = arm(sh, -8, 85 + 2 * sway, fore_scale=1.2)        # behind the near arm: only the fingertips peek out
        cap('far_arm', [sh, ef, hdf], ARMW); cap('far_leg', [hf, kf_, af, tf], LEGW)
        cap('torso', [(hip[0] + 8, hip[1] + 14), neck], TORSOW + 6); D.append(('head', 'disc', head, HEADR))   # the hips hang over the far thigh
        cap('near_leg', [hip, kn, an, tn], LEGW); cap('near_arm', [sh, en, hdn], ARMW)
        kp.update(hip=hip, hip_n=hip, knee_n=kn, ankle_n=an, toe_n=tn, hip_f=hf, knee_f=kf_, ankle_f=af, toe_f=tf, neck=neck, head=head, shoulder_n=sh, elbow_n=en, hand_n=hdn)
    elif scene == 'belly':
        sway = 2.0 * math.sin(2 * math.pi * t / 12); hip = (300.0, GROUND - 92 + 0.5 * sway)
        kn, an, tn = leg(hip, 26, 60); hf = (hip[0] + 46, hip[1] - 6); kf_, af, tf = leg(hf, 30, 62)
        neck = pol(hip, 150, SPINE + 30); head = pol(neck, 110, HEADR + 6); sh = pol(hip, 152, SPINE + 8)
        en, hdn = arm(sh, 4 + sway, 18)
        cap('far_leg', [hf, kf_, af, tf], LEGW)
        D.append(('torso', 'ellipse', (hip[0] + 34, hip[1] - 52), (78, 74)))    # the belly, over the far thigh
        cap('torso', [(hip[0] + 6, hip[1] - 30), neck], TORSOW); D.append(('head', 'disc', head, HEADR))
        cap('near_leg', [hip, kn, an, tn], LEGW); cap('near_arm', [sh, en, hdn], ARMW)
        if a.ball: D.append(('ball', 'disc', pol(en, 4 + sway + 18, FORE * 0.72), ARMW * 0.62))
        kp.update(hip=hip, hip_n=hip, knee_n=kn, ankle_n=an, toe_n=tn, hip_f=hf, knee_f=kf_, ankle_f=af, toe_f=tf, neck=neck, head=head, shoulder_n=sh, elbow_n=en, hand_n=hdn)
    elif scene == 'kneel':
        kneeling = t >= 8; s = 1.25 if t >= 12 else 1.0
        if not kneeling:
            hip = (320.0, GROUND - THIGH - SHIN - 6); kn, an, tn = leg(hip, 3 * math.sin(t), 0); hf = (hip[0] - 4, hip[1]); kf_, af, tf = leg(hf, -3 * math.sin(t), 0)
            cap('far_leg', [hf, kf_, af, tf], LEGW)
        else:
            knee = (360.0, GROUND - LEGW * s / 2); hip = pol(knee, 180 + 38, THIGH * s)      # thigh rises back from the knee
            kn = knee; an = (knee[0] - SHIN * s, knee[1]); tn = (an[0] - FOOT * s * 0.8, an[1] - FOOT * s * 0.5)   # shin flat, foot trailing
        neck = pol(hip, 180 - (12 if kneeling else 0), SPINE * s); head = pol(neck, 180 - (30 if kneeling else 0), (HEADR + 4) * s); sh = pol(hip, 180 - (12 if kneeling else 0), (SPINE - 14) * s)
        en, hdn = arm(sh, 10, 25, s)
        cap('torso', [hip, neck], TORSOW * s); D.append(('head', 'disc', head, HEADR * s))
        cap('near_leg', [hip, kn, an, tn], LEGW * s); cap('near_arm', [sh, en, hdn], ARMW * s)
        kp.update(hip=hip, hip_n=hip, knee_n=kn, ankle_n=an, toe_n=tn, neck=neck, head=head, shoulder_n=sh, elbow_n=en, hand_n=hdn)
        if not kneeling: kp.update(hip_f=hf, knee_f=kf_, ankle_f=af, toe_f=tf)
    return D, kp

def render(D):
    im = Image.new('RGB', (W * SS, H * SS), BG); d = ImageDraw.Draw(im); S = lambda p: (p[0] * SS, p[1] * SS)
    for cls, kind, pts, w in D:
        col = (0xee, 0x56, 0x1a) if cls == 'ball' else C[cls]      # a shaded joint ball: a red-orange that is a little nearer the leg colour
        if kind == 'cap':
            r = w * SS / 2
            for p, q in zip(pts, pts[1:]): d.line([S(p), S(q)], fill=col, width=int(round(w * SS)))
            for p in pts: x, y = S(p); d.ellipse([x - r, y - r, x + r, y + r], fill=col)
        elif kind == 'disc':
            x, y = S(pts); r = w * SS; d.ellipse([x - r, y - r, x + r, y + r], fill=col)
        elif kind == 'ellipse':
            x, y = S(pts); rx, ry = w[0] * SS, w[1] * SS; d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=col)
    return im.resize((W, H), Image.BOX)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--scene', required=True, choices=['run', 'stand', 'belly', 'kneel']); ap.add_argument('--out', required=True)
    ap.add_argument('--glitch', type=int, default=0); ap.add_argument('--ball', action='store_true'); a = ap.parse_args()
    n = {'run': 40, 'stand': 12, 'belly': 12, 'kneel': 16}[a.scene]; os.makedirs(a.out, exist_ok=True); frames = []
    for t in range(n):
        D, kp = figure(a.scene, t, a); render(D).save(os.path.join(a.out, f'f_{t + 1:04d}.png'))
        frames.append({'i': t + 1, 'kp': {k: [round(v[0], 2), round(v[1], 2), 1] for k, v in kp.items()}})
    fig_h = SPINE + 2 * HEADR + 4 + THIGH + SHIN + 6 + LEGW / 2
    json.dump({'scene': a.scene, 'figure_height_px': round(fig_h, 1), 'w': W, 'h': H, 'frames': frames}, open(os.path.join(a.out, 'truth.json'), 'w'))
    print(f'{n} frames ({a.scene}) + truth.json -> {a.out}')

if __name__ == '__main__':
    main()
