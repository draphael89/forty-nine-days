// The Divided Coil: the boss's simulation (day 32, DESIGN_LOCK bosses.divided_coil). Owner: NARAKA enemy + boss
// builder (R5). DOM-free, deterministic (its own seeded stream), allocation-free per tick after the room loads.
//
// BODY. A 320 px serpent that swims inside the ice wall behind the play layer. The head leaves a TRAIL (a ring of
// points); the body is laid along the trail behind it, so the neck follows wherever the head went. A strike pushes
// the head out of the wall (the trail grows out into the room); the retreat REWINDS the trail, so the body slides
// back the way it came. Segments laid on trail points newer than the breach point are OUT of the wall (drawn in
// full, on the actor layer); older ones are seen through the ice (veiled, back plane).
//
// MOVES. Every attack is a move instance { move, t, p (params), attackId, owner }. A move's step() steers the head,
// sets the rim and the exposed flags, spawns hazards (lines, shards, ground) and writes its damage boxes into the
// instance. The same code replays a move for the SHED SKIN (phase 3): the skin repeats every move 60 ticks
// (1000 ms) later with the parameters the boss locked, and its body is the boss's own trail 60 ticks late (an op
// log feeds the skin's trail).
//
// PICKER (Emberwick content digest §4.5): a scripted opening per phase, then weighted choice; a move used twice in a
// row gets no weight; the ring every 4th move in phase 3; a per-phase gap between moves.
// STAGGER: 10 hits without a stagger lay the head on the floor for 1.5 s (x1.25 damage taken).
// PHASES at 66 % and 33 % HP: 90 ticks, invulnerable, every hazard cleared, hitstop 12 + trauma 0.7, 'boss:phase';
//   phase 2 closes the side walls 2 tiles (the tile map changes; reopened at the defeat); the light changes by phase.
// SCALES: every 4th hit breaks one scale segment (+5 % damage each); with the hero's Ire at 50+ (phase 2 on) one
//   re-attaches every second.
// DEFEAT: it lets go of its tail and uncoils into a thin line of light; a small snake of light leaves for the Wheel.
//
// Health-bar hook: events 'x:boss' ('start' | 'hp' | 'defeat', id, a, b) and 'boss:phase' (id, phase 1-3, hp, maxHp),
// plus boss.bar() -> { name, hp, maxHp, phase, marks: [0.66, 0.33], visible }.

import { createRng, hash4, hashString } from '../../../engine/core/rng.js';
import { COIL_DATA, COIL_VERB, COIL_TUNING as T, ARENA as A, MOVE_NAMES, lockAttack, telegraphTicks, HZ } from './data.js';
import { ZK } from '../../enemies/naraka/hazards.js';
import { TK } from '../../../engine/phys/tilemap.js';
import { MAT } from '../../../engine/art/materials.js';

const N = 2048, MASK = N - 1;            // trail ring
const OPS = 4096, OPM = OPS - 1;         // the skin's op log
const SEG_SPACING = 8;                   // px between body discs along the trail
export const DISCS = Math.floor(COIL_DATA.size_px.body_length / SEG_SPACING) - 1;   // 39 discs behind the head
const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** a trail of head positions: push, rewind, sample by distance from the head */
function createTrail() {
  const x = new Float32Array(N), y = new Float32Array(N);
  const tr = {
    x, y, n: 0, breach: -1,
    head() { return (tr.n - 1) & MASK; },
    hx() { return x[(tr.n - 1) & MASK]; }, hy() { return y[(tr.n - 1) & MASK]; },
    push(px, py) { x[tr.n & MASK] = px; y[tr.n & MASK] = py; tr.n++; },
    pop() { if (tr.n > 1) tr.n--; if (tr.breach >= 0 && tr.n <= tr.breach) tr.breach = -1; },
    /** lay a straight trail ending at (hx, hy), coming from direction (dx, dy) */
    lay(hx, hy, dx, dy, len = 360) {
      const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      tr.n = 0; tr.breach = -1;
      for (let s = len; s >= 0; s -= 2) tr.push(hx - ux * s, hy - uy * s);
    },
    copyFrom(o) { x.set(o.x); y.set(o.y); tr.n = o.n; tr.breach = o.breach; },
  };
  return tr;
}

/**
 * Sample the body: out[k*4 + 0..3] = x, y, direction (rad, toward the head), outside (1 / 0) for disc k at
 * (k + 1) * SEG_SPACING px behind the head. Returns the number of discs laid (the trail can be short).
 */
export function sampleBody(tr, out, count = DISCS) {
  let i = tr.n - 1, px = tr.x[i & MASK], py = tr.y[i & MASK], acc = 0, k = 0, want = SEG_SPACING;
  const lim = Math.max(0, tr.n - N + 1);
  while (k < count && i > lim) {
    const j = i - 1, qx = tr.x[j & MASK], qy = tr.y[j & MASK], seg = Math.hypot(qx - px, qy - py);
    if (acc + seg >= want) {
      const f = (want - acc) / (seg || 1), sx = px + (qx - px) * f, sy = py + (qy - py) * f;
      out[k * 4] = sx; out[k * 4 + 1] = sy; out[k * 4 + 2] = Math.atan2(py - qy, px - qx);
      out[k * 4 + 3] = tr.breach >= 0 && j >= tr.breach ? 1 : 0;
      k++; want += SEG_SPACING;
      continue;
    }
    acc += seg; px = qx; py = qy; i = j;
  }
  return k;
}

// ---- moves -------------------------------------------------------------------------------------------------
// ctx: { boss, own (the boss or the skin), skin: bool, world, hz (hazards), fx, events }
// inst: { id, t, tg, lockAt, total, p, attackId, nb, box: Float32Array(64) (x, y, w, h), dmg, rim, live }

