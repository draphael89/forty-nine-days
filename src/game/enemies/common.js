// Behaviour pieces the three preta share: walker idle / patrol, target sensing, ground walking.
// Owner: ENEMY builder (R4). DOM-free, allocation-free per tick.

import { TUNING } from './data.js';
import { AHEAD } from './enemy.js';

/** Walk on the ground toward `dir` unless a wall, ledge or hazard is ahead. @returns {boolean} moving */
export function groundWalk(e, map, dir, speed) {
  if (!e.grounded) { e.vx = 0; return false; }
  if (e.senseAhead(map, dir) !== AHEAD.CLEAR) { e.vx = 0; return false; }
  e.vx = dir * speed * e.speedMult;
  return true;
}

/** Is the player a valid target right now (in range, on a line of sight)? */
export function sensesPlayer(e, world, range = e.T.sense_px) {
  const p = world.player;
  if (!p || p.dead || p.hp <= 0) return false;
  const dx = e.dxTo(p), dy = e.dyTo(p);
  if (Math.abs(dx) > range || (e.T.sense_dy && Math.abs(dy) > e.T.sense_dy)) return false;
  return e.sees(world.map, p);
}

/**
 * Walker idle + patrol (shared by needle-neck and broker): stand a seeded while, shuffle to the
 * next wall or ledge or the leash, pause, turn. Returns true while it handled the state.
 */
export function walkerIdlePatrol(e, world, leash = 96) {
  const map = world.map;
  if (e.state === 'idle') {
    e.vx = 0; e.play('idle');
    if (e.st === 1 && !e.stDur) e.stDur = e.rng.int(40, 110);
    if (e.st >= e.stDur) e.go('patrol', '', e.rng.int(90, 200));
    return true;
  }
  if (e.state === 'patrol') {
    const sp = e.D.speed * (e.T.patrol_speed_frac ?? 0.5);
    const past = (e.cx - e.spawnX) * e.facing > leash;
    if (past || !groundWalk(e, map, e.facing, sp)) {
      e.facing = -e.facing; e.vx = 0;
      e.go('idle', 'turn', e.T.turn_pause_f ?? 30);
      return true;
    }
    e.play('walk');
    if (e.st >= e.stDur) e.go('idle', '', 0);
    return true;
  }
  return false;
}

/** 14-tick notice beat: face the target, then approach. */
export function noticeBeat(e, world) {
  e.vx = 0; e.play('notice', TUNING.notice_f);
  if (e.target) e.face(e.target.x + (e.target.w ?? 0) / 2);
  if (e.st >= TUNING.notice_f) e.go('approach');
}
