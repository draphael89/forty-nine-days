// Lantern Moth: a paper-lantern moth that cannot stay away from light. A flyer.
// Verb (DESIGN_LOCK enemies.lantern_moth): Ignite Dive. It hovers on a sine above, and when it is
// lined up with the nearest light (the hero's heart included) it folds its wings, its own light
// doubles, the wrath rim pulses for 333 ms (floored at 0.35 s = 21 ticks), and it dives in a
// straight line at 260 px/s, shedding burning paper that lasts 90 f (4 damage per 0.5 s).
// Weakness: one hit kills it while it hovers. It is a moving light (radius 40): the room darkens
// when it dies. Owner: ENEMY builder (R4). DOM-free.
//
// State use: idle(hover) patrol(drift) notice approach(station) windup(fold) attack(dive)
// recover(pullout | rest) hurt dead.

import { VERB, TUNING, HZ } from './data.js';
import { TG } from './director.js';

const V = VERB.lantern_moth, T = TUNING.lantern_moth;
const TAU = Math.PI * 2;

/** nearest light to the moth: room lights and the hero's heart. Returns the target object or null. */
function nearestLight(e, world) {
  let best = null, bd = T.sense_px;
  const L = world.lights;
  if (L) for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.kind === 'bounce' || l.owner === e.id || l.moth) continue;
    const d = Math.hypot(l.x - e.cx, l.y - e.cy);
    if (d < bd) { bd = d; best = l; }
  }
  const p = world.player;
  if (p && p.hp > 0) {
    // R4-fix (combat-feel): the hero's heart counts as twice as near as it is. In Lantern Street (about 30 lamps)
    // a lamp was always nearer and the moth never dived at the hero.
    const d = Math.hypot(p.x + p.w / 2 - e.cx, p.y + p.h / 2 - e.cy);
    if (d < T.sense_px && d * 0.5 < bd) { bd = d * 0.5; best = p; }
  }
  return best;
}

const tx = (t) => t.x + (t.w ?? 0) / 2, ty = (t) => t.y + (t.h ?? 0) / 2;

/** steer toward (x, y) at up to `speed`, easing in */
function flyTo(e, x, y, speed) {
  const dx = x - e.cx, dy = y - e.cy, d = Math.hypot(dx, dy);
  const s = Math.min(speed * e.speedMult, d * 5);
  if (d > 0.5) { e.vx = (dx / d) * s; e.vy = (dy / d) * s; } else { e.vx = 0; e.vy = 0; }
  return d;
}

