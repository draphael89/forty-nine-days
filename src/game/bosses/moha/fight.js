// Moha, the Sleeping Sovereign: the fight (AI, phases, attacks, hits, defeat). Owner: DEVA enemy + boss
// builder (R5). DOM-free; deterministic (its own stream from the room seed; no clock, no Math.random).
//
// Who he is (WORLD_BIBLE §6.3, §13): ignorance embodied as a king who chose to sleep through the end of
// his heaven. He is not a deity and never a Buddha figure; his face is his own golden mask. The pig is
// a teaching symbol (§13 rule 6), so the boar he wakes into may be fought. Defeated, he sighs and
// shrinks to a sleeping piglet of light, and the pig goes to the hub Wheel.
//
// Phases (DESIGN_LOCK bosses.moha_sleeping_sovereign; numbers in data.js):
//   P1 100-66 %  seated, asleep: Golden Orb (500 ms), Snore (667 ms, +40 drowsiness unless in Stillness),
//                Dreams (1000 ms, 3 dream-copies of earlier enemies; each killed deals 6 % of his max HP)
//   P2 66-33 %   the golden mask cracks to a boar and he stands: Waking Charge (750 ms hoof scrape, a
//                full-room charge); the key light sets from gold to lilac over 60 s
//   P3 33-0 %    darkness; lit only by his fading halo: Hunt (333 ms ear twitch, a charge at the heart-light,
//                or at the last noise while the hero is in Stillness); hits from Stillness deal x2
//   phase change: 90 f, invulnerable; one blow can never skip a phase (damage is clamped at the threshold)
//   stagger rule: MOHA_TUNING.poise damage inside poise_window_f stops him (stagger_f, x1.25 taken), then
//                 he cannot be staggered for stagger_immune_f
//   picker: a scripted opening per phase, then a weighted draw from the phase's attacks on the fight's own
//           stream, never the same attack three times running, never Dreams while a dream lives
//
// Use (the integrator; see the CHANGELOG R5 DEVA contract note):
//   const boss = createMohaFight({ events, hits: kit.hits, enemies, seed: roomSeed });
//   boss.reset(room.map, { seed: roomSeed, tick });
//   per tick: boss.update(dt, tick, { map, player });  then between hits.beginTick and resolve: boss.submit(kit.hits);
//             after resolve: boss.afterResolve(kit.hits)
//   per frame: boss.lights(renderer); boss.draw(renderer, alpha)
//   kit beforePlayerHurt: boss.beforePlayerHurt(hit, p) ?? (the enemies' answer)
//   HUD: boss.bar() -> { name, hp, maxHp, phase, show }  (and the 'x:boss-hp' / 'boss:phase' events)
//   room light: the arena's runtime (arena.js) reads boss.sun() / boss.darkness() each frame
//   end: boss.done turns true after the piglet has gone; the scene then clears the room
//
// Events: 'x:boss-intro' (id, name) · 'x:boss-hp' (id, hp, maxHp, phase) on every change · 'boss:phase' (id,
// phase, hp, maxHp) · 'telegraph' (id, sfx id, ticks) on the first tick of every wind-up · 'x:drowsy'
// (amount, id) · 'shake' (trauma) on a charge's wall impact · 'kill' (id, x, y) at the killing blow ·
// 'x:boss-freed' ('pig', id, x, y) when the piglet reaches the sky · 'sfx' (moha_* ids, AUDIO DIRECTOR list).

import { createRng, hash2, hashString } from '../../../engine/core/rng.js';
import { TEAM, HITF } from '../../../engine/phys/hitbox.js';
import { MOHA_DATA, MOHA_VERB, MOHA_TUNING as T, ATTACKS, ARENA, HP_P2, HP_P3, ID, BOSS_NAME, attackRow, telegraphTicks } from './data.js';

const DT = 1 / 60;
const SFX_TELL = Object.freeze({ dreams: 'moha_dreams', snore: 'moha_snore', orb: 'moha_orb', charge: 'moha_charge', hunt: 'moha_hunt' });
/** attacks whose wind-up is a damage threat (the wrath rim shows); Snore and Dreams tell with gold, not wrath */
const RIMMED = Object.freeze({ dreams: false, snore: false, orb: true, charge: true, hunt: true });
const ORBS = 4;

