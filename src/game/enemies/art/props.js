// Small enemy props painted in code: the Broker's coins, the Moth's burning paper, a Joss mote.
// Owner: ENEMY builder (R4). DOM-free, baked once.
//
// A coin and a burning scrap are ACTIVE HITBOXES, so they carry wrath (LOCK 2.4): the coin a 1 px
// rim, the scrap a magenta line under it ("a magenta floor line means jump or leave").

import { PixelBuf } from '../../../engine/art/pixelbuf.js';
import { MAT } from '../../../engine/art/materials.js';
import { rampAt } from '../../../engine/art/palette.js';

const R = (n, i) => rampAt('preta.' + n, i), W = (i) => rampAt('ui.wrath', i);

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
