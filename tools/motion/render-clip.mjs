// Render a clip through the engine's own rig + rasteriser (one source of truth), for review and
// for testing the motion pipeline. Owner: ART (R3). animation-motion.md §5.
//
//   node tools/motion/render-clip.mjs --clip run|idle|<clip.json> [--out out/motion/run] [--scale 4]
//        -> strip-albedo.png (1x), strip-snapped.png (1x, preta), strip-shifted.png (frames shifted by
//           root travel in 40 px cells), and a 4x copy of each (*-4x.png); clip.json (joint angles)
//   node tools/motion/render-clip.mjs --clip run --mannequin --ticks 60 --scale 8 --out out/motion/mq
//        -> f_0001.png ... one per tick, colour-coded mannequin (near limbs red-orange, far blue,
//           torso grey, head white) on flat #d4d4d4, in place (treadmill); truth.json (per frame:
//           joint px in the image, quantised world angles, local rot); rig.json (for retarget/overlay)
//   --rig-json <path>  only write the rig description

import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRig, createPose, rasterize, rigBuffer, partMask, loadClip, HERO_RIG, HERO_CLIPS, heroClipJSON, MANNEQUIN, stillPose } from '../../src/engine/anim/index.js';
import { renderPreview } from '../../src/engine/art/index.js';
import { encodePng } from '../png.mjs';
import { Img } from '../image.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(k);
const CLIP = arg('--clip', 'run'), OUT = arg('--out', join(ROOT, 'out', 'motion', CLIP.replace(/\W+/g, '_'))), S = Number(arg('--scale', has('--mannequin') ? '8' : '4'));

const rigJSON = () => ({ id: HERO_RIG.id, H: HERO_RIG.H, joints: HERO_RIG.joints.map((j) => ({ name: j.name, parent: j.parent, off: j.off, rest: j.rest })) });
if (arg('--rig-json')) { writeFileSync(arg('--rig-json'), JSON.stringify(rigJSON(), null, 1)); console.log('rig ->', arg('--rig-json')); process.exit(0); }

const clip = HERO_CLIPS[CLIP] ?? loadClip(JSON.parse(readFileSync(CLIP, 'utf8')));
const clipJSON = HERO_CLIPS[CLIP] ? heroClipJSON(CLIP) : JSON.parse(readFileSync(CLIP, 'utf8'));
mkdirSync(OUT, { recursive: true });
const save = (name, img) => { writeFileSync(join(OUT, name), encodePng(img.w, img.h, img.rgba)); return join(OUT, name); };
const up = (img, k) => { const o = new Img(img.w * k, img.h * k); o.blit(img.rgba, img.w, img.h, 0, 0, k); return o; };

if (has('--mannequin')) {
  const rig = createRig(HERO_RIG), p = createPose(rig), b = rigBuffer(rig);
  const skip = partMask(rig, MANNEQUIN.hide);
  const ramps = {};
  for (const [part, cls] of Object.entries(MANNEQUIN.parts)) ramps[part] = new Int32Array(8).fill(MANNEQUIN[cls]);
  const ticks = Number(arg('--ticks', String(clip.length * 3)));
  const W = b.w * S, H = b.h * S, truth = { fps: 60, scale: S, anchor: [HERO_RIG.buf.ax * S, HERO_RIG.buf.ay * S], clip: clip.id, frames: [] };
  for (let t = 0; t < ticks; t++) {
    rig.sample(clip, t, p);
    rasterize(rig, p, b, { facing: 1, ramps, skip, outline: false });
    const img = new Img(W, H, MANNEQUIN.bg);
    const px = renderPreview(b, 'albedo');
    img.blit(px, b.w, b.h, 0, 0, S);
    writeFileSync(join(OUT, `f_${String(t + 1).padStart(4, '0')}.png`), encodePng(W, H, img.rgba));
    const kp = {}, world = {}, rot = {};
    HERO_RIG.joints.forEach((j, i) => { kp[j.name] = [(HERO_RIG.buf.ax + rig.sx[i]) * S, (HERO_RIG.buf.ay + rig.sy[i]) * S]; world[j.name] = rig.qW[i]; rot[j.name] = Math.round(p.rot[i] * 100) / 100; });
    truth.frames.push({ i: t + 1, tick: t, frame: clip.frames.findIndex((_, k) => k === clip.frames.length - 1 || clip.starts[k + 1] > (t % clip.length)), kp, world, rot });
  }
  writeFileSync(join(OUT, 'truth.json'), JSON.stringify(truth));
  writeFileSync(join(OUT, 'rig.json'), JSON.stringify(rigJSON(), null, 1));
  console.log(`${ticks} mannequin frames ${W}x${H} + truth.json + rig.json -> ${OUT}`);
} else {
  const n = clip.frames.length, rig = createRig(HERO_RIG), p = createPose(rig), b = rigBuffer(rig);
  const speed = clip.source?.speed ?? 0, cell = 40;
  const A = new Img(n * b.w, b.h, 0x2a2836), Sn = new Img(n * b.w, b.h, 0x2a2836), Sh = new Img(n * cell + b.w, b.h, 0x2a2836);
  for (let f = 0; f < n; f++) {
    stillPose(rig, clip, f, 1, p); rasterize(rig, p, b, { facing: 1 });
    A.blit(renderPreview(b, 'albedo'), b.w, b.h, f * b.w, 0, 1);
    Sn.blit(renderPreview(b, 'snapped', { palette: 'preta' }), b.w, b.h, f * b.w, 0, 1);
    const travel = Math.round(speed / 60 * clip.starts[f]);
    Sh.fill(f * cell, HERO_RIG.buf.ay, cell, 1, 0x5a5666);
    Sh.blit(renderPreview(b, 'albedo'), b.w, b.h, f * cell + travel - cell / 2, 0, 1);
  }
  const files = [save('strip-albedo.png', A), save('strip-snapped.png', Sn), save('strip-shifted.png', Sh), save('strip-albedo-4x.png', up(A, S)), save('strip-shifted-4x.png', up(Sh, S))];
  writeFileSync(join(OUT, 'clip.json'), JSON.stringify(clipJSON, null, 1));
  console.log(files.join('\n'));
}