/** ticks of a move's tell (the 0.35 s floor unless a check's unsafe control asks otherwise) */
function tellOf(boss, id) {
  const ms = boss.telegraphOverride?.[id] ?? lockAttack(id).telegraph_ms;
  return boss.unsafeTelegraph ? Math.ceil((ms * HZ) / 1000) : telegraphTicks(ms);
}
const groundAt = (map, x, y) => { const g = map ? map.groundBelow(x, y, 400, true) : -1; return g >= 0 ? g : A.FLOOR; };
const addBox = (inst, x, y, w, h) => { const k = inst.nb++ * 4; inst.box[k] = x; inst.box[k + 1] = y; inst.box[k + 2] = w; inst.box[k + 3] = h; };
const ease = (u) => u * u * (3 - 2 * u);

export const MOVES = {
  breach: {
    id: 'breach', sfx: 'coil_breach', interrupt: true,
    init(inst, C) {
      const p = inst.p, pl = C.world.player, px = pl ? pl.x + pl.w / 2 : A.MID;
      p.bx = clamp(px, A.ICE_X0, A.ICE_X1); p.by = A.BREACH_Y; p.tx = p.bx; p.ty = A.FLOOR - 12; p.locked = 0;
      inst.total = inst.tg + T.lunge_f + T.embed_f[C.boss.phase] + T.retract_f;
    },
    step(inst, C) {
      const p = inst.p, t = inst.t, tg = inst.tg, own = C.own;
      if (t < tg) {
        inst.rim = 1;
        if (!C.skin) C.boss.steer(p.bx, p.by - 8 + (t > tg * 0.5 ? -6 : 0), T.steer_speed);   // drawn back inside the ice
        if (t === inst.lockAt && !p.locked) {
          const pl = C.world.player, px = pl ? pl.x + pl.w / 2 : p.bx, fy = pl ? pl.y + pl.h : A.FLOOR;
          p.tx = clamp(px, own.wallL + 18, own.wallR - 18); p.ty = groundAt(C.world.map, p.tx, fy - 4) - 12; p.locked = 1;
        }
        return;
      }
      const u = t - tg;
      if (u < T.lunge_f) {
        inst.rim = 1;
        const k = ease((u + 1) / T.lunge_f), x = p.bx + (p.tx - p.bx) * k, y = p.by + (p.ty - p.by) * k;
        if (!C.skin) { if (u === 0) C.boss.breachOut(); C.boss.moveHead(x, y); }
        addBox(inst, x - 15 + (p.tx > p.bx ? 8 : -8), y - 11, T.head_box[0], T.head_box[1]);
        if (u === T.lunge_f - 1) {
          // impact: the hot side leaves burning ground, the cold side an ice slick (DESIGN_LOCK tell)
          const hot = p.tx < A.MID, gy = p.ty + 12;
          if (hot) C.hz.zone(own, p.tx - T.zone_half, p.tx + T.zone_half, gy, ZK.BURN, { life: COIL_VERB.burn_ground_s * HZ, dmg: T.burn_dmg, tickF: T.burn_tick_f });
          else C.hz.zone(own, p.tx - T.zone_half, p.tx + T.zone_half, gy, ZK.SLICK, { life: T.slick_f });
          if (hot) C.fx?.sparks(p.tx, gy - 4, 0, 10); else C.fx?.ice(p.tx, gy - 4, 10);
          C.events?.emit('shake', C.skin ? 0.2 : 0.35);
          C.events?.emit('sfx', hot ? 'hit_stone' : 'hit_ice', Math.round(p.tx), Math.round(gy));
        }
        return;
      }
      const e = T.embed_f[C.boss.phase];
      if (u < T.lunge_f + e) { if (!C.skin) C.boss.exposed = 1; return; }
      if (!C.skin) C.boss.retract(T.retract_f - (u - T.lunge_f - e));
    },
  },

  sweep: {
    id: 'sweep', sfx: 'coil_tail_sweep', interrupt: true,
    init(inst, C) {
      const p = inst.p, pl = C.world.player, own = C.own;
      const px = pl ? pl.x + pl.w / 2 : A.MID, fy = pl ? pl.y + pl.h : A.FLOOR;
      // the lane: the ledge the hero stands on, else the floor
      p.y = A.FLOOR; p.x0 = own.wallL; p.x1 = own.wallR;
      for (const L of A.LEDGES) if (fy <= A.LEDGE_Y + 3 && px >= L[0] - 8 && px < L[1] + 8) { p.y = A.LEDGE_Y; p.x0 = Math.max(L[0], own.wallL); p.x1 = Math.min(L[1], own.wallR); }
      // the tail breaks out of the side wall farther from the hero
      p.dir = px < (p.x0 + p.x1) / 2 ? -1 : 1;
      if (p.y === A.LEDGE_Y) p.dir = (p.x0 + p.x1) / 2 < A.MID ? 1 : -1;   // from the outer wall over the ledge
      inst.total = inst.tg + T.sweep_f;
      // the tell: frost spreads along the strip it will sweep, wrath for its last 10 f (a floor decal: jump or leave)
      C.hz.zone(own, p.x0, p.x1, p.y, ZK.FROST, { life: inst.tg + T.sweep_f, growF: inst.tg, wrathF: 10, tellF: inst.tg });
    },
    step(inst, C) {
      const p = inst.p, t = inst.t, tg = inst.tg;
      if (t < tg) { inst.rim = 1; if (!C.skin) C.boss.steer(p.dir > 0 ? C.boss.wallL + 30 : C.boss.wallR - 30, A.WALL_Y1 - 20, T.steer_speed); return; }
      const u = (t - tg + 1) / T.sweep_f, from = p.dir > 0 ? p.x0 - T.sweep_w : p.x1, to = p.dir > 0 ? p.x1 : p.x0 - T.sweep_w;
      const x = from + (to - from) * u;
      inst.rim = 1; inst.tipX = x + T.sweep_w / 2; inst.tipY = p.y - T.sweep_h / 2;
      addBox(inst, x, p.y - T.sweep_h, T.sweep_w, T.sweep_h);
      if (!C.skin) { C.boss.tailOn = 1; C.boss.tailX = x; C.boss.tailY = p.y - T.sweep_h; }
      if (t % 4 === 0) C.fx?.ice(x + T.sweep_w / 2, p.y - 2, 2);
    },
  },

  grudge: {
    id: 'grudge', sfx: 'coil_grudge', interrupt: true,
    init(inst, C) {
      const p = inst.p, boss = C.boss, pl = C.world.player, tick = C.world.tick;
      // every hit landed on it in the last 10 s, replayed as a black line at the same spot (newest first)
      let n = 0;
      for (let k = 0; k < 16 && n < T.grudge_max; k++) {
        const j = (boss.hitN - 1 - k) & 15;
        if (k >= boss.hitN || tick - boss.hitT[j] > COIL_VERB.grudge_window_s * HZ) break;
        p.lx[n] = boss.hitX[j]; p.ly[n] = boss.hitY[j]; n++;
      }
      // fewer than two remembered hits: lines through the hero make up the rest (the grudge is held all the same)
      for (let k = 0; n < T.grudge_min; k++, n++) { p.lx[n] = (pl ? pl.x + pl.w / 2 : A.MID) + (k ? 40 : 0); p.ly[n] = pl ? pl.y + pl.h * 0.5 : A.FLOOR - 14; }
      p.n = n;
      for (let k = 0; k < n; k++) p.la[k] = (C.boss.rng.int(-3, 3) * 15 + (C.boss.rng.chance(0.25) ? 90 : 0)) * DEG;
      inst.total = inst.tg + T.grudge_cut_f + 10;
      for (let k = 0; k < n; k++) C.hz.line(C.own, C.world.map, p.lx[k], p.ly[k], Math.cos(p.la[k]), Math.sin(p.la[k]), { drawF: inst.tg, wrathF: 10, cutF: T.grudge_cut_f, dmg: lockAttack('grudge').damage, reach: 700, style: 1 });
    },
    step(inst, C) {
      if (inst.t < inst.tg) { inst.rim = 1; if (!C.skin) C.boss.steer(A.SWIM_X, A.WALL_Y0 + 40, T.swim_speed * 1.5); }
    },
  },

  spit: {
    id: 'spit', sfx: 'coil_ice_spit', interrupt: true,
    init(inst, C) {
      const p = inst.p, pl = C.world.player, px = pl ? pl.x + pl.w / 2 : A.MID;
      p.bx = clamp(px + (px < A.MID ? 70 : -70), A.ICE_X0, A.ICE_X1); p.by = A.BREACH_Y; p.ax = px; p.ay = pl ? pl.y + pl.h / 2 : A.FLOOR - 14; p.locked = 0;
      inst.total = inst.tg + T.spit_out_f + 12;
    },
    step(inst, C) {
      const p = inst.p, t = inst.t, tg = inst.tg, half = tg >> 1;
      if (t < tg) {
        inst.rim = 1;
        if (!C.skin) {
          if (t < half) C.boss.steer(p.bx, p.by, T.steer_speed);
          // it drops out of the ice low enough that a jump (or a ledge) brings the pole to it: head centre ~y 228
          else { if (t === half) C.boss.breachOut(); C.boss.moveHead(p.bx + (p.ax > p.bx ? 1 : -1) * Math.min(22, (t - half) * 3), p.by + Math.min(52, (t - half) * 5)); C.boss.exposed = 1; C.boss.jaw = 1; }
        }
        if (t === inst.lockAt) { const pl = C.world.player; if (pl) { p.ax = pl.x + pl.w / 2; p.ay = pl.y + pl.h / 2; } p.locked = 1; }
        return;
      }
      const u = t - tg;
      if (u === 0) {
        // five shards in a fan from the mouth at the locked aim (jaw glow was the tell)
        const mx = p.bx + (p.ax > p.bx ? 34 : -34), my = p.by + 54, a0 = Math.atan2(p.ay - my, p.ax - mx), cnt = lockAttack('spit').count;
        for (let k = 0; k < cnt; k++) {
          const a = a0 + (k - (cnt - 1) / 2) * (T.spit_spread_deg / (cnt - 1)) * 2 * DEG;
          C.hz.petal(C.own, mx, my, Math.cos(a) * T.spit_speed, Math.sin(a) * T.spit_speed - 40, { life: T.spit_life_f, dmg: lockAttack('spit').damage, g: T.spit_gravity, style: 1, r: 3 });
        }
        C.fx?.ice(mx, my, 8);
      }
      if (!C.skin) { if (u < T.spit_out_f) { C.boss.exposed = 1; C.boss.jaw = u < 10 ? 2 : 1; } else C.boss.retract(12 - (u - T.spit_out_f)); }
      inst.rim = u < 4 ? 1 : 0;
    },
  },

  bite: {
    id: 'bite', sfx: 'coil_tell', interrupt: false,
    init(inst, C) {
      const p = inst.p, pl = C.world.player, px = pl ? pl.x + pl.w / 2 : A.MID, own = C.own, R = T.ring_r;
      // it rolls from the side farther from the hero, across the whole floor
      p.dir = px < A.MID ? -1 : 1;
      p.x0 = p.dir > 0 ? own.wallL + R : own.wallR - R; p.x1 = p.dir > 0 ? own.wallR - R : own.wallL + R; p.cy = A.FLOOR - R;
      p.roll = Math.ceil(Math.abs(p.x1 - p.x0) / (T.ring_speed / HZ));
      inst.total = inst.tg + p.roll + T.ring_letgo_f;
    },
    step(inst, C) {
      const p = inst.p, t = inst.t, tg = inst.tg, R = T.ring_r, band = T.ring_band, rm = R - band / 2;
      inst.form = 1; inst.ringK = Math.min(1, (t + 1) / tg); inst.ringX = p.x0; inst.ringY = p.cy; inst.ringA = 0;
      if (!C.skin) { C.boss.form = 1; C.boss.hideHead(p.x0, p.cy - R); }
      if (t < tg) { inst.rim = 1; return; }
      const u = t - tg;
      if (u < p.roll) {
        const x = p.x0 + (p.x1 - p.x0) * ((u + 1) / p.roll);
        inst.ringX = x; inst.ringA = -((x - p.x0) / rm); inst.rim = 1;
        // the band: boxes round the LEADING half of the annulus (the half rolling into the hero); the trailing half moves
        // away and is harmless. A dash's i-frames carry the hero through the leading band into the hole, and the ring rolls
        // on over it: "pass through its centre in a 12 f dash window" (DESIGN_LOCK). Standing still, the band hits.
        for (let k = 0; k < T.ring_boxes; k++) { const a = (k / T.ring_boxes) * Math.PI * 2; if (Math.cos(a) * p.dir < -0.2) continue; addBox(inst, x + Math.cos(a) * rm - band / 2, p.cy + Math.sin(a) * rm - band / 2, band, band); }
        if (!C.skin) { C.boss.exposed = 1; C.boss.ringHead(x, p.cy - R); }
        if (u % 5 === 0) C.fx?.dust(x - p.dir * R * 0.4, A.FLOOR, p.dir, 2);
        return;
      }
      inst.ringX = p.x1; inst.ringK = 1 - (u - p.roll) / T.ring_letgo_f; inst.rim = 0;
      if (!C.skin && u === p.roll + T.ring_letgo_f - 1) { C.boss.form = 0; C.boss.relay(p.x1); }
    },
  },

  shed: {
    id: 'shed', sfx: 'coil_shed', interrupt: true,
    init(inst) { inst.total = inst.tg + T.shed_after_f; },
    step(inst, C) {
      if (inst.t < inst.tg) { inst.rim = (inst.t >> 3) & 1; if (!C.skin) C.boss.steer(A.SWIM_X, A.BREACH_Y - 20, T.swim_speed); return; }
      if (inst.t === inst.tg && !C.skin) C.boss.shedSkin();
    },
  },
};
export const MOVE_IDS = Object.freeze(Object.keys(MOVES));

