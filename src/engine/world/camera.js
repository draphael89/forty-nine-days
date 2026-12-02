// Side-view follow camera. DOM-free, deterministic (shake hashes the tick, never Math.random),
// allocation-free per tick. Owner: PHYS. Numbers default to DESIGN_LOCK player.tuning.camera
// (tools/checks/world.mjs compares them); techniques from gameplay-feel.md §6/§8.3 and the
// Emberwick engine digest §6.
//
// - Horizontal: a look-ahead point `lookahead` px toward the committed direction; the direction
//   commits only after `flipAfter` px of travel the other way (turning on the spot never swings the
//   camera); the look offset eases over ~30 ticks; a dead zone of ±`deadzone` px around that point;
//   lerp `lerpX` per tick. Moves over 32 px in one tick (teleports) are not counted as travel.
// - Vertical (platform snapping): the anchor is the last ground height. While airborne the anchor
//   stays put unless the feet leave the [vWindow[0], vWindow[1]] band around it (then it follows the
//   band edge), or the body falls faster than `fallLookVy` (then it leads the fall by `fallLook` px).
//   Lerp `lerpY`, `lerpYLanding` on the landing tick, `lerpYFall` while leading a fall.
// - Look up / down: holding up or down for `lookHoldF` ticks while idle shifts `lookShift` px.
// - Zones (room `camera` markers): lock (clamp to the zone), offset (add ox, oy), vista (look toward
//   a point), blended over `zoneBlendF` ticks.
// - Arena lock: lockArena(x, y, w, h) eases the view onto the arena centre with a ±`bossFollow` px
//   soft follow, clamped to the arena; unlockArena() eases back.
// - Room clamp: the view never shows outside the room (a room smaller than the view is centred).
//   view(alpha) adds the trauma shake and kicks as WHOLE-pixel offsets, then clamps again, so the
//   rendered view also never leaves the room.
//
// The camera position is the float world px of the view's top-left; the renderer floors it per
// layer and shifts the remaining fraction in the present pass.
//
// R3 spine API kept: CAMERA_DEFAULTS, createCamera(opts), setBounds, snapTo, follow, shake, view,
// fields x y px py bounds look trauma seed tick.

import { hash3 } from '../core/rng.js';
import { VIEW_W, VIEW_H } from '../render/layers.js';

export const CAMERA_DEFAULTS = Object.freeze({
  // DESIGN_LOCK player.tuning.camera (the JSON wins on numbers; the world check compares them)
  lookahead: 48, flipAfter: 24, lerpX: 0.12, deadzone: 16, groundOffset: -40,
  vWindow: Object.freeze([-48, 64]), lerpY: 0.08, lerpYLanding: 0.15, lookHoldF: 30, lookShift: 64, bossFollow: 32,
  // DESIGN_LOCK player.tuning.shake_trauma
  maxShake: 8, shakeDecay: 1.6,
  // not in DESIGN_LOCK (PHYS choices, no verdict): gameplay-feel §8.3 "vy > 200 px/s"; digest §6 look-down 32 px,
  // manual look 160 px/s, zone blend 0.4 s, arena blend >= 0.6 s, teleport threshold 32 px, kick decay 14/s
  fallLookVy: 200, fallLook: 32, lerpYFall: 0.15, lookEase: 0.06, lookSpeed: 160 / 60,
  zoneBlendF: 24, arenaBlendF: 36, teleport: 32, kickDecay: 14,
});

/**
 * @typedef {{ mode: 'lock'|'offset'|'vista', x: number, y: number, w: number, h: number, ox?: number, oy?: number, px?: number, py?: number }} CameraZone  px
 */