/**
 * @param {{ events?: any, hits?: any, enemies?: any, seed?: number, room?: any, onDrowsy?: (n: number) => void,
 *           spawnDream?: (type: string, x: number, y: number, i: number) => any,
 *           unsafeTelegraph?: boolean, unclamped?: boolean, noRepeatRule?: boolean }} [o]
 *   room: the parsed room; the fight sets room.boss = itself (the arena's runtime reads it).
 *   unsafeTelegraph / unclamped / noRepeatRule: the CHECKS' negative controls only (no 0.35 s floor; one blow may
 *   skip a phase; the picker may repeat an attack three times). Never set in play.
 */
export function createMohaFight(o = {}) {
  const events = o.events ?? null;
  const emit = (a, b, c, d, e) => { if (events) events.emit(a, b, c, d, e); };
  let rng = createRng(1);

  const orbs = [];
  for (let i = 0; i < ORBS; i++) orbs.push({ alive: false, id: ID.ORB + i, attackId: (ID.ORB + i) * 64, x: 0, y: 0, vx: 0, vy: 0, r: 0, age: 0, hit: false, pop: 0 });
  const wave = { alive: false, x0: 0, dist: 0, done: false, age: 0 };
  /** @type {Set<number>} enemy ids of the living dreams */
  const dreams = new Set();
  let attackSeq = 0;

  const F = {
    id: ID.MOHA, name: BOSS_NAME,
    maxHp: MOHA_DATA.hp, hp: MOHA_DATA.hp, phase: 1,
    /** intro | idle | tell | act | recover | stagger | shift | defeat | done */
    state: 'intro', sub: '', st: 0, stDur: 0, attack: '', tellDur: 0,
    /** body: P1 seated on the throne, P2/P3 the boar on the floor */
    x: ARENA.THRONE_X, y: ARENA.SEAT_Y, px: ARENA.THRONE_X, py: ARENA.SEAT_Y, vx: 0, facing: -1, form: 'seated',
    rim: false, flashT: 0, poise: 0, poiseT: 0, immuneT: 0,
    opening: [0, 0, 0], last1: '', last2: '', counts: { dreams: 0, snore: 0, orb: 0, charge: 0, hunt: 0 },
    attackLive: false, attackId: 0, attackHit: false,
    noiseX: ARENA.SPAWN[0], stillT: 0, targetX: 0,
    phaseStart: 0, tick: 0, done: false, defeated: false, freedAt: -1,
    damageLog: [], dreamKills: 0,
    orbs, wave, dreams,
    /** the hurtbox target (the hit system calls body.onHit) */
    body: { id: ID.MOHA, invuln: true, x: 0, y: 0, w: 0, h: 0, onHit: (hit) => F.onHit(hit) },
    world: null,
    /** anim request for the view: clip name and ticks into it */
    anim: { name: 'sleep', t: 0, dur: 0 },

    reset(map, opts = {}) {
      for (const q of orbs) q.alive = false;
      wave.alive = false; dreams.clear();
      rng = createRng(hash2((opts.seed ?? o.seed ?? 1) >>> 0, hashString('moha')));
      Object.assign(F, { hp: F.maxHp, phase: 1, state: 'intro', st: 0, stDur: T.intro_f, attack: '', x: ARENA.THRONE_X, y: ARENA.SEAT_Y, px: ARENA.THRONE_X, py: ARENA.SEAT_Y,
        vx: 0, facing: -1, form: 'seated', rim: false, flashT: 0, poise: 0, poiseT: 0, immuneT: 0, last1: '', last2: '', attackLive: false, attackHit: false,
        noiseX: ARENA.SPAWN[0], stillT: 0, phaseStart: opts.tick ?? 0, tick: opts.tick ?? 0, done: false, defeated: false, freedAt: -1, dreamKills: 0 });
      F.opening = [0, 0, 0]; F.damageLog = []; for (const k of Object.keys(F.counts)) F.counts[k] = 0;
      F.body.invuln = true; F.play('sleep');
      F.world = { map, player: null };
      emit('x:boss-intro', ID.MOHA, BOSS_NAME);
      emit('x:boss-hp', ID.MOHA, F.hp, F.maxHp, F.phase);
    },

    play(name, dur = 0) { if (F.anim.name !== name || F.anim.dur !== dur) { F.anim.name = name; F.anim.t = 0; F.anim.dur = dur; } },
    go(state, dur = 0) { F.state = state; F.st = 0; F.stDur = dur; if (state !== 'tell' && state !== 'act') F.rim = false; if (state !== 'act') F.endAttack(); },
    beginAttack() { attackSeq = (attackSeq + 1) & 63; F.attackId = ID.MOHA * 64 + attackSeq; F.attackLive = true; F.attackHit = false; },
    endAttack() { if (F.attackLive) { o.hits?.endAttack(F.attackId); F.attackLive = false; } },

    // ---- the picker ------------------------------------------------------------------------------
    pick() {
      const ph = F.phase - 1, open = T.opening[ph];
      if (F.opening[ph] < open.length) return open[F.opening[ph]++];
      const keys = ATTACKS[ph];
      let total = 0;
      for (const k of keys) if (F.allowed(k)) total += T.weights[k];
      if (total <= 0) return keys[0];
      let u = rng.float() * total;
      for (const k of keys) { if (!F.allowed(k)) continue; u -= T.weights[k]; if (u < 0) return k; }
      return keys[keys.length - 1];
    },
    allowed(k) {
      if (!o.noRepeatRule && F.last1 === k && F.last2 === k && ATTACKS[F.phase - 1].length > 1) return false;
      if (k === 'dreams' && dreams.size > 0) return false;
      if (k === 'orb') { let n = 0; for (const q of orbs) if (q.alive) n++; if (n >= T.orb.max) return false; }
      return true;
    },
    startTell(k) {
      const row = attackRow(k), dur = o.unsafeTelegraph ? Math.ceil((row.telegraph_ms * 60) / 1000) : telegraphTicks(row.telegraph_ms);
      F.attack = k; F.tellDur = dur; F.last2 = F.last1; F.last1 = k; F.counts[k]++;
      F.go('tell', dur);
      F.rim = RIMMED[k];
      emit('telegraph', ID.MOHA, SFX_TELL[k], dur);
      if (k === 'charge' || k === 'hunt') F.faceToward(k === 'hunt' ? F.huntTarget() : F.playerX());
    },

    playerX() { const p = F.world?.player; return p ? p.x + p.w / 2 : ARENA.SPAWN[0]; },
    faceToward(x) { F.facing = x < F.x ? -1 : 1; },
    /** Hunt: the heart-light, or the last noise while the hero holds Stillness */
    huntTarget() { const p = F.world?.player; return p && p.state === 'stillness' ? F.noiseX : F.playerX(); },

    // ---- per tick --------------------------------------------------------------------------------
    update(dt, tick, world) {
      F.tick = tick; F.world = world; F.px = F.x; F.py = F.y;
      F.st++; F.anim.t++;
      if (F.flashT > 0) F.flashT--;
      if (F.immuneT > 0) F.immuneT--;
      if (F.poiseT > 0 && --F.poiseT === 0) F.poise = 0;
      const p = world.player;
      // noise and Stillness (Hunt)
      if (p) {
        const loud = Math.abs(p.vx ?? 0) > T.hunt.noise_vx || p.grounded === false || p.state === 'dash' || (p.atk ?? 0) > 0;
        if (loud) F.noiseX = p.x + p.w / 2;
        if (p.state === 'stillness') F.stillT = T.hunt.still_grace_f; else if (F.stillT > 0) F.stillT--;
      }
      F.updateOrbs(world); F.updateWave(p);
      F.body.invuln = F.state === 'intro' || F.state === 'shift' || F.state === 'defeat' || F.state === 'done';
      switch (F.state) {
        case 'intro':
          F.play('sleep');
          if (F.st >= F.stDur) F.go('idle', 30);
          return;
        case 'idle': F.idle(p); return;
        case 'tell': F.tell(p); return;
        case 'act': F.act(p); return;
        case 'recover':
          F.vx = 0; F.play(F.form === 'seated' ? 'sleep' : F.attack === 'charge' && F.sub === 'wall' ? 'stun' : 'boar_idle');
          if (F.st >= F.stDur) F.go('idle', T.gap_f[F.phase - 1]);
          return;
        case 'stagger':
          F.vx = 0; F.play(F.form === 'seated' ? 'slump' : 'boar_down');
          if (F.st >= F.stDur) { F.immuneT = T.stagger_immune_f; F.go('idle', T.gap_f[F.phase - 1]); }
          return;
        case 'shift': F.shift(); return;
        case 'defeat': F.defeatTick(); return;
        case 'done': return;
      }
    },

    idle(p) {
      F.vx = 0;
      if (F.form === 'seated') F.play('sleep');
      else {
        // the boar turns to face the hero and paws the floor while it waits
        F.faceToward(F.phase === 3 ? F.huntTarget() : F.playerX());
        F.play('boar_idle');
      }
      if (F.st >= F.stDur && p && p.hp > 0) F.startTell(F.pick());
    },

    tell(p) {
      const k = F.attack;
      F.play(k === 'orb' ? 'orb_tell' : k === 'snore' ? 'inhale' : k === 'dreams' ? 'dream_tell' : k === 'charge' ? 'scrape' : 'twitch', F.tellDur);
      if (k === 'hunt' && F.st < F.tellDur * 0.6) F.faceToward(F.huntTarget());
      if (F.st < F.tellDur) return;
      // the wind-up is over: the attack itself
      F.go('act', 0);
      if (k === 'orb') { F.spawnOrb(p); F.go('recover', T.recover_f.orb); F.play('orb_cast', 16); emit('sfx', 'moha_attack', Math.round(F.x), Math.round(F.y - 80)); }
      else if (k === 'snore') { wave.alive = true; wave.x0 = F.x; wave.dist = 6; wave.done = false; wave.age = 0; F.stDur = T.snore.exhale_f; F.play('exhale', T.snore.exhale_f); emit('sfx', 'moha_snore', Math.round(F.x), Math.round(F.y - 60)); }
      else if (k === 'dreams') { F.castDreams(); F.go('recover', T.recover_f.dreams); F.play('dream_cast', 30); }
      else if (k === 'charge') { F.rim = true; F.beginAttack(); F.targetX = F.facing < 0 ? ARENA.WALL_L : ARENA.WALL_R; emit('sfx', 'moha_attack', Math.round(F.x), Math.round(F.y)); }
      else if (k === 'hunt') { F.rim = true; F.beginAttack(); const tx = F.huntTarget(); F.faceToward(tx); F.targetX = tx + F.facing * T.hunt.overshoot_px; emit('sfx', 'moha_attack', Math.round(F.x), Math.round(F.y)); }
    },

    act(p) {
      const k = F.attack;
      if (k === 'snore') { F.play('exhale', T.snore.exhale_f); if (F.st >= F.stDur) F.go('recover', T.recover_f.snore); return; }
      // charge / hunt: the boar runs; its head is the hitbox
      const C = k === 'charge' ? T.charge : T.hunt, speed = (k === 'charge' ? T.charge.speed : T.hunt.speed) * Math.min(1, F.st / T.charge.accel_f + 0.15);
      F.rim = true; F.play(F.phase === 3 ? 'hunt_run' : 'charge');
      F.vx = F.facing * speed;
      F.x += F.vx * DT;
      const half = T.charge.box[0] / 2;
      const wall = F.facing < 0 ? F.x - half <= ARENA.WALL_L : F.x + half >= ARENA.WALL_R;
      const past = k === 'hunt' && (F.facing < 0 ? F.x <= F.targetX : F.x >= F.targetX);
      if (wall) F.x = F.facing < 0 ? ARENA.WALL_L + half : ARENA.WALL_R - half;
      if (wall || past || (k === 'hunt' && F.st >= C.max_f)) {
        F.vx = 0; F.endAttack(); F.rim = false;
        if (wall && k === 'charge') { emit('shake', 0.55); emit('sfx', 'hit_heavy', Math.round(F.x + F.facing * half), ARENA.FLOOR - 30); F.sub = 'wall'; F.go('recover', T.charge.wall_stun_f + T.recover_f.charge); F.facing = -F.facing; }
        else { F.sub = ''; F.go('recover', T.recover_f[k]); }
      }
    },

    // ---- attacks -----------------------------------------------------------------------------------
    hand(out) { out[0] = F.x + F.facing * 30; out[1] = F.y - 78; return out; },
    spawnOrb(p) {
      let q = null; for (const s of orbs) if (!s.alive) { q = s; break; }
      if (!q) return;
      const H = F.hand(HAND);
      const tx = p ? p.x + p.w / 2 : ARENA.SPAWN[0], ty = p ? p.y + p.h / 2 : ARENA.FLOOR - 14, d = Math.hypot(tx - H[0], ty - H[1]) || 1;
      q.alive = true; q.x = H[0]; q.y = H[1]; q.vx = ((tx - H[0]) / d) * T.orb.speed; q.vy = ((ty - H[1]) / d) * T.orb.speed; q.r = T.orb.r0; q.age = 0; q.hit = false; q.pop = 0;
    },
    updateOrbs(world) {
      const p = world.player;
      for (const q of orbs) {
        if (!q.alive) continue;
        if (q.pop > 0) { if (++q.pop > 12) q.alive = false; continue; }
        q.age++;
        q.r = T.orb.r0 + (T.orb.r1 - T.orb.r0) * Math.min(1, q.age / T.orb.grow_f);
        if (p) { const dx = p.x + p.w / 2 - q.x, dy = p.y + p.h / 2 - q.y, d = Math.hypot(dx, dy) || 1; q.vx += ((dx / d) * T.orb.speed - q.vx) * T.orb.steer; q.vy += ((dy / d) * T.orb.speed - q.vy) * T.orb.steer; }
        q.x += q.vx * DT; q.y += q.vy * DT;
        if (q.age >= T.orb.life_f || q.y + q.r >= ARENA.FLOOR + 2 || q.x < 0 || q.x > ARENA.W) F.popOrb(q);
      }
    },
    popOrb(q) { if (q.pop > 0) return; q.pop = 1; o.hits?.endAttack(q.attackId); emit('sfx', 'hit_crit', Math.round(q.x), Math.round(q.y)); },
    updateWave(p) {
      if (!wave.alive) return;
      wave.age++; wave.dist += T.snore.wave_px_s * DT;
      if (wave.dist > T.snore.reach_px) { wave.alive = false; return; }
      if (wave.done || !p || p.hp <= 0) return;
      const yTop = ARENA.FLOOR - T.snore.wave_h;
      if (p.y + p.h < yTop) return;
      const cx = p.x + p.w / 2;
      for (const fx of [wave.x0 - wave.dist, wave.x0 + wave.dist]) {
        if (Math.abs(cx - fx) <= p.w / 2 + 6) {
          wave.done = true;
          if (p.state === 'stillness') { emit('sfx', 'ui_blip', Math.round(cx), Math.round(p.y)); return; }   // wakeful stillness: the fog passes
          emit('x:drowsy', MOHA_VERB.snore_drowsy, ID.MOHA);
          o.onDrowsy?.(MOHA_VERB.snore_drowsy);
          return;
        }
      }
    },
    castDreams() {
      const types = T.dream_types, spots = T.dream_spots;
      for (let i = 0; i < MOHA_VERB.dreams; i++) {
        const t = types[(i + F.counts.dreams) % types.length], [x, y] = spots[i];
        const e = (o.spawnDream ?? spawnDreamDefault)(t, x, y, i);
        if (e) dreams.add(e.id);
      }
      emit('sfx', 'moha_dreams', Math.round(F.x), Math.round(F.y - 90));
    },
    /** 'kill' listener: a dream died -> 6 % of his max HP */
    onKill(id) {
      if (!dreams.has(id)) return;
      dreams.delete(id);
      if (F.state === 'defeat' || F.state === 'done') return;
      F.dreamKills++;
      F.applyDamage(Math.round(F.maxHp * MOHA_VERB.dream_pct / 100), 'dream');
    },

    // ---- phases ---------------------------------------------------------------------------------------
    shift() {
      if (F.st === 1) {
        F.endAttack(); F.rim = false;
        for (const q of orbs) if (q.alive) F.popOrb(q);
        wave.alive = false;
        if (o.enemies) for (const e of o.enemies.enemies) if (dreams.has(e.id) && !e.dying) { dreams.delete(e.id); e.die(o.enemies.world, 0); }
        dreams.clear();
        emit('boss:phase', ID.MOHA, F.phase, F.hp, F.maxHp);
        emit('sfx', 'moha_phase', Math.round(F.x), Math.round(F.y - 60));
        F.phaseStart = F.tick;
      }
      if (F.phase === 2) {
        // the mask cracks, he rises off the throne and comes down as the boar
        const half = T.shift_f >> 1;
        if (F.st < half) { F.play('wake', half); }
        else {
          if (F.form === 'seated') { F.form = 'boar'; F.x = ARENA.BOAR_LAND[0]; F.y = ARENA.BOAR_LAND[1]; F.px = F.x; F.py = F.y; F.facing = -1; }
          F.play('land', T.shift_f - half);
        }
      } else F.play('dark_shake', T.shift_f);
      if (F.st >= T.shift_f) { F.poise = 0; F.go('idle', 20); }
    },

    // ---- hits on him ------------------------------------------------------------------------------------
    /** @param {import('../../../engine/phys/hitbox.js').Hit} hit */
    onHit(hit) {
      if (F.body.invuln) { hit.damage = 0; hit.hitstop = 0; return true; }
      let mult = 1;
      if (F.phase === 3 && F.stillT > 0) mult *= MOHA_VERB.still_mult;        // hits from Stillness deal x2
      if (F.state === 'stagger') mult *= T.stagger_mult;
      const dealt = F.applyDamage(Math.round(hit.damage * mult), 'hit', hit.flags);
      hit.damage = dealt;
      if (dealt <= 0) { hit.hitstop = 0; return true; }
      F.flashT = 8;
      // the stagger rule
      if (F.state !== 'stagger' && F.state !== 'shift' && F.state !== 'defeat' && F.immuneT === 0) {
        F.poise += dealt; F.poiseT = T.poise_window_f;
        if (F.poise >= T.poise || (hit.flags & HITF.PLUNGE) !== 0 && F.poise >= T.poise * 0.6) {
          F.poise = 0; F.endAttack(); F.rim = false; F.vx = 0;
          F.go('stagger', T.stagger_f); emit('sfx', 'moha_hurt', Math.round(F.x), Math.round(F.y - 40));
        }
      }
      return true;
    },

    /**
     * Take `n` damage, never through a phase threshold: at 66 % and 33 % the hp stops on the line and the
     * phase change begins. @returns {number} the damage actually taken
     */
    applyDamage(n, why = 'hit', flags = 0) {
      if (n <= 0 || F.state === 'defeat' || F.state === 'done' || F.state === 'shift') return 0;
      const floor = o.unclamped ? 0 : F.phase === 1 ? HP_P2 : F.phase === 2 ? HP_P3 : 0;
      const before = F.hp;
      F.hp = Math.max(floor, F.hp - n);
      const dealt = before - F.hp;
      F.damageLog.push([F.tick, dealt, why]); if (F.damageLog.length > 64) F.damageLog.shift();
      emit('x:boss-hp', ID.MOHA, F.hp, F.maxHp, F.phase);
      if (o.unclamped) {
        // control only: the phase follows the hp, a big blow skips straight past a phase
        const want = F.hp <= 0 ? 0 : F.hp <= HP_P3 ? 3 : F.hp <= HP_P2 ? 2 : 1;
        if (want === 0) F.startDefeat(); else if (want !== F.phase) { F.phase = want; F.go('shift', T.shift_f); }
      } else if (F.hp <= floor) {
        if (floor > 0) { F.phase++; F.go('shift', T.shift_f); }
        else F.startDefeat();
      }
      void flags;
      return dealt;
    },

    // ---- defeat -----------------------------------------------------------------------------------------
    startDefeat() {
      F.defeated = true; F.endAttack(); F.rim = false; F.vx = 0;
      for (const q of orbs) if (q.alive) F.popOrb(q);
      wave.alive = false;
      if (o.enemies) for (const e of o.enemies.enemies) if (dreams.has(e.id) && !e.dying) e.die(o.enemies.world, 0);
      dreams.clear();
      emit('kill', ID.MOHA, Math.round(F.x), Math.round(F.y - 30));
      emit('sfx', 'moha_die', Math.round(F.x), Math.round(F.y - 30));
      F.go('defeat', 0);
    },
    defeatTick() {
      const D = T.defeat, a = D.sigh_f, b = a + D.shrink_f, c = b + D.sleep_f, d = c + D.rise_f;
      if (F.st <= a) F.play('sigh', a);
      else if (F.st <= b) F.play('shrink', D.shrink_f);
      else if (F.st <= c) { F.play('piglet', 0); F.form = 'piglet'; }
      else if (F.st <= d) {
        // the piglet of light rises and drifts off toward the hub (top of the frame)
        F.play('piglet', 0);
        const t = (F.st - c) / D.rise_f;
        F.y = ARENA.FLOOR - 4 - t * t * (ARENA.FLOOR + 40);
        F.x += Math.sin(F.st / 9) * 0.3;
      } else {
        F.freedAt = F.tick; F.done = true; F.go('done', 0);
        emit('x:boss-freed', 'pig', ID.MOHA, Math.round(F.x), Math.round(F.y));
      }
    },

    // ---- hit system plumbing -----------------------------------------------------------------------------
    /** this tick's hurtbox [x, y, w, h] (P1: the sleeper's body on the throne; P2/P3: the boar) */
    hurtbox(out) {
      if (F.form === 'seated') { out[0] = F.x - 26; out[1] = F.y - 104; out[2] = 52; out[3] = 96; }
      else { const [w, h] = T.charge.box; out[0] = Math.round(F.x - w / 2); out[1] = F.y - h - 4; out[2] = w; out[3] = h; }
      return F.state !== 'done' && F.form !== 'piglet';
    },
    /** the charging head: [x, y, w, h, damage] */
    hitbox(out) {
      if (!F.attackLive || F.state !== 'act' || (F.attack !== 'charge' && F.attack !== 'hunt')) return false;
      const [w, h] = T.charge.head, half = T.charge.box[0] / 2;
      out[0] = Math.round(F.facing > 0 ? F.x + half - 12 : F.x - half - w + 12); out[1] = F.y - h - 4; out[2] = w; out[3] = h;   // y 226..284: the painted head (it reaches the dais's top tread; the ledges at 208 stay the dodge)
      out[4] = attackRow(F.attack).damage;
      return true;
    },
    submit(h = o.hits) {
      if (!h) return;
      const p = F.world?.player;
      if (F.hurtbox(BOX)) { F.body.x = BOX[0]; F.body.y = BOX[1]; F.body.w = BOX[2]; F.body.h = BOX[3]; h.hurtbox(ID.MOHA, TEAM.ENEMY, BOX[0], BOX[1], BOX[2], BOX[3], F.body); }
      if (F.hitbox(BOX)) h.hitbox(F.attackId, ID.MOHA, TEAM.ENEMY, BOX[0], BOX[1], BOX[2], BOX[3], BOX[4], 220, 140, 8, 0, TEAM.PLAYER);
      const orbDmg = attackRow('orb').damage;
      for (const q of orbs) {
        if (!q.alive || q.pop > 0 || q.hit) continue;
        const s = Math.max(4, Math.round(q.r * 1.4));
        h.hitbox(q.attackId, q.id, TEAM.ENEMY, Math.round(q.x - s / 2), Math.round(q.y - s / 2), s, s, orbDmg, 140, 100, 6, 0, TEAM.PLAYER);
      }
      void p;
    },
    afterResolve(h = o.hits) {
      const p = F.world?.player;
      if (!h || !p) return;
      const pid = p.id ?? 1;
      if (F.attackLive && !F.attackHit && h.hasHit(F.attackId, pid)) F.attackHit = true;
      for (const q of orbs) if (q.alive && !q.hit && q.pop === 0 && h.hasHit(q.attackId, pid)) { q.hit = true; F.popOrb(q); }
    },
    /** is this attack id one of the fight's (for the kit's beforePlayerHurt / the death screen) */
    attackInfo(attackId) {
      const owner = Math.floor(attackId / 64);
      if (owner === ID.MOHA) return { kind: F.attack, source: F, boss: 'moha' };
      if (owner >= ID.ORB && owner < ID.ORB + ORBS) return { kind: 'orb', source: F, boss: 'moha' };
      return null;
    },
    beforePlayerHurt(hit) { return F.attackInfo(hit.attackId) ? hit.damage : undefined; },

    // ---- light, HUD, harness ---------------------------------------------------------------------------
    /** the room's key light now (null = no sun): P1 gold; P2 sets to lilac over 60 s; P3 none */
    sun() {
      if (F.phase === 1 || (F.phase === 2 && F.state === 'shift')) return SUN_GOLD;
      if (F.phase === 3 || F.defeated) return F.defeated && F.state === 'done' ? SUN_DUSK : null;
      const t = Math.min(1, Math.max(0, (F.tick - F.phaseStart) / MOHA_VERB.sunset_f));
      SUN_NOW.angle = 190 - t * 8; SUN_NOW.intensity = 0.9 - t * 0.4;
      SUN_NOW.color = lerpColor(0xffe27a, 0xb49ad4, t);
      return SUN_NOW;
    },
    /** 0 = the gilded dusk, 1 = the Hunt's darkness (the shift into P3 fades it in) */
    darkness() {
      if (F.phase < 3) return 0;
      if (F.state === 'shift') return Math.min(1, F.st / T.shift_f);
      if (F.state === 'defeat') return Math.max(0, 1 - F.st / 120);
      if (F.state === 'done') return 0;
      return 1;
    },
    /** the fading halo: 1 at the start of P3, down to 0.3 as he dies */
    haloK() { return F.phase < 3 ? 1 : 0.3 + 0.7 * (F.hp / HP_P3); },
    bar() { return { name: BOSS_NAME, hp: F.hp, maxHp: F.maxHp, phase: F.phase, show: F.state !== 'done' && !F.defeated }; },
    info() {
      return { id: ID.MOHA, name: BOSS_NAME, hp: F.hp, maxHp: F.maxHp, phase: F.phase, state: F.state, attack: F.attack, form: F.form, x: Math.round(F.x), y: Math.round(F.y),
        facing: F.facing, rim: F.rim, poise: F.poise, dreams: dreams.size, orbs: orbs.filter((q) => q.alive).length, wave: wave.alive, done: F.done, counts: { ...F.counts }, darkness: F.darkness() };
    },
    digest() {
      let h = 0x811c9dc5; const mix = (v) => { h ^= (v | 0); h = Math.imul(h, 0x01000193); };
      mix(F.hp); mix(F.phase); mix(STATE_ID[F.state]); mix(F.st); mix(Math.round(F.x * 4)); mix(F.facing);
      for (const q of orbs) if (q.alive) { mix(Math.round(q.x * 4)); mix(Math.round(q.y * 4)); mix(Math.round(q.r * 4)); }
      if (wave.alive) mix(Math.round(wave.dist * 4));
      return (h >>> 0).toString(16).padStart(8, '0');
    },
    /** debug: damage through the real path */
    hurt(n) { return F.applyDamage(n, 'cheat'); },
    dispose() { offKill?.(); },
  };

  // dreams: spawned into the shared enemy system as dream-copies (dreams.js registers their art)
  function spawnDreamDefault(type, x, y, i) {
    const sys = o.enemies;
    if (!sys) return null;
    const e = sys.spawn(type, x, y, { facing: x < F.x ? 1 : -1 });
    makeDream(e, sys, i);
    return e;
  }
  const offKill = events ? events.on('kill', (id) => F.onKill(id)) : null;
  if (o.room) o.room.boss = F;
  return F;
}

