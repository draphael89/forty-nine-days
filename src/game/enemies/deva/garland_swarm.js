// Garland Swarm: the garlands of the god realm, wilting (the fading of a god's garlands is the sign of
// its fall, WORLD_BIBLE §6.3), still drifting through the halls in a flock and lulling whatever they
// touch into the realm's sleep. Twelve flowers, one body. Verb (DESIGN_LOCK enemies.garland_swarm):
// Lull. For 300 ms (floored to 0.35 s) every petal turns toward the hero, then the flock lunges; a
// touch deals 4 and adds 20 drowsiness. Weakness: dashing through scatters it for 2 s and kills 3
// flowers; Burn deals x2 (`e.statusMult.burn`, read by the systems builder's Burn tick).
// Owner: DEVA enemy + boss builder (R5). DOM-free; the flock lives in typed arrays made at spawn.
//
// The flowers are drawn one by one by the deva layer (index.js draw), so each can turn, scatter and
// fall on its own; the shared view draws nothing for this type (its frames are empty).
//
// State use: idle(drift) notice approach windup(garland_swarm_tell) attack(lull) recover(rest |
// scatter) hurt stagger dead.

import { TG } from '../director.js';
import { sensesPlayer, noticeBeat } from '../common.js';
import { DEVA_DATA, DEVA_VERB, DEVA_TUNING } from './data.js';

const D = DEVA_DATA.garland_swarm, V = DEVA_VERB.garland_swarm, T = DEVA_TUNING.garland_swarm;
const N = D.count;
const GA = Math.PI * (3 - Math.sqrt(5));
/** the six flower kinds the art paints (art/garland.js FLOWER_KINDS) */
export const KINDS = 6;

function steer(e, tx, ty, speed) {
  const dx = tx - e.cx, dy = ty - e.cy, d = Math.hypot(dx, dy);
  if (d < 1) { e.vx *= 0.8; e.vy *= 0.8; return; }
  const s = Math.min(speed, d * 4);
  e.vx += ((dx / d) * s - e.vx) * 0.12; e.vy += ((dy / d) * s - e.vy) * 0.12;
}

/** flowers alive for an hp value (one flower = maxHp / count) */
export const flowersFor = (hp, maxHp) => Math.max(0, Math.min(N, Math.ceil((hp / maxHp) * N - 1e-9)));

