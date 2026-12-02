// Linewright: a masked hell-carpenter who carries the cord reel on its back. From the Kalasutta hell
// (WORLD_BIBLE §6.2): wardens mark bodies with a black line, then cut along it. It is impersonal
// machinery, a tradesman of the place, and no named being (§13 rule 7).
// Verb (DESIGN_LOCK enemies.linewright): Measure and Cut. It keeps 120 px away and lays 1-3 lines:
// each black line is drawn over 45 f at any angle through the hero, turns wrath for its last 10 f,
// then the cut travels it (750 ms from the snap to the cut). The line is the telegraph: jump or leave.
// Weakness: cut its cord reel from behind. It can lay no more lines and flails in melee with the
// cleaver. Poise 30. Owner: NARAKA enemy builder (R5). DOM-free.
//
// State use: idle(stand | turn) patrol notice approach(keep | close) windup(measure | raise)
// attack(cut | flail) recover(rest) hurt stagger dead.

import { TG } from '../director.js';
import { Enemy } from '../enemy.js';
import { groundWalk, sensesPlayer, walkerIdlePatrol, noticeBeat } from '../common.js';
import { NARAKA_VERB, NARAKA_TUNING } from './data.js';

const V = NARAKA_VERB.linewright, T = NARAKA_TUNING.linewright;
const DEG = Math.PI / 180;

function turnTo(e, x) {
  const want = x > e.cx + 1 ? 1 : x < e.cx - 1 ? -1 : e.facing;
  if (want === e.facing) { e.turnT = 0; return; }
  if (++e.turnT >= T.turn_delay_f) { e.facing = want; e.turnT = 0; }
}

/** snap one line from the hand through the hero (the k-th of a volley is turned a few seeded degrees) */
function layLine(e, world, k) {
  const p = world.player, hz = e.sys.narakaHazards;
  if (!hz) return null;
  const ox = e.cx + e.facing * T.hand[0], oy = e.feetY + T.hand[1];
  let dx = e.facing, dy = 0;
  if (p) { dx = p.x + p.w / 2 + (p.vx ?? 0) * 0.12 * k - ox; dy = p.y + p.h * (k === 1 ? 0.8 : 0.45) - oy; }
  if (Math.abs(dx) < 4) dx = e.facing * 4;
  if (k > 0) { const a = e.rng.range(-7, 7) * DEG, c = Math.cos(a), s = Math.sin(a), nx = dx * c - dy * s; dy = dx * s + dy * c; dx = nx; }
  return hz.line(e, world.map, ox, oy, dx, dy, { drawF: V.draw_f, wrathF: V.wrath_f, cutF: T.cut_f, dmg: e.D.damage, reach: T.line_reach_px });
}

