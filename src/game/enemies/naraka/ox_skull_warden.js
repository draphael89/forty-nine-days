// Ox-Skull Warden: a chained beast of burden in iron plates, the skull of an ox lashed over its face.
// It is a warden because it is yoked to the foundry, not because it chose to be (WORLD_BIBLE §13:
// hell-beings suffer; it is not Ox-Head). Verb (DESIGN_LOCK enemies.ox_skull_warden): Charge. It
// patrols; on a line of sight it paws the ground for 600 ms with its nostrils glowing wrath, then runs
// at 300 px/s to the wall and cannot turn. Weakness: hitting a wall stuns it 120 f and it takes x1.5.
// Poise 60: hits do not move it until they add up. Owner: NARAKA enemy builder (R5). DOM-free.
//
// State use: idle(stand | turn) patrol notice approach windup(paw) attack(charge)
// recover(stun | skid | rest) hurt stagger dead.

import { TG } from '../director.js';
import { AHEAD } from '../enemy.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from '../common.js';
import { NARAKA_VERB, NARAKA_TUNING } from './data.js';

const V = NARAKA_VERB.ox_skull_warden, T = NARAKA_TUNING.ox_skull_warden;

export const oxSkullWarden = {
  type: 'ox_skull_warden',
  deathTicks: 70, dissolveTicks: 32,

  init(e) { e.chargeDir = 1; e.slams = 0; e.strideAcc = 0; },

  update(e, world) {
    const map = world.map, p = world.player, fx = e.sys.narakaFx;
    e.dmgMult = 1;
    switch (e.state) {
      case 'idle':
      case 'patrol':
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); return; }
        walkerIdlePatrol(e, world, T.leash_px);
        return;
      case 'notice': noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        e.face(p.x + p.w / 2);
        const level = Math.abs(p.y + p.h - e.feetY) <= T.sense_dy;
        // charges on a line of sight: same floor, nothing solid between
        if (level && e.grounded && e.sees(map, p) && e.startWindup(T.kind, 'paw')) return;
        // otherwise it plods after the hero
        if (Math.abs(e.dxTo(p)) > 28 && groundWalk(e, map, e.facing, e.D.speed * T.patrol_speed_frac)) e.play('walk'); else { e.vx = 0; e.play('idle'); }
        return;
      }
      case 'windup': {
        // paws the ground, nostrils glow wrath (the rim sits on the skull and the pawing hoof)
        e.vx = 0; e.play('windup', e.tg.dur);
        if (!e.tg.locked && p) e.face(p.x + p.w / 2);
        if (fx && e.st % 9 === 4) fx.dust(e.cx + e.facing * 10, e.feetY, e.facing, 3);
        const r = e.tg.tick();
        if (r === TG.LOCK) e.tg.aimDir = e.facing;
        if (r === TG.DONE) {
          e.facing = e.tg.aimDir || e.facing; e.chargeDir = e.facing;
          e.go('attack', 'charge', T.charge_max_f); e.rim = true; e.beginAttack(); e.play('charge');
        }
        return;
      }
      case 'attack': {
        // it cannot turn mid-charge
        const dir = e.chargeDir; e.facing = dir; e.rim = true; e.play('charge');
        const ahead = e.grounded ? e.senseAhead(map, dir, 3) : AHEAD.CLEAR;
        if (ahead === AHEAD.WALL) {
          // weakness: the wall stuns it 120 f and it takes x1.5
          e.vx = 0; e.slams++;
          e.go('recover', 'stun', V.stun_f); e.dmgMult = V.stun_mult;
          e.push(-dir * T.wall_bounce, T.wall_bounce_f);
          e.sys.events?.emit('sfx', 'hit_stone', e.cx, e.cy);
          e.sys.events?.emit('x:ox-slam', e.id, Math.round(e.cx + dir * e.w / 2), Math.round(e.cy));
          fx?.sparks(e.cx + dir * (e.w / 2 + 2), e.feetY - 18, -dir, 9); fx?.dust(e.cx + dir * 12, e.feetY, dir, 6);
          return;
        }
        if (ahead === AHEAD.LEDGE || ahead === AHEAD.HAZARD || e.st >= T.charge_max_f) { e.go('recover', 'skid', T.skid_f); return; }
        const k = Math.min(1, e.st / T.charge_accel_f);
        e.vx = dir * e.D.charge_speed * (0.35 + 0.65 * k) * e.speedMult;
        e.strideAcc += Math.abs(e.vx) / 60;
        if (fx && e.strideAcc >= 22) { e.strideAcc = 0; fx.dust(e.cx - dir * 12, e.feetY, dir, 3); }
        return;
      }
      case 'recover':
        if (e.sub === 'stun') {
          e.vx = 0; e.dmgMult = V.stun_mult; e.play('stun');
          if (e.st >= V.stun_f) { e.cooldown = T.cooldown_f; e.go('recover', 'rest', T.recover_f); }
        } else if (e.sub === 'skid') {
          // hooves locked, sliding to a stop
          const k = Math.max(0, 1 - e.st / T.skid_f);
          const ahead = e.senseAhead(map, e.chargeDir, 3);
          e.vx = ahead === AHEAD.CLEAR ? e.chargeDir * e.D.charge_speed * 0.5 * k * k : 0;
          e.play('skid', T.skid_f);
          if (fx && e.st % 5 === 1 && k > 0.3) fx.dust(e.cx + e.chargeDir * 12, e.feetY, -e.chargeDir, 2);
          if (e.st >= T.skid_f) { e.cooldown = T.cooldown_f; e.go('recover', 'rest', T.recover_f); }
        } else {
          e.vx = 0; e.play('idle');
          if (e.st >= T.recover_f) e.go('approach');
        }
        return;
    }
  },

  /** the lowered skull and horns, ahead of the body. out = [x, y, w, h, damage] */
  hitbox(e, out) {
    if (e.sub !== 'charge') return false;
    const f = e.chargeDir;
    out[0] = f > 0 ? e.cx + e.w / 2 - 6 : e.cx - e.w / 2 + 6 - T.hit_w; out[1] = e.feetY - T.hit_h; out[2] = T.hit_w; out[3] = T.hit_h; out[4] = e.D.damage;
    return true;
  },

  afterHurt(e) { e.dmgMult = 1; e.cooldown = Math.max(e.cooldown, 30); e.go('approach'); },
};
