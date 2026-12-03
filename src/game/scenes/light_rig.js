// Light rig (R4-fix): per-room lighting corrections from the round-4 critics, applied by the play scene AFTER the
// room's own bake and hooks. The rooms' light tables and env live in src/game/rooms/** (owned by the room
// builders); the round-4 lighting findings were filed against the renderer, so they are answered here, in the
// shell, as data: every entry cites its finding. The room owners should fold these into their room files and
// delete the entry (docs/contract-requests.md, "R4-fix · ENGINE-SHELL -> HUB / PRETA").
//
// A rig may hold:
//   look    env.look overrides, merged over the room's own (the URL still beats both: blind A/B)
//   tweak   [{ kind?, near?: [xTile, yTile], mul?, set?: {...} }]  change lights the room baked
//   add     lights appended to the room's (tile coordinates, like room markers)
//   frame   (renderer, cam, room) => void   per-frame calls (water shadow bands)
// DOM-free data + two small functions; deterministic (no clock, no RNG).
//
// Owner: SHELL (R4 fixer).

import { rampAt } from '../../engine/art/palette.js';
import { G as HUB, } from '../art/hub/kit.js';
import { WHEEL } from '../art/hub/far.js';

const hexInt = (h) => parseInt(String(h).replace('#', ''), 16) >>> 0;
const WATER_INK = rampAt('hub.mirror_water', 0);

/** upright slat bands for a low floor pool: 14 px period, 4 px dark (style-hub L1: "4 px dark / 10 px lit") */
const FLOOR_SLATS = Object.freeze({ spacing: -14, duty: 4 / 14, depth: 0.62, phase: 10 });

export const LIGHT_RIGS = Object.freeze({
  // ---- the Ford of Lamps -------------------------------------------------------------------------------------
  hub: {
    look: {
      // style-hub L1: the three niche-bounce pools reached the lip 20-30 light levels under the wall they come from.
      // The critic's number was 0.8 x 1.75 = 1.4; the hub owner then dimmed the cloister fills, so 2.6 is what brings
      // each pool to the wall's level on today's room (quay light-view luma 118-128 against a wall at 125-149).
      bounceK: 2.6,
      // style-hub L2: the Wheel and the moon (far planes) lie in the water directly under themselves, at 50 % (40 % sat inside the snap dither band and came out as a checker).
      // 4 scene rows per px of depth from 125 px above the waterline: the moon's centre lands ~21 px deep.
      waterFar: 0.5, waterFarScale: 4, waterFarSkip: 125,
      // style-hub L5: the forge and boat-lantern reflections sat at source value (this room has waterDark 0):
      // emitter cores are clamped one step down before the depth bands darken them further
      waterRefMax: 0.88,
      // style-hub P5 (sky twice as saturated as the play wall): NOT answered with look.sat. The far planes are painted
      // on exact palette steps, so a 15 % desaturation snaps straight back (measured: sky chroma 0.056 before and
      // after). The warm light work above lifts the play wall's chroma instead; the sky bands need a repaint (HUB).
    },
    tweak: [
      // style-hub L1: slat shadows from the gallery rail inside each floor pool
      { kind: 'bounce', set: { slats: FLOOR_SLATS } },
      // style-hub L4: the gate's moon pool threw a hard wedge across the gate wall and the forge floor
      { kind: 'moon', near: [80.5, 17.5], mul: 0.6 },
    ],
    add: [
      // style-hub L3 (a whole bay unlit between two shadow-casting lamps): the third mid-bay fill added here was
      // DROPPED on the hub owner's request. hub_room.js's two cloister fills no longer cast shadows (they sit at 0.22),
      // so there is no seam left to fill and the extra light only flattened the wall (style-hub V1).
      // style-hub L1: a moon patch on the court quay under the Wheel's hub, ~120 px wide, one step above the lip
      { kind: 'moonpatch', x: 59.4, y: 29.8, z: 7, radius: 64, color: '#c4cad8', intensity: 1.0 },
    ],
    // style-hub L2 (LOCK 4.4): the Wheel's spoke shadows cross the water as two flat bands of the darkest water step,
    // fanning toward the viewer from under the hub (the moon stands right of the hub, so they lean left)
    frame(renderer, cam) {
      if (typeof renderer.waterShadow !== 'function') return;
      const hubX = WHEEL.x - Math.floor(cam.x * HUB.K1) + Math.floor(cam.x);   // the hub's play-world x at this camera
      if (hubX < HUB.COURT_X0 + 40 || hubX > HUB.COURT_X1) return;             // only over the open court (the cloister hides the moon)
      renderer.waterShadow(hubX - 36, -0.6, 3.5, WATER_INK);
      renderer.waterShadow(hubX + 22, 0.3, 3, WATER_INK);
    },
  },
  // ---- Lantern Street ----------------------------------------------------------------------------------------
  lantern_street: {
    look: {
      // style-preta / blind-ab (LOCK 4.1, 4.4): the pools under the lanterns left the board face at luma 29 (master
      // 63): the floor read as one evenly lit strip. Pools up, so the face reaches the lit soot steps inside them.
      poolK: 1.5,
      // (style-preta / blind-ab "hazard tape": the R4 answer here, barSoft 0.6, is gone. R9: the room sets the soft
      // shaft itself, src/game/rooms/preta/grid.js PRETA_SHAFT)
    },
    tweak: [
      // LOCK 4.2: one dominant warm source where the action is: the big stall's pool (west screen) and the east
      // screen's big pool carry the frame; their light is cut into bands by the stall's posts and shelf
      { kind: 'pool', near: [96 / 16, 282 / 16], mul: 1.15, set: { slats: { spacing: -18, duty: 5 / 18, depth: 0.55, phase: 30 } } },
      { kind: 'pool', near: [1066 / 16, 282 / 16], mul: 1.1, set: { slats: { spacing: -18, duty: 5 / 18, depth: 0.55, phase: 30 } } },
    ],
  },
  ash_stair: { look: { poolK: 1.4 } },        // R9: barSoft moved into the room (PRETA_SHAFT)
  incense_garden: { look: { poolK: 1.4 } },
});