export const linewright = {
  type: 'linewright',
  deathTicks: 62, dissolveTicks: 30,

  init(e) {
    e.reel = true; e.turnT = 0; e.volley = 0; e.laid = 0; e.cutting = 0;
    // the reel-less body has its own clips ('idle_cut' ...): every clip request goes through here
    e.play = function play(name, dur = 0) { Enemy.prototype.play.call(this, this.reel ? name : name + '_cut', dur); };
  },

  update(e, world) {
    const map = world.map, p = world.player;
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
        const dx = e.dxTo(p), adx = Math.abs(dx);
        if (!e.reel) {
          // no cord: it closes in and flails with the cleaver
          e.face(p.x + p.w / 2);
          const dy = Math.abs(p.y + p.h - e.feetY);
          if (adx <= T.flail_range_px && dy <= 30 && e.grounded && e.startWindup('melee', 'raise', 0.75)) return;
          if (adx > T.flail_range_px - 8 && groundWalk(e, map, e.facing, e.D.speed)) e.play('walk'); else { e.vx = 0; e.play('idle'); }
          return;
        }
        turnTo(e, p.x + p.w / 2);
        // keep 120 px away: back off when crowded (still facing the hero), close in when far
        let moving = false;
        if (adx < V.keep_px - T.band_px) moving = groundWalk(e, map, -e.facing, e.D.speed);
        else if (adx > V.keep_px + T.band_px) moving = groundWalk(e, map, e.facing, e.D.speed);
        else e.vx = 0;
        e.play(moving ? 'walk' : 'idle');
        const cornered = !moving && adx < V.keep_px - T.band_px;
        const facingHero = Math.sign(dx) === e.facing || adx < 2;
        if (facingHero && (adx >= V.keep_px - T.band_px - 10 || cornered) && adx <= T.sense_px && e.grounded && e.sees(map, p) && e.startWindup(T.kind, 'measure')) {
          e.volley = e.rng.int(V.lines_min, V.lines_max); e.laid = 0;
        }
        return;
      }
      case 'windup': {
        e.vx = 0; e.play('windup', e.tg.dur);
        if (e.sub === 'measure') {
          // one line per line_gap_f; each line carries its own 45 f telegraph from the tick it is snapped
          while (e.laid < e.volley && e.st >= 1 + e.laid * T.line_gap_f) { layLine(e, world, e.laid); e.laid++; }
        } else if (!e.tg.locked && p) e.face(p.x + p.w / 2);
        const r = e.tg.tick();
        if (r === TG.LOCK) e.tg.aimDir = e.facing;
        if (r === TG.DONE) {
          if (e.sub === 'measure') {
            // lines of the volley not yet snapped are dropped: the cut has begun
            e.volley = e.laid;
            e.cutting = (e.laid - 1) * T.line_gap_f + T.cut_f + T.cut_after_f;
            e.go('attack', 'cut', e.cutting); e.rim = true; e.play('cut', T.cut_f + T.cut_after_f);
          } else {
            e.facing = e.tg.aimDir || e.facing;
            e.go('attack', 'flail', T.flail_f); e.rim = true; e.beginAttack(); e.play('cut', T.flail_f);
          }
        }
        return;
      }
      case 'attack':
        e.vx = 0;
        if (e.sub === 'cut') {
          // the blade travels each line in turn; the body's rim is on while a cut is live
          const into = e.st % T.line_gap_f, live = e.st <= (e.volley - 1) * T.line_gap_f + T.cut_f && (into <= T.cut_f || e.volley === 1);
          e.rim = live;
          if (into === 0 && e.st < e.cutting - T.cut_after_f) e.anim.t = 0;        // a fresh chop per line
          e.play('cut', T.cut_f + T.cut_after_f);
          if (e.st >= e.cutting) { e.rim = false; e.go('recover', 'rest', T.recover_f); }
        } else {
          e.rim = true; e.play('cut', T.flail_f);
          if (e.st >= T.flail_f) { e.rim = false; e.go('recover', 'rest', T.flail_recover_f); }
        }
        return;
      case 'recover':
        e.vx = 0; e.play('idle');
        if (e.st >= e.stDur) { e.cooldown = e.reel ? T.cooldown_f : T.flail_cooldown_f; e.go('approach'); }
        return;
    }
  },

  /** the flail: a cleaver chop in front of it. out = [x, y, w, h, damage] */
  hitbox(e, out) {
    if (e.sub !== 'flail') return false;
    const f = e.facing;
    out[0] = f > 0 ? e.cx + 2 : e.cx - 2 - T.flail_w; out[1] = e.feetY - T.flail_h - 4; out[2] = T.flail_w; out[3] = T.flail_h; out[4] = e.D.damage;
    return true;
  },

  /** weakness: a hit from behind cuts the cord reel */
  react(e, hit, from) {
    if (e.reel && from === -e.facing) {
      e.reel = false;
      e.sys.narakaHazards?.clearOwner(e.id, 1);
      e.sys.events?.emit('sfx', 'hit_stone', e.cx, e.cy);
      e.sys.events?.emit('x:reel-cut', e.id, Math.round(e.cx), Math.round(e.cy));
      e.sys.narakaFx?.sparks(e.cx - e.facing * 8, e.feetY - 28, -e.facing, 6);
      e.reelCutNow = true;
    }
    return 1;
  },
  staggerOn(e) { if (e.reelCutNow) { e.reelCutNow = false; return true; } return false; },
  /** a staggered or stunned Linewright loses the lines it has not cut yet */
  onInterrupt(e) { const hz = e.sys.narakaHazards; if (hz) for (const l of hz.lines) if (l.alive && l.ownerId === e.id && l.age < l.drawF) hz.kill(l); },
  onDeathStart(e) { e.sys.narakaHazards?.clearOwner(e.id, 1); },
  afterHurt(e) { e.cooldown = Math.max(e.cooldown, 30); e.go('approach'); },
};
