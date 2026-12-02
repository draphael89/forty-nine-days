// Realm III hazards: the Halo Singer's song rings. Owner: DEVA enemy + boss builder (R5). DOM-free;
// fixed pool, nothing allocated per tick.
//
//   RING  "Song Ring" (DESIGN_LOCK halo_singer): a ring that grows 2 px per tick from the singer's hoop,
//         open over GAP degrees on the side the singer faced when it sang (the side that faces AWAY
//         from the singer's body: the open hoop it holds out), tilted gap_tilt_deg above level. The
//         singer hovers above head height, so the gap passes just over a hero who stands still: jump or
//         dash into it (DESIGN_LOCK weakness). The ring is an active hitbox for its
//         whole life (LOCK 2.4: it carries a 1 px wrath edge). Rings stack: a singer sings again
//         before its last ring has left the room.
//
// Hit route: the shared enemy system submits one box per enemy per tick, and a ring is a curve, so a
// ring tests the player's box ANALYTICALLY (the arc samples inside the box, outside the gap) and,
// only when it touches, submits one small box on the touching point into the hit system. One ring
// is one attack id (hit-once); dash i-frames are the hit system's canHit, as for every enemy attack.
// Ids come from sys.newId() and sit in sys.byId, so sys.attackInfo() names the singer (kind 'touch').

import { TEAM } from '../../../engine/phys/hitbox.js';
import { DEVA_VERB, DEVA_TUNING } from './data.js';

const V = DEVA_VERB.halo_singer, T = DEVA_TUNING.halo_singer;
const RINGS = 24;
const TAU = Math.PI * 2;

/** wrap an angle to (-PI, PI] */
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a <= -Math.PI) a += TAU; return a; };

/** @param {any} sys the shared enemy system (newId, byId, events) */
export function createDevaHazards(sys) {
  /** @type {any[]} */ const rings = [];
  for (let i = 0; i < RINGS; i++) rings.push({ alive: false, id: 0, attackId: 0, ownerId: 0, owner: null, x: 0, y: 0, r: 0, gapA: 0, gapHalf: 0, w: T.ring_w, age: 0, dmg: 0, hit: false, maxR: T.ring_life_px });
  const hx = [0, 0];

  /** is the point at angle `a` on the ring inside the gap */
  const inGap = (q, a) => Math.abs(wrap(a - q.gapA)) <= q.gapHalf;

  /**
   * Does the ring touch the box [bx, by, bw, bh]? Writes the touching point into hx. Analytic: the
   * annulus must reach the box, then the arc inside the box (sampled 1 px apart) must leave the gap.
   */
  function touches(q, bx, by, bw, bh) {
    const r0 = q.r - q.w / 2, r1 = q.r + q.w / 2;
    // nearest and farthest box points from the centre
    const nx = Math.max(bx, Math.min(q.x, bx + bw)), ny = Math.max(by, Math.min(q.y, by + bh));
    const dmin = Math.hypot(nx - q.x, ny - q.y);
    const fx = Math.abs(bx - q.x) > Math.abs(bx + bw - q.x) ? bx : bx + bw, fy = Math.abs(by - q.y) > Math.abs(by + bh - q.y) ? by : by + bh;
    const dmax = Math.hypot(fx - q.x, fy - q.y);
    if (dmin > r1 || dmax < r0) return false;
    // the arc's angular range over the box: from the four corners (a box never wraps round a ring this size)
    let lo = Infinity, hi = -Infinity;
    const base = Math.atan2(by + bh / 2 - q.y, bx + bw / 2 - q.x);
    for (let k = 0; k < 4; k++) {
      const cx = (k & 1) ? bx + bw : bx, cy = (k & 2) ? by + bh : by;
      const a = wrap(Math.atan2(cy - q.y, cx - q.x) - base);
      if (a < lo) lo = a; if (a > hi) hi = a;
    }
    if (dmin < 1) { lo = -Math.PI; hi = Math.PI; }
    const step = 1 / Math.max(4, q.r);
    for (let a = lo; a <= hi; a += step) {
      const A = base + a;
      if (inGap(q, A)) continue;
      const px = q.x + Math.cos(A) * q.r, py = q.y + Math.sin(A) * q.r;
      if (px >= bx - q.w / 2 && px <= bx + bw + q.w / 2 && py >= by - q.w / 2 && py <= by + bh + q.w / 2) { hx[0] = px; hx[1] = py; return true; }
    }
    return false;
  }

  const H = {
    rings,
    /**
     * A new ring from the owner's hoop. @param {any} owner @param {number} x @param {number} y centre
     * @param {number} facing +1 / -1: the gap is centred on this side (angle 0 or PI)
     */
    ring(owner, x, y, facing, o = {}) {
      let q = null;
      for (const s of rings) if (!s.alive) { q = s; break; }
      if (!q) { let old = rings[0]; for (const s of rings) if (s.age > old.age) old = s; q = old; sys.hits?.endAttack(q.attackId); }
      q.alive = true; q.id = sys.newId(); q.attackId = q.id * 64; q.ownerId = owner ? owner.id : 0; q.owner = owner;
      q.x = x; q.y = y; q.r = o.r0 ?? 6; q.age = 0; q.hit = false; q.dmg = o.dmg ?? (owner?.D?.damage ?? 12);
      const tilt = (o.gapTiltDeg ?? T.gap_tilt_deg) * Math.PI / 180;
      q.gapA = facing < 0 ? Math.PI - tilt : tilt; q.gapHalf = ((o.gapDeg ?? T.gap_deg) / 2) * Math.PI / 180;
      q.w = o.w ?? T.ring_w; q.maxR = o.maxR ?? T.ring_life_px; q.speed = o.speed ?? V.ring_px_f;
      sys.byId.set(q.id, q);
      sys.events?.emit('sfx', 'song_ring', Math.round(x), Math.round(y));
      return q;
    },
    update() {
      for (const q of rings) {
        if (!q.alive) continue;
        q.age++; q.r += q.speed;
        if (q.r > q.maxR) H.kill(q);
      }
    },
    kill(q) { if (!q.alive) return; q.alive = false; sys.hits?.endAttack(q.attackId); sys.byId.delete(q.id); },
    /** submit the touching rings' boxes (between beginTick and resolve). player = { id, x, y, w, h } */
    submit(h, player) {
      if (!player || player.hp <= 0) return;
      for (const q of rings) {
        if (!q.alive || q.hit) continue;
        if (touches(q, player.x, player.y, player.w, player.h)) h.hitbox(q.attackId, q.id, TEAM.ENEMY, Math.round(hx[0]) - 2, Math.round(hx[1]) - 2, 4, 4, q.dmg, 120, 80, 5, 0, TEAM.PLAYER);
      }
    },
    /** after resolve: a ring that connected stops hurting (it keeps growing, harmless) */
    afterResolve(h, player) {
      if (!player) return;
      const pid = player.id ?? 1;
      for (const q of rings) if (q.alive && !q.hit && h.hasHit(q.attackId, pid)) q.hit = true;
    },
    clear() { for (const q of rings) if (q.alive) H.kill(q); },
    count() { let n = 0; for (const q of rings) if (q.alive) n++; return n; },
    /** analytic test, exposed for the checks */
    touches,
    inGap,
  };
  return H;
}
