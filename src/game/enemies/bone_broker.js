// Bone Broker: a hooded debt-collector ghost still counting what it is owed. Ranged.
// Verb (DESIGN_LOCK enemies.bone_broker): Toll. It keeps 96 px away behind a frontal abacus
// shield; for 500 ms the abacus rattles and its beads light wrath, then it throws 3 coins that
// ricochet once. Weakness: hit it from behind, or plunge to split the abacus (shield gone).
// Poise 30: hits from behind add up, then it staggers. Owner: ENEMY builder (R4). DOM-free.
//
// State use: idle(stand | turn) patrol notice approach(keep) windup(rattle) attack(toll)
// recover(rest) hurt stagger dead.

import { VERB, TUNING } from './data.js';
import { TG } from './director.js';
import { AHEAD } from './enemy.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from './common.js';

const V = VERB.bone_broker, T = TUNING.bone_broker;
/** where the throwing hand is, from the feet centre (px, facing right) */
export const HAND = Object.freeze([13, -27]);

/** R4-fix (combat-feel): it turns to face 18 ticks late, so getting behind it opens the weak side for a beat. */
function turnTo(e, x) {
  const want = x > e.cx + 1 ? 1 : x < e.cx - 1 ? -1 : e.facing;
  if (want === e.facing) { e.turnT = 0; return; }
  if (++e.turnT >= T.turn_delay_f) { e.facing = want; e.turnT = 0; }
}

export const boneBroker = {
  type: 'bone_broker',
  deathTicks: 64, dissolveTicks: 30,

  init(e) { e.shield = true; e.thrown = 0; e.blockT = 0; e.turnT = 0; },

  update(e, world) {
    const map = world.map, p = world.player;
    if (e.blockT > 0) e.blockT--;
    switch (e.state) {
      case 'idle':
      case 'patrol':
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); return; }
        walkerIdlePatrol(e, world, 64);
        return;
      case 'notice': noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        const dx = e.dxTo(p), adx = Math.abs(dx);
        turnTo(e, p.x + p.w / 2);
        // keep 96 px away: back off when crowded (still facing the player), close in when far
        let moving = false;
        if (adx < V.keep_px - T.band_px) moving = groundWalk(e, map, -e.facing, e.D.speed);
        else if (adx > V.keep_px + T.band_px) moving = groundWalk(e, map, e.facing, e.D.speed);
        else e.vx = 0;
        e.play(moving ? 'walk' : 'idle');
        const cornered = !moving && adx < V.keep_px - T.band_px;
        if ((adx >= V.keep_px - T.band_px - 8 || cornered) && adx <= T.sense_px && e.grounded && e.sees(map, p) && e.startWindup(T.kind, 'rattle')) return;
        return;
      }
      case 'windup': {
        // the abacus rattles, beads light wrath (rim only on the abacus: refs/locked/INDEX.md)
        e.vx = 0; e.play('windup', e.tg.dur);
        if (!e.tg.locked && p) turnTo(e, p.x + p.w / 2);
        const r = e.tg.tick();
        if (r === TG.LOCK && p) { e.tg.aimX = p.x + p.w / 2 + (p.vx ?? 0) * 0.15; e.tg.aimY = p.y + p.h / 2; e.tg.aimDir = e.facing; }
        if (r === TG.DONE) {
          if (!e.tg.locked && p) { e.tg.aimX = p.x + p.w / 2; e.tg.aimY = p.y + p.h / 2; e.tg.aimDir = e.facing; }
          e.facing = e.tg.aimDir || e.facing; e.thrown = 0;
          e.go('attack', 'toll', T.throw_f); e.rim = true; e.play('throw', T.throw_f);
        }
        return;
      }
      case 'attack': {
        e.vx = 0; e.play('throw', T.throw_f);
        // coins leave the hand at ticks 1, 1 + gap, 1 + 2 gap
        while (e.thrown < V.coins && e.st >= 1 + e.thrown * T.coin_gap_f) {
          const spread = (e.thrown - (V.coins - 1) / 2) * T.coin_spread_deg;
          e.sys.projectiles.coin(e, e.cx + e.facing * HAND[0], e.feetY + HAND[1], e.tg.aimX, e.tg.aimY, spread);
          e.thrown++;
        }
        e.rim = e.thrown < V.coins;
        if (e.st >= T.throw_f) { e.rim = false; e.go('recover', 'rest', T.recover_f); }
        return;
      }
      case 'recover':
        e.vx = 0; e.play('idle');
        if (e.st >= T.recover_f) { e.cooldown = T.cooldown_f; e.go('approach'); }
        return;
    }
  },

  /**
   * Frontal abacus shield: a hit from the side it faces is blocked. From behind it lands. A plunge
   * splits the abacus for good. While staggered or mid-throw the shield is down.
   */
  react(e, hit, from, plunge) {
    if (plunge && e.shield) { e.shield = false; e.sys.events?.emit('sfx', 'hit_stone', e.cx, e.cy); e.sys.fx?.sparks(e.cx + e.facing * 8, e.cy, e.facing); return 1; }
    if (!e.shield || e.state === 'stagger') return 1;
    if (from === e.facing) return 'block';
    return 1;
  },
  staggerOn(e, hit, from, plunge) { return plunge; },
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 30); e.go('approach'); },
};
