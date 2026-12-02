// Needle-Neck preta: a starving ghost with a needle throat and an ember belly.
// Verb (DESIGN_LOCK enemies.needle_neck): Lunge-Bite. The neck coils into an S for 400 ms with the
// mouth rim pulsing wrath, then shoots 64 px. A hit steals 10 Joss (or deals 10 damage if the
// player carries under 10). After a miss the neck sticks for 40 f and it takes x2. Weakness: it
// stops to eat dropped Joss for 120 f. It approaches the richest target: dropped Joss first.
// Owner: ENEMY builder (R4). DOM-free.
//
// State use: idle(stand | turn | eat) patrol notice approach windup(bite) attack(strike | hold)
// recover(stuck | retract | rest) hurt stagger dead.

import { VERB, TUNING } from './data.js';
import { TG } from './director.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from './common.js';

const V = VERB.needle_neck, T = TUNING.needle_neck;
/** head line above the feet (px): the art's strike frames put the skull here */
export const BITE_Y = 23, BITE_H = 14;

/** nearest live Joss drop it can walk to, or null */
function nearestJoss(e, world) {
  const items = world.joss?.items;
  if (!items) return null;
  let best = null, bd = T.sense_px;
  for (let i = 0; i < items.length; i++) {
    const j = items[i];
    if (!j.alive || j.claimed && j.claimed !== e.id) continue;
    const dx = Math.abs(j.x - e.cx), dy = Math.abs(j.y - e.feetY);
    if (dy > 20 || dx >= bd) continue;
    bd = dx; best = j;
  }
  return best;
}

export const needleNeck = {
  type: 'needle_neck',
  /** death clip length (art/needle_neck.js DEATH_TICKS) and dissolve */
  deathTicks: 83, dissolveTicks: 30,

  init(e) { e.joss = null; e.ext = 0; },

  update(e, world) {
    const map = world.map, p = world.player;
    e.dmgMult = 1; e.ext = 0;
    switch (e.state) {
      case 'idle':
        if (e.sub === 'eat') {
          // weakness: it stops to eat. Vulnerable, and it keeps what it ate until it dies.
          e.vx = 0; e.play('eat');
          if (e.st >= V.eat_f) {
            if (e.joss && e.joss.alive) { e.loot += e.joss.amount; e.joss.alive = false; world.joss?.onEaten?.(e.joss, e); }
            e.joss = null; e.go('idle', '', 30);
          }
          return;
        }
      // falls through
      case 'patrol': {
        const j = nearestJoss(e, world);
        if (j) { e.joss = j; j.claimed = e.id; e.target = j; e.go('notice'); return; }
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); return; }
        walkerIdlePatrol(e, world);
        return;
      }
      case 'notice': noticeBeat(e, world); return;
      case 'approach': {
        // richest target first: dropped Joss beats the player
        let j = e.joss && e.joss.alive ? e.joss : nearestJoss(e, world);
        if (j) {
          e.joss = j; j.claimed = e.id; e.target = j;
          const dx = j.x - e.cx;
          if (Math.abs(dx) <= 7) { e.vx = 0; e.go('idle', 'eat', V.eat_f); return; }
          e.facing = dx > 0 ? 1 : -1;
          if (groundWalk(e, map, e.facing, e.D.speed)) e.play('walk'); else { e.play('idle'); if (e.st > 90) { j.claimed = 0; e.joss = null; } }
          return;
        }
        e.joss = null;
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        const dx = e.dxTo(p), adx = Math.abs(dx), dy = Math.abs(p.y + p.h - e.feetY);
        e.face(p.x + p.w / 2);
        const inBand = adx <= V.bite_max_px - 8 && dy <= 26;
        if (inBand && e.grounded && e.startWindup(T.kind, 'bite')) return;
        if (adx > V.bite_max_px - 14) { if (groundWalk(e, map, e.facing, e.D.speed)) e.play('walk'); else e.play('idle'); }
        else { e.vx = 0; e.play('idle'); }
        return;
      }
      case 'windup': {
        e.vx = 0; e.play('windup', e.tg.dur);
        if (!e.tg.locked && p) e.face(p.x + p.w / 2);
        const r = e.tg.tick();
        if (r === TG.LOCK) { e.tg.aimDir = e.facing; e.tg.aimX = e.cx + e.facing * V.reach_px; e.tg.aimY = e.feetY - BITE_Y; }
        if (r === TG.DONE) { e.facing = e.tg.aimDir || e.facing; e.go('attack', 'strike', T.strike_f); e.rim = true; e.beginAttack(); e.play('strike', T.strike_f); e.ext = 0.75; }
        return;
      }
      case 'attack':
        e.vx = 0;
        if (e.sub === 'strike') {
          e.ext = e.st <= 2 ? 0.75 : 1; e.rim = true; e.play('strike', T.strike_f);
          if (e.st >= T.strike_f) {
            const hit = e.attackHit;
            e.endAttack(); e.rim = false;
            if (hit) { e.go('attack', 'hold', T.hold_f); e.ext = 1; }
            else { e.go('recover', 'stuck', V.stuck_f); e.dmgMult = V.stuck_mult; e.ext = 1; }
          }
        } else {
          // the bite landed: jaws clamped for a beat (no hitbox, no rim), then reel in
          e.ext = 1; e.play('hold');
          if (e.st >= T.hold_f) e.go('recover', 'retract', T.retract_f);
        }
        return;
      case 'recover':
        e.vx = 0;
        if (e.sub === 'stuck') {
          // the miss: neck taut, head pinned, x2 damage for 40 f
          e.dmgMult = V.stuck_mult; e.ext = 1; e.play('stuck');
          if (e.st >= V.stuck_f) e.go('recover', 'retract', T.retract_f);
        } else if (e.sub === 'retract') {
          e.ext = Math.max(0, 1 - e.st / T.retract_f); e.play('retract', T.retract_f);
          if (e.st >= T.retract_f) e.go('recover', 'rest', T.recover_f);
        } else {
          e.play('idle');
          if (e.st >= T.recover_f) { e.cooldown = T.cooldown_f; e.go('approach'); }
        }
        return;
    }
  },

  /** strike hitbox: the space the head shoots through. out = [x, y, w, h, damage] */
  hitbox(e, out) {
    if (e.sub !== 'strike') return false;
    const reach = V.reach_px * e.ext, f = e.facing;
    const near = e.st <= 2 ? 8 : V.reach_px * 0.45, far = reach + 2;
    out[0] = f > 0 ? e.cx + near : e.cx - far; out[1] = e.feetY - BITE_Y - BITE_H / 2; out[2] = far - near; out[3] = BITE_H; out[4] = e.D.damage;
    return true;
  },

  /** R4-fix (combat-feel): a hit on the stuck neck does not free it. The punish window keeps its timer and its x2. */
  absorbHit(e) { return e.state === 'recover' && e.sub === 'stuck'; },
  onInterrupt(e) { e.dmgMult = 1; e.ext = 0; if (e.joss) { e.joss.claimed = 0; e.joss = null; } },
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 20); e.go('approach'); },
  onDeathStart(e) { if (e.joss) { e.joss.claimed = 0; e.joss = null; } },
};
