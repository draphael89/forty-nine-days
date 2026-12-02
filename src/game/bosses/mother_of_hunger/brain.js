// Mother of Hunger: the boss simulation (realm I, day 16). Owner: PRETA BOSS builder (R5). DOM-free,
// deterministic, allocation-free per tick (fixed pools; the picker's tables are built once).
//
// She is a suffering being, the embodiment of craving (WORLD_BIBLE §6.1, §13): only her HEAD (120 x 100)
// and two HANDS (64 x 80) are actors; her belly is the arena's far set piece, lit from inside, and her
// breathing drives the room's light. Three phases (DESIGN_LOCK bosses.mother_of_hunger), a stagger rule,
// a weighted attack picker with a scripted opening per phase, phase-change light changes and the defeat
// sequence of the lock (the brass rooster bursts out and flies to the hub Wheel; she shrinks to a small
// preta that eats one offered grain and fades as light).
//
// Shape: the same seams as src/game/enemies/system.js, so a play scene wires her the way it wires the
// enemy system (docs/contract-requests.md "R5 · PRETA BOSS -> INTEGRATOR"):
//   const boss = createMotherOfHunger({ events, hits: kit.hits, seed });
//   boss.reset(room.map, { seed, tick });
//   per tick:  boss.update(dt, tick, { map, player, wallet });   after enemies.update
//              boss.submit(kit.hits);                             after enemies.submit
//              boss.afterResolve(kit.hits);                       after enemies.afterResolve
//   per frame: the view (view.js) draws her; boss.alive() joins the room's "cleared" test.
// With no `hits` she owns a hit system and resolves against a plain player object (fixture, checks).
//
// Events (all on the strict bus): 'telegraph' (id, sfx id, ticks) on the first tick of every wind-up (the
// audio bridge sounds it); 'boss:phase' (id, phase 1..3); 'sfx'; 'shake'; 'kill' when she is freed; and the
// free-form health-bar hook, the same shape as the Coil's and the Knot's: 'x:boss' (kind, id, a, b) with kind 'start' (id, maxHp),
// 'hp' (id, hp, maxHp), 'defeat' (id, x, y), plus 'rooster' (id, x, y), 'freed' (id, x, y), 'letgo' (id, amount), 'stagger' (id, ticks);
// the phase rides on 'boss:phase' (id, phase 1-3, hp, maxHp).

import { createHitSystem, TEAM } from '../../../engine/phys/hitbox.js';
import { createRng, hash2, hashString } from '../../../engine/core/rng.js';
import { MOTHER_DATA, VERB, TUNING, ARENA, IDS, SFX, tgTicks, HZ } from './data.js';

const DT = 1 / HZ;
const T = TUNING, A = ARENA;
export const MODES = Object.freeze(['intro', 'idle', 'windup', 'active', 'recover', 'stagger', 'transition', 'slump', 'defeat', 'gone']);
const PHASE_ATTACKS = Object.freeze([['hand_slam', 'gulp_vortex', 'coin_rain'], ['bell_drop', 'furnace_arc', 'gorge'], ['starving_bites', 'endless_gulp']]);
export { PHASE_ATTACKS };
const HEAD_W = MOTHER_DATA.size_px.head[0], HEAD_H = MOTHER_DATA.size_px.head[1];
const HAND_W = MOTHER_DATA.size_px.hands[0], HAND_H = MOTHER_DATA.size_px.hands[1];
const PLAYER_IFRAMES = 54;

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeIn = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** one body part: an art box (x, y = top-left), a pose for the view, and the hit-system target contract */
function makePart(boss, id, kind, w, h) {
  const p = {
    id, kind, w, h, x: 0, y: 0, px: 0, py: 0, facing: -1, pose: 'rest', rim: false, flashT: 0, slump: 0,
    // tween: from (fx, fy) to (tx, ty) over tn ticks, tt ticks in
    fx: 0, fy: 0, tx: 0, ty: 0, tn: 0, tt: 0, curve: 0,
    hb: kind === 'head' ? T.head_box : T.hand_box,
    get hp() { return boss.hp; },
    get dead() { return boss.mode === 'gone'; },
    get dying() { return boss.mode === 'defeat'; },
    get invuln() { return boss.invulnerable(); },
    iframes: 0,
    /** @param {any} hit */
    onHit(hit) { return boss.partHit(p, hit); },
  };
  return p;
}

/**
 * @param {{ events?: any, hits?: any, seed?: number, steadyTelegraphs?: boolean }} [o]
 */
