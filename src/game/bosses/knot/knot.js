// The Knot (day 49, DESIGN_LOCK bosses.the_knot, WORLD_BIBLE §7 and §3 "The ending"): the boss's simulation.
// Owner: HUB + FINALE builder (R5). DOM-free, deterministic (one seeded stream from the room seed), no allocation
// per tick after reset().
//
// It has the enemy system's surface, so a play scene can run it beside (or instead of) createEnemySystem:
//   const knot = createKnot({ events, hits: kit.hits });
//   knot.reset(map, { seed, tick, links, pull, ledger });       // room enter
//   per tick:  knot.update(dt, tick, { map, player, input });   // AFTER kit.update (it moves the body: conveyor, pull)
//              kit.submit(player); knot.submit(kit.hits); kit.resolve(player); knot.afterResolve(kit.hits);
//   per frame: knot.lights(r); knot.draw(r, alpha)              // (view.js; attached by createKnotView)
//   kit hooks: beforePlayerHurt: (hit, p) => knot.beforePlayerHurt(hit, p) ?? enemies.beforePlayerHurt(hit, p)
// With no `hits` it owns one and resolves inside update() with the player's box as the only PLAYER hurtbox
// (finale.mjs, the fixture); world.playerHits(hits, TEAM) may then submit the player's swings.
//
// PHASES (shared HP 5400; DESIGN_LOCK hp_pct 100-66, 66-33, 33-0):
//   P1 Three Poisons  rooster, snake and pig (56 px forms) run round the disc: a front pass on the floor, left to
//                     right, where they can be hit and attack, and a back pass behind (not hittable). Damaging one
//                     speeds the one behind it 10%. Each attack reuses its realm boss's telegraph sound; 500 ms.
//   P2 The Knot       they bite on: one ring-beast, 160 px. A weighted picker (slam 5, pull 3, mirror 2) after a
//                     scripted opening (slam, pull, mirror), never the same move three times running.
//                     Spoke Slam: the six spokes light in sequence as Wrath lines (500 ms each), then slam their lane.
//                     The Pull: one dull door brightens (1000 ms) and pulls 60 px/s (+3% per Pull); standing in it
//                     for 40 ticks ends the run as a rebirth. Mirror of Karma (1000 ms): 2 Echoes of the soul's own
//                     past deaths step out of the far doors and swing the Ferry Pole's first blow.
//   P3 Unknotting     the disc stops; attacks no longer hurt it; each segment lets go only to its answer: the pig to
//                     Stillness held 2 s beside it, the rooster to Let Go held 3 s beside it (Joss or not), the snake
//                     to 5 s beside it without attacking with Ire at 0. All six doors pull 40 px/s toward the nearest;
//                     a segment holds the soul that answers it inside its zone (builder ruling: the pull is otherwise
//                     an unstable equilibrium at every segment). The spokes keep sweeping (telegraphed, >= 0.35 s).
//   STAGGER (every phase): 150 damage inside 180 ticks stops the struck body for 60 ticks.
//   PHASE CHANGE at 66% and 33%: 90 ticks, invulnerable, attacks and Echoes cleared, 'boss:phase', the light changes.
// THE ENDING (after all three let go): the Knot falls apart into three small animals of light (60 ticks); the clear
//   light dawns (#ffffff, 120 f; the doors stop pulling); the soul's Reflection rises (60 f) and strikes every 70 f,
//   its blows passing through. After a 60 f grace: any input other than Stillness -> 'ordinary' (rebirth, credits);
//   Stillness held 420 f pressing nothing else -> 'true' when all 12 Links are cut ('ordinary' when they are not:
//   the hold is what Link 12 unlocks). No input at all for 30 s -> 'ordinary' (the cycle holds).
//   Stillness and the ending hold read the hero's own state (controller.js 'stillness': down held, no x input, its
//   own |vx| <= 10). The conveyor and the pull move the body by displacement (Mover.moveX), never through vx.
//
// Events: 'telegraph' (id, sfx kind, ticks) on every wind-up's first tick; 'x:boss' ('start' | 'hp' | 'defeat', id, a,
//   b) and 'boss:phase' (id, phase 1-3, hp, maxHp) as the Divided Coil does; 'x:knot-door' (door, 'bright' | 'dull');
//   'x:knot-release' (segment); 'x:knot-clear' (); 'x:knot-reflect' (); 'x:knot-ending' ('rebirth' | 'ordinary' | 'true').
//   Health-bar hook: knot.bar() -> { id, name, hp, maxHp, phase, marks, visible }.

import { createRng, hash4, hashString } from '../../../engine/core/rng.js';
import { createHitSystem, TEAM } from '../../../engine/phys/hitbox.js';
import { KNOT_DATA, VERB, ARENA as A, TUNING as T, ID, KINDS, HP_P2, HP_P3, SPOKES, telegraphTicks, TELEGRAPH_MIN_TICKS, HZ } from './data.js';

const DT = 1 / HZ;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const MODE = Object.freeze({ INTRO: 'intro', FIGHT: 'fight', SHIFT: 'shift', RELEASE: 'release', CLEAR: 'clear', REFLECT: 'reflect', DONE: 'done' });
const MARKS = Object.freeze([0.66, 0.33]);
const DMG = Object.freeze({ poisons: KNOT_DATA.phases[0].attacks[0].damage, slam: KNOT_DATA.phases[1].attacks[0].damage });
const TG_MS = Object.freeze({ poisons: KNOT_DATA.phases[0].attacks[0].telegraph_ms, slam: KNOT_DATA.phases[1].attacks[0].telegraph_ms, pull: KNOT_DATA.phases[1].attacks[1].telegraph_ms, mirror: KNOT_DATA.phases[1].attacks[2].telegraph_ms });
const NAMES = Object.freeze({ rooster: 'the Knot', snake: 'the Knot', pig: 'the Knot', ring: 'the Knot', spoke: 'the Knot', echo: 'your own Echo' });
const SEG_ORDER = Object.freeze(['rooster', 'pig', 'snake']);

