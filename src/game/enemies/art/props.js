// Small enemy props painted in code: the Broker's coins, the Moth's burning paper, a Joss mote.
// Owner: ENEMY builder (R4). DOM-free, baked once.
//
// A coin and a burning scrap are ACTIVE HITBOXES, so they carry wrath (LOCK 2.4): the coin a 1 px
// rim, the scrap a magenta line under it ("a magenta floor line means jump or leave").

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { rampAt } from '../../../engine/art/palette.js';

const R = (n, i) => rampAt('preta.' + n, i), W = (i) => rampAt('ui.wrath', i);

/**
 * R9 change 4: the Preta enemies' reserved rim colour, bone ivory (preta.bone_ochre 4, #e0cfa0). It is the palest
 * step every Preta enemy already carries (so no frame gains a fourth ramp), it is neither soul cyan nor wrath, and the
 * 2-tick hit flash (pure white) is a step above it. The pale tint after the flash is this same ivory: it brightens the
 * whole body toward the rim, so the flash still reads as the body changing, not the edge.
 */
export const RIM_PALE = R('bone_ochre', 4);

/**
 * R9 change 4: a 1 px pale rim painted into a finished figure's outline on the lit side and top only (the outline
 * pixels with a body pixel right of them or under them: the key is upper left, as paint.js band()). Not the whole
 * contour, which would flatten the form. The pixel stays an outline (tag 255), so the wrath rim and the elite halo
 * still replace it in their variants. Emissive 0 (it never feeds the bloom: #e0cfa0 sits under the 0.9 bright-pass
 * threshold) but on an emitter-flagged material, whose only rule is "never darker than its paint": as a plain actor
 * pixel the dim Preta rooms took the ivory down to the body's own tan and the rim vanished (round-9 lane E, first
 * capture). MAT.FX, not MAT.ACTOR_EMISSIVE: withHalo() skips ACTOR_EMISSIVE outline pixels, and an elite's gold halo
 * must still cover the rim.
 * Call after finishOutline(), before markRim() or after it (the wrath mask is separate).
 * @param {any} fig paint.js Fig @param {Set<number>} [skip] tags whose outline stays dark (emitters, far limbs)
 * @param {number} [color] @returns {number} pixels painted
 */
export function litRim(fig, skip = null, color = RIM_PALE) {
  const { w, h, tag, edge, buf } = fig;
  const body = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const t = tag[y * w + x]; return t !== 0 && t !== 255 && !(skip && skip.has(t)); };
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (tag[i] !== 255 || (skip && skip.has(edge[i]))) continue;
    if (!body(x + 1, y) && !body(x, y + 1)) continue;
    buf.set(x, y, color, MAT.FX, buf.hf[i], 0, 0, 0);
    n++;
  }
  return n;
}

function grid(rows, key, anchor) {
  const h = rows.length, w = rows[0].length, b = new PixelBuf(w, h, MAT.ACTOR);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = key[rows[y][x]]; if (k) b.set(x, y, k[0], k[1] ?? MAT.ACTOR, k[2] ?? 4, k[3] ?? 0, 0, 0); }
  return { buf: b, ax: anchor[0], ay: anchor[1] };
}

const COIN_KEY = { o: [R('rust_copper', 0)], d: [R('rust_copper', 2)], c: [R('rust_copper', 3)], l: [R('rust_copper', 4)], m: [W(2), MAT.ACTOR_EMISSIVE, 5, 128], n: [W(1), MAT.ACTOR_EMISSIVE, 5, 85] };
const PAPER_KEY = { y: [R('lantern_vermilion', 4), MAT.ACTOR_EMISSIVE, 4, 128], o: [R('lantern_vermilion', 3), MAT.ACTOR_EMISSIVE, 4, 110], r: [R('lantern_vermilion', 2), MAT.ACTOR_EMISSIVE, 3, 60], k: [R('rust_copper', 0), MAT.PAPER, 2, 0], m: [W(2), MAT.ACTOR_EMISSIVE, 2, 128], n: [W(1), MAT.ACTOR_EMISSIVE, 2, 85] };
// R4-fix (motion critic 20): the Joss drop is a folded gold spirit-paper with a dark edge and one pearl glint.
// It was a 3 x 4 pearl diamond at emissive 100 that the light pass bleached to a white 2 x 2 square.
const JOSS_KEY = { p: [rampAt('ui.pickup_pearl', 1), MAT.ACTOR_EMISSIVE, 5, 70], g: [rampAt('ui.light_earth_yellow', 2), MAT.ACTOR, 4, 24], y: [rampAt('ui.light_earth_yellow', 1), MAT.ACTOR, 3, 12], o: [rampAt('ui.light_earth_yellow', 0), MAT.ACTOR, 2, 0] };

/** name -> { buf, ax, ay } */
export const PROPS = Object.freeze({
  // coin: face-on, three-quarter, edge-on (it spins), each with the wrath rim bright and dim
  coin0a: grid(['.mmm.', 'mlccm', 'mcdcm', 'mcddm', '.mmm.'], COIN_KEY, [2.5, 2.5]),
  coin0b: grid(['.nnn.', 'nlccn', 'ncdcn', 'ncddn', '.nnn.'], COIN_KEY, [2.5, 2.5]),
  coin1a: grid(['.mm.', 'mlcm', 'mcdm', 'mcdm', '.mm.'], COIN_KEY, [2, 2.5]),
  coin1b: grid(['.nn.', 'nlcn', 'ncdn', 'ncdn', '.nn.'], COIN_KEY, [2, 2.5]),
  coin2a: grid(['.m.', 'mlm', 'mcm', 'mdm', '.m.'], COIN_KEY, [1.5, 2.5]),
  coin2b: grid(['.n.', 'nln', 'ncn', 'ndn', '.n.'], COIN_KEY, [1.5, 2.5]),
  // burning scrap: two flicker frames, a wrath line under it
  paper0a: grid(['..y..', '.yo..', '.oyr.', 'kork.', 'mmmmm'], PAPER_KEY, [2.5, 4]),
  paper1a: grid(['.y...', '.oy..', '.ryo.', '.kro.', 'mmmmm'], PAPER_KEY, [2.5, 4]),
  paper0b: grid(['..y..', '.yo..', '.oyr.', 'kork.', 'nnnnn'], PAPER_KEY, [2.5, 4]),
  paper1b: grid(['.y...', '.oy..', '.ryo.', '.kro.', 'nnnnn'], PAPER_KEY, [2.5, 4]),
  // dying scrap: an ember
  paper2a: grid(['.....', '.....', '..o..', '.rkr.', 'nnnnn'], PAPER_KEY, [2.5, 4]),
  joss: grid(['.ooo.', 'oggpo', 'ogyyo', 'oyyyo', '.ooo.'], JOSS_KEY, [2.5, 4]),
});
