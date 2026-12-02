// Moha's Dreams: dream-copies of earlier enemies (DESIGN_LOCK: "3 translucent dream-copies of earlier
// enemies; each dream killed deals 6% of his max HP"). Owner: DEVA enemy + boss builder (R5). DOM-free.
//
// A dream IS the realm I enemy (same behaviour, same numbers, spawned into the shared enemy system by
// fight.js), wearing a dream art set: its painted frames re-toned onto the deva lilac and dusk-haze
// ramps, lightly emissive, with every second row of its darkest values lifted, so it reads as a
// translucent memory in the gilded light rather than as a solid preta. Wrath pixels (rims, lit beads)
// keep their colour: a dream's wind-up must still read as a wind-up (LOCK 2.4).
// Registering: importing this module adds 'dream:<type>' to the shared frame cache (registerEnemyArt).

import { ART, registerEnemyArt } from '../../enemies/art/frames.js';
import '../../enemies/art/index.js';
import { RAMPS } from '../../../engine/art/palette.js';
import { MAT } from '../../../engine/art/materials.js';

const LIL = RAMPS['deva.wilt_lilac'], HAZE = RAMPS['deva.dusk_haze'], SL = RAMPS['deva.shade_lilac'];
const WRATH = new Set(RAMPS['ui.wrath']);
/** dark -> light ladder of the dream tone */
const LADDER = [LIL[1], LIL[2], SL[1], SL[2], LIL[3], SL[3], HAZE[0], HAZE[1]];
export const DREAM_TYPES = Object.freeze(['needle_neck', 'bone_broker', 'lantern_moth']);

const luma = (c) => (((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 + (c & 255) * 114) / 1000;

/** re-tone a painted figure in place (bake time) */
export function dreamTone(fig) {
  const B = fig.buf, n = B.w * B.h;
  for (let i = 0; i < n; i++) {
    if (!B.color[i * 4 + 3]) continue;
    const c = (B.color[i * 4] << 16) | (B.color[i * 4 + 1] << 8) | B.color[i * 4 + 2];
    if (WRATH.has(c)) continue;
    const y = Math.floor(i / B.w);
    let k = Math.min(LADDER.length - 1, Math.floor((luma(c) / 255) * LADDER.length * 1.15));
    if (k < 2 && (y & 1)) k = 2;                                    // lift the darkest rows: a see-through look without speckle
    const o = LADDER[k];
    B.color[i * 4] = (o >> 16) & 255; B.color[i * 4 + 1] = (o >> 8) & 255; B.color[i * 4 + 2] = o & 255;
    B.color[i * 4 + 3] = MAT.ACTOR_EMISSIVE;
    B.data[i * 4 + 1] = Math.max(B.data[i * 4 + 1], 40);           // a faint glow of its own
  }
  fig.outline = LIL[0];
  return fig;
}

/** outline of a dream: re-tone the 1 px outline the base painter put down (tag 255) */
function toneOutline(fig) {
  const B = fig.buf, n = B.w * B.h;
  for (let i = 0; i < n; i++) if (fig.tag[i] === 255 && B.color[i * 4 + 3]) { B.color[i * 4] = (LIL[0] >> 16) & 255; B.color[i * 4 + 1] = (LIL[0] >> 8) & 255; B.color[i * 4 + 2] = LIL[0] & 255; }
}

export const DREAM_ART = {};
for (const t of DREAM_TYPES) {
  const base = ART[t];
  if (!base) continue;
  DREAM_ART[t] = Object.freeze({
    ...base, type: 'dream:' + t,
    paint: (pose, f) => { const out = base.paint(pose, f); dreamTone(out.fig); toneOutline(out.fig); return out; },
    refFrames: {},
  });
  registerEnemyArt(DREAM_ART[t]);
}