/** a target object for the hit system (onHit is set by its owner) */
function newBody(kind, id) {
  return { kind, id, x: 0, y: 0, w: 0, h: 0, cx: 0, feet: A.FLOOR, hittable: false, onHit: null,
    state: 'run', st: 0, dur: 0, u: 0, speed: 1, dir: 1, rim: false, flashT: 0, poise: 0, poiseT: 0,
    tgT: 0, tgDur: 0, lockX: 0, attackId: 0, seq: 0, live: false, hit: false, cooldown: 0, hp: 0, alive: false, front: false, x0: 0 };
}

/**
 * @param {{ events?: any, hits?: any, seed?: number, unsafeTelegraph?: boolean, telegraphMs?: Record<string, number> }} [o]
 */
export function createKnot(o = {}) {
  const ownHits = !o.hits;
  const hits = o.hits ?? createHitSystem({ events: o.events ?? null });
  const events = o.events ?? null;
  const emit = (a, b, c, d, e) => { if (events) events.emit(a, b, c, d, e); };
  let rng = createRng(1);

  const animals = KINDS.map((k, i) => newBody(k, ID.ROOSTER + i));
  const ring = newBody('ring', ID.RING);
  const echoes = [0, 1, 2, 3].map((i) => newBody('echo', ID.ECHO + i));
  /** spoke lanes: per lane its telegraph start tick, active start, attack id; -1 = off */
  const laneTg = new Int32Array(SPOKES).fill(-1), laneAct = new Int32Array(SPOKES).fill(-1), laneId = new Int32Array(SPOKES), laneSeq = new Int32Array(SPOKES);
  const segT = new Int32Array(3), segDone = new Uint8Array(3), segRelT = new Int32Array(3);
  const doorGlow = new Float32Array(6);
  const box = new Float32Array(5);

  const K = {
    id: ID.RING, type: 'the_knot', name: 'The Knot', isBoss: true,
    hp: KNOT_DATA.hp, maxHp: KNOT_DATA.hp, phase: 1, mode: MODE.INTRO, mt: 0, tick: 0,
    animals, ring, echoes, laneTg, laneAct, segT, segDone, segRelT, doorGlow,
    move: '', moveT: 0, moveDur: 0, lastMove: '', last2: '', moveCount: 0, slamDir: 1, pullDoor: -1, pulls: 0, runPull: 0,
    capture: 0, conveyor: 0, rot: 0, sweepT: 0,
    links: 0, trueOpen: false, ire: 0, ireDelay: 0, ownIre: true, stillHold: 0, waitT: 0, outcome: /** @type {null|string} */ (null),
    clear01: 0, reflect01: 0, swingT: 0, defeatT: 0,
    /** checks only */
    unsafeTelegraph: !!o.unsafeTelegraph, /** @type {Record<string, number> | null} */ telegraphMs: o.telegraphMs ?? null,
    /** the moves started, in order (checks, info) */
    log: /** @type {string[]} */ ([]),
    world: /** @type {any} */ (null),
    stats: { hitsTaken: 0, speedups: 0, staggers: 0, captures: 0, echoes: 0, sweeps: 0, slams: 0, pulls: 0, mirrors: 0 },

    /** @param {any} map @param {{ seed?: number, tick?: number, links?: number, pull?: number, trueOpen?: boolean }} [opts] */
    reset(map, opts = {}) {
      rng = createRng(hash4((opts.seed ?? o.seed ?? 1) >>> 0, hashString('the_knot'), A.W, A.H));
      for (const b of [...animals, ring, ...echoes]) endAttack(b);
      if (ownHits) hits.reset();
      K.hp = K.maxHp; K.phase = 1; K.mode = MODE.INTRO; K.mt = 0; K.tick = opts.tick ?? 0;
      K.move = ''; K.moveT = 0; K.lastMove = ''; K.last2 = ''; K.moveCount = 0; K.slamDir = 1; K.pullDoor = -1; K.pulls = 0;
      K.runPull = Math.max(0, opts.pull ?? 0) | 0; K.capture = 0; K.conveyor = VERB.conveyor_px_s; K.rot = 0; K.sweepT = 0;
      K.links = Math.max(0, Math.min(12, opts.links ?? 0)) | 0; K.trueOpen = opts.trueOpen ?? K.links >= VERB.links_for_true;
      K.ire = 0; K.ireDelay = 0; K.stillHold = 0; K.waitT = 0; K.outcome = null; K.clear01 = 0; K.reflect01 = 0; K.swingT = 0; K.defeatT = 0;
      K.log.length = 0; K.lastAttackEnd = -1e9; for (const k of Object.keys(K.stats)) K.stats[k] = 0;
      laneTg.fill(-1); laneAct.fill(-1); segT.fill(0); segDone.fill(0); segRelT.fill(0); doorGlow.fill(0);
      // the three run in from the left edge, a third of a lap apart (u: 0..0.5 front pass, 0.5..1 back pass)
      for (let i = 0; i < 3; i++) {
        const a = animals[i]; Object.assign(a, { state: 'run', st: 0, u: 0.5 + 0.5 - i * (1 / 3) - 0.02, speed: 1, rim: false, flashT: 0, poise: 0, poiseT: 0, cooldown: T.p1.cooldown_f + i * 40 + rng.int(0, T.p1.cooldown_jitter_f), alive: true, live: false });
        a.u = ((a.u % 1) + 1) % 1;
        const bx = T.p1[a.kind].box; a.w = bx[0]; a.h = bx[1];
        placeOnLap(a);
      }
      Object.assign(ring, { alive: false, state: 'idle', st: 0, rim: false, cx: A.RING_X, x0: A.RING_X, w: T.p2.hurt[0], h: T.p2.hurt[1], poise: 0, poiseT: 0, flashT: 0 });
      for (const e of echoes) { e.alive = false; e.live = false; }
      K.world = { map, player: null, tick: K.tick };
      emit('x:boss', 'start', K.id, K.hp, K.maxHp);
    },

    /** @param {number} dt @param {number} tick @param {{ map: any, player: any, input?: any, playerHits?: Function }} world */
    update(dt, tick, world) {
      K.tick = tick; K.world = world; K.mt++;
      const p = world.player;
      for (const a of animals) { if (a.flashT > 0) a.flashT--; if (a.poiseT > 0 && --a.poiseT === 0) a.poise = 0; }
      if (ring.flashT > 0) ring.flashT--; if (ring.poiseT > 0 && --ring.poiseT === 0) ring.poise = 0;
      for (const e of echoes) if (e.flashT > 0) e.flashT--;
      updateIre(p);
      switch (K.mode) {
        case MODE.INTRO: runLap(p, false); if (K.mt >= T.intro_f) setMode(MODE.FIGHT); break;
        case MODE.FIGHT: if (K.phase === 1) phase1(p); else if (K.phase === 2) phase2(p); else phase3(p); break;
        case MODE.SHIFT: shift(p); break;
        case MODE.RELEASE: K.defeatT++; if (K.mt >= T.unknot_f) { setMode(MODE.CLEAR); K.clear01 = 1; emit('x:knot-clear'); emit('sfx', 'clear_light'); } break;
        case MODE.CLEAR: if (K.mt >= VERB.clear_light_f) { K.clear01 = 0; setMode(MODE.REFLECT); emit('x:knot-reflect'); } break;
        case MODE.REFLECT: reflect(p, world.input); break;
        default: break;
      }
      // the disc and the doors move the body by displacement (never vx: Stillness reads the hero's own velocity)
      if (p && !p.dead && K.mode !== MODE.DONE) carry(p, world.map);
      if (ownHits) {
        hits.beginTick();
        if (p && p.hp > 0) hits.hurtbox(p.id ?? 1, TEAM.PLAYER, p.x, p.y, p.w, p.h, p);
        if (world.playerHits) world.playerHits(hits, TEAM);
        K.submit(hits);
        hits.onHit = ownOnHit;
        hits.resolve();
        K.afterResolve(hits);
      }
    },

    /** hurtboxes and this tick's damage boxes into a hit system */
    submit(h = hits) {
      const fight = K.mode === MODE.FIGHT;
      for (const a of animals) {
        if (!a.alive) continue;
        if (fight && K.phase === 1 && a.front) h.hurtbox(a.id, TEAM.ENEMY, a.x, a.y, a.w, a.h, a);
        if (a.live && animalHitbox(a, box)) h.hitbox(a.attackId, a.id, TEAM.ENEMY, box[0], box[1], box[2], box[3], box[4], 150, 120, 8, 0, TEAM.PLAYER);
      }
      if (ring.alive && fight && K.phase >= 2) h.hurtbox(ring.id, TEAM.ENEMY, ring.x, ring.y, ring.w, ring.h, ring);
      for (let i = 0; i < SPOKES; i++) {
        if (laneAct[i] < 0 || K.tick < laneAct[i] || K.tick >= laneAct[i] + T.p2.slam_active_f) continue;
        const L = A.LANES[i];
        h.hitbox(laneId[i], ID.SPOKE + i, TEAM.ENEMY, L[0], A.FLOOR - T.p2.slam_h, L[1] - L[0], T.p2.slam_h, DMG.slam, 0, 160, 10, 0, TEAM.PLAYER);
      }
      for (const e of echoes) {
        if (!e.alive) continue;
        h.hurtbox(e.id, TEAM.ENEMY, e.x, e.y, e.w, e.h, e);
        if (e.live) { const r = T.echo.reach; h.hitbox(e.attackId, e.id, TEAM.ENEMY, e.dir > 0 ? e.x + e.w : e.x - r, e.y + 6, r, 16, T.echo.damage, e.dir * 120, 80, 6, 0, TEAM.PLAYER); }
      }
    },
    /** after resolve: attackers learn what connected (one hit per attack instance) */
    afterResolve(h = hits) {
      const p = K.world?.player, pid = p ? (p.id ?? 1) : -1;
      if (pid < 0) return;
      for (const a of animals) if (a.live && !a.hit && h.hasHit(a.attackId, pid)) a.hit = true;
      for (const e of echoes) if (e.live && !e.hit && h.hasHit(e.attackId, pid)) e.hit = true;
    },

    /** what one of this boss's attack ids is (killer naming, Joss rules); null = not ours */
    attackInfo(attackId) {
      const owner = Math.floor(attackId / 64);
      if (owner >= ID.ROOSTER && owner <= ID.PIG) return { kind: 'knot', source: animals[owner - ID.ROOSTER], name: NAMES[KINDS[owner - ID.ROOSTER]], stealJoss: 0 };
      if (owner >= ID.ECHO && owner < ID.ECHO + echoes.length) return { kind: 'echo', source: echoes[owner - ID.ECHO], name: NAMES.echo, stealJoss: 0 };
      if (owner >= ID.SPOKE && owner < ID.SPOKE + SPOKES) return { kind: 'spoke', source: ring, name: NAMES.spoke, stealJoss: 0 };
      return null;
    },
    /** kit hook: the damage one of our hits deals (undefined = not ours). Feeds the fallback Ire meter. */
    beforePlayerHurt(hit, p) {
      const info = K.attackInfo(hit.attackId);
      if (!info) return undefined;
      if (K.ownIre) { K.ire = Math.min(T.ire.max, K.ire + T.ire.per_hit_taken); }
      return hit.damage;
    },
    /** the killer the death screen names */
    killerOf(attackId) { return K.attackInfo(attackId)?.name ?? null; },

    alive: () => (K.mode === MODE.DONE || K.mode === MODE.RELEASE || K.mode === MODE.CLEAR || K.mode === MODE.REFLECT ? 0 : 1),
    count: () => 1,
    cleared: () => K.mode === MODE.DONE,
    /** cheat / harness: deal damage straight to the shared pool (phase rules apply) */
    damage(n) { hurtPool(Math.max(0, n | 0), null); return K.hp; },
    /** cheat / harness: skip to a phase (1-3) */
    skipTo(phase) { if (phase >= 2 && K.phase < 2) { K.hp = HP_P2; startShift(2); } if (phase >= 3 && K.phase < 3) { K.hp = HP_P3; startShift(3); } K.mt = T.shift_f; },
    bar() { return { id: K.id, name: K.name, hp: K.hp, maxHp: K.maxHp, phase: K.phase, marks: MARKS, visible: K.mode !== MODE.DONE && K.mode !== MODE.CLEAR && K.mode !== MODE.REFLECT }; },
    info() {
      return { mode: K.mode, phase: K.phase, hp: K.hp, move: K.move, moveT: K.moveT, pullDoor: K.pullDoor, pulls: K.pulls, conveyor: K.conveyor,
        animals: animals.map((a) => ({ kind: a.kind, x: Math.round(a.cx), u: Math.round(a.u * 1000) / 1000, front: a.front, state: a.state, speed: Math.round(a.speed * 100) / 100, rim: a.rim })),
        ring: ring.alive ? { x: Math.round(ring.cx), state: ring.state, rim: ring.rim } : null,
        echoes: echoes.filter((e) => e.alive).map((e) => ({ x: Math.round(e.cx), state: e.state, hp: e.hp, rim: e.rim })),
        segments: SEG_ORDER.map((k, i) => ({ kind: k, held: segT[i], done: !!segDone[i] })), ire: Math.round(K.ire), stillHold: K.stillHold,
        clear01: K.clear01, reflect01: Math.round(K.reflect01 * 100) / 100, outcome: K.outcome, log: K.log.slice(-8), stats: { ...K.stats } };
    },
    digest() {
      let h = 0x811c9dc5; const mix = (v) => { h ^= (v | 0); h = Math.imul(h, 0x01000193); };
      mix(K.hp); mix(K.phase); mix(K.mt); mix(K.capture); mix(K.stillHold);
      for (const a of animals) { mix(Math.round(a.u * 1e5)); mix(a.x); mix(a.st); mix(a.cooldown); }
      mix(ring.x); for (const e of echoes) { mix(e.alive ? 1 : 0); mix(e.x); mix(e.hp); }
      for (let i = 0; i < SPOKES; i++) mix(laneAct[i]);
      return (h >>> 0).toString(16).padStart(8, '0');
    },
  };

  // ---- shared helpers ---------------------------------------------------------------------------------
  function setMode(m) { K.mode = m; K.mt = 0; }
  /** wind-up ticks for a move: the lock's ms, never under 0.35 s (checks only: unsafeTelegraph + telegraphMs override) */
  const tgTicks = (ms, key = '') => {
    if (!K.unsafeTelegraph) return telegraphTicks(ms);
    const o2 = K.telegraphMs && key in K.telegraphMs ? K.telegraphMs[key] : ms;
    return Math.max(1, Math.ceil((o2 * HZ) / 1000));
  };
  function newAttack(b) { b.seq = (b.seq + 1) & 63; b.attackId = b.id * 64 + b.seq; b.live = true; b.hit = false; }
  function endAttack(b) { if (b.live) { hits.endAttack(b.attackId); b.live = false; } }
  function laneOf(x) { for (let i = 0; i < SPOKES; i++) if (x >= A.LANES[i][0] && x < A.LANES[i][1]) return i; return x < A.LANES[0][0] ? 0 : SPOKES - 1; }

  /** the body is a Mover in the game; a plain object in the checks */
  function displace(p, map, dx) {
    if (!dx) return;
    if (typeof p.moveX === 'function' && map) p.moveX(map, dx);
    else p.x = Math.round((p.x + dx) * 1000) / 1000;
  }
  function carry(p, map) {
    const cx = p.x + p.w / 2, grounded = p.grounded ?? (p.y + p.h >= A.FLOOR - 1);
    let dx = 0;
    // the disc turns (P1, P2): the floor carries a grounded soul
    if (grounded && K.conveyor > 0 && cx > A.X0 && cx < A.X1) dx += K.conveyor * DT;
    // the doors (P2: the bright one; P3: all six toward the nearest), stopped by the clear light
    const pulling = K.mode === MODE.FIGHT || K.mode === MODE.SHIFT;
    if (pulling && K.phase === 2 && K.move === 'pull' && K.moveT >= K.moveDur) {
      const d = A.DOORS[K.pullDoor] - cx, sp = VERB.pull_px_s * (1 + (VERB.pull_per_pull_pct / 100) * (K.runPull + K.pulls));
      dx += Math.sign(d) * Math.min(Math.abs(d), sp * DT);
    } else if (pulling && K.phase === 3 && K.mode === MODE.FIGHT && !heldBySegment(p)) {
      let best = 0, bd = 1e9; for (let i = 0; i < 6; i++) { const d = A.DOORS[i] - cx; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = i; } }
      void best; dx += Math.sign(bd) * Math.min(Math.abs(bd), VERB.p3_pull_px_s * DT);
    }
    displace(p, map, dx);
    // a soul standing in a brightened door long enough is reborn (the run ends)
    if (pulling && (K.phase === 3 || (K.phase === 2 && K.move === 'pull'))) {
      const c2 = p.x + p.w / 2; let inDoor = -1;
      for (let i = 0; i < 6; i++) if (Math.abs(A.DOORS[i] - c2) <= T.p2.capture_px && (K.phase === 3 || i === K.pullDoor)) inDoor = i;
      if (inDoor >= 0 && grounded) { if (++K.capture >= T.p2.capture_f) { K.stats.captures++; finish('rebirth'); } }
      else K.capture = 0;
    } else K.capture = 0;
  }
  function heldBySegment(p) { const cx = p.x + p.w / 2; for (let i = 0; i < 3; i++) if (!segDone[i] && Math.abs(cx - T.p3.seg_x[SEG_ORDER[i]]) <= T.p3.zone_px) return true; return false; }

  function updateIre(p) {
    K.ownIre = !p || typeof p.ire !== 'number';
    if (!K.ownIre) { K.ire = p.ire; return; }
    const attacking = !!(p && (p.atkState || /^atk|^sk|^ml|vault|plunge/.test(p.state ?? '')));
    if (attacking) K.ireDelay = 0; else K.ireDelay++;
    if (p && p.state === 'stillness') K.ire = Math.max(0, K.ire - T.ire.stillness_decay_per_s * DT);
    else if (K.ireDelay >= T.ire.decay_delay_f) K.ire = Math.max(0, K.ire - T.ire.decay_per_s * DT);
  }

  /** damage into the shared pool; phase changes at the lock's thresholds */
  function hurtPool(dmg, from) {
    if (dmg <= 0) return;
    K.hp = Math.max(0, K.hp - dmg);
    emit('x:boss', 'hp', K.id, K.hp, K.maxHp);
    if (K.phase === 1 && K.hp <= HP_P2) startShift(2);
    else if (K.phase === 2 && K.hp <= HP_P3) startShift(3);
    void from;
  }
  function startShift(next) {
    K.phase = next; setMode(MODE.SHIFT);
    for (const a of animals) endAttack(a);
    for (const e of echoes) { endAttack(e); e.alive = false; }
    laneTg.fill(-1); laneAct.fill(-1); K.move = ''; K.pullDoor = -1; K.capture = 0; doorGlow.fill(0);
    if (next === 3) { K.conveyor = 0; K.sweepT = 0; for (const a of animals) a.alive = false; if (!ring.alive) Object.assign(ring, { alive: true, cx: A.RING_X, st: 0 }); ring.rim = false; }
    emit('boss:phase', K.id, next, K.hp, K.maxHp); emit('hitstop', 12); emit('shake', 0.7); emit('sfx', 'knot_phase');
  }
  function shift(p) {
    if (K.phase === 2) {
      // the three bite on: they run to the centre of the disc and close into the ring
      for (const a of animals) { a.rim = false; a.state = 'bite'; a.front = true; const tx = A.RING_X + (a.kind === 'rooster' ? -30 : a.kind === 'pig' ? 30 : 0); a.cx += clamp(tx - a.cx, -4, 4); a.x = Math.round(a.cx - a.w / 2); }
      if (K.mt >= T.shift_f) { for (const a of animals) a.alive = false; Object.assign(ring, { alive: true, state: 'idle', st: 0, cx: A.RING_X }); placeRing(); setMode(MODE.FIGHT); }
    } else {
      // the ring sinks to the floor and the disc stops; the six doors brighten together
      ring.state = 'settle'; placeRing();
      for (let i = 0; i < 6; i++) doorGlow[i] = Math.min(1, K.mt / T.shift_f);
      if (K.mt >= T.shift_f) { ring.state = 'held'; setMode(MODE.FIGHT); K.sweepT = T.p3.sweep_every_f - T.p3.first_sweep_f; }
    }
    void p;
  }

  // ---- P1: Three Poisons ------------------------------------------------------------------------------
  function placeOnLap(a) {
    const span = A.X1 - A.X0;
    a.front = a.u < 0.5;
    a.cx = a.front ? A.X0 + (a.u / 0.5) * span : A.X1 - ((a.u - 0.5) / 0.5) * span;
    a.dir = a.front ? 1 : -1;
    a.feet = a.front ? A.FLOOR : T.back_feet;   // the back pass runs along the rim's lamp ledge, far and dark
    a.x = Math.round(a.cx - a.w / 2); a.y = a.feet - a.h;
  }
  function uFromX(a) { a.u = clamp((a.cx - A.X0) / (A.X1 - A.X0), 0, 1) * 0.5; if (a.u >= 0.5) a.u = 0.5; }
  /** gap (in u) from a to the one ahead of it, cyclic */
  function gapAhead(i) {
    let g = 2;
    for (let j = 0; j < 3; j++) { if (j === i || !animals[j].alive) continue; const d = (((animals[j].u - animals[i].u) % 1) + 1) % 1; if (d > 0 && d < g) g = d; }
    return g;
  }
  function behind(i) {
    let g = 2, who = -1;
    for (let j = 0; j < 3; j++) { if (j === i) continue; const d = (((animals[i].u - animals[j].u) % 1) + 1) % 1; if (d > 0 && d < g) { g = d; who = j; } }
    return who;
  }
  function runLap(p, attacks) {
    const step = (T.run_px_s * DT) / T.lap_px;
    for (let i = 0; i < 3; i++) {
      const a = animals[i];
      if (!a.alive) continue;
      a.st++;
      if (a.state === 'run') {
        if (a.cooldown > 0) a.cooldown--;
        const g = gapAhead(i);
        let du = step * a.speed;
        if (g - du < T.min_gap_u) du = Math.max(0, g - T.min_gap_u);
        a.u = (a.u + du) % 1; placeOnLap(a);
        if (attacks && a.front && a.cooldown <= 0 && p && !p.dead && tokenFree()) {
          const dx = p.x + p.w / 2 - a.cx;
          if (dx >= T.p1.sense_ahead[0] && dx <= T.p1.sense_ahead[1]) startWindup(a);
        }
      } else if (a.state === 'windup') {
        // the wind-up: Wrath rim on, the run slows, the aim locks at lock_frac
        a.cx += T.run_px_s * a.speed * T.p1.windup_speed * DT; a.x = Math.round(a.cx - a.w / 2);
        if (a.st === Math.round(a.tgDur * T.p1.lock_frac) && p) a.lockX = p.x + p.w / 2;
        if (a.st >= a.tgDur) { a.state = 'attack'; a.st = 0; newAttack(a); emit('sfx', 'knot_attack', Math.round(a.cx), a.feet - 10); }
      } else if (a.state === 'attack') {
        const P = T.p1[a.kind];
        if (P.lunge_px_s) { a.cx += P.lunge_px_s * DT; a.x = Math.round(a.cx - a.w / 2); }
        if (a.st >= P.attack_f) { endAttack(a); a.rim = false; a.state = 'recover'; a.st = 0; K.lastAttackEnd = K.tick; }
      } else if (a.state === 'recover') {
        if (a.st >= T.p1[a.kind].recover_f) { a.state = 'run'; a.st = 0; a.cooldown = T.p1.cooldown_f + rng.int(0, T.p1.cooldown_jitter_f); }
      } else if (a.state === 'stagger') {
        if (a.st >= T.stagger_f) { a.state = 'run'; a.st = 0; a.poise = 0; }
      }
      if (a.state !== 'run') { if (a.cx >= A.X1) { a.cx = A.X1 - 1; } uFromX(a); a.front = true; a.feet = A.FLOOR; a.y = a.feet - a.h; }
    }
  }
  function tokenFree() { for (const a of animals) if (a.state === 'windup' || a.state === 'attack') return false; return K.tick - (K.lastAttackEnd ?? -1e9) >= T.p1.token_gap_f; }
  function startWindup(a) {
    a.state = 'windup'; a.st = 0; a.tgDur = tgTicks(TG_MS.poisons, 'poisons'); a.rim = true; a.lockX = a.cx + 60;
    K.log.push(`poisons:${a.kind}`);
    emit('telegraph', a.id, T.p1[a.kind].sfx, a.tgDur);
  }
  function animalHitbox(a, out) {
    if (a.state !== 'attack') return false;
    const P = T.p1[a.kind], w = P.hit[0], h = P.hit[1];
    out[0] = a.dir > 0 ? a.cx + a.w / 2 - 8 : a.cx - a.w / 2 - w + 8; out[1] = a.feet - P.hit_y - h / 2; out[2] = w; out[3] = h; out[4] = DMG.poisons;
    if (a.kind === 'snake') { const k = Math.min(1, (a.st + 1) / 4); out[2] = Math.round(w * k); }
    return true;
  }
  function phase1(p) { runLap(p, true); }

  /** a hit on an animal (P1): the pool takes it, the one behind speeds up 10%, the stagger rule */
  function animalHit(a, hit) {
    hit.blocked = false;
    if (K.mode !== MODE.FIGHT || K.phase !== 1 || !a.front) { hit.damage = 0; hit.hitstop = 2; return true; }
    const dmg = Math.max(0, Math.round(hit.damage));
    hit.damage = dmg; a.flashT = T.flash_f; K.stats.hitsTaken++;
    const i = animals.indexOf(a), b = behind(i);
    if (b >= 0 && dmg > 0) { const B = animals[b]; B.speed = Math.min(T.speed_cap, B.speed * (1 + VERB.speedup_pct / 100)); K.stats.speedups++; }
    a.poise += dmg; a.poiseT = T.poise_reset_f;
    if (a.poise >= T.poise && a.state !== 'stagger') { endAttack(a); a.rim = false; a.state = 'stagger'; a.st = 0; a.poise = 0; K.stats.staggers++; emit('x:stagger', a.id); }
    hurtPool(dmg, a);
    return true;
  }

  // ---- P2: the ring-beast ------------------------------------------------------------------------------
  function placeRing() {
    const hover = ring.state === 'settle' || ring.state === 'held' || ring.state === 'stagger' ? A.RING_REST : A.RING_HOVER;
    ring.feet = A.FLOOR - hover + A.RING_R;              // the ring's lowest point
    ring.x = Math.round(ring.cx - ring.w / 2); ring.y = Math.round(ring.feet - ring.h);
  }
  function pickMove() {
    const n = K.moveCount;
    let m = n < T.p2.opening.length ? T.p2.opening[n] : '';
    if (!m) {
      const W = T.p2.weights; let tot = 0;
      const w = (k) => (k === K.lastMove && k === K.last2 ? 0 : W[k]);
      for (const k of ['slam', 'pull', 'mirror']) tot += w(k);
      let r = rng.float() * tot;
      for (const k of ['slam', 'pull', 'mirror']) { r -= w(k); if (r < 0) { m = k; break; } }
      if (!m) m = 'slam';
    }
    if (m === 'mirror' && echoes.filter((e) => e.alive).length >= VERB.echoes) m = 'slam';
    K.last2 = K.lastMove; K.lastMove = m; K.moveCount++;
    return m;
  }
  function startSlam(sweep) {
    const tg = tgTicks(TG_MS.slam, 'slam');
    for (let k = 0; k < SPOKES; k++) {
      const i = K.slamDir > 0 ? k : SPOKES - 1 - k;
      laneTg[i] = K.tick + k * T.p2.slam_gap_f; laneAct[i] = laneTg[i] + tg;
      laneSeq[i] = (laneSeq[i] + 1) & 63; laneId[i] = (ID.SPOKE + i) * 64 + laneSeq[i];
    }
    K.slamDir = -K.slamDir;
    K.moveDur = (SPOKES - 1) * T.p2.slam_gap_f + tg + T.p2.slam_active_f;
    emit('telegraph', ring.id, 'knot_spoke_slam', tg);
    if (sweep) K.stats.sweeps++; else K.stats.slams++;
  }
  function phase2(p) {
    ring.st++;
    // drift toward the soul between moves; the twelve painted steps of the ring turn
    if (ring.state === 'idle' || ring.state === 'recover') {
      const tx = clamp(p ? p.x + p.w / 2 : A.RING_X, T.p2.drift_range[0], T.p2.drift_range[1]);
      ring.cx += clamp(tx - ring.cx, -T.p2.drift_px_s * DT, T.p2.drift_px_s * DT);
    }
    if (K.tick % T.p2.rot_step_f === 0) K.rot = (K.rot + 1) % 12;
    placeRing();
    // Spoke lanes: Wrath line from its telegraph tick, slam active after it
    updateLanes();
    updateEchoes(p);                   // every tick of P2, whatever the ring is doing
    if (ring.state === 'stagger') { if (ring.st >= T.stagger_f) { ring.state = 'recover'; ring.st = 0; } return; }
    if (ring.state === 'idle') {
      if (ring.st >= T.p2.idle_f) {
        const m = pickMove(); K.move = m; K.moveT = 0; ring.state = 'move'; ring.st = 0; K.log.push(m);
        if (m === 'slam') { startSlam(false); ring.rim = true; }
        else if (m === 'pull') {
          // the brightened door: the farthest of the doors at least 120 px from the soul (seeded among ties)
          const cx = p ? p.x + p.w / 2 : A.RING_X; let best = -1, bd = -1;
          for (let i = 0; i < 6; i++) { const d = Math.abs(A.DOORS[i] - cx) + rng.float() * 30; if (d > bd) { bd = d; best = i; } }
          K.pullDoor = best; K.moveDur = tgTicks(TG_MS.pull, 'pull'); K.pulls++; K.stats.pulls++;
          emit('telegraph', ring.id, 'knot_pull', K.moveDur); emit('x:knot-door', best, 'bright');
        } else { K.moveDur = tgTicks(TG_MS.mirror, 'mirror'); ring.rim = true; K.stats.mirrors++; emit('telegraph', ring.id, 'knot_mirror', K.moveDur); }
      }
      return;
    }
    if (ring.state === 'recover') { if (ring.st >= T.p2.recover_f) { ring.state = 'idle'; ring.st = 0; } return; }
    // a move runs
    K.moveT++;
    if (K.move === 'slam') {
      if (K.moveT >= K.moveDur) { ring.rim = false; endMove(); }
    } else if (K.move === 'pull') {
      doorGlow[K.pullDoor] = Math.min(1, K.moveT / K.moveDur);
      if (K.moveT >= K.moveDur + T.p2.pull_f) { emit('x:knot-door', K.pullDoor, 'dull'); doorGlow[K.pullDoor] = 0; endMove(); }
    } else if (K.move === 'mirror') {
      if (K.moveT === K.moveDur) { spawnEchoes(p); ring.rim = false; }
      if (K.moveT >= K.moveDur + 20) endMove();
    }
  }
  function endMove() { K.move = ''; K.pullDoor = -1; K.capture = 0; ring.state = 'recover'; ring.st = 0; ring.rim = false; }
  function updateLanes() {
    for (let i = 0; i < SPOKES; i++) if (laneAct[i] >= 0 && K.tick >= laneAct[i] + T.p2.slam_active_f) { hits.endAttack(laneId[i]); laneAct[i] = -1; laneTg[i] = -1; }
    for (let i = 0; i < SPOKES; i++) if (laneAct[i] >= 0 && K.tick === laneAct[i]) emit('sfx', 'knot_spoke_slam', (A.LANES[i][0] + A.LANES[i][1]) >> 1, A.FLOOR);
  }
  function ringHit(hit) {
    hit.blocked = false;
    if (K.mode !== MODE.FIGHT || K.phase < 2) { hit.damage = 0; hit.hitstop = 2; return true; }
    if (K.phase === 3) {
      // Unknotting: attacks no longer hurt it (the blow lands on a bound thing; the hit is felt, the pool is not touched)
      hit.damage = 0; hit.hitstop = 3; hit.blocked = true; ring.flashT = 2; emit('sfx', 'hit_block', Math.round(hit.x), Math.round(hit.y));
      return true;
    }
    const dmg = Math.max(0, Math.round(hit.damage * (ring.state === 'stagger' ? 1.25 : 1)));
    hit.damage = dmg; ring.flashT = T.flash_f; K.stats.hitsTaken++;
    ring.poise += dmg; ring.poiseT = T.poise_reset_f;
    if (ring.poise >= T.poise && ring.state !== 'stagger') {
      ring.poise = 0; K.stats.staggers++;
      if (K.move === 'pull' && K.pullDoor >= 0) { emit('x:knot-door', K.pullDoor, 'dull'); doorGlow[K.pullDoor] = 0; }
      if (K.move === 'slam') { for (let i = 0; i < SPOKES; i++) if (laneAct[i] > K.tick) { laneAct[i] = -1; laneTg[i] = -1; } }
      K.move = ''; K.pullDoor = -1; ring.state = 'stagger'; ring.st = 0; ring.rim = false; emit('x:stagger', ring.id);
    }
    hurtPool(dmg, ring);
    return true;
  }

  // ---- Echoes (Mirror of Karma) ------------------------------------------------------------------------
  function spawnEchoes(p) {
    const cx = p ? p.x + p.w / 2 : A.RING_X;
    // the two doors farthest from the soul, one each side when it can
    let l = -1, r = -1;
    for (let i = 0; i < 6; i++) { if (A.DOORS[i] < cx - 60 && (l < 0 || A.DOORS[i] < A.DOORS[l])) l = i; if (A.DOORS[i] > cx + 60 && (r < 0 || A.DOORS[i] > A.DOORS[r])) r = i; }
    const want = [l >= 0 ? l : 0, r >= 0 ? r : 5];
    let made = 0;
    for (const e of echoes) {
      if (e.alive || made >= VERB.echoes) continue;
      const d = want[made++];
      Object.assign(e, { alive: true, state: 'enter', st: 0, hp: T.echo.hp, w: T.echo.box[0], h: T.echo.box[1], cx: A.DOORS[d], dir: A.DOORS[d] < cx ? 1 : -1, rim: false, live: false, cooldown: 0, flashT: 0 });
      e.x = Math.round(e.cx - e.w / 2); e.y = A.FLOOR - e.h; K.stats.echoes++;
    }
  }
  function updateEchoes(p) {
    for (const e of echoes) {
      if (!e.alive) continue;
      e.st++;
      const px = p ? p.x + p.w / 2 : e.cx, dx = px - e.cx;
      if (e.cooldown > 0) e.cooldown--;
      if (e.state === 'enter') { if (e.st >= T.echo.enter_f) { e.state = 'walk'; e.st = 0; } }
      else if (e.state === 'walk') {
        e.dir = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > T.echo.reach - 4) e.cx += e.dir * T.echo.speed * DT;
        else if (e.cooldown <= 0 && p && !p.dead) { e.state = 'windup'; e.st = 0; e.tgDur = tgTicks(T.echo.windup_ms, 'echo'); e.rim = true; emit('telegraph', e.id, 'telegraph', e.tgDur); }
      } else if (e.state === 'windup') { if (e.st >= e.tgDur) { e.state = 'attack'; e.st = 0; newAttack(e); emit('sfx', 'slash_light', Math.round(e.cx), A.FLOOR - 14); } }
      else if (e.state === 'attack') { if (e.st >= T.echo.active_f) { endAttack(e); e.rim = false; e.state = 'recover'; e.st = 0; } }
      else if (e.state === 'recover') { if (e.st >= T.echo.recover_f) { e.state = 'walk'; e.st = 0; e.cooldown = T.echo.cooldown_f; } }
      else if (e.state === 'hurt') { if (e.st >= 12) { e.state = 'walk'; e.st = 0; } }
      else if (e.state === 'dead') { if (e.st >= 30) e.alive = false; }
      e.cx = clamp(e.cx, A.X0 + 8, A.X1 - 8); e.x = Math.round(e.cx - e.w / 2); e.y = A.FLOOR - e.h;
    }
  }
  function echoHit(e, hit) {
    hit.blocked = false;
    if (!e.alive || e.state === 'dead' || e.state === 'enter') { hit.damage = 0; return true; }
    const dmg = Math.max(0, Math.round(hit.damage)); hit.damage = dmg; e.hp -= dmg; e.flashT = T.flash_f;
    endAttack(e); e.rim = false;
    if (e.hp <= 0) { e.state = 'dead'; e.st = 0; emit('kill', e.id, Math.round(e.cx), A.FLOOR - 14); }
    else { e.state = 'hurt'; e.st = 0; }
    return true;
  }

  // ---- P3: Unknotting ------------------------------------------------------------------------------------
  function phase3(p) {
    ring.st++; placeRing();
    updateLanes();
    // the spokes keep sweeping
    if (++K.sweepT >= T.p3.sweep_every_f) { K.sweepT = 0; startSlam(true); K.log.push('sweep'); ring.rim = true; }
    let anyLane = false; for (let i = 0; i < SPOKES; i++) if (laneTg[i] >= 0) anyLane = true;
    if (!anyLane) ring.rim = false;
    for (let i = 0; i < 6; i++) doorGlow[i] = 1;
    // the three answers
    const cx = p ? p.x + p.w / 2 : -1e9, st = p ? p.state : '';
    const attacking = !!(p && (p.atkState || /^atk|^sk|^ml|vault|plunge|crescent|grind|swap_strike|skill/.test(st)));
    for (let i = 0; i < 3; i++) {
      if (segDone[i]) { segRelT[i]++; continue; }
      const kind = SEG_ORDER[i], near = !!p && !p.dead && Math.abs(cx - T.p3.seg_x[kind]) <= T.p3.zone_px;
      let ok = false;
      if (kind === 'pig') ok = near && st === 'stillness';
      else if (kind === 'rooster') ok = near && st === 'let_go';
      else ok = near && !attacking && K.ire <= 0;
      segT[i] = ok ? segT[i] + 1 : 0;
      const need = kind === 'pig' ? VERB.pig_still_s * HZ : kind === 'rooster' ? VERB.rooster_letgo_s * HZ : VERB.snake_calm_s * HZ;
      if (segT[i] >= need) { segDone[i] = 1; segRelT[i] = 0; emit('x:knot-release', kind); emit('sfx', 'knot_unknot', T.p3.seg_x[kind], A.FLOOR - 20); }
    }
    if (segDone[0] && segDone[1] && segDone[2]) {
      for (let i = 0; i < SPOKES; i++) { if (laneAct[i] >= 0) hits.endAttack(laneId[i]); laneAct[i] = -1; laneTg[i] = -1; }
      ring.alive = false; ring.rim = false; doorGlow.fill(0); K.capture = 0;
      setMode(MODE.RELEASE); K.hp = 0;
      emit('x:boss', 'defeat', K.id, KNOT_DATA.drops.merit, KNOT_DATA.drops.beads); emit('sfx', 'knot_die');
    }
  }

  // ---- the ending ----------------------------------------------------------------------------------------
  const PRESS = ['attack', 'jump', 'dash', 'special', 'interact', 'skill', 'swap', 'left', 'right', 'up'];
  function pressedOther(input) {
    if (!input) return false;
    for (const k of PRESS) { try { if (input.pressed?.(k) || input.down?.(k)) return true; } catch { /* unknown action */ } }
    return false;
  }
  function reflect(p, input) {
    K.reflect01 = Math.min(1, K.mt / T.reflect_rise_f);
    if (K.mt > T.reflect_rise_f && (K.mt - T.reflect_rise_f) % T.reflect_swing_f === 0) { K.swingT = K.tick; emit('x:reflect-strike'); emit('sfx', 'slash_heavy', A.RING_X, A.FLOOR - 20); }
    if (K.mt < T.input_grace_f || !p) return;
    const st = p.state ?? 'idle';
    if (st === 'stillness' && !pressedOther(input)) {
      if (++K.stillHold >= VERB.true_hold_f) finish(K.trueOpen ? 'true' : 'ordinary');
      return;
    }
    K.stillHold = 0;
    if ((st !== 'idle' && st !== 'stillness') || pressedOther(input)) { finish('ordinary'); return; }
    if (++K.waitT >= T.reflect_wait_f) finish('ordinary');
  }
  function finish(kind) {
    if (K.outcome) return;
    K.outcome = kind; setMode(MODE.DONE);
    for (const a of animals) endAttack(a);
    for (const e of echoes) { endAttack(e); e.alive = false; }
    for (let i = 0; i < SPOKES; i++) { if (laneAct[i] >= 0) hits.endAttack(laneId[i]); laneAct[i] = -1; laneTg[i] = -1; }
    K.conveyor = 0; doorGlow.fill(0); K.clear01 = 0;
    emit('x:knot-ending', kind);
  }

  function ownOnHit(hit) {
    const p = K.world?.player;
    if (p && hit.target === p) {
      const d = K.beforePlayerHurt(hit, p) ?? hit.damage;
      p.hp = Math.max(0, p.hp - d); p.iframes = 54; hit.damage = d;
      if (d > 0) emit('player:hurt', d, Math.round(hit.x), Math.round(hit.y));
    }
  }
  for (const a of animals) a.onHit = (hit) => animalHit(a, hit);
  ring.onHit = (hit) => ringHit(hit);
  for (const e of echoes) e.onHit = (hit) => echoHit(e, hit);
  K.hits = hits;
  void TELEGRAPH_MIN_TICKS;
  return K;
}