export const garlandSwarm = {
  type: 'garland_swarm',
  deathTicks: 40, dissolveTicks: 20,

  init(e) {
    const f = {
      n: N, hx: new Float32Array(N), hy: new Float32Array(N), x: new Float32Array(N), y: new Float32Array(N),
      vx: new Float32Array(N), vy: new Float32Array(N), ph: new Uint16Array(N), kind: new Uint8Array(N), face: new Int8Array(N),
      turn: new Uint8Array(N), alive: new Uint8Array(N).fill(1), fall: new Uint8Array(N),
    };
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, a = i * GA + (e.fxSeed % 628) / 100;
      f.hx[i] = Math.cos(a) * 22 * Math.sqrt(t); f.hy[i] = Math.sin(a) * 12 * Math.sqrt(t);
      f.x[i] = f.hx[i]; f.y[i] = f.hy[i];
      f.ph[i] = (e.fxSeed >>> (i % 16)) % 997;
      // kinds by seed: about a third wilted (WORLD_BIBLE: the garlands are dying)
      f.kind[i] = ((e.fxSeed >>> ((i * 3) % 24)) + i * 7) % KINDS;
      f.face[i] = ((e.fxSeed >>> i) & 1) ? 1 : -1;
    }
    e.fl = f; e.statusMult = { burn: V.burn_mult };
    e.homeX = e.cx; e.homeY = e.cy; e.touchT = 0; e.touches = 0; e.scatters = 0; e.dashLatch = false; e.aimX = 0; e.aimY = 0;
  },

  /** every tick, whatever the state (DevaEnemy.update calls it after the base tick: hurt, stagger and the death fall too) */
  always(e, world) {
    const f = e.fl, tick = world.tick ?? 0;
    // ---- the flock itself: each flower springs toward its slot in the current formation --------
    const tight = e.state === 'attack' ? 0.55 : e.state === 'windup' ? 0.8 : 1;
    const stretch = e.state === 'attack' ? 1.35 : 1;
    const scatter = e.state === 'recover' && e.sub === 'scatter';
    const turn = e.state === 'windup' || e.state === 'attack';
    for (let i = 0; i < N; i++) {
      if (!f.alive[i]) { if (f.fall[i] && f.fall[i] < 60) { f.fall[i]++; f.vy[i] = Math.min(60, f.vy[i] + 6); f.x[i] += f.vx[i] / 60; f.y[i] += f.vy[i] / 60; } continue; }
      if (scatter) {
        // flung apart, drifting slowly back over the last third of the 2 s
        f.x[i] += f.vx[i] / 60; f.y[i] += f.vy[i] / 60; f.vx[i] *= 0.95; f.vy[i] *= 0.95;
        if (e.st > V.scatter_f * 0.66) { f.x[i] += (f.hx[i] - f.x[i]) * 0.05; f.y[i] += (f.hy[i] - f.y[i]) * 0.05; }
      } else {
        const ph = (tick + f.ph[i]) * (Math.PI * 2 / T.drift_period_f);
        const wob = turn ? 0.6 : 2.2;
        const tx = f.hx[i] * tight * stretch + Math.sin(ph) * wob, ty = f.hy[i] * tight + Math.cos(ph * 1.3) * wob * 0.7;
        f.x[i] += (tx - f.x[i]) * 0.15; f.y[i] += (ty - f.y[i]) * 0.15;
      }
      f.turn[i] = turn ? 1 : 0;
    }
  },

  update(e, world) {
    const p = world.player, f = e.fl, tick = world.tick ?? 0;
    const scatter = e.state === 'recover' && e.sub === 'scatter';
    // ---- dash through it: scatter for 2 s, kill 3 flowers (once per dash: latched on the dash's first overlap,
    // released when the hero leaves the dash state) -------------------------------------------------------------
    if (!p || p.state !== 'dash') e.dashLatch = false;
    else if (!e.dying && !scatter && !e.dashLatch && overlap(e, p)) {
      e.dashLatch = true;
      garlandSwarm.scatter(e, world, Math.sign(p.vx || p.facing || 1));
      return;
    }
    switch (e.state) {
      case 'idle':
        e.play('idle');
        steer(e, e.homeX + Math.sin((tick + f.ph[0]) / 70) * 14, e.homeY + Math.cos((tick + f.ph[1]) / 90) * 6, e.D.speed * 0.4);
        if (sensesPlayer(e, world)) { e.target = p; e.go('notice'); }
        return;
      case 'notice': e.vx *= 0.8; e.vy *= 0.8; noticeBeat(e, world); return;
      case 'approach': {
        if (!p || p.hp <= 0 || Math.abs(e.dxTo(p)) > T.lose_px) { e.target = null; e.go('idle'); return; }
        e.target = p; e.play('idle');
        const tx = p.x + p.w / 2, ty = p.y + p.h * 0.4;
        steer(e, tx, ty, e.D.speed * e.speedMult);
        e.face(tx);
        const d = Math.hypot(tx - e.cx, ty - e.cy);
        if (d < 76 && e.cooldown === 0 && e.startWindup(T.kind, 'garland_swarm_tell')) { e.vx = 0; e.vy = 0; }
        return;
      }
      case 'windup': {
        e.vx *= 0.7; e.vy *= 0.7; e.play('windup', e.tg.dur);
        if (!e.tg.locked && p) { e.face(p.x + p.w / 2); e.aimX = p.x + p.w / 2; e.aimY = p.y + p.h * 0.5; }
        const r = e.tg.tick();
        if (r === TG.DONE) {
          const dx = e.aimX - e.cx, dy = e.aimY - e.cy, d = Math.hypot(dx, dy) || 1;
          e.lx = dx / d; e.ly = dy / d;
          e.go('attack', 'lull', T.lull_f); e.rim = true; e.beginAttack(); e.touchT = 0; e.play('attack', T.lull_f);
        }
        return;
      }
      case 'attack': {
        e.rim = true; e.play('attack', T.lull_f);
        const k = 1 - Math.max(0, (e.st - T.lull_f * 0.6) / (T.lull_f * 0.4));
        e.vx = e.lx * T.lull_speed * k; e.vy = e.ly * T.lull_speed * k;
        // a touch connected (the shared afterResolve set attackHit): Lull, then re-arm after the gap
        if (e.attackHit && e.touchT === 0) {
          e.touches++; e.touchT = T.touch_gap_f; e.endAttack();
          e.sys.events?.emit('x:drowsy', V.drowsy, e.id);
          e.sys.deva?.onDrowsy?.(V.drowsy, e);
        }
        if (e.touchT > 0 && --e.touchT === 0 && e.st < T.lull_f) e.beginAttack();
        if (e.st >= T.lull_f) { e.endAttack(); e.rim = false; e.go('recover', 'rest', T.recover_f); }
        return;
      }
      case 'recover':
        e.vx *= 0.9; e.vy *= 0.9; e.play(e.sub === 'scatter' ? 'scatter' : 'idle');
        if (e.st >= (e.stDur || T.recover_f)) { e.cooldown = T.cooldown_f; e.homeX = e.cx; e.homeY = e.cy; e.go('approach'); }
        return;
    }
  },

  /** the flock is flung apart and 3 flowers die (DESIGN_LOCK weakness) */
  scatter(e, world, dir) {
    const f = e.fl;
    e.scatters++;
    e.endAttack(); e.rim = false; e.tg.cancel(); e.releaseToken();
    for (let i = 0; i < N; i++) { const a = Math.atan2(f.y[i], f.x[i] || 0.1); f.vx[i] = Math.cos(a) * 90 + dir * 40; f.vy[i] = Math.sin(a) * 70; }
    const per = e.maxHp / N;
    e.hp = Math.max(0, e.hp - per * V.scatter_kills);
    e.flashT = 6;
    e.sys.events?.emit('sfx', 'petal_scatter', Math.round(e.cx), Math.round(e.cy));
    garlandSwarm.syncFlowers(e);
    if (e.hp <= 0) { e.die(world, -dir); return; }                 // die() takes the side the blow came from: behind the dash
    e.vx = 0; e.vy = 0;
    e.go('recover', 'scatter', V.scatter_f);
  },

  /** flowers that died with the last hp lost fall as petals (highest slot first: deterministic) */
  syncFlowers(e) {
    const f = e.fl, want = flowersFor(e.hp, e.maxHp);
    let alive = 0; for (let i = 0; i < N; i++) alive += f.alive[i];
    for (let i = N - 1; i >= 0 && alive > want; i--) if (f.alive[i]) {
      f.alive[i] = 0; f.fall[i] = 1; f.vx[i] = (f.x[i] >= 0 ? 1 : -1) * 20; f.vy[i] = -30; alive--;
      e.sys.deva?.fx.petals(e.cx + f.x[i], e.cy + f.y[i], 4);
    }
  },

  /** contact hitbox while it lunges: the first live flower that touches the hero. out = [x, y, w, h, damage] */
  hitbox(e, out) {
    if (e.sub !== 'lull' || e.touchT > 0) return false;
    const p = e.sys.world?.player, f = e.fl, r = T.flower_r;
    if (!p) return false;
    for (let i = 0; i < N; i++) {
      if (!f.alive[i]) continue;
      const fx = e.cx + f.x[i], fy = e.cy + f.y[i];
      if (fx + r >= p.x && fx - r <= p.x + p.w && fy + r >= p.y && fy - r <= p.y + p.h) { out[0] = Math.round(fx - r); out[1] = Math.round(fy - r); out[2] = 2 * r; out[3] = 2 * r; out[4] = e.D.damage; return true; }
    }
    return false;
  },

  onHitTaken(e) { garlandSwarm.syncFlowers(e); },
  onInterrupt(e) { e.rim = false; },
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 20); e.go('approach'); },
  onDeathStart(e) { const f = e.fl; for (let i = 0; i < N; i++) if (f.alive[i]) { f.alive[i] = 0; f.fall[i] = 1; f.vx[i] = f.x[i] * 2; f.vy[i] = -20 - (i % 4) * 6; } },
};

function overlap(e, p) {
  const b = e.body;
  return p.x < b.x + b.w + 4 && p.x + p.w > b.x - 4 && p.y < b.y + b.h + 4 && p.y + p.h > b.y - 4;
}
