// Gilded Sentinel: a palace guard of the god realm at the end of its time, still standing its post in
// lamellar that is peeling off in leaves. It is not evil; it is a habit that outlived its heaven
// (WORLD_BIBLE §6.3, §13 rule 3). Verb (DESIGN_LOCK enemies.gilded_sentinel): Parry. It advances,
// raises its guard (a 6 f halo glint on the crest ring, then the guard held 50 f), and answers a
// frontal blow with a 20-damage sweeping slash rimmed in wrath. Weakness: hit it from behind, or in
// its 30 f recovery after a counter; below 50 % HP its gold has peeled and it takes x1.5.
// Owner: DEVA enemy + boss builder (R5). DOM-free.
//
// Telegraph contract (checked from outside in tools/checks/deva_foes.mjs): the 'telegraph' event goes
// out on the first tick of the guard (or of a block that interrupts its walk), and the slash's hitbox
// never exists before telegraphTicks(333 ms) = 21 ticks after it, however early the parried blow lands.
//
// State use: idle(stand | turn) patrol notice approach windup(guard | counter | swing) attack(slash)
// recover(open | rest) hurt stagger dead.

import { telegraphTicks } from '../data.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from '../common.js';
import { DEVA_VERB, DEVA_TUNING } from './data.js';

const V = DEVA_VERB.gilded_sentinel, T = DEVA_TUNING.gilded_sentinel;
/** states in which a FRONTAL blow is turned by the glaive */
const GUARDS = new Set(['idle', 'patrol', 'notice', 'approach', 'windup']);

/** start the slash wind-up (rim on): the slash fires at `at` ticks after the telegraph event */
function toCounter(e, sub, wind) {
  const earliest = e.tellT0 >= 0 ? e.tellT0 + e.tellDur : 0;
  e.slashAt = Math.max(e.age + (e.sys.unsafeTelegraph ? 0 : wind), earliest);
  e.sub = sub; e.rim = true;
}

export const gildedSentinel = {
  type: 'gilded_sentinel',
  deathTicks: 70, dissolveTicks: 34,

  init(e) {
    e.age = 0; e.tellT0 = -1; e.tellDur = telegraphTicks(e.D.telegraph_ms); e.slashAt = 0; e.parried = 0; e.counters = 0;
    e.behindT = 0; e.peeled = false;
  },

  update(e, world) {
    const map = world.map, p = world.player;
    e.age++;
    // below 50 %: the gold has peeled (art alt + x1.5 taken; react() applies the multiplier)
    if (!e.peeled && e.hp * 100 < e.maxHp * V.peel_pct) { e.peeled = true; e.alt = '_p'; e.sys.deva?.fx.leaf(e.cx, e.body.y + 16, 14); }
    switch (e.state) {
      case 'idle':
      case 'patrol':
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); return; }
        walkerIdlePatrol(e, world, 72);
        return;
      case 'notice': noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        // it turns late: a hero who slips behind has turn_delay_f ticks to strike its back
        const dx = e.dxTo(p), behind = dx * e.facing < -2;
        if (behind) { if (++e.behindT >= T.turn_delay_f) { e.facing = -e.facing; e.behindT = 0; } } else e.behindT = 0;
        const adx = Math.abs(dx), dy = Math.abs(p.y + p.h - e.feetY);
        if (!behind && adx <= T.guard_range_px && dy <= 40 && e.grounded) {
          if (e.startWindup(T.kind, 'gilded_sentinel_tell')) { e.sub = 'guard'; e.rim = false; e.tellT0 = e.age; e.tellDur = e.tg.dur; e.parried = 0; e.stDur = V.glint_f + V.guard_f; return; }
          e.vx = 0; e.play('idle'); return;
        }
        if (adx > T.guard_range_px - 10 && !behind) { if (groundWalk(e, map, e.facing, e.D.speed)) e.play('walk'); else e.play('idle'); }
        else { e.vx = 0; e.play('idle'); }
        return;
      }
      case 'windup': {
        e.vx = 0;
        e.tg.tick();
        if (e.sub === 'guard') {
          // glint (6 f) then the guard held 50 f: no rim, the guard is a stance, not a strike
          e.play(e.st <= V.glint_f ? 'glint' : 'guard');
          if (e.st >= V.glint_f + V.guard_f) {
            // nothing struck it: if the hero still stands in reach in front, it swings anyway
            const inReach = p && p.hp > 0 && Math.abs(e.dxTo(p)) <= T.slash_reach + 6 && e.dxTo(p) * e.facing > 0;
            if (inReach) toCounter(e, 'swing', T.counter_wind_f); else { e.go('recover', 'rest', 24); e.cooldown = T.cooldown_f; }
          }
          return;
        }
        // counter / swing: the blade drawn back, rimmed wrath; the slash leaves at slashAt
        e.rim = true; e.play('counter_wind');
        if (e.age >= e.slashAt) { e.go('attack', 'slash', T.slash_f); e.rim = true; e.beginAttack(); e.play('slash', T.slash_f); }
        return;
      }
      case 'attack':
        e.vx = 0; e.rim = true; e.play('slash', T.slash_f);
        if (e.st >= T.slash_f) { e.endAttack(); e.rim = false; e.counters++; e.go('recover', 'open', V.recover_f); }
        return;
      case 'recover':
        e.vx = 0; e.play(e.sub === 'open' ? 'open' : 'idle');
        if (e.st >= e.stDur) { if (e.sub === 'open') e.cooldown = T.cooldown_f; e.go('approach'); }
        return;
    }
  },

  /** the sweeping slash: from the body front out to slash_reach. out = [x, y, w, h, damage] */
  hitbox(e, out) {
    if (e.sub !== 'slash') return false;
    const f = e.facing, near = 4, far = T.slash_reach;
    out[0] = f > 0 ? e.cx + near : e.cx - far; out[1] = e.feetY - T.slash_y; out[2] = far - near; out[3] = T.slash_h; out[4] = V.counter_damage;
    return true;
  },

  /**
   * Frontal blows are turned by the glaive while it walks, watches or guards, and every turned blow
   * becomes a counter. From behind, or while it swings, recovers or reels, blows land (x1.5 once peeled).
   */
  react(e, hit, from) {
    const frontal = from === e.facing;
    if (frontal && GUARDS.has(e.state)) {
      e.sys.events?.emit('sfx', 'parry_clang', Math.round(e.cx), Math.round(e.cy));
      e.parried++;
      if (e.state === 'windup') { if (e.sub === 'guard') toCounter(e, 'counter', T.counter_wind_f); }
      else if (e.startWindup(T.kind, 'gilded_sentinel_tell')) { e.tellT0 = e.age; e.tellDur = e.tg.dur; toCounter(e, 'counter', T.counter_wind_f); }
      return 'block';
    }
    return e.peeled ? V.peel_mult : 1;
  },

  onInterrupt(e) { e.rim = false; },
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 16); e.go('approach'); },
};
