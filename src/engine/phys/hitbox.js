// Hit / hurt boxes with teams, per-attack hit-once sets, i-frame and hitstop hooks, knockback.
// DOM-free, allocation-free per tick (fixed pools). Owner: PHYS.
//
// Each tick:
//   hits.beginTick()
//   hits.hurtbox(ownerId, team, x, y, w, h, target)          every hittable body (target = the entity)
//   hits.hitbox(attackId, ownerId, team, x, y, w, h, damage, knockX, knockY, hitstop, flags, mask?)
//   hits.resolve()  -> number of hits; calls onHit(hit) for each, emits events
//   hits.endAttack(attackId)                                  when the swing ends (forgets its hit-once set)
//
// Rules:
// - An attack instance (attackId) hits each target at most once until endAttack(attackId), no
//   matter how many ticks its box overlaps the target (per-attack hit-once set).
// - `mask` is the set of teams the hitbox may hit (bit flags; default: every team but its own).
//   An owner never hits itself.
// - i-frame hook: canHit(target, hit) (default: not target.invuln and not target.iframes > 0). A blocked
//   hit is NOT recorded in the hit-once set, so the same swing can still connect when i-frames end.
// - Order is deterministic: hitboxes by (attackId, submission order), hurtboxes by ownerId.
// - Knockback: knockX is signed away from the attacker's box centre (or by `flags & HITF.FORCE_DIR`
//   using the sign of knockX as given). Default apply: target.vx = kx, target.vy = -knockY; a target
//   with onHit(hit) returning true handles it itself.
// - Events: 'hit' (attackerId, targetId, damage, flags) per hit; after resolve, one 'hitstop'
//   (frames) with the LONGEST hitstop of the tick (Emberwick digest §6 "largest only" rule).
//   The feel bridge turns 'hitstop' into loop.hitstop(n).

/** Teams (bit flags). */
export const TEAM = Object.freeze({ PLAYER: 1, ENEMY: 2, NEUTRAL: 4, HAZARD: 8, ALL: 15 });
/** Hit flags (the 'hit' event's flags: bit0 crit, bit1 finisher, bit2 heavy; bit3 forces knock direction). */
// INTEGRATOR R4 (contract request ENEMY -> PHYS): PLUNGE is an engine flag now (bit 16: the value COMBAT's HITX.PLUNGE
// and the enemies' HITF_PLUNGE already used). Bits 32 and up stay the game's (src/game/combat/weapons.js HITX).
export const HITF = Object.freeze({ CRIT: 1, FINISHER: 2, HEAVY: 4, FORCE_DIR: 8, PLUNGE: 16 });

/**
 * @typedef {Object} Hit  (one reused object; copy what you keep)
 * @property {number} attackId @property {number} attackerId @property {number} targetId @property {any} target
 * @property {number} damage @property {number} flags @property {number} knockX signed px/s @property {number} knockY px/s up
 * @property {number} hitstop @property {number} x @property {number} y  contact point (overlap centre)
 */

/**
 * @param {{ capacity?: number, attacks?: number, perAttack?: number,
 *           events?: { emit: Function } | null,
 *           canHit?: (target: any, hit: Hit) => boolean,
 *           onHit?: (hit: Hit) => void }} [opts]
 */