function newInst() {
  return { move: null, id: '', t: 0, tg: 0, lockAt: 0, total: 0, attackId: 0, nb: 0, box: new Float32Array(64), dmg: 0, rim: 0, live: false, start: 0,
    form: 0, ringK: 0, ringX: 0, ringY: 0, ringA: 0, tipX: 0, tipY: 0,
    p: null };
}
function newParams() { return { bx: 0, by: 0, tx: 0, ty: 0, ax: 0, ay: 0, x0: 0, x1: 0, y: 0, cy: 0, dir: 1, roll: 0, locked: 0, n: 0, lx: new Float32Array(16), ly: new Float32Array(16), la: new Float32Array(16) }; }

// ---- the boss -------------------------------------------------------------------------------------------------

/**
 * @param {any} sys the enemy system (newId, byId, events, narakaHazards, narakaFx, director)
 * @param {{ id: number, x: number, y: number, seed: number }} o
 */
export function createCoil(sys, o) {
  const rng = createRng(hash4(o.seed >>> 0, hashString('divided_coil'), Math.round(o.x), Math.round(o.y)));
  const trail = createTrail();
  const opT = new Int32Array(OPS), opK = new Uint8Array(OPS), opX = new Float32Array(OPS), opY = new Float32Array(OPS);
  let opN = 0;
  const PARAMS = []; for (let i = 0; i < 8; i++) PARAMS.push(newParams());
  let paramI = 0;
  const inst = newInst();
  const REPLAYS = []; for (let i = 0; i < 4; i++) REPLAYS.push(newInst());
  const QUEUE = []; for (let i = 0; i < 8; i++) QUEUE.push({ id: '', at: 0, p: null, tg: 0, lockAt: 0, total: 0, used: true });
  const body = new Float32Array(DISCS * 4);
  let hx = A.MID, hy = A.BREACH_Y, seq = 0;
  const saved = [];          // tiles changed by the closing walls: [tx, ty, kind, mat] ...

  const boss = {
    id: o.id, type: 'divided_coil', name: 'The Divided Coil', isBoss: true, rng,
    D: COIL_DATA, T,
    hp: COIL_DATA.hp, maxHp: COIL_DATA.hp, phase: 0,
    state: 'intro', st: 0, tick: 0,
    dead: false, dying: false, hittable: true,
    trail, inst, replays: REPLAYS, body, bodyN: 0,
    wallL: A.WALL_L, wallR: A.WALL_R,
    exposed: 0, tailOn: 0, tailX: 0, tailY: 0, jaw: 0, form: 0, rim: false, ringHX: 0, ringHY: 0,
    facing: -1, flashT: 0, broken: 0, reattachT: 0, hitsSince: 0, hitsTotal: 0, moveCount: 0, last1: '', last2: '', gapT: 0,
    hitX: new Float32Array(16), hitY: new Float32Array(16), hitT: new Int32Array(16), hitN: 0, worldTick: 0, stX: 0,
    /** checks / fixture: the next move the picker returns */ forceNext: null,
    skin: null, defeatT: 0, paleK: 0, snakeX: 0, snakeY: 0, uncoil: 0,
    /** checks only: the zero-telegraph control */
    unsafeTelegraph: false, /** @type {Record<string, number> | null} */ telegraphOverride: null,
    /** the moves it has started, in order (checks and info) */
    log: [],
    get cx() { return trail.hx(); }, get cy() { return trail.hy(); },

    // ---- head control (used by the moves) ------------------------------------------------------------------
    /** move the head to (x, y) exactly, laying trail points ~2 px apart */
    moveHead(x, y) {
      const d = Math.hypot(x - hx, y - hy);
      if (d < 0.01) return;
      const n = Math.max(1, Math.floor(d / 2));
      for (let k = 1; k <= n; k++) { const px = hx + ((x - hx) * k) / n, py = hy + ((y - hy) * k) / n; trail.push(px, py); logOp(1, px, py); }
      if (x > hx + 0.5) boss.facing = 1; else if (x < hx - 0.5) boss.facing = -1;
      hx = x; hy = y;
    },
    /** swim toward (x, y) at most `speed` px this tick */
    steer(x, y, speed) { const dx = x - hx, dy = y - hy, d = Math.hypot(dx, dy); if (d < 0.5) return; const k = Math.min(1, speed / d); boss.moveHead(hx + dx * k, hy + dy * k); },
    /** the head leaves the ice here: newer trail points are outside */
    breachOut() { if (trail.breach < 0) { trail.breach = trail.n; logOp(4, 0, 0); sys.narakaFx?.ice(hx, hy, 10); sys.events?.emit('sfx', 'hit_ice', Math.round(hx), Math.round(hy)); } },
    /** pull back into the wall over `left` ticks (rewinds the trail to the breach point) */
    retract(left) {
      if (trail.breach < 0) return;
      const pts = trail.n - trail.breach, k = left <= 1 ? pts : Math.ceil(pts / left);
      for (let i = 0; i < k && trail.breach >= 0; i++) { trail.pop(); logOp(2, 0, 0); }
      hx = trail.hx(); hy = trail.hy();
    },
    /** the ring: the head stays at the ring's top, the trail body is not drawn */
    hideHead(x, y) { boss.ringHX = x; boss.ringHY = y; },
    ringHead(x, y) { boss.ringHX = x; boss.ringHY = y; },
    /** after the ring: the body goes back into the wall above where the ring let go */
    relay(x) { hx = clamp(x, A.WALL_L + 60, A.WALL_R - 60); hy = A.BREACH_Y - 30; trail.lay(hx, hy, hx < A.MID ? 1 : -1, -0.3); logOp(3, hx, hy); },
    shedSkin() {
      const sk = boss.skin ?? (boss.skin = { id: sys.newId(), type: 'divided_coil_skin', isSkin: true, trail: createTrail(), from: 0, wallL: boss.wallL, wallR: boss.wallR, rim: false, body: new Float32Array(DISCS * 4), bodyN: 0, D: COIL_DATA });
      sk.trail.copyFrom(trail); sk.from = opN; sk.since = boss.tick; sk.wallL = boss.wallL; sk.wallR = boss.wallR;
      sys.byId.set(sk.id, sk);
      sys.events?.emit('sfx', 'coil_shed', Math.round(hx), Math.round(hy));
      sys.events?.emit('x:coil-shed', boss.id, sk.id);
      for (let k = 0; k < 12; k++) sys.narakaFx?.pearl(hx - boss.facing * k * 6, hy + (k & 1 ? 3 : -3), 1);
    },

    // ---- per tick ----------------------------------------------------------------------------------------
    /** @param {any} world { map, player, tick, lights } */
    update(world) {
      boss.tick++; boss.st++; boss.worldTick = world.tick ?? boss.tick;
      if (boss.flashT > 0) boss.flashT--;
      boss.exposed = 0; boss.tailOn = 0; boss.jaw = 0; boss.rim = false;
      const C = ctxOf(world, boss, false);
      if (boss.tick === 1) sys.events?.emit('x:boss', 'start', boss.id, boss.maxHp, 0);
      if (boss.skin && !boss.dying) updateSkin(world);
      switch (boss.state) {
        case 'intro': {
          // it swims in under the ice, shows its head once (the roar), and goes back
          const k = boss.st;
          if (k < 70) boss.steer(A.MID + 140, A.BREACH_Y, T.steer_speed * 0.6);
          else if (k === 70) { boss.breachOut(); sys.events?.emit('sfx', 'boss_intro', Math.round(hx), Math.round(hy)); sys.events?.emit('shake', 0.4); }
          else if (k < 100) { boss.moveHead(hx - 1.2, hy + 0.9); boss.jaw = k < 92 ? 2 : 1; }
          else if (k < 116) boss.retract(116 - k);
          else boss.steer(A.SWIM_X, A.BREACH_Y - 20, T.swim_speed);
          if (k >= T.intro_f) { boss.state = 'swim'; boss.st = 0; boss.gapT = 1; }
          break;
        }
        case 'swim': swim(); if (--boss.gapT <= 0 && !checkPhase(world)) startMove(pick(world), world); break;
        case 'move': {
          stepInst(inst, C);
          boss.rim = !!inst.rim;
          if (inst.t >= inst.total) { endInst(inst); boss.state = 'swim'; boss.st = 0; boss.gapT = T.gap_f[boss.phase]; boss.form = 0; checkPhase(world); }
          break;
        }
        case 'stagger': {
          // 10 hits: the head drops out of the ice onto the floor and lies there 1.5 s
          if (boss.st < 16) { if (boss.st === 1) boss.breachOut(); boss.moveHead(hx + (boss.stX - hx) * 0.25, hy + (A.FLOOR - 13 - hy) * 0.25); }
          else if (boss.st < T.stagger_f) { boss.exposed = 1; if (boss.st % 20 === 0) sys.narakaFx?.ice(hx, A.FLOOR - 2, 3); }
          else boss.retract(T.stagger_f + 14 - boss.st);
          if (boss.st >= T.stagger_f + 14) { boss.state = 'swim'; boss.st = 0; boss.gapT = T.gap_f[boss.phase]; checkPhase(world); }
          break;
        }
        case 'phase': {
          // 90 ticks: it rears out at the centre and roars; nothing can hurt it
          const k = boss.st;
          if (k < 30) boss.steer(A.MID, A.BREACH_Y, T.steer_speed);
          else if (k === 30) boss.breachOut();
          else if (k < 50) { boss.moveHead(hx, hy - 1.2); boss.jaw = 2; }                     // a roar, no rim: nothing can hit yet (LOCK 2.4)
          else if (k < 70) boss.jaw = 1;
          else boss.retract(COIL_DATA.phase_transition_f - k);
          if (k >= COIL_DATA.phase_transition_f) { boss.state = 'swim'; boss.st = 0; boss.gapT = 10; boss.moveCount = 0; checkPhase(world); }
          break;
        }
        case 'dying': defeat(world); break;
        default: break;
      }
      // scales re-attach while the hero holds Ire 50+ (phase 2 on)
      const ire = world.player?.ire ?? 0;
      if (boss.phase >= 1 && boss.broken > 0 && ire >= COIL_VERB.ire_reattach && !boss.dying) { if (++boss.reattachT >= T.reattach_f) { boss.reattachT = 0; boss.broken--; sys.events?.emit('x:coil-reattach', boss.id, boss.broken); } }
      else boss.reattachT = 0;
      boss.bodyN = sampleBody(trail, body);
    },

    /** hurtboxes + this tick's damage boxes into a hit system */
    submit(h, TEAM) {
      if (boss.dead || boss.dying) return;
      const vuln = boss.state !== 'intro' && boss.state !== 'phase';
      if (vuln && boss.exposed) {
        if (boss.form === 1) h.hurtbox(boss.id, TEAM.ENEMY, boss.ringHX - 14, boss.ringHY - 12, 28, 22, boss);
        else { const f = boss.facing, cx = hx + f * 14; h.hurtbox(boss.id, TEAM.ENEMY, cx - T.head_box[0] / 2, hy - T.head_box[1] / 2, T.head_box[0], T.head_box[1], boss); }
      }
      if (vuln && boss.tailOn) h.hurtbox(boss.id, TEAM.ENEMY, boss.tailX, boss.tailY, T.tail_box[0], T.tail_box[1], boss);
      if (boss.state === 'move') submitInst(h, TEAM, inst, boss.id);
      if (boss.skin) for (const r of REPLAYS) if (r.live) submitInst(h, TEAM, r, boss.skin.id);
    },

    /** @param {any} hit @returns {boolean} */
    onHit(hit) {
      hit.blocked = false;
      if (boss.dying || boss.dead || boss.state === 'phase' || boss.state === 'intro') { hit.damage = 0; hit.hitstop = 2; return true; }
      const mult = (boss.state === 'stagger' ? T.stagger_mult : 1) * (1 + boss.broken * T.broken_mult);
      const dmg = Math.max(0, Math.round(hit.damage * mult));
      hit.damage = dmg;
      boss.hp = Math.max(0, boss.hp - dmg);
      boss.flashT = 8;
      // remember the spot for the Grudge (the last 16 hits)
      const j = boss.hitN & 15; boss.hitX[j] = hit.x; boss.hitY[j] = hit.y; boss.hitT[j] = boss.worldTick; boss.hitN++;
      boss.hitsTotal++;
      if (boss.hitsTotal % T.break_every === 0 && boss.broken < T.broken_max) { boss.broken++; sys.events?.emit('sfx', 'hit_ice', Math.round(hit.x), Math.round(hit.y)); }
      sys.narakaFx?.hit(hit.x, hit.y, Math.sign(hit.x - hx) || 1, boss);
      sys.events?.emit('x:boss', 'hp', boss.id, boss.hp, boss.maxHp);
      if (boss.hp <= 0) { startDefeat(); hit.hitstop = Math.max(hit.hitstop, T.kill_stop); return true; }
      // a threshold crossed changes the phase at once (the move in flight is cancelled, its hazards cleared)
      if (sys.world && checkPhase(sys.world)) return true;
      if (boss.state !== 'stagger' && ++boss.hitsSince >= T.stagger_hits && (boss.state !== 'move' || inst.move.interrupt)) {
        boss.hitsSince = 0;
        if (boss.state === 'move') endInst(inst);
        boss.state = 'stagger'; boss.st = 0; boss.stX = clamp(hx, boss.wallL + 30, boss.wallR - 30); boss.form = 0;
        sys.events?.emit('sfx', 'coil_hurt', Math.round(hx), Math.round(hy));
        sys.events?.emit('x:coil-stagger', boss.id);
      }
      return true;
    },
    hurtbox(out) { if (!boss.exposed || boss.dying) return false; out[0] = hx - 15; out[1] = hy - 11; out[2] = 30; out[3] = 22; return true; },

    /** health-bar hook (HUD) */
    bar() { return { id: boss.id, name: boss.name, hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase + 1, marks: MARKS, visible: !boss.dead && boss.state !== 'gone' }; },
    info() {
      return { id: boss.id, type: 'divided_coil', boss: true, x: Math.round(hx), y: Math.round(hy), hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase + 1, state: boss.state,
        sub: boss.state === 'move' ? inst.id : '', move: boss.state === 'move' ? MOVE_NAMES[inst.id] : null, t: boss.state === 'move' ? inst.t : boss.st, exposed: !!boss.exposed, rim: boss.rim,
        broken: boss.broken, skin: !!boss.skin, walls: [boss.wallL, boss.wallR], moves: boss.log.length };
    },
    digest(mix) {
      mix(boss.id); mix(boss.hp); mix(STATE_ID[boss.state] ?? 0); mix(boss.st); mix(Math.round(hx * 8)); mix(Math.round(hy * 8)); mix(boss.phase); mix(trail.n); mix(boss.broken);
      if (boss.state === 'move') { mix(inst.t); mix(MOVE_IDS.indexOf(inst.id)); }
      for (const r of REPLAYS) if (r.live) { mix(r.t); mix(MOVE_IDS.indexOf(r.id)); }
    },
    /** room change / removal */
    onRemove() { restoreWalls(); },
    die() { if (!boss.dying) { boss.hp = 0; startDefeat(); } },
    /** fixture / captures only: jump straight into phase n (1-3) between moves, as if its HP had fallen there */
    debugPhase(n, world) {
      n = Math.max(1, Math.min(3, n | 0));
      boss.phase = n - 1; boss.hp = Math.round(boss.maxHp * [1, 0.6, 0.25][n - 1]);
      if (n >= 2 && boss.wallL === A.WALL_L) closeWalls(world);
      boss.state = 'swim'; boss.st = 0; boss.gapT = 20; boss.moveCount = T.opening[n - 1].length;
      if (n === 3 && !boss.skin) boss.shedSkin();
      sys.events?.emit('boss:phase', boss.id, n, boss.hp, boss.maxHp);
    },
    lightK() { return boss.dying ? Math.max(0, 1 - boss.defeatT / (T.uncoil_f + T.pale_f)) : 1; },
  };
  const MARKS = Object.freeze([0.66, 0.33]);

  // ---- internals ---------------------------------------------------------------------------------------------
  function logOp(kind, x, y) { const i = opN & OPM; opT[i] = boss.tick; opK[i] = kind; opX[i] = x; opY[i] = y; opN++; }

  // two contexts: the boss's own moves and the skin's replays run in the same tick and must not share one
  function ctxOf(world, own, skin) { const c = skin ? CTX_S : CTX_B; c.boss = boss; c.own = own; c.skin = skin; c.world = world; c.hz = sys.narakaHazards; c.fx = sys.narakaFx; c.events = sys.events; return c; }
  const CTX_B = { boss: null, own: null, skin: false, world: null, hz: null, fx: null, events: null };
  const CTX_S = { boss: null, own: null, skin: true, world: null, hz: null, fx: null, events: null };

  function swim() {
    // a slow figure-eight inside the ice band; the phase speeds it up
    const tt = boss.tick * (1 + boss.phase * 0.25);
    // it keeps to the ice walls of the cold half and the slab at the seam (arena.js), x 280..610
    boss.steer(A.SWIM_X + A.SWIM_W * Math.sin(tt * 0.0105), (A.WALL_Y0 + A.WALL_Y1) / 2 + 58 * Math.sin(tt * 0.023 + 1.1), T.swim_speed * (1 + boss.phase * 0.2));
  }

  function pick(world) {
    if (boss.forceNext) { const f = boss.forceNext; boss.forceNext = null; return f; }
    const ph = boss.phase, open = T.opening[ph];
    if (boss.moveCount < open.length) return open[boss.moveCount];
    if (ph === 2 && boss.moveCount % T.bite_every === T.bite_every - 1) return 'bite';
    const W = T.weights[ph];
    let sum = 0;
    for (const id of MOVE_IDS) { const w = W[id] ?? 0; if (w > 0 && !(boss.last1 === id && boss.last2 === id)) sum += w; }
    let r = boss.rng.float() * sum;
    for (const id of MOVE_IDS) { const w = W[id] ?? 0; if (w <= 0 || (boss.last1 === id && boss.last2 === id)) continue; if ((r -= w) < 0) return id; }
    void world;
    return open[0];
  }

  function startMove(id, world) {
    const m = MOVES[id];
    inst.move = m; inst.id = id; inst.t = 0; inst.tg = tellOf(boss, id); inst.lockAt = Math.round(inst.tg * T.lock_frac); inst.total = inst.tg; inst.nb = 0;
    inst.p = PARAMS[paramI++ & 7]; inst.p.locked = 0; inst.p.n = 0;
    seq = (seq + 1) & 63; inst.attackId = boss.id * 64 + seq; inst.dmg = lockAttack(id).damage; inst.live = true; inst.rim = 1; inst.form = 0; inst.start = boss.tick;
    boss.state = 'move'; boss.st = 0; boss.moveCount++; boss.last2 = boss.last1; boss.last1 = id;
    boss.log.push(id);
    m.init(inst, ctxOf(world, boss, false));
    sys.events?.emit('telegraph', boss.id, m.sfx, inst.tg);
    // the shed skin repeats this move 1000 ms later
    if (boss.skin && id !== 'shed') { for (const q of QUEUE) if (q.used) { q.used = false; q.id = id; q.at = boss.tick + Math.round((COIL_VERB.shed_delay_ms * HZ) / 1000); q.p = inst.p; q.tg = inst.tg; q.lockAt = inst.lockAt; q.total = inst.total; break; } }
  }

  function stepInst(I, C) {
    I.nb = 0; I.rim = 0;
    I.move.step(I, C);
    I.t++;
  }
  function endInst(I) { if (I.live) { sys.hits?.endAttack(I.attackId); I.live = false; I.nb = 0; } }
  function submitInst(h, TEAM, I, owner) {
    for (let k = 0; k < I.nb; k++) h.hitbox(I.attackId, owner, TEAM.ENEMY, I.box[k * 4], I.box[k * 4 + 1], I.box[k * 4 + 2], I.box[k * 4 + 3], I.dmg, 160, 140, 8, 0, TEAM.PLAYER);
  }

  function updateSkin(world) {
    const sk = boss.skin;
    // its body: the boss's trail ops, 60 ticks late
    const lag = Math.round((COIL_VERB.shed_delay_ms * HZ) / 1000);
    while (sk.from < opN && opT[sk.from & OPM] <= boss.tick - lag) {
      const i = sk.from & OPM;
      if (opK[i] === 1) sk.trail.push(opX[i], opY[i]); else if (opK[i] === 2) sk.trail.pop(); else if (opK[i] === 4) { if (sk.trail.breach < 0) sk.trail.breach = sk.trail.n; } else sk.trail.lay(opX[i], opY[i], opX[i] < A.MID ? 1 : -1, -0.3);
      sk.from++;
    }
    sk.wallL = boss.wallL; sk.wallR = boss.wallR;
    // start due replays
    for (const q of QUEUE) if (!q.used && q.at <= boss.tick) {
      q.used = true;
      let r = null; for (let i = 0; i < REPLAYS.length; i++) if (!REPLAYS[i].live) { r = REPLAYS[i]; break; }
      if (!r) continue;
      r.move = MOVES[q.id]; r.id = q.id; r.t = 0; r.tg = q.tg; r.lockAt = q.lockAt; r.total = q.total; r.p = q.p; r.nb = 0; r.live = true; r.form = 0;
      seq = (seq + 1) & 63; r.attackId = sk.id * 64 + seq; r.dmg = lockAttack(q.id).damage; r.start = boss.tick;
      sys.events?.emit('telegraph', sk.id, r.move.sfx, r.tg);
      // the hazards a move lays at its start (lines, frost) come again from the skin, at the locked spots
      replayInit(r, world);
    }
    sk.rim = false;
    const C = ctxOf(world, sk, true);
    for (const r of REPLAYS) if (r.live) { stepInst(r, C); if (r.rim) sk.rim = true; if (r.t >= r.total) endInst(r); }
    sk.bodyN = sampleBody(sk.trail, sk.body);
  }
  /** a replay re-lays its start hazards from the stored params (no new choices: the skin repeats) */
  function replayInit(r, world) {
    const p = r.p, own = boss.skin;
    if (r.id === 'sweep') sys.narakaHazards.zone(own, p.x0, p.x1, p.y, ZK.FROST, { life: r.tg + T.sweep_f, growF: r.tg, wrathF: 10, tellF: r.tg });
    else if (r.id === 'grudge') for (let k = 0; k < p.n; k++) sys.narakaHazards.line(own, world.map, p.lx[k], p.ly[k], Math.cos(p.la[k]), Math.sin(p.la[k]), { drawF: r.tg, wrathF: 10, cutF: T.grudge_cut_f, dmg: lockAttack('grudge').damage, reach: 700, style: 1 });
  }

  /** HP thresholds: true when a phase change started */
  function checkPhase(world) {
    if (boss.dying) return false;
    const want = boss.hp <= boss.maxHp * 0.33 ? 2 : boss.hp <= boss.maxHp * 0.66 ? 1 : 0;
    if (want <= boss.phase) return false;
    boss.phase++;
    if (boss.state === 'move') endInst(inst);
    for (const r of REPLAYS) endInst(r);
    for (const q of QUEUE) q.used = true;
    sys.narakaHazards?.clearOwner(boss.id); if (boss.skin) sys.narakaHazards?.clearOwner(boss.skin.id);
    boss.state = 'phase'; boss.st = 0; boss.form = 0; boss.hitsSince = 0;
    if (boss.phase === 1) closeWalls(world);
    sys.events?.emit('boss:phase', boss.id, boss.phase + 1, boss.hp, boss.maxHp);
    sys.events?.emit('hitstop', T.phase_stop); sys.events?.emit('shake', T.phase_trauma);
    sys.events?.emit('sfx', 'coil_phase', Math.round(hx), Math.round(hy));
    return true;
  }

  /** phase 2: the walls close in 2 tiles (the tile map changes; the hero is pushed clear) */
  function closeWalls(world) {
    const map = world.map, n = COIL_VERB.walls_close_tiles;
    boss.wallL = A.WALL_L + n * 16; boss.wallR = A.WALL_R - n * 16;
    if (map) for (let ty = 0; ty < Math.floor(A.FLOOR / 16); ty++) for (let k = 0; k < n; k++) for (const tx of [1 + k, 38 - k]) {
      if (map.kindAt(tx, ty) === TK.SOLID) continue;
      saved.push(tx, ty, map.kindAt(tx, ty), map.matAt(tx, ty));
      map.set(tx, ty, TK.SOLID, MAT.ICE);
    }
    const p = world.player;
    if (p) { if (p.x < boss.wallL) p.x = boss.wallL + 1; if (p.x + p.w > boss.wallR) p.x = boss.wallR - p.w - 1; }
    sys.events?.emit('x:coil-walls', boss.id, boss.wallL, boss.wallR);
  }
  function restoreWalls() {
    const map = sys.world?.map;
    if (map) for (let i = 0; i < saved.length; i += 4) map.set(saved[i], saved[i + 1], saved[i + 2], saved[i + 3]);
    saved.length = 0; boss.wallL = A.WALL_L; boss.wallR = A.WALL_R;
  }

  function startDefeat() {
    if (boss.dying) return;
    boss.dying = true; boss.hittable = false; boss.state = 'dying'; boss.st = 0; boss.defeatT = 0; boss.form = 0;
    endInst(inst); for (const r of REPLAYS) endInst(r); for (const q of QUEUE) q.used = true;
    sys.narakaHazards?.clearOwner(boss.id); if (boss.skin) { sys.narakaHazards?.clearOwner(boss.skin.id); sys.byId.delete(boss.skin.id); }
    sys.events?.emit('kill', boss.id, Math.round(hx), Math.round(hy));
    sys.events?.emit('sfx', 'coil_die', Math.round(hx), Math.round(hy));
    sys.events?.emit('hitstop', T.kill_stop); sys.events?.emit('shake', 0.8);
  }

  function defeat(world) {
    const k = ++boss.defeatT;
    if (k === 1) { boss.breachOut(); restoreWalls(); boss.skin = null; }
    if (k <= T.uncoil_f) {
      // it lets go of its tail: the head drifts out to the room's middle and the body straightens behind it
      boss.uncoil = k / T.uncoil_f;
      boss.moveHead(hx + (A.MID + 150 - hx) * 0.05, hy + (A.BREACH_Y - hy) * 0.05);
      const n = trail.n, lim = Math.max(0, n - 220);
      for (let i = lim; i < n; i++) { const j = i & MASK; trail.y[j] += (A.BREACH_Y - trail.y[j]) * 0.04; trail.x[j] += ((hx - (n - 1 - i) * 1.6) - trail.x[j]) * 0.04; }
      if (k % 6 === 0) sys.narakaFx?.pearl(hx, hy, 1);
    } else if (k <= T.uncoil_f + T.pale_f) {
      // it pales from the tail to the head into a thin line of light
      boss.paleK = (k - T.uncoil_f) / T.pale_f;
      if (k % 3 === 0) { const i = Math.floor((1 - boss.paleK) * (boss.bodyN - 1)); if (i >= 0 && i < boss.bodyN) sys.narakaFx?.pearl(body[i * 4], body[i * 4 + 1], 2); }
      boss.snakeX = hx; boss.snakeY = hy;
    } else {
      // the small snake of light rises and leaves for the Wheel (the hub)
      const u = (k - T.uncoil_f - T.pale_f) / T.snake_f;
      boss.snakeX = hx + Math.sin(u * 9) * 10; boss.snakeY = hy - u * u * 260;
      if (k % 4 === 0) sys.narakaFx?.pearl(boss.snakeX, boss.snakeY + 4, 1);
      if (u >= 1) { boss.dead = true; boss.state = 'gone'; sys.events?.emit('x:boss', 'defeat', boss.id, Math.round(hx), Math.round(hy)); }
    }
    void world;
  }

  // the trail starts laid in the wall, off to the right
  trail.lay(A.WALL_R + 40, A.BREACH_Y + 20, -1, 0.15);
  hx = trail.hx(); hy = trail.hy();
  boss.bodyN = sampleBody(trail, body);
  return boss;
}

const STATE_ID = { intro: 1, swim: 2, move: 3, stagger: 4, phase: 5, dying: 6, gone: 7 };
