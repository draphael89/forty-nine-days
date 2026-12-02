// Room-wide attack rules and the telegraph object every enemy attack goes through.
// Owner: ENEMY builder (R4). DOM-free, allocation-free per tick.
// Technique: Emberwick content digest §4.1 (attack tokens, room grace, the telegraph with a
// minimum length and a separate aim lock). No Emberwick code was read.
//
// Director
//   - at most ROOM.melee_cap melee and ROOM.ranged_cap ranged enemies hold an attack token at once.
//     An enemy claims its token BEFORE it telegraphs and releases it on recover, hurt, stagger or
//     death (Enemy.releaseToken, called from every exit path).
//   - no claim succeeds during the grace after room entry (0.5 s, 2.0 s after a fall-in);
//   - two claims of one kind never land inside ROOM.claim_gap_f, so a pack telegraphs in turns.
//   Grants are made in update order, and the system updates enemies in id order, so the same
//   seed always hands out the same tokens.
//
// Telegraph
//   begin(dur, lockFrac): `dur` is floored at TELEGRAPH_MIN_TICKS (0.35 s). tick() returns
//   RUNNING, LOCK (exactly once, on the tick the aim freezes) or DONE.

import { ROOM, TELEGRAPH_MIN_TICKS } from './data.js';

export const TG = Object.freeze({ RUNNING: 0, LOCK: 1, DONE: 2 });

/**
 * @param {{ melee?: number, ranged?: number, grace?: number, gap?: number, enforce?: boolean }} [o]
 *   enforce: false turns the caps off (the checks' negative control only).
 */
export function createDirector(o = {}) {
  const cap = { melee: o.melee ?? ROOM.melee_cap, ranged: o.ranged ?? ROOM.ranged_cap };
  const gap = o.gap ?? ROOM.claim_gap_f;
  const enforce = o.enforce ?? true;
  const d = {
    cap, held: { melee: 0, ranged: 0 }, lastClaim: { melee: -9999, ranged: -9999 },
    /** tick the room was entered and the tick attacks open */
    enteredAt: 0, openAt: 0, tick: 0,
    /** most tokens ever held at once (checks read these) */
    peak: { melee: 0, ranged: 0 }, claims: 0, refusals: 0,

    /** @param {number} tick @param {boolean} [fallIn] */
    enterRoom(tick, fallIn = false) {
      d.enteredAt = tick; d.openAt = tick + (o.grace ?? (fallIn ? ROOM.grace_fall_f : ROOM.grace_f)); d.tick = tick;
      d.held.melee = 0; d.held.ranged = 0; d.lastClaim.melee = -9999; d.lastClaim.ranged = -9999;
      d.peak.melee = 0; d.peak.ranged = 0; d.claims = 0; d.refusals = 0;
    },
    /** call once per tick before the enemies update */
    begin(tick) { d.tick = tick; },
    /** true while the room-entry grace runs */
    inGrace: () => enforce && d.tick < d.openAt,
    /**
     * @param {{ token: string | null }} e @param {'melee'|'ranged'} kind
     * @returns {boolean} true when the enemy now holds a token
     */
    claim(e, kind) {
      if (e.token) return true;
      if (enforce && (d.tick < d.openAt || d.held[kind] >= cap[kind] || d.tick - d.lastClaim[kind] < gap)) { d.refusals++; return false; }
      e.token = kind; d.held[kind]++; d.lastClaim[kind] = d.tick; d.claims++;
      if (d.held[kind] > d.peak[kind]) d.peak[kind] = d.held[kind];
      return true;
    },
    /** @param {{ token: string | null }} e */
    release(e) {
      if (!e.token) return;
      d.held[e.token] = Math.max(0, d.held[e.token] - 1);
      e.token = null;
    },
  };
  return d;
}

/** One reusable telegraph per enemy. */
export function createTelegraph() {
  return {
    active: false, t: 0, dur: 0, lockAt: 0, locked: false,
    /** frozen aim (world px) and facing, valid once `locked` */
    aimX: 0, aimY: 0, aimDir: 1,
    /**
     * @param {number} dur ticks (floored at 0.35 s unless `unsafe`) @param {number} [lockFrac] 0..1 of dur
     * @param {boolean} [unsafe] skip the floor: ONLY the checks' zero-telegraph control passes this
     */
    begin(dur, lockFrac = 0.7, unsafe = false) {
      this.dur = unsafe ? Math.max(0, dur | 0) : Math.max(TELEGRAPH_MIN_TICKS, dur | 0);
      this.lockAt = Math.min(this.dur, Math.max(0, Math.round(this.dur * lockFrac)));
      this.t = 0; this.locked = false; this.active = true;
    },
    /** advance one tick. @returns {number} TG.* */
    tick() {
      if (!this.active) return TG.DONE;
      const was = this.locked;
      if (!this.locked && this.t >= this.lockAt) this.locked = true;
      if (this.t >= this.dur) { this.active = false; return TG.DONE; }
      this.t++;
      return this.locked && !was ? TG.LOCK : TG.RUNNING;
    },
    cancel() { this.active = false; this.locked = false; },
    /** 0..1 */
    progress() { return this.dur > 0 ? Math.min(1, this.t / this.dur) : 1; },
  };
}
