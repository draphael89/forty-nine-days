// node src/game/bosses/mother_of_hunger/dev/strip.mjs [--out out/mother] [--every 30] [--n 24] [--dmg 22] [--from 0]
// The boss fixture in Node: runs the real sim (brain.js) in the real arena (mothers_larder) with the shared-hit
// seam a play scene would use (a hit system passed in, boss.submit / afterResolve around resolve), a hero that walks
// the floor, and a damage driver; composites the room (compose.mjs, CPU sketch: no normals, no snap) with the boss
// view's sprites, rects and lights at sampled ticks, and writes a labelled contact strip at 1x plus a 2x copy.
// The renderer is the truth (capture the real game with scene=room&room=mothers_larder); this shows the motion and
// the whole fight's beats in one sheet. Owner: PRETA BOSS builder (R5).
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../../../../../tools/png.mjs';
import { Img } from '../../../../../tools/image.mjs';
import { PRETA_ROOMS } from '../../../rooms/preta/index.js';
import { buildRoom, composite } from '../../../art/preta/dev/compose.mjs';
import { createHitSystem } from '../../../../engine/phys/hitbox.js';
import { createEvents } from '../../../../engine/core/events.js';
import { createPlayerBody } from '../../../player/controller.js';
import { createMotherOfHunger } from '../brain.js';
import { createMotherView } from '../view.js';
import { ARENA } from '../data.js';
import { bellySeedOf } from '../index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', join(ROOT, 'out', 'mother')), EVERY = +arg('--every', '30'), N = +arg('--n', '24'), DMG = +arg('--dmg', '22'), FROM = +arg('--from', '0');
mkdirSync(OUT, { recursive: true });

const built = buildRoom(PRETA_ROOMS.mothers_larder, 7);
const baseRt = built.rt;
const ev = createEvents(), hits = createHitSystem({ events: null });
const boss = createMotherOfHunger({ events: ev, hits, seed: built.roomSeed });
boss.reset(built.room.map, { seed: built.roomSeed, tick: 0 });
const view = createMotherView(null, { seed: built.roomSeed, bellySeed: bellySeedOf(built.roomSeed) });
const P = createPlayerBody(90, ARENA.FLOOR); P.hp = 1e6; P.maxHp = 1e6; P.id = 1; P.joss = 100;
const flipCache = new Map();
const flipped = (reg) => { let f = flipCache.get(reg); if (f) return f; const b = reg.buf, c = { w: b.w, h: b.h, color: new Uint8Array(b.color.length), data: new Uint8Array(b.data.length) }; for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const s = (y * b.w + x) * 4, d = (y * b.w + b.w - 1 - x) * 4; for (let k = 0; k < 4; k++) { c.color[d + k] = b.color[s + k]; c.data[d + k] = b.data[s + k]; } } f = { w: b.w, h: b.h, buf: c }; flipCache.set(reg, f); return f; };
let simTick = 0;
built.rt = { draw: (r, t, cam, p) => {
  baseRt.draw(r, t, cam, p);
  const wrap = { ...r, sprite: (reg, x, y, layer, z, flip) => r.sprite(flip ? flipped(reg) : reg, x, y, layer), rect: r.rect, light: r.light, particle: r.particle };
  view.lights(wrap, boss, simTick); view.draw(wrap, boss, 1, simTick);
  // the hero stand-in: a 12 x 28 ink box with a cyan slit (the real rig is the game's)
  r.rect(Math.round(P.x), Math.round(P.y), 12, 28, 5, 200, 0x1a1626, 129, 0, 4); r.rect(Math.round(P.x) + 7, Math.round(P.y) + 5, 3, 1, 5, 201, 0x7ff6ff, 132, 0.6, 4);
} };
const frames = [], labels = [];
for (let t = 0; t <= FROM + EVERY * (N - 1) && boss.mode !== 'gone'; t++) {
  simTick = t;
  const tx = 60 + (((t / 240) | 0) * 137) % 520;
  if (Math.abs(P.x - tx) > 3) P.moveX(built.room.map, Math.sign(tx - P.x) * 2);
  hits.beginTick(); hits.hurtbox(1, 1, P.x, P.y, P.w, P.h, P);
  boss.update(1 / 60, t, { map: built.room.map, player: P, wallet: P });
  boss.submit(hits); hits.resolve(); boss.afterResolve(hits);
  if (P.iframes > 0) P.iframes--;
  baseRt.update(1 / 60, t, P);
  if (DMG && t % 36 === 0 && !boss.invulnerable()) boss.partHit(boss.head, { damage: DMG, flags: 0 });
  if (t >= FROM && (t - FROM) % EVERY === 0) { frames.push(composite(built, 0, 8, 'lit')); labels.push(`t${t} P${boss.phase + 1} ${boss.mode} ${boss.atk || ''}`.trim()); }
}
const cols = 4, rows = Math.ceil(frames.length / cols), W = 640, H = 360, LH = 10;
const sheet = new Img(cols * W, rows * (H + LH), 0x0b0a12);
frames.forEach((f, i) => { const ox = (i % cols) * W, oy = Math.floor(i / cols) * (H + LH) + LH; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, d = ((oy + y) * sheet.w + ox + x) * 4; sheet.rgba[d] = f.rgba[s]; sheet.rgba[d + 1] = f.rgba[s + 1]; sheet.rgba[d + 2] = f.rgba[s + 2]; sheet.rgba[d + 3] = 255; } sheet.text(labels[i], ox + 2, oy - LH + 1, 0xe6e1d2, 1); });
const file = join(OUT, `fight-strip-${FROM}.png`);
writeFileSync(file, encodePng(sheet.w, sheet.h, sheet.rgba));
console.log(file, frames.length, 'frames;', labels.join(' | '));