/** @param {Partial<typeof CAMERA_DEFAULTS> & { seed?: number }} [opts] */
export function createCamera(opts = {}) {
  const t = { ...CAMERA_DEFAULTS, ...opts };
  const out = { x: 0, y: 0 };
  /** @type {CameraZone[]} */
  let zones = [];
  const cam = {
    T: t,
    /** current (end of tick) view top-left, world px (float) */
    x: 0, y: 0,
    /** previous tick, for interpolation */
    px: 0, py: 0,
    /** free-follow position before zones / arena (float) */
    fx: 0, fy: 0,
    /** room bounds in px */
    bounds: { x: 0, y: 0, w: VIEW_W, h: VIEW_H },
    look: 0,            // current look-ahead offset px
    lookDir: 1,         // committed look direction
    travelBack: 0,      // px travelled against lookDir since the last commit
    lastCx: NaN,
    anchorY: 0,         // platform-snap anchor (feet y)
    leadingFall: false,
    lookY: 0,           // manual look offset px
    lookHold: 0,
    trauma: 0,
    kickX: 0, kickY: 0,
    seed: opts.seed ?? 1,
    tick: 0,
    /** @type {CameraZone | null} */ zone: null,
    zoneW: 0,
    /** @type {{ x: number, y: number, w: number, h: number } | null} */ arena: null,
    arenaW: 0,
    /** debug: the band check result of the last follow (-1 above, 0 inside, 1 below) */
    band: 0,

    /** @param {number} x @param {number} y @param {number} w @param {number} h */
    setBounds(x, y, w, h) { cam.bounds.x = x; cam.bounds.y = y; cam.bounds.w = w; cam.bounds.h = h; },

    /** @param {CameraZone[]} list camera zones in px (from room camera markers) */
    setZones(list) { zones = list ?? []; cam.zone = null; cam.zoneW = 0; },

    /** Jump straight to centre a point (room entry, teleport); no smoothing. cy is the view centre y. */
    snapTo(cx, cy) {
      cam.x = cam.fx = cx - VIEW_W / 2; cam.y = cam.fy = cy - VIEW_H / 2; cam.look = 0; cam.travelBack = 0;
      cam.lastCx = NaN; cam.anchorY = cy - t.groundOffset; cam.lookY = 0; cam.lookHold = 0;
      cam.kickX = cam.kickY = 0;
      clamp(); cam.px = cam.x; cam.py = cam.y;
    },

    /** Lock onto a boss arena (px rect). */
    lockArena(x, y, w, h) { cam.arena = { x, y, w, h }; },
    unlockArena() { cam.arena = null; },

    /**
     * One tick of follow.
     * @param {{ cx: number, feetY: number, vx: number, vy?: number, facing: number, grounded: boolean,
     *           landed?: boolean, lookY?: number, idle?: boolean }} tg
     */
    follow(tg) {
      cam.px = cam.x; cam.py = cam.y; cam.tick++;
      // ---- horizontal: committed look direction ------------------------------------------------
      if (Number.isNaN(cam.lastCx)) { cam.lastCx = tg.cx; cam.lookDir = tg.facing < 0 ? -1 : 1; }
      const dx = tg.cx - cam.lastCx; cam.lastCx = tg.cx;
      if (Math.abs(dx) <= t.teleport && dx !== 0) {
        if (Math.sign(dx) === cam.lookDir) cam.travelBack = 0;
        else if ((cam.travelBack += Math.abs(dx)) >= t.flipAfter) { cam.lookDir = -cam.lookDir; cam.travelBack = 0; }
      }
      cam.look += (cam.lookDir * t.lookahead - cam.look) * t.lookEase;
      const d = tg.cx + cam.look - (cam.fx + VIEW_W / 2);
      if (d > t.deadzone) cam.fx += (d - t.deadzone) * t.lerpX;
      else if (d < -t.deadzone) cam.fx += (d + t.deadzone) * t.lerpX;
      // ---- vertical: platform snapping ------------------------------------------------------------
      const vy = tg.vy ?? 0;
      let k = t.lerpY;
      cam.band = 0;
      if (tg.grounded) { cam.anchorY = tg.feetY; cam.leadingFall = false; if (tg.landed) k = t.lerpYLanding; }
      else if (vy > t.fallLookVy) { cam.anchorY = tg.feetY + t.fallLook; cam.leadingFall = true; k = t.lerpYFall; }
      else {
        const rel = tg.feetY - cam.anchorY;
        if (rel < t.vWindow[0]) { cam.anchorY = tg.feetY - t.vWindow[0]; cam.band = -1; }
        else if (rel > t.vWindow[1]) { cam.anchorY = tg.feetY - t.vWindow[1]; cam.band = 1; }
        if (cam.leadingFall) k = t.lerpYFall;
      }
      // manual look up / down while idle
      const ly = tg.idle && tg.lookY ? tg.lookY : 0;
      cam.lookHold = ly !== 0 ? cam.lookHold + 1 : 0;
      const wantLook = cam.lookHold >= t.lookHoldF ? ly * t.lookShift : 0;
      cam.lookY += Math.max(-t.lookSpeed, Math.min(t.lookSpeed, wantLook - cam.lookY));
      const wantY = cam.anchorY + t.groundOffset + cam.lookY - VIEW_H / 2;
      cam.fy += (wantY - cam.fy) * k;
      // ---- zones ------------------------------------------------------------------------------------
      let zx = cam.fx, zy = cam.fy;
      const z = zoneAt(tg.cx, tg.feetY - 1);
      if (z === cam.zone) { if (z) cam.zoneW = Math.min(1, cam.zoneW + 1 / t.zoneBlendF); }
      else { cam.zoneW = Math.max(0, cam.zoneW - 1 / t.zoneBlendF); if (cam.zoneW === 0) cam.zone = z; }
      if (cam.zone && cam.zoneW > 0) {
        const s = smooth(cam.zoneW), Z = cam.zone;
        let tx = cam.fx, ty = cam.fy;
        if (Z.mode === 'offset') { tx += Z.ox ?? 0; ty += Z.oy ?? 0; }
        else if (Z.mode === 'vista') { tx = (cam.fx + ((Z.px ?? Z.x + Z.w / 2) - VIEW_W / 2)) / 2; ty = (cam.fy + ((Z.py ?? Z.y + Z.h / 2) - VIEW_H / 2)) / 2; }
        else if (Z.mode === 'lock') { tx = clampAxis(tx, Z.x, Z.w, VIEW_W); ty = clampAxis(ty, Z.y, Z.h, VIEW_H); }
        zx += (tx - zx) * s; zy += (ty - zy) * s;
      }
      // ---- arena lock ------------------------------------------------------------------------------
      if (cam.arena) cam.arenaW = Math.min(1, cam.arenaW + 1 / t.arenaBlendF);
      else cam.arenaW = Math.max(0, cam.arenaW - 1 / t.arenaBlendF);
      if (cam.arenaW > 0 && (cam.arena || cam.lastArena)) {
        const A = cam.arena ?? cam.lastArena;
        const acx = A.x + A.w / 2, acy = A.y + A.h / 2;
        const ox = Math.max(-t.bossFollow, Math.min(t.bossFollow, tg.cx - acx));
        const oy = Math.max(-t.bossFollow, Math.min(t.bossFollow, tg.feetY + t.groundOffset - acy));
        const ax = clampAxis(acx + ox - VIEW_W / 2, A.x, A.w, VIEW_W), ay = clampAxis(acy + oy - VIEW_H / 2, A.y, A.h, VIEW_H);
        const s = smooth(cam.arenaW);
        zx += (ax - zx) * s; zy += (ay - zy) * s;
      }
      if (cam.arena) cam.lastArena = cam.arena;
      cam.x = zx; cam.y = zy;
      // ---- feel ------------------------------------------------------------------------------------
      cam.trauma = Math.max(0, cam.trauma - t.shakeDecay / 60);
      const kd = Math.exp(-t.kickDecay / 60);
      cam.kickX *= kd; cam.kickY *= kd;
      if (Math.abs(cam.kickX) < 0.05) cam.kickX = 0;
      if (Math.abs(cam.kickY) < 0.05) cam.kickY = 0;
      clamp();
      // keep the free-follow state from drifting outside the room (so leaving a wall is immediate)
      cam.fx = clampAxis(cam.fx, cam.bounds.x, cam.bounds.w, VIEW_W);
      cam.fy = clampAxis(cam.fy, cam.bounds.y, cam.bounds.h, VIEW_H);
    },
    /** @type {{ x: number, y: number, w: number, h: number } | null} */
    lastArena: null,

    /** add trauma 0..1 (largest-per-tick policy belongs to the caller) */
    shake(amount) { cam.trauma = Math.min(1, Math.max(cam.trauma, amount)); },
    /** directional impulse in px (landing: 2-4 px down; hit: 2 px against the direction) */
    kick(dx, dy) { cam.kickX += dx; cam.kickY += dy; },

    /** whole-pixel shake offset for the current tick (deterministic) */
    shakeOffset(axis) {
      if (cam.trauma <= 0) return 0;
      const s = cam.trauma * cam.trauma * t.maxShake;
      return Math.round(s * ((hash3(cam.seed, cam.tick, axis) / 4294967296) * 2 - 1));
    },

    /**
     * Interpolated + shaken camera for rendering, clamped to the room. Returns a reused object.
     * @param {number} alpha
     */
    view(alpha) {
      out.x = cam.px + (cam.x - cam.px) * alpha + cam.shakeOffset(1) + Math.round(cam.kickX);
      out.y = cam.py + (cam.y - cam.py) * alpha + cam.shakeOffset(2) + Math.round(cam.kickY);
      const b = cam.bounds;
      out.x = clampAxis(out.x, b.x, b.w, VIEW_W);
      out.y = clampAxis(out.y, b.y, b.h, VIEW_H);
      return out;
    },
  };

  function zoneAt(x, y) {
    for (let i = 0; i < zones.length; i++) { const z = zones[i]; if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z; }
    return null;
  }
  function clamp() {
    const b = cam.bounds;
    cam.x = clampAxis(cam.x, b.x, b.w, VIEW_W);
    cam.y = clampAxis(cam.y, b.y, b.h, VIEW_H);
  }
  return cam;
}

/** clamp a view coordinate so [v, v + view) stays inside [lo, lo + size); a smaller room is centred */
export function clampAxis(v, lo, size, view) {
  return size <= view ? lo + (size - view) / 2 : Math.max(lo, Math.min(lo + size - view, v));
}

const smooth = (u) => u * u * (3 - 2 * u);

/**
 * Camera zones from a parsed room's `camera` markers (tiles -> px already done by parseRoom).
 * @param {import('./room.js').ParsedRoom} room
 * @returns {CameraZone[]}
 */
export function cameraZones(room) {
  return room.markers.filter((m) => m.type === 'camera').map((m) => ({
    mode: m.mode ?? 'lock', x: m.x, y: m.y, w: (m.w ?? 40) * 16, h: (m.h ?? 23) * 16,
    ox: m.ox, oy: m.oy, px: m.px !== undefined ? m.px * 16 : undefined, py: m.py !== undefined ? m.py * 16 : undefined,
  }));
}