export function createMotherOfHunger(o = {}) {
  const events = o.events ?? null;
  const ownHits = !o.hits;
  const hits = o.hits ?? createHitSystem({ events: null });
  const box = [0, 0, 0, 0];

  // ---- pools -------------------------------------------------------------------------------------
  const NC = VERB.coin_count, NE = T.arc.n, NJ = T.bites.n, NM = 32;
  const coin = { x: new Float32Array(NC), y: new Float32Array(NC), vy: new Float32Array(NC), at: new Int32Array(NC), live: new Uint8Array(NC), spot: new Float32Array(NC), seq: 0 };
  const ember = { x: new Float32Array(NE), y: new Float32Array(NE), x0: new Float32Array(NE), y0: new Float32Array(NE), x1: new Float32Array(NE), t: new Int32Array(NE), at: new Int32Array(NE), live: new Uint8Array(NE), burn: new Int32Array(NE), seq: 0 };
  const jaw = { x: new Float32Array(NJ), t: new Int32Array(NJ), start: new Int32Array(NJ), at: new Int32Array(NJ), live: new Uint8Array(NJ), lockX: new Uint8Array(NJ), seq: 0 };
  const wave = { x: new Float32Array(2), dir: new Int8Array(2), at: new Int32Array(2), live: new Uint8Array(2), seq: 0 };
  const mote = { x: new Float32Array(NM), y: new Float32Array(NM), vy: new Float32Array(NM), life: new Int32Array(NM), age: new Int32Array(NM), live: new Uint8Array(NM) };
  const lanterns = new Uint8Array(A.LANTERNS.length);
  const stats = { attacks: Object.create(null), phaseAt: [0, -1, -1], swallowed: 0, healed: 0, hitsTaken: 0, staggers: 0, letGos: 0, damageDealt: 0 };

  const boss = {
    events, hits, ownHits, steadyTelegraphs: !!o.steadyTelegraphs,
    seed: (o.seed ?? 1) >>> 0, tick: 0,
    maxHp: MOTHER_DATA.hp, hp: MOTHER_DATA.hp, phase: 0,
    mode: 'intro', st: 0, dur: 0, atk: '', atkCount: 0, aimLocked: false,
    rng: createRng(1),
    head: /** @type {any} */ (null), handL: /** @type {any} */ (null), handR: /** @type {any} */ (null),
    /** the hand doing the current hand attack */
    hand: /** @type {any} */ (null),
    // aim and per-attack scratch
    aimX: 320, sideX: 320, mouthX: 0, mouthY: 0, shadowX: 0, shadowW: 0, shadowK: 0, gorgeAt: -1,
    // the world
    world: /** @type {any} */ (null),
    // light state read by the view and the room runtime
    lightK: 1, ambientK: 1, bellyK: 1, bellyWrath: 0, eyesK: 0.35, darkT: 0, breath: 0,
    pull: 0, pullX: 0,
    poise: 0, poiseT: 0, immuneT: 0, slumpT: 0, gorgeCd: 0, gap: 0,
    bell: 'hang', bellX: A.BELL.x, bellY: A.BELL.y, bellAt: 0, bellLive: false,
    // picker
    opening: 0, last1: '', last2: '',
    // defeat
    rooster: { x: 0, y: 0, live: false, t: 0 }, small: { x: A.BELLY.cx, y: A.FLOOR, live: false, t: 0, grain: -1 }, dissolve: 0,
    coin, ember, jaw, wave, mote, lanterns, stats,
    get attackLive() { return boss.mode === 'active'; },

    /** room enter */
    reset(map, opts = {}) {
      boss.seed = (opts.seed ?? boss.seed) >>> 0; boss.tick = opts.tick ?? 0;
      boss.rng = createRng(hash2(boss.seed, hashString('mother_of_hunger')));
      boss.hp = boss.maxHp; boss.phase = 0; boss.atk = ''; boss.atkCount = 0; boss.opening = 0; boss.last1 = boss.last2 = '';
      boss.lightK = 1; boss.ambientK = 1; boss.bellyK = 0.4; boss.bellyWrath = 0; boss.eyesK = 0.35; boss.darkT = 0; boss.pull = 0;
      boss.poise = 0; boss.poiseT = 0; boss.immuneT = 0; boss.slumpT = 0; boss.gorgeCd = 0; boss.gap = 0;
      boss.bell = 'hang'; boss.bellX = A.BELL.x; boss.bellY = A.BELL.y; boss.bellLive = false;
      boss.rooster.live = false; boss.small.live = false; boss.small.grain = -1; boss.dissolve = 0;
      coin.live.fill(0); ember.live.fill(0); jaw.live.fill(0); wave.live.fill(0); mote.live.fill(0); lanterns.fill(1);
      for (const k in stats.attacks) delete stats.attacks[k];
      stats.phaseAt[0] = 0; stats.phaseAt[1] = -1; stats.phaseAt[2] = -1; stats.swallowed = stats.healed = stats.hitsTaken = stats.staggers = stats.letGos = stats.damageDealt = 0;
      boss.head = makePart(boss, IDS.head, 'head', HEAD_W, HEAD_H);
      boss.handL = makePart(boss, IDS.handL, 'hand', HAND_W, HAND_H);
      boss.handR = makePart(boss, IDS.handR, 'hand', HAND_W, HAND_H);
      boss.handR.facing = 1; boss.handL.facing = -1;
      // she rises from below the belly line during the intro
      place(boss.head, A.BELLY.cx - HEAD_W / 2 + 40, A.FLOOR + 20); goHome(boss.head, T.intro_f, 0);
      place(boss.handL, A.BELLY.x0 + 10, A.FLOOR + 40); goHome(boss.handL, T.intro_f - 10, 0);
      place(boss.handR, A.BELLY.x1 - 74, A.FLOOR + 40); goHome(boss.handR, T.intro_f - 20, 0);
      boss.mode = 'intro'; boss.st = 0; boss.dur = T.intro_f;
      if (ownHits) hits.reset();
      boss.world = { map, player: null, tick: boss.tick };
      events?.emit('x:boss', 'start', IDS.head, boss.maxHp, 0);
      events?.emit('sfx', SFX.intro, A.BELLY.cx, 200);
      emitHp();
    },

    invulnerable() { return boss.mode === 'intro' || boss.mode === 'transition' || boss.mode === 'defeat' || boss.mode === 'gone'; },
    alive() { return boss.mode === 'gone' ? 0 : 1; },
    cleared() { return boss.mode === 'gone'; },
    phaseOf(hp) { const pct = (hp / boss.maxHp) * 100; return pct > MOTHER_DATA.phases[0].hp_pct[1] ? 0 : pct > MOTHER_DATA.phases[1].hp_pct[1] ? 1 : 2; },

    /**
     * The P3 counter (DESIGN_LOCK counter): Let Go 50 Joss, or everything the hero carries if less. The caller
     * (the Let Go verb, when it exists) passes what was dropped and what was carried before the drop.
     * @returns {boolean} accepted
     */
    letGo(amount, carried = amount) {
      if (boss.phase !== 2 || boss.mode === 'slump' || boss.invulnerable() || amount <= 0) return false;
      if (amount < VERB.letgo_joss && amount < carried) return false;
      cancelAttack();
      boss.mode = 'slump'; boss.st = 0; boss.dur = Math.round(VERB.letgo_stop_s * HZ); boss.slumpT = boss.dur;
      boss.pull = 0; stats.letGos++;
      events?.emit('x:boss', 'letgo', IDS.head, amount, 0);
      events?.emit('sfx', SFX.tell, boss.head.x + HEAD_W / 2, boss.head.y + 60);
      return true;
    },

    // ---- hits taken -------------------------------------------------------------------------------
    /** @param {any} p part @param {any} hit */
    partHit(p, hit) {
      hit.blocked = false;
      if (boss.invulnerable()) { hit.damage = 0; hit.blocked = boss.mode === 'transition' || boss.mode === 'intro'; hit.hitstop = 2; return true; }
      let mult = p.kind === 'hand' ? T.hand_dmg_mult : 1;
      if (boss.mode === 'stagger') mult *= T.stagger.stagger_mult;
      if (boss.mode === 'slump') mult *= VERB.letgo_mult;
      const dmg = Math.max(1, Math.round(hit.damage * mult));
      hit.damage = dmg;
      boss.hp = Math.max(0, boss.hp - dmg); stats.hitsTaken++;
      p.flashT = 8;
      if (p.kind === 'head') p.slump = 6;
      emitHp();
      if (boss.hp <= 0) { startDefeat(); return true; }
      // stagger rule (NOT LOCKED): damage inside the window fills poise
      if (boss.immuneT <= 0 && (boss.mode === 'idle' || boss.mode === 'windup' || boss.mode === 'active' || boss.mode === 'recover')) {
        boss.poise = boss.poiseT > 0 ? boss.poise + dmg : dmg; boss.poiseT = T.stagger.window_f;
        if (boss.poise >= T.stagger.poise) startStagger();
      }
      const np = boss.phaseOf(boss.hp);
      if (np > boss.phase) startTransition(np);
      return true;
    },

    // ---- per tick ---------------------------------------------------------------------------------
    /** @param {number} dt @param {number} tick @param {{ map: any, player: any, wallet?: any }} world */
    update(dt, tick, world) {
      boss.tick = tick;
      const w = boss.world ?? (boss.world = { map: world.map, player: null, tick });
      w.map = world.map; w.player = world.player ?? null; w.tick = tick;
      const wallet = world.wallet ?? world.player ?? null;
      const P = w.player;
      for (const p of PARTS()) { p.px = p.x; p.py = p.y; if (p.flashT > 0) p.flashT--; if (p.slump > 0) p.slump--; }
      boss.st++;
      if (boss.poiseT > 0 && --boss.poiseT === 0) boss.poise = 0;
      if (boss.immuneT > 0) boss.immuneT--;
      if (boss.gorgeCd > 0) boss.gorgeCd--;
      boss.breath = (boss.breath + 1) % 100000;

      switch (boss.mode) {
        case 'intro': tickIntro(P); break;
        case 'idle': tickIdle(P); break;
        case 'windup': case 'active': case 'recover': tickAttack(P); break;
        case 'stagger': tickStagger(P); break;
        case 'transition': tickTransition(P); break;
        case 'slump': tickSlump(P); break;
        case 'defeat': tickDefeat(); break;
        default: break;
      }
      for (const p of PARTS()) stepTween(p);
      // a held bell rides in the hand that holds it (whatever the hand is doing)
      if (boss.bell === 'held') { const hd = boss.atk === 'bell_drop' && boss.hand ? boss.hand : boss.handR; boss.bellX = hd.x + HAND_W / 2; boss.bellY = hd.y + HAND_H - 18; }
      tickProjectiles(w.map, P);
      tickMotes(w.map, P, wallet);
      tickLight();
      // the pull (Gulp Vortex, Endless Gulp): horizontal, through the body's own collision
      if (boss.pull > 0 && P && !P.dead && P.hp > 0) {
        const dx = boss.pullX - (P.x + P.w / 2);
        if (Math.abs(dx) > 4) {
          const step = Math.sign(dx) * Math.min(Math.abs(dx) - 4, boss.pull * DT);
          if (typeof P.moveX === 'function') P.moveX(w.map, step); else P.x += step;
        }
      }
      if (ownHits) {
        hits.beginTick();
        if (P && P.hp > 0) hits.hurtbox(P.id ?? 1, TEAM.PLAYER, P.x, P.y, P.w, P.h, P);
        boss.submit(hits);
        hits.onHit = ownOnHit;
        hits.resolve();
        boss.afterResolve(hits);
        if (P && P.iframes > 0) P.iframes--;
      }
    },

    /** hurtboxes of the head and hands, and every live hitbox, into a hit system */
    submit(h = hits) {
      if (boss.mode !== 'gone' && boss.mode !== 'defeat') {
        for (const p of PARTS()) {
          if (p.kind === 'hand' && p.y > A.FLOOR) continue;            // under the floor line during the intro
          const hb = p.hb, flip = p.facing > 0;
          const bx = flip ? p.x + p.w - hb[0] - hb[2] : p.x + hb[0];
          h.hurtbox(p.id, TEAM.ENEMY, Math.round(bx), Math.round(p.y + hb[1]), hb[2], hb[3], p);
        }
      }
      // the slamming hand
      if (boss.mode === 'active' && boss.atk === 'hand_slam' && boss.hand && boss.st <= T.slam.drop_f + 3) {
        const b = T.slam.box, hd = boss.hand;
        h.hitbox(attackId(hd.id, boss.atkCount), hd.id, TEAM.ENEMY, Math.round(hd.x + b[0]), Math.round(hd.y + b[1]), b[2], b[3], lock('hand_slam').damage, 160, 140, 8, 0, TEAM.PLAYER);
      }
      // the falling bell
      if (boss.bellLive) h.hitbox(attackId(IDS.bell, boss.atkCount), IDS.bell, TEAM.ENEMY, Math.round(boss.bellX - A.BELL.w / 2 + 4), Math.round(boss.bellY + 8), A.BELL.w - 8, A.BELL.h - 8, lock('bell_drop').damage, 160, 120, 8, 0, TEAM.PLAYER);
      for (let i = 0; i < NC; i++) if (coin.live[i] === 1) h.hitbox(coin.at[i], IDS.coins, TEAM.ENEMY, Math.round(coin.x[i] - 3), Math.round(coin.y[i] - 3), T.coins.box, T.coins.box, lock('coin_rain').damage, 60, 60, 4, 0, TEAM.PLAYER);
      for (let i = 0; i < NE; i++) if (ember.live[i]) h.hitbox(ember.at[i], IDS.embers, TEAM.ENEMY, Math.round(ember.x[i] - T.arc.box[0] / 2), Math.round(ember.y[i] - T.arc.box[1]), T.arc.box[0], T.arc.box[1], lock('furnace_arc').damage, 90, 90, 6, 0, TEAM.PLAYER);
      for (let i = 0; i < NJ; i++) if (jaw.live[i] && jaw.t[i] >= 0) {
        const up = jawLift(i);
        if (up > 0.3) h.hitbox(jaw.at[i], IDS.jaws, TEAM.ENEMY, Math.round(jaw.x[i] - T.bites.box[0] / 2), Math.round(A.FLOOR - T.bites.box[1] * up), T.bites.box[0], Math.round(T.bites.box[1] * up), lock('starving_bites').damage, 140, 180, 8, 0, TEAM.PLAYER);
      }
      for (let i = 0; i < 2; i++) if (wave.live[i]) h.hitbox(wave.at[i], IDS.wave, TEAM.ENEMY, Math.round(wave.x[i] - T.bell.wave_w / 2), A.FLOOR - T.bell.wave_h, T.bell.wave_w, T.bell.wave_h, lock('bell_drop').damage, 120, 160, 6, 0, TEAM.PLAYER);
    },

    /** after resolve: projectiles that connected are spent */
    afterResolve(h = hits) {
      const p = boss.world?.player, pid = p ? (p.id ?? 1) : -1;
      if (pid < 0) return;
      for (let i = 0; i < NC; i++) if (coin.live[i] === 1 && h.hasHit(coin.at[i], pid)) { coin.live[i] = 0; stats.damageDealt++; }
      for (let i = 0; i < NE; i++) if (ember.live[i] && ember.burn[i] === 0 && h.hasHit(ember.at[i], pid)) { ember.live[i] = 0; stats.damageDealt++; }
    },

    /** hit-system attack id -> what it is (for the death screen's killer line) */
    attackInfo(attackId) {
      const owner = Math.floor(attackId / 64);
      if (owner < IDS.head || owner > IDS.body) return null;
      return { kind: owner === IDS.coins ? 'coin' : owner === IDS.embers ? 'ember' : owner === IDS.jaws ? 'jaw' : owner === IDS.wave ? 'wave' : owner === IDS.bell ? 'bell' : 'hand', source: boss, stealJoss: 0 };
    },
    /** kit.beforePlayerHurt: her hits deal their own number (undefined for ids that are not hers) */
    beforePlayerHurt(hit) { return boss.attackInfo(hit.attackId) ? hit.damage : undefined; },

    /** JSON-safe row for __game.info() */
    info() {
      return { id: IDS.head, type: 'mother_of_hunger', hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase + 1, mode: boss.mode, attack: boss.atk, st: boss.st,
        head: [Math.round(boss.head.x), Math.round(boss.head.y), boss.head.pose], pull: boss.pull, lightK: +boss.lightK.toFixed(3), dark: boss.darkT,
        bell: boss.bell, lanterns: Array.from(lanterns), motes: countLive(mote.live), poise: boss.poise, attacks: { ...stats.attacks } };
    },
    /** deterministic digest of the whole sim (checks) */
    digest() {
      let h = 0x811c9dc5;
      const mix = (v) => { h ^= (v | 0); h = Math.imul(h, 0x01000193); };
      mix(boss.hp); mix(boss.phase); mix(MODES.indexOf(boss.mode)); mix(boss.st); mix(hashString(boss.atk));
      for (const p of PARTS()) { mix(Math.round(p.x * 16)); mix(Math.round(p.y * 16)); mix(hashString(p.pose)); }
      for (let i = 0; i < NC; i++) if (coin.live[i]) { mix(Math.round(coin.x[i])); mix(Math.round(coin.y[i] * 16)); }
      for (let i = 0; i < NE; i++) if (ember.live[i]) { mix(Math.round(ember.x[i] * 16)); mix(Math.round(ember.y[i] * 16)); }
      for (let i = 0; i < NM; i++) if (mote.live[i]) { mix(Math.round(mote.x[i] * 16)); mix(mote.life[i]); }
      return (h >>> 0).toString(16).padStart(8, '0');
    },
  };

  // ---- helpers -------------------------------------------------------------------------------------
  let partsArr = /** @type {any[]} */ ([]);
  function PARTS() { if (partsArr[0] !== boss.head) partsArr = [boss.head, boss.handL, boss.handR]; return partsArr; }
  const lock = (id) => MOTHER_DATA.phases[id === 'hand_slam' || id === 'gulp_vortex' || id === 'coin_rain' ? 0 : id === 'starving_bites' || id === 'endless_gulp' ? 2 : 1].attacks.find((a) => a.name === NAMES[id]);
  const NAMES = { hand_slam: 'Hand Slam', gulp_vortex: 'Gulp Vortex', coin_rain: 'Coin Rain', bell_drop: 'Bell Drop', furnace_arc: 'Furnace Arc', gorge: 'Gorge', starving_bites: 'Starving Bites', endless_gulp: 'Endless Gulp' };
  const LOCKROW = {}; for (const k in NAMES) LOCKROW[k] = null;
  const attackId = (owner, seq) => owner * 64 + (seq & 63);
  function countLive(a) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i]) n++; return n; }
  function emitHp() { events?.emit('x:boss', 'hp', IDS.head, boss.hp, boss.maxHp); }
  function ownOnHit(hit) {
    const p = boss.world?.player;
    if (!p || hit.target !== p) return;
    // a game body carries the combat kit's own onHit (i-frames, Fading, knockback, 'player:hurt'): use it
    // (the hit system already called it as the target's onHit, so there is nothing left to do here)
    if (typeof p.onHit === 'function') return;
    p.hp = Math.max(0, p.hp - hit.damage); p.iframes = PLAYER_IFRAMES;
    events?.emit('player:hurt', hit.damage, Math.round(hit.x), Math.round(hit.y));
  }

  function place(p, x, y) { p.x = p.px = p.fx = p.tx = x; p.y = p.py = p.fy = p.ty = y; p.tn = 0; p.tt = 0; }
  /** tween a part to (x, y) over n ticks (curve 0 smooth, 1 ease-in: a strike) */
  function go(p, x, y, n, curve = 0) { p.fx = p.x; p.fy = p.y; p.tx = x; p.ty = y; p.tn = Math.max(1, n | 0); p.tt = 0; p.curve = curve; }
  function stepTween(p) {
    if (p.tn <= 0) return;
    p.tt++;
    const u = p.tt / p.tn, k = p.curve === 1 ? easeIn(u) : ease(u);
    p.x = p.fx + (p.tx - p.fx) * k; p.y = p.fy + (p.ty - p.fy) * k;
    if (p.tt >= p.tn) { p.x = p.tx; p.y = p.ty; p.tn = 0; }
  }
  function heroX(P) { return P ? P.x + P.w / 2 : A.BELLY.cx; }
  /** where a part rests between attacks: the head looms over the hero's side of the belly, the hands either side of it */
  function homeOf(p, P) {
    const hx = boss.head.tx;
    if (p.kind === 'head') {
      const want = clamp(heroX(P) - HEAD_W / 2 + (heroX(P) < A.BELLY.cx ? 70 : -70), 86, A.W - 86 - HEAD_W);
      return [Math.round(want), boss.phase === 2 ? 118 : 112];
    }
    return p === boss.handL ? [Math.round(clamp(hx - 78, 20, A.W - 20 - HAND_W * 2)), 170] : [Math.round(clamp(hx + HEAD_W + 14, 20 + HAND_W, A.W - 20 - HAND_W)), 176];
  }
  function goHome(p, n, curve = 0) { const [x, y] = homeOf(p, boss.world?.player); go(p, x, y, n, curve); }
  function face(P) {
    const hx = heroX(P);
    boss.head.facing = hx < boss.head.x + HEAD_W / 2 ? -1 : 1;
  }
  function setPose(p, pose) { p.pose = pose; }

  // ---- modes -----------------------------------------------------------------------------------------
  function tickIntro(P) {
    boss.bellyK = 0.4 + 0.6 * ease(boss.st / boss.dur);
    setPose(boss.head, boss.st < boss.dur * 0.6 ? 'rest' : 'gape');
    face(P);
    if (boss.st >= boss.dur) { setPose(boss.head, 'rest'); toIdle(T.gap_f[0]); }
  }

  function toIdle(gap) {
    boss.mode = 'idle'; boss.st = 0; boss.dur = gap; boss.atk = '';
    boss.handL.rim = boss.handR.rim = boss.head.rim = false; boss.bellyWrath = 0;
    for (const p of PARTS()) { if (p.kind === 'hand') setPose(p, 'open'); }
    setPose(boss.head, boss.phase === 2 ? 'starve' : 'rest');
    boss.pull = boss.phase === 2 ? VERB.endless_pull_px_s : 0;
  }

  function tickIdle(P) {
    face(P);
    // drift home every 30 ticks (a slow loom toward the hero)
    if (boss.st % 30 === 1) for (const p of PARTS()) goHome(p, 40);
    if (boss.phase === 2) { boss.pull = VERB.endless_pull_px_s; boss.pullX = boss.head.x + HEAD_W / 2; }
    if (boss.st >= boss.dur && P) startAttack(pick(), P);
  }

  /** the weighted picker: the phase's scripted opening first, then weighted draws, never three in a row */
  function pick() {
    const ph = boss.phase, open = T.opening[ph];
    if (boss.opening < open.length) return open[boss.opening++];
    const pool = T.pool[ph];
    let total = 0;
    for (let i = 0; i < pool.length; i++) total += weightOf(pool[i]);
    let r = boss.rng.float() * total;
    for (let i = 0; i < pool.length; i++) { r -= weightOf(pool[i]); if (r < 0) return pool[i]; }
    return pool[0];
  }
  function weightOf(id) {
    if (id === boss.last1 && id === boss.last2) return 0;
    if (id === 'gorge' && (boss.gorgeCd > 0 || boss.darkT > 0 || nearestLantern(320) < 0)) return 0;
    if (id === 'bell_drop' && boss.bell === 'gone') return 0;
    const w = T.weights[id] ?? 1;
    return id === boss.last1 ? w * 0.5 : w;
  }

  function startAttack(id, P) {
    if (id === 'gorge' && nearestLantern(heroX(P)) < 0) id = 'hand_slam';
    boss.atk = id; boss.atkCount++; boss.last2 = boss.last1; boss.last1 = id;
    stats.attacks[id] = (stats.attacks[id] ?? 0) + 1;
    boss.mode = 'windup'; boss.st = 0; boss.dur = tgTicks(id); boss.aimLocked = false;
    boss.aimX = heroX(P);
    events?.emit('telegraph', IDS.head, SFX[id], boss.dur);
    const hx = heroX(P);
    if (id === 'hand_slam') {
      boss.hand = Math.abs(boss.handL.x + 32 - hx) <= Math.abs(boss.handR.x + 32 - hx) ? boss.handL : boss.handR;
      setPose(boss.hand, 'raise'); boss.hand.rim = true;
      go(boss.hand, clamp(hx - HAND_W / 2, A.X0, A.X1 - HAND_W), A.FLOOR - HAND_H - T.slam.above_px, T.slam.rise_f);
      boss.shadowW = T.slam.shadow_min;
    } else if (id === 'gulp_vortex') {
      // the head sinks to the floor on the side away from the hero; the mouth faces the hero
      boss.sideX = hx < A.BELLY.cx ? A.W - 96 - HEAD_W / 2 : 96 + HEAD_W / 2;
      go(boss.head, boss.sideX - HEAD_W / 2, A.FLOOR - HEAD_H + 8, T.gulp.sink_f);
      setPose(boss.head, 'gape'); boss.head.rim = true;
    } else if (id === 'coin_rain') {
      setPose(boss.head, 'gape'); boss.head.rim = true;
      go(boss.handL, boss.handL.x - 10, 110, 20); go(boss.handR, boss.handR.x + 10, 110, 20);
      setPose(boss.handL, 'raise'); setPose(boss.handR, 'raise');
      planCoins(hx);
    } else if (id === 'bell_drop') {
      boss.hand = boss.handR; setPose(boss.hand, 'grip'); boss.hand.rim = true;
      if (boss.bell !== 'held') { boss.bell = 'held'; }
      go(boss.hand, clamp(hx - HAND_W / 2, A.X0, A.X1 - HAND_W), 40, T.bell.carry_f);
      boss.shadowW = T.slam.shadow_min;
    } else if (id === 'furnace_arc') {
      boss.bellyWrath = 1; setPose(boss.head, 'gape'); boss.head.rim = true;
      go(boss.head, boss.head.x, 86, 24);
      setPose(boss.handL, 'raise'); setPose(boss.handR, 'raise');
      go(boss.handL, A.BELLY.x0 - 20, 150, 24); go(boss.handR, A.BELLY.x1 - 44, 150, 24);
    } else if (id === 'gorge') {
      boss.gorgeAt = nearestLantern(hx);
      const L = A.LANTERNS[boss.gorgeAt];
      const toward = L[0] < A.BELLY.cx ? -1 : 1;
      boss.head.facing = toward;
      go(boss.head, clamp(L[0] - HEAD_W / 2 - toward * 40, 10, A.W - 10 - HEAD_W), L[1] - 38, T.gorge.reach_f);
      setPose(boss.head, 'gape'); boss.head.rim = true;
    } else if (id === 'starving_bites') {
      setPose(boss.head, 'gape'); boss.head.rim = true;
      for (let i = 0; i < NJ; i++) { jaw.live[i] = 1; jaw.t[i] = -1; jaw.start[i] = i * T.bites.gap_f; jaw.lockX[i] = 0; jaw.x[i] = hx; jaw.at[i] = attackId(IDS.jaws, jaw.seq++); }
      boss.dur = tgTicks(id) + (NJ - 1) * T.bites.gap_f;   // the last jaw's own wind-up ends here
    }
  }

  function tickAttack(P) {
    const id = boss.atk, hx = heroX(P);
    const lockAt = Math.round(boss.dur * T.lock_frac);
    if (boss.mode === 'windup') {
      if (!boss.aimLocked && boss.st >= lockAt) boss.aimLocked = true;
      if (!boss.aimLocked) boss.aimX = hx;
      if (id === 'hand_slam') {
        const hd = boss.hand;
        if (!boss.aimLocked && boss.st > T.slam.rise_f) go(hd, clamp(boss.aimX - HAND_W / 2, A.X0, A.X1 - HAND_W), hd.y, 6);
        boss.shadowX = hd.x + HAND_W / 2; boss.shadowW = T.slam.shadow_min + (T.slam.shadow_max - T.slam.shadow_min) * ease(boss.st / boss.dur); boss.shadowK = boss.st / boss.dur;
      } else if (id === 'bell_drop') {
        const hd = boss.hand;
        if (!boss.aimLocked && boss.st > T.bell.carry_f) go(hd, clamp(boss.aimX - HAND_W / 2, A.X0, A.X1 - HAND_W), hd.y, 6);
        boss.bellX = hd.x + HAND_W / 2; boss.bellY = hd.y + HAND_H - 18;
        boss.shadowX = boss.bellX; boss.shadowW = T.slam.shadow_min + (T.slam.shadow_max - T.slam.shadow_min) * ease(boss.st / boss.dur); boss.shadowK = boss.st / boss.dur;
      } else if (id === 'gulp_vortex') {
        boss.head.facing = hx < boss.head.x + HEAD_W / 2 ? -1 : 1;
      } else if (id === 'starving_bites') {
        tickBites(hx);
      } else face(P);
      if (boss.st >= boss.dur) beginActive(P);
      return;
    }
    if (boss.mode === 'active') { tickActive(P, hx); return; }
    // recover
    if (id === 'starving_bites') tickBites(hx);
    if (id === 'hand_slam' && boss.st === T.slam.planted_f) { setPose(boss.hand, 'open'); goHome(boss.hand, T.slam.return_f); }
    if (id === 'bell_drop') {
      if (boss.st === T.bell.lie_f) { go(boss.hand, boss.bellX - HAND_W / 2, A.FLOOR - HAND_H - 6, 12); }
      if (boss.st === T.bell.lie_f + 12) { boss.bell = 'held'; setPose(boss.hand, 'grip'); goHome(boss.hand, T.bell.return_f); }
      if (boss.bell === 'held') { boss.bellX = boss.hand.x + HAND_W / 2; boss.bellY = boss.hand.y + HAND_H - 18; }
    }
    if (boss.st >= boss.dur) { boss.shadowW = 0; toIdle(T.gap_f[boss.phase]); }
  }

  function beginActive(P) {
    const id = boss.atk;
    boss.mode = 'active'; boss.st = 0;
    if (id === 'hand_slam') {
      const hd = boss.hand; setPose(hd, 'slam');
      go(hd, hd.x, A.FLOOR - HAND_H + 2, T.slam.drop_f, 1);
      boss.dur = T.slam.drop_f + 3;
    } else if (id === 'gulp_vortex') {
      boss.head.rim = false; setPose(boss.head, 'gulp');
      boss.pull = VERB.gulp_pull_px_s; boss.dur = VERB.gulp_pull_f;
      mouthAt();
      boss.pullX = boss.mouthX;
    } else if (id === 'coin_rain') {
      boss.head.rim = false; setPose(boss.head, 'rest');
      for (let i = 0; i < NC; i++) { coin.live[i] = 2; coin.x[i] = coin.spot[i]; coin.y[i] = 12; coin.vy[i] = 40; coin.at[i] = attackId(IDS.coins, coin.seq++); }
      boss.dur = NC * T.coins.gap_f + 4;
    } else if (id === 'bell_drop') {
      boss.bell = 'falling'; boss.bellLive = true; boss.bellAt = boss.atkCount;
      setPose(boss.hand, 'open'); boss.dur = T.bell.drop_f + 1;
    } else if (id === 'furnace_arc') {
      const hx = heroX(P), far = hx < A.BELLY.cx ? A.X1 - 20 : A.X0 + 20, near = hx + (hx < A.BELLY.cx ? -40 : 40);
      for (let i = 0; i < NE; i++) {
        ember.live[i] = 0; ember.t[i] = -i * T.arc.gap_f; ember.burn[i] = 0;
        ember.x0[i] = A.BELLY.cx + (i - 3) * 18; ember.y0[i] = 196; ember.x1[i] = clamp(far + (near - far) * (i / (NE - 1)), A.X0 + 6, A.X1 - 6);
        ember.at[i] = attackId(IDS.embers, ember.seq++);
      }
      boss.dur = (NE - 1) * T.arc.gap_f + T.arc.flight_f;
      boss.head.rim = false;
    } else if (id === 'gorge') {
      boss.head.rim = false; setPose(boss.head, 'gulp'); boss.dur = T.gorge.swallow_f;
    } else if (id === 'starving_bites') {
      boss.dur = T.bites.rise_f + T.bites.open_f;
    }
    if (id !== 'starving_bites') events?.emit('sfx', SFX.attack, Math.round(boss.head.x + HEAD_W / 2), Math.round(boss.head.y + HEAD_H));
  }

  function tickActive(P, hx) {
    const id = boss.atk;
    if (id === 'hand_slam') {
      boss.shadowW = T.slam.shadow_max; boss.shadowK = 1;
      if (boss.st === T.slam.drop_f) { events?.emit('shake', 0.55); events?.emit('sfx', 'hit_stone', Math.round(boss.hand.x + 32), A.FLOOR); }
      if (boss.st >= boss.dur) { boss.hand.rim = false; boss.shadowW = 0; toRecover(T.slam.planted_f + T.slam.return_f); }
    } else if (id === 'gulp_vortex') {
      mouthAt(); boss.pullX = boss.mouthX;
      if (boss.st >= boss.dur) { boss.pull = 0; setPose(boss.head, 'rest'); goHome(boss.head, T.gulp.hold_f + 10); toRecover(T.recover_f.gulp_vortex); }
    } else if (id === 'coin_rain') {
      const k = Math.floor(boss.st / T.coins.gap_f);
      if (boss.st % T.coins.gap_f === 0 && k < NC && coin.live[k] === 2) coin.live[k] = 1;
      if (boss.st >= boss.dur) { setPose(boss.handL, 'open'); setPose(boss.handR, 'open'); boss.head.rim = false; goHome(boss.handL, 24); goHome(boss.handR, 24); toRecover(T.recover_f.coin_rain); }
    } else if (id === 'bell_drop') {
      const u = boss.st / T.bell.drop_f;
      boss.bellY = boss.hand.y + HAND_H - 18 + (A.FLOOR - A.BELL.h - (boss.hand.y + HAND_H - 18)) * easeIn(Math.min(1, u));
      if (boss.st >= T.bell.drop_f) {
        boss.bellY = A.FLOOR - A.BELL.h; boss.bell = 'lying'; boss.bellLive = false; boss.hand.rim = false; boss.shadowW = 0;
        for (let i = 0; i < 2; i++) { wave.live[i] = 1; wave.dir[i] = i === 0 ? -1 : 1; wave.x[i] = boss.bellX + wave.dir[i] * (A.BELL.w / 2); wave.at[i] = attackId(IDS.wave, wave.seq++); }
        events?.emit('shake', 0.7); events?.emit('sfx', 'bell', Math.round(boss.bellX), A.FLOOR);
        toRecover(T.bell.lie_f + 12 + T.bell.return_f);
      }
    } else if (id === 'furnace_arc') {
      for (let i = 0; i < NE; i++) {
        ember.t[i]++;
        if (ember.t[i] === 0) { ember.live[i] = 1; events?.emit('sfx', 'burn_apply', Math.round(ember.x0[i]), Math.round(ember.y0[i])); }
      }
      if (boss.st === 6) boss.bellyWrath = 0;    // the wrath glow is the wind-up only; the embers carry it now
      if (boss.st >= boss.dur) { setPose(boss.head, 'rest'); goHome(boss.head, 30); goHome(boss.handL, 30); goHome(boss.handR, 30); toRecover(T.recover_f.furnace_arc + T.arc.burn_f); }
    } else if (id === 'gorge') {
      if (boss.st === Math.round(T.gorge.swallow_f / 2) && boss.gorgeAt >= 0) {
        lanterns[boss.gorgeAt] = 0; boss.darkT = Math.round(VERB.gorge_dark_s * HZ); boss.gorgeCd = T.gorge_cooldown_f;
        events?.emit('sfx', 'paper_burn', A.LANTERNS[boss.gorgeAt][0], A.LANTERNS[boss.gorgeAt][1]);
      }
      if (boss.st >= boss.dur) { setPose(boss.head, 'rest'); goHome(boss.head, 34); toRecover(T.recover_f.gorge); }
    } else if (id === 'starving_bites') {
      tickBites(hx);
      if (boss.st >= boss.dur) { setPose(boss.head, 'starve'); boss.head.rim = false; toRecover(T.bites.sink_f + T.recover_f.starving_bites); }
    }
  }

  function toRecover(n) { boss.mode = 'recover'; boss.st = 0; boss.dur = n; }

  /** the three jaws: each starts its own wind-up (floor bulge, aim) `gap_f` after the last */
  function tickBites(hx) {
    const tg = tgTicks('starving_bites'), lockF = Math.round(tg * T.lock_frac);
    const elapsed = (boss.mode === 'windup' ? boss.st : boss.mode === 'active' ? tgTicks('starving_bites') + (NJ - 1) * T.bites.gap_f + boss.st : tgTicks('starving_bites') + (NJ - 1) * T.bites.gap_f + T.bites.rise_f + T.bites.open_f + boss.st);
    for (let i = 0; i < NJ; i++) {
      if (!jaw.live[i]) continue;
      const t = elapsed - jaw.start[i];
      if (t < 0) continue;
      if (t === 0 && i > 0) events?.emit('telegraph', IDS.jaws, SFX.starving_bites, tg);
      jaw.t[i] = t - tg;                                   // < 0 while its floor bulge shows, >= 0 once it rises
      if (t <= lockF) jaw.x[i] = clamp(hx, A.X0 + 18, A.X1 - 18);
      if (jaw.t[i] === 0) events?.emit('sfx', SFX.attack, Math.round(jaw.x[i]), A.FLOOR);
      if (jaw.t[i] > T.bites.rise_f + T.bites.open_f + T.bites.sink_f) jaw.live[i] = 0;
    }
  }
  /** 0..1 how far jaw i stands out of the floor */
  function jawLift(i) {
    const t = jaw.t[i], B = T.bites;
    if (t < 0) return 0;
    if (t < B.rise_f) return t / B.rise_f;
    if (t < B.rise_f + B.open_f) return 1;
    return Math.max(0, 1 - (t - B.rise_f - B.open_f) / B.sink_f);
  }
  boss.jawLift = jawLift;

  function mouthAt() {
    const hd = boss.head;
    boss.mouthX = hd.facing < 0 ? hd.x + 26 : hd.x + HEAD_W - 26;
    boss.mouthY = hd.y + 70;
  }

  function planCoins(hx) {
    // 4 spots near the hero, 8 spread across the floor; at least min_dx apart (seeded, never list order)
    let n = 0, tries = 0;
    while (n < NC && tries < 400) {
      tries++;
      const near = n < 4;
      const x = near ? clamp(hx + (boss.rng.float() - 0.5) * 120, A.X0 + 8, A.X1 - 8) : A.X0 + 8 + boss.rng.float() * (A.X1 - A.X0 - 16);
      let ok = true;
      for (let k = 0; k < n; k++) if (Math.abs(coin.spot[k] - x) < T.coins.min_dx) { ok = false; break; }
      if (!ok && tries < 300) continue;
      coin.spot[n] = Math.round(x); coin.live[n] = 3; n++;     // 3 = planned (its ceiling shimmers)
    }
  }

  function nearestLantern(x) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < lanterns.length; i++) if (lanterns[i]) { const d = Math.abs(A.LANTERNS[i][0] - x); if (d < bd) { bd = d; best = i; } }
    return best;
  }

  function cancelAttack() {
    boss.atk = ''; boss.pull = 0; boss.shadowW = 0; boss.bellyWrath = 0;
    for (const p of PARTS()) p.rim = false;
    for (let i = 0; i < NC; i++) if (coin.live[i] >= 2) coin.live[i] = 0;
    for (let i = 0; i < NJ; i++) if (jaw.t[i] < 0) jaw.live[i] = 0;
    for (let i = 0; i < NE; i++) if (!ember.live[i]) ember.t[i] = -9999;
    if (boss.bell === 'falling') { boss.bell = 'lying'; boss.bellY = A.FLOOR - A.BELL.h; }
    boss.bellLive = false;
    if (boss.bell === 'held' && boss.phase >= 1) { /* keeps holding */ }
  }

  function startStagger() {
    cancelAttack();
    boss.mode = 'stagger'; boss.st = 0; boss.dur = T.stagger.stagger_f; boss.poise = 0; boss.poiseT = 0; boss.immuneT = T.stagger.stagger_f + T.stagger.immune_f;
    stats.staggers++;
    const hd = boss.head;
    go(hd, clamp(hd.x, 40, A.W - 40 - HEAD_W), A.FLOOR - HEAD_H + 14, 16, 1);
    setPose(hd, 'hurt');
    go(boss.handL, boss.handL.x, A.FLOOR - HAND_H + 10, 18, 1); go(boss.handR, boss.handR.x, A.FLOOR - HAND_H + 10, 18, 1);
    setPose(boss.handL, 'slump'); setPose(boss.handR, 'slump');
    if (boss.bell === 'held') { boss.bell = 'lying'; boss.bellY = A.FLOOR - A.BELL.h; }
    events?.emit('x:boss', 'stagger', IDS.head, boss.dur, 0);
    events?.emit('sfx', SFX.hurt, Math.round(hd.x + HEAD_W / 2), Math.round(hd.y + 50));
    events?.emit('shake', 0.5);
  }
  function tickStagger(P) {
    if (boss.st === boss.dur - 24) { for (const p of PARTS()) goHome(p, 24); setPose(boss.head, boss.phase === 2 ? 'starve' : 'rest'); setPose(boss.handL, 'open'); setPose(boss.handR, 'open'); }
    if (boss.st >= boss.dur) { if (boss.bell === 'lying' && boss.phase >= 1) { boss.bell = 'held'; } toIdle(T.gap_f[boss.phase]); }
    void P;
  }

  function tickSlump(P) {
    // Let Go: she stops to eat; the hands slump to the floor, the head lolls low (x1.5 damage)
    if (boss.st === 1) {
      go(boss.handL, boss.handL.x, A.FLOOR - HAND_H + 12, 14, 1); go(boss.handR, boss.handR.x, A.FLOOR - HAND_H + 12, 14, 1);
      setPose(boss.handL, 'slump'); setPose(boss.handR, 'slump');
      go(boss.head, boss.head.x, A.FLOOR - HEAD_H + 18, 18); setPose(boss.head, 'slump');
    }
    boss.slumpT = boss.dur - boss.st;
    if (boss.st >= boss.dur) { for (const p of PARTS()) goHome(p, 26); toIdle(T.gap_f[2]); }
    void P;
  }

  function startTransition(np) {
    cancelAttack();
    boss.phase = np; stats.phaseAt[np] = boss.tick;
    boss.mode = 'transition'; boss.st = 0; boss.dur = MOTHER_DATA.phase_transition_f; boss.opening = 0; boss.last1 = boss.last2 = '';
    boss.poise = 0; boss.immuneT = 0;
    setPose(boss.head, 'gape');
    for (const p of PARTS()) { if (p.kind === 'hand') setPose(p, 'raise'); }
    go(boss.head, boss.head.x, 70, 30);
    events?.emit('boss:phase', IDS.head, np + 1, boss.hp, boss.maxHp);
    emitHp();
    events?.emit('shake', 0.6);
  }
  function tickTransition(P) {
    const n = boss.dur;
    if (boss.phase === 1) {
      // she tears down the offering bell: the right hand climbs to the chain, grips, and pulls
      if (boss.st === 1) go(boss.handR, A.BELL.x - HAND_W / 2 + 10, A.BELL.y - 30, 34);
      if (boss.st === 40) { boss.bell = 'held'; setPose(boss.handR, 'grip'); events?.emit('sfx', 'bell', A.BELL.x, A.BELL.y); events?.emit('shake', 0.45); }
      if (boss.st > 40 && boss.bell === 'held') { boss.bellX = boss.handR.x + HAND_W / 2; boss.bellY = boss.handR.y + HAND_H - 18; }
      if (boss.st === 46) goHome(boss.handR, 40);
    }
    if (boss.st === n - 30) { goHome(boss.head, 30); goHome(boss.handL, 30); if (boss.phase !== 1) goHome(boss.handR, 30); }
    if (boss.st >= n) toIdle(T.gap_f[boss.phase]);
    void P;
  }

  function startDefeat() {
    cancelAttack();
    boss.mode = 'defeat'; boss.st = 0; boss.dur = T.defeat.end_f; boss.pull = 0; boss.darkT = 0;
    for (let i = 0; i < 2; i++) wave.live[i] = 0;
    for (let i = 0; i < NE; i++) ember.live[i] = 0;
    for (let i = 0; i < NJ; i++) jaw.live[i] = 0;
    setPose(boss.head, 'hurt'); setPose(boss.handL, 'slump'); setPose(boss.handR, 'slump');
    if (boss.bell === 'held') { boss.bell = 'lying'; boss.bellY = A.FLOOR - A.BELL.h; }
    events?.emit('x:boss', 'defeat', IDS.head, Math.round(A.BELLY.cx), 190);
    events?.emit('sfx', SFX.die, Math.round(boss.head.x + HEAD_W / 2), Math.round(boss.head.y + 50));
    events?.emit('shake', 0.8);
    emitHp();
  }
  function tickDefeat() {
    const D = T.defeat, s = boss.st;
    if (s < D.burst_f) { boss.bellyK = 1 + s / D.burst_f; if (s % 12 === 0) events?.emit('shake', 0.35); }
    if (s === D.rooster_f) {
      boss.rooster.live = true; boss.rooster.t = 0; boss.rooster.x = A.BELLY.cx; boss.rooster.y = 190;
      events?.emit('x:boss', 'rooster', IDS.head, A.BELLY.cx, 190); events?.emit('sfx', 'boss_die', A.BELLY.cx, 190);
    }
    if (boss.rooster.live) {
      const r = boss.rooster; r.t++;
      // up and away to the upper right, toward the Ford's Wheel: an arc, wingbeats in the view
      r.x = A.BELLY.cx + r.t * 2.4 + Math.sin(r.t * 0.11) * 6; r.y = 190 - r.t * 1.9 + r.t * r.t * 0.0035;
      if (r.y < -40 || r.x > A.W + 40) r.live = false;
    }
    if (s > D.rooster_f) {
      boss.dissolve = Math.min(1, (s - D.rooster_f) / (D.shrink_f));
      boss.bellyK = Math.max(0.08, 2 * (1 - boss.dissolve));
      if (s === D.rooster_f + 1) { for (const p of PARTS()) go(p, p.x + (A.BELLY.cx - (p.x + p.w / 2)) * 0.3, p.y + 30, D.shrink_f); }
    }
    if (s === D.preta_f) { boss.small.live = true; boss.small.t = 0; boss.small.x = A.BELLY.cx; boss.small.y = A.FLOOR; }
    if (boss.small.live) boss.small.t++;
    if (s === D.grain_f) boss.small.grain = 0;
    if (boss.small.grain >= 0) boss.small.grain++;
    if (s === D.fade_f) { events?.emit('kill', IDS.head, A.BELLY.cx, A.FLOOR - 10); events?.emit('x:boss', 'freed', IDS.head, A.BELLY.cx, A.FLOOR - 10); }
    if (s >= D.end_f) { boss.mode = 'gone'; boss.small.live = false; boss.lightK = 1; boss.ambientK = 1; }
  }

  // ---- projectiles and Joss motes -------------------------------------------------------------------
  function tickProjectiles(map, P) {
    // coins fall; a coin that reaches the floor becomes a Joss mote
    for (let i = 0; i < NC; i++) {
      if (coin.live[i] !== 1) continue;
      coin.vy[i] = Math.min(T.coins.fall_px_s, coin.vy[i] + T.coins.gravity * DT);
      coin.y[i] += coin.vy[i] * DT;
      if (coin.y[i] >= A.FLOOR - 2 || (map && map.solidAt(coin.x[i], coin.y[i] + 2) && coin.y[i] > A.SHELF_Y - 4)) {
        const fy = coin.y[i] >= A.FLOOR - 2 ? A.FLOOR - 2 : coin.y[i];
        coin.live[i] = 0; addMote(coin.x[i], fy);
        events?.emit('sfx', 'coin_ricochet', Math.round(coin.x[i]), Math.round(fy));
      }
    }
    // embers: a ballistic arc from the belly to the floor, then they burn where they land
    const fl = T.arc.flight_f;
    for (let i = 0; i < NE; i++) {
      if (!ember.live[i]) continue;
      if (ember.burn[i] > 0) { if (--ember.burn[i] === 0) ember.live[i] = 0; continue; }
      const t = boss.mode === 'active' && boss.atk === 'furnace_arc' ? ember.t[i] : ++ember.t[i];
      const u = Math.min(1, t / fl);
      ember.x[i] = ember.x0[i] + (ember.x1[i] - ember.x0[i]) * u;
      ember.y[i] = ember.y0[i] + (A.FLOOR - ember.y0[i]) * u - Math.sin(Math.PI * u) * 120;
      if (u >= 1) { ember.burn[i] = T.arc.burn_f; ember.y[i] = A.FLOOR; }
    }
    // ground waves run to the walls
    for (let i = 0; i < 2; i++) {
      if (!wave.live[i]) continue;
      wave.x[i] += wave.dir[i] * T.bell.wave_px_s * DT;
      if (wave.x[i] < A.X0 - 4 || wave.x[i] > A.X1 + 4) wave.live[i] = 0;
    }
    void P;
  }

  function addMote(x, y) {
    for (let k = 0; k < NM; k++) if (!mote.live[k]) { mote.live[k] = 1; mote.x[k] = x; mote.y[k] = y; mote.vy[k] = 0; mote.life[k] = T.coins.mote_life_f; mote.age[k] = 0; return; }
  }

  function tickMotes(map, P, wallet) {
    const gulping = boss.atk === 'gulp_vortex' && boss.mode === 'active';
    for (let k = 0; k < NM; k++) {
      if (!mote.live[k]) continue;
      mote.age[k]++;
      if (--mote.life[k] <= 0) { mote.live[k] = 0; continue; }
      if (gulping) {
        // the vortex drags the motes to her lips faster than the hero; each one swallowed heals her 1%
        const dx = boss.mouthX - mote.x[k];
        mote.x[k] += Math.sign(dx) * Math.min(Math.abs(dx), VERB.gulp_pull_px_s * T.gulp.mote_speed_mult * DT);
        if (Math.abs(dx) <= T.gulp.swallow_px) {
          mote.live[k] = 0; stats.swallowed++;
          const heal = Math.round(boss.maxHp * VERB.gulp_heal_pct / 100);
          boss.hp = Math.min(boss.maxHp, boss.hp + heal); stats.healed += heal; emitHp();
          events?.emit('sfx', 'pickup_joss', Math.round(boss.mouthX), Math.round(boss.mouthY));
          continue;
        }
      }
      if (P && wallet && !P.dead && mote.age[k] > 20 && mote.x[k] >= P.x - 3 && mote.x[k] <= P.x + P.w + 3 && mote.y[k] >= P.y && mote.y[k] <= P.y + P.h + 4) {
        mote.live[k] = 0; wallet.joss = (wallet.joss ?? 0) + T.coins.mote_joss; events?.emit('pickup', 'joss', T.coins.mote_joss);
      }
    }
    void map;
  }

  // ---- light ------------------------------------------------------------------------------------------
  function tickLight() {
    if (boss.darkT > 0) boss.darkT--;
    const ph = boss.phase;
    const want = boss.mode === 'gone' ? 1 : boss.darkT > 0 ? T.gorge.dark_light_k : ph === 2 && boss.mode !== 'defeat' ? T.starving_light_k : 1;
    const wantA = boss.mode === 'gone' ? 1 : boss.darkT > 0 ? T.gorge.dark_ambient_k : ph === 2 && boss.mode !== 'defeat' ? T.starving_ambient_k : 1;
    // the room's lamps gutter down over ~0.5 s and come back over ~1.5 s
    boss.lightK += (want - boss.lightK) * (want < boss.lightK ? 0.08 : 0.03);
    boss.ambientK += (wantA - boss.ambientK) * (wantA < boss.ambientK ? 0.08 : 0.03);
    if (boss.mode === 'gone') boss.bellyK = 0.12;                    // freed: the furnace is banked embers now
    else if (boss.mode !== 'defeat' && boss.mode !== 'intro') {
      const period = T.breath_f * (ph === 0 ? 1 : ph === 1 ? 0.75 : 0.55);
      const b = 0.5 + 0.5 * Math.sin((boss.breath / period) * Math.PI * 2);
      const base = ph === 2 ? 0.35 : boss.darkT > 0 ? 0.25 : 0.85;
      boss.bellyK = base + (ph === 1 ? 0.45 : 0.3) * b;
    }
    boss.eyesK = boss.mode === 'gone' ? 0 : ph === 2 || boss.darkT > 0 ? 1 : boss.head.rim ? 0.9 : 0.45;
  }

  return boss;
}
