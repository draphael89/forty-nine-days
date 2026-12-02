// Deva enemy art: builds the three art definitions and registers them with the shared frame cache
// (../../art/frames.js registerEnemyArt), so the shared enemy view draws a Sentinel or a Singer exactly
// as it draws a preta. Owner: DEVA enemy + boss builder (R5). DOM-free, bake time.
//
// Importing this module registers the art. It is NOT imported by ../../index.js (realm I's public
// API): tools/checks/enemies.mjs demands preta ramps for every type in ART, and deva art is on deva
// ramps. The deva layer (../index.js) imports it.
//
//   gilded_sentinel   clips + every clip again with the suffix '_p' (the peeled gold, below 50 % HP);
//                     DevaEnemy.play() picks the suffixed clip while `e.alt === '_p'`
//   halo_singer       clips; the wrath rim is the hoop in the wind-up
//   garland_swarm     EMPTY frames for the shared view (the deva layer draws the twelve flowers one by
//                     one); the flower sprites and the formation stills for the sheets live in garland.js

import { registerEnemyArt } from '../../art/frames.js';
import { paintSentinel, CLIPS as S_CLIPS, RIM_TAGS as S_RIM, REF as S_REF, STRIPS as S_STRIPS } from './sentinel.js';
import { paintSinger, CLIPS as H_CLIPS, RIM_TAGS as H_RIM, REF as H_REF, STRIPS as H_STRIPS } from './singer.js';
import { GARLAND_SHARED_CLIPS, paintEmpty, REF as G_REF } from './garland.js';

/** every clip of `clips` plus a copy named `<name>_p` whose frames carry `peeled: true` */
function withPeeled(clips) {
  const out = {};
  for (const [n, c] of Object.entries(clips)) {
    out[n] = c;
    out[n + '_p'] = { ...c, frames: c.frames.map((f) => ({ ...f, peeled: true })) };
  }
  return out;
}

export const SENTINEL_ART = Object.freeze({
  type: 'gilded_sentinel', paint: (pose, f) => paintSentinel(pose, { peeled: !!(f && f.peeled), noFloorClip: !!(f && f.noFloorClip) }),
  clips: withPeeled(S_CLIPS), rimTags: S_RIM, rimInner: null, ...S_REF, strips: S_STRIPS,
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['counter_wind', 1, 'rimA'], attack: ['slash', 1, 'rimA'] },
});
export const SINGER_ART = Object.freeze({
  type: 'halo_singer', paint: (pose) => paintSinger(pose), clips: H_CLIPS, rimTags: H_RIM, rimInner: null, ...H_REF, strips: H_STRIPS,
  refFrames: { idle: ['idle', 0, 'plain'], windup: ['windup', 2, 'rimA'], attack: ['sing', 0, 'plain'] },
});
export const GARLAND_ART = Object.freeze({
  type: 'garland_swarm', paint: () => paintEmpty(), clips: GARLAND_SHARED_CLIPS, rimTags: new Set(), rimInner: null, ...G_REF, strips: {}, refFrames: {},
});

export const DEVA_ART = Object.freeze({ gilded_sentinel: SENTINEL_ART, halo_singer: SINGER_ART, garland_swarm: GARLAND_ART });
for (const a of Object.values(DEVA_ART)) registerEnemyArt(a);

/** clip name -> '<name>_p' for the types with an alternate look (DevaEnemy.altNames) */
export const ALT_NAMES = Object.freeze({
  gilded_sentinel: Object.freeze(Object.fromEntries(Object.keys(S_CLIPS).map((n) => [n, n + '_p']))),
});