export function createHitSystem(opts = {}) {
  const CAP = opts.capacity ?? 256;
  const SLOTS = opts.attacks ?? 64, PER = opts.perAttack ?? 32;
  const events = opts.events ?? null;

  // hurtboxes
  const hOwner = new Int32Array(CAP), hTeam = new Uint8Array(CAP), hBox = new Int32Array(CAP * 4), hOrder = new Int32Array(CAP);
  /** @type {any[]} */ const hTarget = new Array(CAP).fill(null);
  let nHurt = 0;
  // hitboxes
  const aId = new Int32Array(CAP), aOwner = new Int32Array(CAP), aTeam = new Uint8Array(CAP), aMask = new Uint8Array(CAP), aBox = new Int32Array(CAP * 4);
  const aDmg = new Float64Array(CAP), aKx = new Float64Array(CAP), aKy = new Float64Array(CAP), aStop = new Int32Array(CAP), aFlags = new Int32Array(CAP), aOrder = new Int32Array(CAP);
  let nHit = 0;
  // hit-once sets
  const sAttack = new Int32Array(SLOTS).fill(-1), sCount = new Int32Array(SLOTS), sTargets = new Int32Array(SLOTS * PER), sAge = new Int32Array(SLOTS);
  let clock = 0;

  /** @type {Hit} */
  const hit = { attackId: 0, attackerId: 0, targetId: 0, target: null, damage: 0, flags: 0, knockX: 0, knockY: 0, hitstop: 0, x: 0, y: 0 };

  const sys = {
    TEAM, HITF,
    /** i-frame hook (replaceable) */
    canHit: opts.canHit ?? ((t) => !(t && (t.invuln || t.iframes > 0))),
    /** @type {null | ((hit: Hit) => void)} called for every hit after knockback */
    onHit: opts.onHit ?? null,
    /** hits recorded this tick (after resolve) */
    hitsThisTick: 0,
    /** longest hitstop requested this tick (after resolve) */
    hitstopThisTick: 0,

    beginTick() { for (let i = 0; i < nHurt; i++) hTarget[i] = null; nHurt = 0; nHit = 0; clock++; },

    /** @returns {boolean} false if the pool is full */
    hurtbox(ownerId, team, x, y, w, h, target = null) {
      if (nHurt >= CAP) return false;
      const i = nHurt++;
      hOwner[i] = ownerId; hTeam[i] = team; hTarget[i] = target;
      hBox[i * 4] = x | 0; hBox[i * 4 + 1] = y | 0; hBox[i * 4 + 2] = w | 0; hBox[i * 4 + 3] = h | 0;
      return true;
    },

    /** @returns {boolean} false if the pool is full */
    hitbox(attackId, ownerId, team, x, y, w, h, damage, knockX = 0, knockY = 0, hitstop = 0, flags = 0, mask = TEAM.ALL & ~team) {
      if (nHit >= CAP) return false;
      const i = nHit++;
      aId[i] = attackId; aOwner[i] = ownerId; aTeam[i] = team; aMask[i] = mask;
      aBox[i * 4] = x | 0; aBox[i * 4 + 1] = y | 0; aBox[i * 4 + 2] = w | 0; aBox[i * 4 + 3] = h | 0;
      aDmg[i] = damage; aKx[i] = knockX; aKy[i] = knockY; aStop[i] = hitstop | 0; aFlags[i] = flags | 0;
      return true;
    },

    /** has this attack already hit that target */
    hasHit(attackId, targetId) {
      const s = findSlot(attackId);
      if (s < 0) return false;
      for (let k = 0; k < sCount[s]; k++) if (sTargets[s * PER + k] === targetId) return true;
      return false;
    },

    /** forget an attack's hit-once set (call when the swing ends) */
    endAttack(attackId) { const s = findSlot(attackId); if (s >= 0) { sAttack[s] = -1; sCount[s] = 0; } },

    /** forget every hit-once set (room change) */
    reset() { sAttack.fill(-1); sCount.fill(0); nHurt = 0; nHit = 0; },

    /** Resolve this tick's boxes. @returns {number} hits */
    resolve() {
      // deterministic order: insertion sorts on index arrays (allocation-free)
      for (let i = 0; i < nHurt; i++) hOrder[i] = i;
      for (let i = 1; i < nHurt; i++) { const v = hOrder[i]; let j = i - 1; while (j >= 0 && hOwner[hOrder[j]] > hOwner[v]) { hOrder[j + 1] = hOrder[j]; j--; } hOrder[j + 1] = v; }
      for (let i = 0; i < nHit; i++) aOrder[i] = i;
      for (let i = 1; i < nHit; i++) { const v = aOrder[i]; let j = i - 1; while (j >= 0 && aId[aOrder[j]] > aId[v]) { aOrder[j + 1] = aOrder[j]; j--; } aOrder[j + 1] = v; }
      let count = 0, stop = 0;
      for (let ai = 0; ai < nHit; ai++) {
        const a = aOrder[ai];
        const ax = aBox[a * 4], ay = aBox[a * 4 + 1], aw = aBox[a * 4 + 2], ah = aBox[a * 4 + 3];
        for (let hi = 0; hi < nHurt; hi++) {
          const t = hOrder[hi];
          if (hOwner[t] === aOwner[a] || (hTeam[t] & aMask[a]) === 0) continue;
          const tx = hBox[t * 4], ty = hBox[t * 4 + 1], tw = hBox[t * 4 + 2], th = hBox[t * 4 + 3];
          if (!(ax < tx + tw && ax + aw > tx && ay < ty + th && ay + ah > ty)) continue;
          if (sys.hasHit(aId[a], hOwner[t])) continue;
          // fill the reused hit record
          const cx = (Math.max(ax, tx) + Math.min(ax + aw, tx + tw)) / 2, cy = (Math.max(ay, ty) + Math.min(ay + ah, ty + th)) / 2;
          const dir = (aFlags[a] & HITF.FORCE_DIR) ? 1 : (tx + tw / 2 >= ax + aw / 2 ? 1 : -1);
          hit.attackId = aId[a]; hit.attackerId = aOwner[a]; hit.targetId = hOwner[t]; hit.target = hTarget[t];
          hit.damage = aDmg[a]; hit.flags = aFlags[a]; hit.knockX = dir * aKx[a]; hit.knockY = aKy[a]; hit.hitstop = aStop[a];
          hit.x = cx; hit.y = cy;
          if (!sys.canHit(hTarget[t], hit)) continue;
          remember(aId[a], hOwner[t]);
          const tg = hTarget[t];
          const handled = tg && typeof tg.onHit === 'function' ? tg.onHit(hit) === true : false;
          if (!handled && tg && tg.vx !== undefined && (hit.knockX !== 0 || hit.knockY !== 0)) { tg.vx = hit.knockX; tg.vy = -hit.knockY; }
          if (sys.onHit) sys.onHit(hit);
          if (events) events.emit('hit', hit.attackerId, hit.targetId, hit.damage, hit.flags);
          if (hit.hitstop > stop) stop = hit.hitstop;
          count++;
        }
      }
      sys.hitsThisTick = count; sys.hitstopThisTick = stop;
      if (events && stop > 0) events.emit('hitstop', stop);
      return count;
    },

    /** debug: boxes this tick (allocates; debug overlays only) */
    debugBoxes() {
      const out = { hurt: [], hit: [] };
      for (let i = 0; i < nHurt; i++) out.hurt.push({ owner: hOwner[i], team: hTeam[i], x: hBox[i * 4], y: hBox[i * 4 + 1], w: hBox[i * 4 + 2], h: hBox[i * 4 + 3] });
      for (let i = 0; i < nHit; i++) out.hit.push({ attack: aId[i], owner: aOwner[i], team: aTeam[i], x: aBox[i * 4], y: aBox[i * 4 + 1], w: aBox[i * 4 + 2], h: aBox[i * 4 + 3] });
      return out;
    },
  };

  function findSlot(attackId) { for (let s = 0; s < SLOTS; s++) if (sAttack[s] === attackId) return s; return -1; }
  function remember(attackId, targetId) {
    let s = findSlot(attackId);
    if (s < 0) {
      // free slot, else evict the oldest (an attack that never called endAttack)
      let best = 0, bestAge = Infinity;
      for (let k = 0; k < SLOTS; k++) { if (sAttack[k] === -1) { best = k; bestAge = -1; break; } if (sAge[k] < bestAge) { bestAge = sAge[k]; best = k; } }
      s = best; sAttack[s] = attackId; sCount[s] = 0;
    }
    sAge[s] = clock;
    if (sCount[s] < PER) sTargets[s * PER + sCount[s]++] = targetId;
  }

  return sys;
}
