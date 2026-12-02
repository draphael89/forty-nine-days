// Lotus Penitent: a soul of Utpala, the blue-lotus cold hell (WORLD_BIBLE §6.2), frozen until its
// skin split open like petals. It is not attacking so much as breaking: the Bloom is its body
// coming apart. It suffers, and a blow frees it (§13 rule 3).
// Verb (DESIGN_LOCK enemies.lotus_penitent): Bloom. It shambles toward the hero; at 3 tiles, or on
// death, its coral cracks brighten and spread for 600 ms with a creak, then a ring of 8 ice petals
// flies out. Weakness: inside warm light it thaws: it takes x2 and cannot bloom. Poise 0.
// Owner: NARAKA enemy builder (R5). DOM-free.
//
// State use: idle(stand | turn) patrol notice approach windup(bloom | lastbloom) attack(bloom)
// recover(rest | thaw) hurt stagger dead.

import { TG } from '../director.js';
import { telegraphTicks } from '../data.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from '../common.js';
import { NARAKA_VERB, NARAKA_TUNING } from './data.js';
import { inWarmLight } from './entity.js';

const V = NARAKA_VERB.lotus_penitent, T = NARAKA_TUNING.lotus_penitent;

/** the ring of 8: one petal every 45 degrees, from the coral heart */
export function bloom(e, world) {
  const hz = e.sys.narakaHazards, ox = e.cx + e.facing * T.heart[0], oy = e.feetY + T.heart[1];
  if (hz) for (let k = 0; k < V.petals; k++) {
    const a = (k / V.petals) * Math.PI * 2;
    hz.petal(e, ox + Math.cos(a) * 6, oy + Math.sin(a) * 6, Math.cos(a) * T.petal_speed, Math.sin(a) * T.petal_speed, { life: T.petal_life_f, dmg: e.D.damage, r: T.petal_r });
  }
  e.sys.narakaFx?.ice(ox, oy, 10);
  e.sys.events?.emit('x:bloom', e.id, Math.round(ox), Math.round(oy));
  e.blooms++;
}

export const lotusPenitent = {
  type: 'lotus_penitent',
  deathTicks: 58, dissolveTicks: 30,

  init(e) { e.thawed = false; e.blooms = 0; e.dripT = 0; },

  update(e, world) {
    const map = world.map, p = world.player, fx = e.sys.narakaFx;
    // weakness: warm light thaws it
    e.thawed = inWarmLight(world.lights, e.cx, e.cy, T.warm_frac);
    e.dmgMult = e.thawed ? V.thaw_mult : 1;
    e.emis = e.thawed ? 0.35 : 1;
    if (e.thawed && fx && ++e.dripT % 7 === 0) fx.drip(e.cx, e.feetY - 12 - (e.dripT % 21));
    switch (e.state) {
      case 'idle':
      case 'patrol':
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); return; }
        if (!walkerIdlePatrol(e, world, 56)) return;
        if (e.thawed && e.anim.name === 'idle') e.play('thaw');
        return;
      case 'notice': noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        const adx = Math.abs(e.dxTo(p)), dy = Math.abs(p.y + p.h - e.feetY);
        e.face(p.x + p.w / 2);
        // blooms at 3 tiles
        if (!e.thawed && adx <= V.bloom_px && dy <= 40 && e.grounded && e.startWindup(T.kind, 'bloom')) return;
        const sp = e.D.speed * (e.thawed ? T.thaw_speed_frac : 1);
        if (adx > V.bloom_px - 14 && groundWalk(e, map, e.facing, sp)) e.play(e.thawed ? 'walk_thaw' : 'walk');
        else { e.vx = 0; e.play(e.thawed ? 'thaw' : 'idle'); }
        return;
      }
      case 'windup': {
        // the coral cracks brighten and spread (an emissive change, WORLD_BIBLE §10 rule 10)
        e.vx = 0; e.play('windup', e.tg.dur);
        if (fx && e.st % 6 === 2) fx.coral(e.cx + e.facing * 2, e.feetY - 14 - (e.st % 18));
        if (e.sub === 'bloom' && e.thawed) { e.go('recover', 'thaw', 30); return; }     // carried into the warm: the bloom fails
        const r = e.tg.tick();
        if (r === TG.DONE) {
          bloom(e, world);
          if (e.sub === 'lastbloom') { e.rim = false; e.finishDeath(world); return; }
          e.go('attack', 'bloom', T.bloom_f); e.play('bloom', T.bloom_f);
        }
        return;
      }
      case 'attack':
        // the petals are the hitboxes (each wears its own wrath rim); the body is spent
        e.vx = 0; e.rim = false; e.play('bloom', T.bloom_f);
        if (e.st >= T.bloom_f) e.go('recover', 'rest', T.recover_f);
        return;
      case 'recover':
        e.vx = 0; e.play(e.sub === 'thaw' || e.thawed ? 'thaw' : 'idle');
        if (e.st >= e.stDur) { e.cooldown = T.cooldown_f; e.go('approach'); }
        return;
    }
  },

  /**
   * "Blooms at 3 tiles or on death": the killing blow starts the last bloom (the same 600 ms tell, no
   * token: it always happens), unless the body has thawed. The Penitent cannot be hit while it breaks.
   */
  onLethal(e, world) {
    if (inWarmLight(world?.lights, e.cx, e.cy, T.warm_frac)) return false;
    e.go('windup', 'lastbloom', 0);
    e.tg.begin(telegraphTicks(e.sys.telegraphOverride?.[e.type] ?? e.D.telegraph_ms), 1, false);
    e.stDur = e.tg.dur; e.rim = true; e.vx = 0;
    e.sys.events?.emit('telegraph', e.id, 'ice_bloom', e.tg.dur);
    return true;
  },
  /** the last bloom cannot be interrupted (it is not hittable), an ordinary one can */
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 24); e.go('approach'); },
};