export const lanternMoth = {
  type: 'lantern_moth',
  deathTicks: 46, dissolveTicks: 24,

  init(e) { e.phase = e.rng.float() * TAU; e.homeX = e.spawnX; e.homeY = e.spawnY; e.side = e.facing; e.diveX = 0; e.diveY = 0; e.diveLeft = 0; e.paperAcc = 0; e.falling = false; e.lightK = 1; },

  update(e, world) {
    const map = world.map;
    const bob = Math.sin(e.phase + (world.tick / T.hover_period_f) * TAU) * T.hover_amp_px;
    e.lightK = 1;
    switch (e.state) {
      case 'idle':
      case 'patrol': {
        // one hit kills it here (react)
        const l = nearestLight(e, world);
        if (l) { e.target = l; e.go('notice'); return; }
        const sway = e.state === 'patrol' ? Math.sin(e.phase * 2 + world.tick / 150) * 40 : 0;
        flyTo(e, e.homeX + sway, e.homeY + bob, e.D.speed * 0.5);
        if (Math.abs(e.vx) > 4) e.facing = e.vx > 0 ? 1 : -1;
        e.play('idle');
        if (e.state === 'idle' && e.st > 120) e.go('patrol'); else if (e.state === 'patrol' && e.st > 400) e.go('idle');
        return;
      }
      case 'notice':
        e.vx *= 0.8; e.vy = -30 + bob; e.play('idle');
        if (e.target) e.face(tx(e.target));
        if (e.st >= TUNING.notice_f) e.go('approach');
        return;
      case 'approach': {
        const l = nearestLight(e, world);
        if (!l) { e.target = null; e.go('idle'); return; }
        e.target = l;
        const lx = tx(l), ly = ty(l);
        // station: up and to one side of the light, so the dive is a clear diagonal
        if (e.st === 1) e.side = e.cx <= lx ? -1 : 1;
        let sx = lx + e.side * T.station_dx_px, sy = ly - T.hover_above_px;
        // keep the station out of the ceiling
        if (map.solidAt(sx, sy - 8)) sy = ly - T.hover_above_px * 0.5;
        if (map.solidAt(sx, sy)) { e.side = -e.side; sx = lx + e.side * T.station_dx_px; }
        const d = flyTo(e, sx, sy + bob, e.D.speed);
        e.face(lx); e.play('idle');
        const dist = Math.hypot(lx - e.cx, ly - e.cy);
        const lined = d < 14 || (e.st > 50 && dist < T.dive_range_px && ly - e.cy > 20);
        if (lined && dist <= T.dive_range_px && e.sees(map, l) && e.startWindup(T.kind, 'fold')) { e.vx = 0; e.vy = 0; }
        return;
      }
      case 'windup': {
        // wings fold, its light doubles, wrath rim. Aim follows the light until the lock.
        e.vx = 0; e.vy = Math.sin(e.st * 1.7) * 6; e.lightK = 2; e.play('windup', e.tg.dur);
        const l = e.target;
        if (!e.tg.locked && l) { e.face(tx(l)); }
        const r = e.tg.tick();
        if (r === TG.LOCK && l) {
          // lead a moving target by 0.1 s
          e.tg.aimX = tx(l) + (l.vx ?? 0) * 0.1; e.tg.aimY = ty(l) + (l.vy ?? 0) * 0.05; e.tg.aimDir = e.facing;
        }
        if (r === TG.DONE) {
          if (!e.tg.locked && l) { e.tg.aimX = tx(l); e.tg.aimY = ty(l); }
          const dx = e.tg.aimX - e.cx, dy = e.tg.aimY - e.cy, d = Math.hypot(dx, dy) || 1;
          e.diveX = dx / d; e.diveY = dy / d; e.diveLeft = d + T.dive_overshoot_px; e.paperAcc = 0;
          e.facing = e.diveX >= 0 ? 1 : -1;
          e.go('attack', 'dive', T.dive_max_f); e.rim = true; e.beginAttack(); e.play('dive');
        }
        return;
      }
      case 'attack': {
        e.lightK = 2; e.rim = true; e.play('dive');
        const sp = e.D.dive_speed;
        e.vx = e.diveX * sp; e.vy = e.diveY * sp;
        const step = sp / HZ;
        e.diveLeft -= step; e.paperAcc += step;
        if (e.paperAcc >= T.paper_every_px) { e.paperAcc -= T.paper_every_px; e.sys.projectiles.paper(e, e.cx - e.diveX * 6, e.cy - e.diveY * 6, -e.diveX * 18, -e.diveY * 10 - 6, false); }
        const bonk = e.body.hitX !== 0 || e.body.hitY !== 0 || map.raycast(e.cx, e.cy, e.diveX, e.diveY, 5) < 5;
        if (e.st > 1 && (bonk || e.diveLeft <= 0 || e.st >= T.dive_max_f)) {
          e.endAttack(); e.rim = false; e.vx = e.diveX * 30; e.vy = T.pullout_vy;
          e.go('recover', 'pullout', T.pullout_f);
        }
        return;
      }
      case 'recover':
        if (e.sub === 'pullout') {
          e.vx *= 0.92; e.vy = T.pullout_vy * (1 - e.st / (T.pullout_f * 1.4)); e.play('idle');
          if (e.st >= T.pullout_f) e.go('recover', 'rest', T.recover_f);
        } else {
          e.vx *= 0.85; e.vy = bob * 2; e.play('idle');
          if (e.st >= T.recover_f) { e.cooldown = T.cooldown_f; e.go('approach'); }
        }
        return;
    }
  },

  hitbox(e, out) {
    if (e.sub !== 'dive') return false;
    out[0] = e.cx - 7; out[1] = e.cy - 6; out[2] = 14; out[3] = 12; out[4] = e.D.damage;
    return true;
  },

  /** weakness: any hit while it hovers kills it */
  react(e) { return e.state === 'idle' || e.state === 'patrol' || e.state === 'notice' || e.state === 'approach' || (e.state === 'recover' && e.sub === 'rest') ? 'kill' : 1; },

  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 30); e.go('approach'); },
  onDeathStart(e) { e.falling = true; e.vy = -60; },
};