/**
 * Turn a freshly spawned enemy into a dream-copy: dream art (a lilac haze recolour, dreams.js), no Joss
 * on death, no Joss theft, and a dream knows it is one (info().dream).
 */
export function makeDream(e, sys, i = 0) {
  if (!e) return e;
  e.dream = true; e.baseType = e.type; e.type = 'dream:' + e.type;
  e.loot = 0;
  const die = e.die;
  e.die = function (world, from) {
    const drop = sys.dropJoss;
    sys.dropJoss = noop;
    try { die.call(this, world, from); } finally { sys.dropJoss = drop; }
  };
  void i;
  return e;
}
const noop = () => {};

const HAND = [0, 0], BOX = [0, 0, 0, 0, 0];
const SUN_GOLD = Object.freeze({ angle: 190, color: '#ffe27a', intensity: 0.9 });
const SUN_DUSK = Object.freeze({ angle: 186, color: '#f0d2b4', intensity: 0.6 });
const SUN_NOW = { angle: 190, color: 0xffe27a, intensity: 0.9 };
const STATE_ID = { intro: 1, idle: 2, tell: 3, act: 4, recover: 5, stagger: 6, shift: 7, defeat: 8, done: 9 };
function lerpColor(a, b, t) {
  const r = Math.round(((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t));
  const g = Math.round(((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t));
  const bl = Math.round((a & 255) + (((b & 255) - (a & 255)) * t));
  return (r << 16) | (g << 8) | bl;
}