/**
 * The rig of a room (by id, with or without its realm prefix), or null.
 * @param {string} roomId
 */
export function rigFor(roomId) {
  const id = String(roomId ?? '').split('/').pop();
  return LIGHT_RIGS[id] ?? null;
}

/**
 * Apply a rig to a baked room's lights, in place. Tile coordinates become world px like bake.js does.
 * @param {{ lights: any[] }} baked @param {any} rig @returns {{ tweaked: number, added: number }}
 */
export function applyRig(baked, rig) {
  let tweaked = 0, added = 0;
  if (!rig) return { tweaked, added };
  for (const t of rig.tweak ?? []) {
    for (const L of baked.lights) {
      if (t.kind && L.kind !== t.kind) continue;
      if (t.near && (Math.abs(L.x - t.near[0] * 16) > 12 || Math.abs(L.y - t.near[1] * 16) > 12)) continue;
      if (t.mul !== undefined) L.intensity *= t.mul;
      if (t.set) Object.assign(L, t.set);
      tweaked++;
    }
  }
  for (const a of rig.add ?? []) {
    baked.lights.push({ id: 900 + added, x: a.x * 16, y: a.y * 16, z: a.z ?? 24, radius: a.radius ?? 96, color: hexInt(a.color), intensity: a.intensity ?? 1, flicker: a.flicker ?? 0, castsShadow: !!a.castsShadow, kind: a.kind ?? 'point', ...(a.slats ? { slats: a.slats } : {}) });
    added++;
  }
  return { tweaked, added };
}

/** The room's env with the rig's look merged over the room's own. @param {any} env @param {any} rig */
export function rigEnv(env, rig) {
  if (!rig || !rig.look) return env;
  return { ...env, look: { ...(env.look ?? {}), ...rig.look } };
}
