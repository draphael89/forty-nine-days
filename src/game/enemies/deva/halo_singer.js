// Halo Singer: a faceless attendant of the god realm, all ribbons, still singing the court's song to a
// heaven that has stopped listening. Original being (WORLD_BIBLE §13 rule 7: not a gandharva).
// Verb (DESIGN_LOCK enemies.halo_singer): Song Ring. It hovers 160 px from the hero; for 600 ms it
// raises its hoop and a 1 px wrath ring outline grows on it; then a ring leaves the hoop and grows
// 2 px per tick with a gap on the side away from its body (the side it faces). Rings stack.
// Weakness: dash through the gap; a plunge Grounds it (it drops and lies stunned).
// Owner: DEVA enemy + boss builder (R5). DOM-free.
//
// State use: idle(hover) notice approach(station) windup(halo_singer_tell) attack(sing) recover(rest |
// grounded) hurt stagger dead.

import { TG } from '../director.js';
import { HITF } from '../../../engine/phys/hitbox.js';
import { sensesPlayer, noticeBeat } from '../common.js';
import { DEVA_VERB, DEVA_TUNING } from './data.js';

const V = DEVA_VERB.halo_singer, T = DEVA_TUNING.halo_singer;

/** the hoop centre this tick (world px) */
export function hoopOf(e, out) { out[0] = e.cx + e.facing * T.hoop[0]; out[1] = e.cy + T.hoop[1] - (e.raise ?? 0) * 6; return out; }
const HP = [0, 0];

function hover(e, tx, ty, speed) {
  const dx = tx - e.cx, dy = ty - e.cy, d = Math.hypot(dx, dy);
  if (d < 1.5) { e.vx = 0; e.vy = 0; return true; }
  const s = Math.min(speed, d * 6);
  e.vx = (dx / d) * s; e.vy = (dy / d) * s;
  return false;
}

export const haloSinger = {
  type: 'halo_singer',
  deathTicks: 60, dissolveTicks: 30,

  init(e) { e.phase = (e.fxSeed % T.hover_period_f) | 0; e.raise = 0; e.groundT = 0; e.homeY = e.cy; e.sang = 0; e.falling = false; },

  update(e, world) {
    const p = world.player;
    const bob = Math.sin(((world.tick ?? 0) + e.phase) * (Math.PI * 2 / T.hover_period_f)) * T.hover_amp_px;
    if (e.state !== 'windup') e.raise = Math.max(0, e.raise - 0.1);
    switch (e.state) {
      case 'idle': {
        e.play('idle');
        hover(e, e.spawnX, e.homeY + bob, e.D.speed * 0.5);
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); }
        return;
      }
      case 'notice': e.vx = 0; e.vy = 0; noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p;
        // the station: 160 px from the hero, on the side it is already on, hovering above head height
        const side = e.cx < p.x + p.w / 2 ? -1 : 1;
        const sx = p.x + p.w / 2 + side * V.hover_px, sy = p.y + p.h - T.hover_above_px + bob;
        hover(e, sx, sy, e.D.speed * e.speedMult);
        e.face(p.x + p.w / 2);
        e.play('idle');
        const band = Math.abs(Math.abs(e.dxTo(p)) - V.hover_px) <= T.band_px;
        if (band && e.cooldown === 0 && e.sees(world.map, p) && e.startWindup(T.kind, 'halo_singer_tell')) { e.vx = 0; e.vy = 0; }
        return;
      }
      case 'windup': {
        e.vx = 0; e.vy = 0; e.play('windup', e.tg.dur);
        e.raise = Math.min(1, e.tg.progress() * 1.6);
        if (!e.tg.locked && p) e.face(p.x + p.w / 2);
        const r = e.tg.tick();
        if (r === TG.LOCK) e.tg.aimDir = e.facing;
        if (r === TG.DONE) {
          hoopOf(e, HP);
          e.sys.deva?.hazards.ring(e, HP[0], HP[1], e.tg.aimDir || e.facing);
          e.sang++;
          e.go('attack', 'sing', 10); e.rim = false; e.play('sing', 10);
        }
        return;
      }
      case 'attack':
        e.vx = 0; e.vy = 0; e.play('sing', 10);
        if (e.st >= 10) e.go('recover', 'rest', T.recover_f);
        return;
      case 'recover':
        if (e.sub === 'grounded') {
          // Grounded: lies on the floor, stunned; then rises back to the air
          e.vx = 0; e.play('grounded');
          if (!e.grounded && e.st < 4) e.st = 0;                // the 90 f count starts when it reaches the floor
          if (e.st >= T.grounded_f) { e.falling = false; e.vy = -60; e.homeY = e.cy - 40; e.go('recover', 'rise', 30); }
          return;
        }
        e.vx *= 0.9; e.vy *= 0.9; e.play('idle');
        if (e.st >= (e.stDur || T.recover_f)) { e.cooldown = T.cooldown_f; e.go('approach'); }
        return;
    }
  },

  /** a plunge Grounds it: it falls out of the air and lies stunned (DESIGN_LOCK weakness) */
  onHitTaken(e, hit) {
    if (e.dying) return;
    if ((hit.flags & HITF.PLUNGE) !== 0) { e.falling = true; e.groundT = T.grounded_f; e.sys.events?.emit('sfx', 'grounded', Math.round(e.cx), Math.round(e.cy)); }
  },
  afterHurt(e) {
    if (e.groundT > 0) { e.groundT = 0; e.go('recover', 'grounded', T.grounded_f); return; }
    e.falling = false; e.cooldown = Math.max(e.cooldown, 24); e.go('approach');
  },
  onInterrupt(e) { e.raise = 0; },
};
