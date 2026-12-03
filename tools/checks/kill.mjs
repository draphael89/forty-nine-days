// KILL gate (R10, round-9 oracle change 1; docs/reviews/round-10/KILL.md): a kill is an event, and the coins stop
// punishing it. Node only, on the real stack the game runs (loop + input + controller + combat kit + enemy system +
// feel bridge), measured from outside. Every claim carries a control that MUST fail; a control that passes fails.
//   node tools/checks/kill.mjs
import { createLoop } from '../../src/engine/core/loop.js';
import { createInput } from '../../src/engine/core/input.js';
import { createEvents } from '../../src/engine/core/events.js';
import { Tilemap, TK } from '../../src/engine/phys/tilemap.js';
import { TUNING } from '../../src/game/player/tuning.js';
import { createPlayerController, createPlayerBody } from '../../src/game/player/controller.js';
import { createCombatKit, attachFeel, createTarget } from '../../src/game/combat/index.js';
import { TOUCH_PX } from '../../src/game/combat/joss.js';
import { FALSE_TELL, CRAVING } from '../../src/game/systems/afflictions.js';
import { createCombatFx } from '../../src/game/fx/index.js';
import { createEnemySystem } from '../../src/game/enemies/system.js';
import { createNarakaEnemySystem } from '../../src/game/enemies/naraka/system.js';
import { attachDeva, DEVA_TYPES } from '../../src/game/enemies/deva/index.js';
import { bodyColours, bodyBufs } from '../../src/game/enemies/look.js';

let failed = 0;
const pass = (name, detail) => console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`);
const fail = (name, detail) => { failed++; console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`); };
/** ok = the real claim; control = the negative control's result, which must be false */
const gate = (name, problems, controlPassed, detail, why) => {
  if (controlPassed) fail(name, `NEGATIVE CONTROL PASSED (the check cannot fail): ${why}`);
  else if (problems.length) fail(name, problems.join('; '));
  else pass(name, detail);
};

// ---- the rig ---------------------------------------------------------------------------------------------------------
const FLOOR = 25, FEET = FLOOR * 16;
/** flat ground; `edge`: the floor ends at this x (px) */
function flatMap(edge = Infinity) { const m = new Tilemap(80, 30); for (let x = 0; x < 80; x++) for (let y = FLOOR; y < 30; y++) if (x * 16 < edge) m.set(x, y, TK.SOLID, 1); return m; }
const NO_KILL = Object.freeze({ ...TUNING, combat: Object.freeze({ ...TUNING.combat, kill: undefined }) });

function world(o = {}) {
  const map = o.map ?? flatMap();
  const input = createInput({ target: null }), events = createEvents();
  const controller = createPlayerController(o.tuning ?? TUNING);
  const kit = createCombatKit({ events, controller, seed: 7, critChance: 0 });
  const enemies = createEnemySystem({ events, hits: kit.hits, seed: 7, grace: 0, onDropJoss: (x, y, n, id) => { kit.joss.drop(x, y, n, id); return true; } });
  kit.reset(7);
  enemies.reset(map, { seed: 7, tick: 0 });
  const p = createPlayerBody(o.x ?? 200, FEET, controller.T);
  kit.initPlayer(p);
  const w = { map, input, events, controller, kit, enemies, p, sim: /** @type {any[]} */ ([]), frozen: /** @type {number[]} */ ([]), ev: /** @type {any[]} */ ([]), inject: /** @type {any} */ (null) };
  for (const type of ['hit', 'kill', 'hitstop', 'shake', 'x:swing', 'player:hurt', 'pickup', 'x:false-joss']) events.on(type, (a, b, c, d) => w.ev.push({ type, tick: w.loop.tick, sim: w.sim.length, a, b, c, d }));
  w.loop = createLoop({
    update(dt, tick) {
      input.update();
      kit.update(p, input, map, dt, tick);
      enemies.update(dt, tick, { map, player: p });
      kit.submit(p);
      enemies.submit(kit.hits);
      if (w.inject) w.inject(w);
      kit.resolve(p);
      enemies.afterResolve(kit.hits);
      if (p.iframes > 0) p.iframes--;
      w.sim.push({ tick, x: p.x, y: p.y, hp: p.hp });
    },
    frozen(dt, tick) { input.update(); w.frozen.push(tick); w.feel.frozen(); },
    render() {}, now: () => 0, raf: () => 0, caf: () => {},
  });
  w.feel = attachFeel({ events, loop: w.loop, camera: { shake() {}, kick() {} } });
  w.simTicks = (n) => { const want = w.sim.length + n; let guard = 0; while (w.sim.length < want && guard++ < 20000) w.loop.step(1); };
  w.settle = () => { w.simTicks(4); w.sim.length = 0; w.frozen.length = 0; w.ev.length = 0; };
  /** a needle-neck held still (its AI never runs), hp as given, centre `dx` px ahead of the hero's */
  w.foe = (type = 'needle_neck', dx = 28, hp = null, opts = {}) => { const e = enemies.spawn(type, p.x + 6 + dx, type === 'lantern_moth' ? FEET - 80 : FEET, { facing: -1, ...opts }); e.stHold = 1e9; if (hp !== null) e.hp = hp; return e; };
  w.dummy = (id, dx, hp) => kit.addTarget(createTarget({ id, x: p.x + 6 + dx, y: FEET, hp, joss: null, knockMult: 0 }));
  /** frozen loop ticks straight after the loop tick of event `e` */
  w.stopAfter = (e) => { let n = 0; while (w.frozen.includes(e.tick + 1 + n)) n++; return n; };
  return w;
}

// ---- 1. a killing blow stops for its tier + 3 (cap 10) ---------------------------------------------------------------
{
  const problems = [];
  const blow = (o = {}) => {
    const w = world(o); const e = w.foe('needle_neck', 28, o.hp ?? 5, o.elite ? { elite: true, trait: 'swift' } : {}); if (o.elite) e.hp = 5; w.settle();
    if (o.finisher) { w.p.comboNext = 2; w.p.comboIdle = 0; }
    w.input.script.tap('attack'); w.simTicks(40);
    const hit = w.ev.find((q) => q.type === 'hit');
    return { stop: hit ? w.stopAfter(hit) : -1, events: hit ? w.ev.filter((q) => q.type === 'hitstop' && q.tick === hit.tick).length : 0, killed: w.ev.some((q) => q.type === 'kill') };
  };
  const light = blow(), plain = blow({ hp: 60 }), fin = blow({ finisher: true }), elite = blow({ elite: true });
  if (!light.killed || light.stop !== 6 || light.events !== 1) problems.push(`light kill: killed ${light.killed}, ${light.stop} frozen in ${light.events} event(s) (want 6 in 1)`);
  if (plain.killed || plain.stop !== TUNING.hitstop.light) problems.push(`CONTROL RUN, a light hit that does not kill: killed ${plain.killed}, ${plain.stop} frozen (want ${TUNING.hitstop.light})`);
  if (!fin.killed || fin.stop !== 10) problems.push(`finisher kill: ${fin.stop} frozen (want 10)`);
  if (!elite.killed || elite.stop !== TUNING.hitstop.critParryEliteKill) problems.push(`elite kill: ${elite.stop} frozen (want ${TUNING.hitstop.critParryEliteKill})`);
  const old = blow({ tuning: NO_KILL });
  gate('kill-stop', problems, old.stop === 6, `frozen ticks: light kill ${light.stop} (a light hit that does not kill ${plain.stop}), finisher kill ${fin.stop}, elite kill ${elite.stop}; with the kill tier tuned out a light kill froze ${old.stop}`, 'without the kill tier a light kill still froze 6');
}

// ---- 2. deaths close together are one event --------------------------------------------------------------------------
{
  const problems = [];
  /** n bodies killed by ONE swing */
  const swing = (n, o = {}) => {
    const w = world(o); for (let k = 0; k < n; k++) w.dummy(100 + k, 22 + k * 3, 5); w.settle();
    w.input.script.tap('attack'); w.simTicks(40);
    const kills = w.ev.filter((q) => q.type === 'kill'), first = kills[0];
    const stops = w.ev.filter((q) => q.type === 'hitstop');
    return { kills: kills.length, together: kills.every((q) => q.tick === first?.tick), stop: first ? w.stopAfter(first) : -1, stops: stops.map((q) => q.a), trauma: w.ev.filter((q) => q.type === 'shake').map((q) => q.a) };
  };
  const want = { 2: 10, 3: 12, 4: 14, 5: 14 };
  const got = {};
  for (const [n, stop] of Object.entries(want)) {
    const r = swing(Number(n)); got[n] = r.stop;
    if (r.kills !== Number(n) || !r.together || r.stop !== stop || r.stops.length !== 1 || r.trauma[0] !== TUNING.combat.kill.groupTrauma) problems.push(`${n} deaths on one tick: ${r.kills} kills, stops ${r.stops} (${r.stop} frozen), trauma ${r.trauma} (want one stop of ${stop}, trauma 0.7)`);
  }
  /** deaths nobody swung for (a chain of procs), on chosen SIM ticks: the same 'kill' event the systems raise */
  const spread = (at, o = {}) => {
    const w = world(o); w.settle(); const left = new Set(at);
    w.inject = () => { if (left.delete(w.sim.length)) w.events.emit('kill', 900, 240, 380, 1); };
    w.simTicks(Math.max(...at) + 30);
    return { stops: w.ev.filter((q) => q.type === 'hitstop').map((q) => q.a), frozen: w.frozen.length, trauma: w.ev.filter((q) => q.type === 'shake').map((q) => q.a) };
  };
  const three = spread([5, 7, 9]), chain = spread([5, 6, 7, 8, 9, 10, 11]), apart = spread([5, 13, 21]);
  if (three.frozen !== 12 || JSON.stringify(three.stops) !== '[3,7,2]') problems.push(`3 deaths 2 ticks apart: stops ${three.stops}, ${three.frozen} frozen (want 3 + 7 + 2 = 12)`);
  if (chain.frozen !== TUNING.combat.kill.groupCapF) problems.push(`7 deaths inside the window: ${chain.frozen} frozen (stops ${chain.stops}), want the cap ${TUNING.combat.kill.groupCapF}`);
  if (apart.frozen !== 9 || apart.trauma.length !== 0) problems.push(`3 deaths 8 ticks apart: ${apart.frozen} frozen, trauma ${apart.trauma} (want three separate 3s and no group trauma)`);
  const old = swing(3, { tuning: NO_KILL });
  gate('kill-group', problems, old.stop === 12, `one swing killing 2 / 3 / 4 / 5 froze ${Object.values(got)} with one stop each and trauma 0.7; deaths on separate ticks inside 6 are paid in instalments (${three.stops} = ${three.frozen}; seven of them ${chain.frozen}); 8 ticks apart they stay separate (${apart.stops}); without the rule 3 kills froze ${old.stop}`, 'without the group rule a triple kill still froze 12');
}

// ---- 3. the body is thrown clear ------------------------------------------------------------------------------------
{
  const problems = [];
  const follow = (w, e, ticks = 40) => {
    const x0 = e.cx, f0 = e.feetY; let far = 0, hop = 0, low = 0;
    for (let k = 0; k < ticks; k++) { w.simTicks(1); far = Math.abs(e.cx - x0) > Math.abs(far) ? e.cx - x0 : far; hop = Math.max(hop, f0 - e.feetY); low = Math.max(low, e.feetY - f0); }
    return { far: Math.round(far), hop: Math.round(hop), end: Math.round(e.feetY - f0), low: Math.round(low) };
  };
  // a real swing on a needle-neck: thrown away from the hero, up about 10 px, lands
  const w = world(); const e = w.foe('needle_neck', 28, 5); w.settle(); const x0 = e.cx, f0 = e.feetY;
  w.input.script.tap('attack'); let guard = 0; while (!e.dying && guard++ < 40) w.simTicks(1);
  const sw = follow(w, e); sw.far = Math.round(e.cx - x0); sw.hop = Math.max(sw.hop, Math.round(f0 - e.feetY));
  if (!(sw.far >= 35 && sw.far <= 46)) problems.push(`swung needle-neck thrown ${sw.far} px (want 35..45 away from the hero)`);
  if (!(sw.hop >= 7 && sw.hop <= 12) || sw.end !== 0) problems.push(`hop ${sw.hop} px, ends ${sw.end} px off the floor (want about 10 and 0)`);
  const die = (type, o = {}) => { const w2 = world(o); const b = w2.foe(type, 60, null); if (o.air) { b.body.y -= 60; b.grounded = false; b.juggle = 1; b.vy = 0; } w2.simTicks(2); if (o.air) { b.juggle = 1; b.grounded = false; } b.die(w2.enemies.world, o.from ?? -1); if (o.noGuard) b.thrown = false; const vy = b.vy; return { ...follow(w2, b), vy }; };
  const broker = die('bone_broker'), moth = die('lantern_moth'), air = die('needle_neck', { air: true });
  if (!(broker.far >= 14 && broker.far <= 20) || broker.hop !== 0) problems.push(`heavy (Bone Broker): thrown ${broker.far} px, hop ${broker.hop} (want about 17, 0)`);
  if (!(moth.far >= 35 && moth.far <= 46)) problems.push(`flyer (Lantern Moth): thrown ${moth.far} px (want about 40, then it falls)`);
  if (!(air.far >= 35 && air.far <= 46) || air.vy < 0) problems.push(`a body killed in the air: thrown ${air.far} px, vy at death ${air.vy} (want about 40 and no hop)`);
  // ledge: the floor ends 20 px past the body; thrown that way it stays on it, the other way it flies the whole distance
  const edge = (from, noGuard = false) => { const w3 = world({ map: flatMap(320) }); const b = w3.enemies.spawn('needle_neck', 296, FEET, { facing: -1 }); b.stHold = 1e9; w3.simTicks(2); b.die(w3.enemies.world, from); if (noGuard) b.thrown = false; return follow(w3, b); };
  const held = edge(-1), free = edge(1), fell = edge(-1, true);
  if (held.low !== 0 || held.end !== 0) problems.push(`thrown at a ledge: ${held.far} px, ends ${held.end} px from the floor (want it kept on)`);
  if (!(free.far <= -35)) problems.push(`thrown away from the ledge: ${free.far} px`);
  if (!(fell.low > 16)) problems.push(`without the throw's ledge guard the body should have gone over (it dropped ${fell.low} px)`);
  const ctl = die('needle_neck', { from: 0 });
  gate('death-throw', problems, Math.abs(ctl.far) >= 35, `a swung needle-neck: ${sw.far} px away, ${sw.hop} px hop, lands; heavy ${broker.far} px no hop; moth ${moth.far} px; airborne ${air.far} px no hop; stays on a ledge (without the guard it dropped ${fell.low} px); a death nobody struck moved ${ctl.far} px`, 'a death with no blow behind it was thrown anyway');
}

// ---- 4. the swing after a kill does not walk onto the body -----------------------------------------------------------
{
  const problems = [];
  /** mash the string on a dummy; px the hero moves in the 10 sim ticks from each swing's first active tick */
  const steps = (hp, o = {}) => {
    const w = world(o); w.dummy(100, 24, hp); w.settle();
    if (o.held) w.input.script.hold('right');
    for (let k = 0; k < 90; k++) { if (k % 5 === 0) w.input.script.tap('attack'); w.simTicks(1); }
    return w.ev.filter((q) => q.type === 'x:swing').slice(0, 3).map((q) => (w.sim[Math.min(w.sim.length - 1, q.sim + 9)].x - w.sim[Math.max(0, q.sim - 1)].x));
  };
  const killed = steps(5), alive = steps(100000), killedHeld = steps(5, { held: true }), aliveHeld = steps(100000, { held: true });
  if (!(killed[1] <= 1)) problems.push(`the swing after a kill moved ${killed[1]} px`);
  if (!(killed[2] >= 6)) problems.push(`the swing after that should step again, moved ${killed[2]} px`);
  if (!(alive[1] >= 6)) problems.push(`CONTROL RUN, nothing died: swing 2 moved ${alive[1]} px (want its step)`);
  if (!(killedHeld[1] <= 1) || !(aliveHeld[1] >= 12)) problems.push(`holding toward: after a kill ${killedHeld[1]} px, nothing dead ${aliveHeld[1]} px`);
  const old = steps(5, { tuning: NO_KILL });
  gate('no-step-after-kill', problems, old[1] <= 1, `swings 1/2/3 move ${killed} px when swing 1 kills and ${alive} px when nothing does (holding toward: swing 2 ${killedHeld[1]} vs ${aliveHeld[1]}); with the rule tuned out swing 2 stepped ${old[1]} px`, 'without the rule the swing after a kill still stood still');
}

// ---- 5. false Joss never homes; it burns only when walked onto -------------------------------------------------------
{
  const problems = [];
  /** drop `n` motes `dx` px from the hero's centre */
  const drop = (isFalse, dx, n = 1, h = 6) => { const w = world(); w.kit.joss.isFalse = () => isFalse; w.settle(); w.kit.joss.drop(w.p.x + 6 + dx, FEET - h, n, 4001); return w; };
  const motes = (w) => Array.from({ length: w.kit.joss.count }, (_, i) => w.kit.joss.at(i));
  // twenty beside a hero who stands still
  const f = drop(true, 40, 20); const hp0 = f.p.hp; f.simTicks(150); const at150 = motes(f).map((m) => m.x); f.simTicks(300); const after = motes(f);
  const moved = after.filter((m, i) => Math.abs(m.x - at150[i]) > 0.01).length;
  if (f.kit.joss.count !== 20 || f.p.hp !== hp0 || moved) problems.push(`20 false motes beside a standing hero: ${f.kit.joss.count} left, hp ${hp0} -> ${f.p.hp}, ${moved} moved after settling`);
  // control that must still work: the same twenty, true, fly in and pay (one that popped out past the 56 px magnet stays)
  const t = drop(false, 40, 20); const j0 = t.p.joss; t.simTicks(450);
  const paid = t.p.joss - j0, near = motes(t).filter((m) => Math.hypot(m.x - (t.p.x + 6), m.y - (t.p.y + 14)) < 56).length;
  if (paid < 12 || paid + t.kit.joss.count !== 20 || near) problems.push(`CONTROL RUN, 20 TRUE motes: paid ${paid}, ${t.kit.joss.count} left, ${near} of them inside the magnet (want them to home and pay)`);
  // walked onto: one burn of 6, no pay
  const walk = drop(true, -60, 1, 2); walk.simTicks(120);
  const quiet = walk.p.hp === walk.sim[0].hp, j1 = walk.p.joss; walk.input.script.hold('left'); walk.simTicks(60); walk.input.script.release('left');
  const burned = walk.sim[0].hp - walk.p.hp;
  if (!quiet || burned !== CRAVING.false_joss_damage || walk.p.joss !== j1 || walk.kit.joss.count !== 0) problems.push(`walked onto a false mote: quiet before ${quiet}, burned ${burned} (want ${CRAVING.false_joss_damage}), paid ${walk.p.joss - j1}, ${walk.kit.joss.count} left`);
  // one that settles UNDER the standing hero stays cold; it burns once he has stepped off and comes back
  let under = null;
  for (let id = 0; id < 200 && !under; id++) { const w = world(); w.kit.joss.isFalse = () => true; w.settle(); w.kit.joss.drop(w.p.x + 6, FEET - 1, 1, id); w.simTicks(150); const m = w.kit.joss.at(0); if (w.kit.joss.count === 1 && m.rest && Math.abs(m.x - (w.p.x + 6)) < TOUCH_PX - 2) under = w; }
  if (!under) problems.push('no drop id settled under the hero (rig)');
  else {
    const h0 = under.p.hp, x0 = under.p.x; under.simTicks(300); const cold = under.p.hp === h0 && !under.kit.joss.at(0).armed;
    under.input.script.hold('right'); under.simTicks(30); under.input.script.release('right'); under.simTicks(20);
    const away = under.p.hp === h0 && under.kit.joss.at(0)?.armed === 1;
    under.input.script.hold('left'); let g = 0; while (under.p.hp === h0 && g++ < 90 && under.p.x > x0 - 20) under.simTicks(1); under.input.script.release('left');
    if (!cold || !away || h0 - under.p.hp !== CRAVING.false_joss_damage) problems.push(`settled under the hero: cold ${cold}, armed after he left ${away}, burned on return ${h0 - under.p.hp}`);
  }
  // the negative control: a TRUE mote dropped by the standing hero must not pass the false mote's claim
  const ctl = drop(false, 40, 20); ctl.simTicks(450);
  gate('false-joss-stays', problems, ctl.kit.joss.count === 20, `20 false motes beside a standing hero stayed put for 450 ticks and cost 0 HP; 20 true ones homed, ${paid} paid; walked onto it burns ${burned}; one that settles under him is cold until he steps off`, 'true motes also stayed');
}

// ---- 6. the false tell: 3 x 3 vermilion 12 of every 24, and a rising smoke pixel --------------------------------------
{
  const problems = [];
  const look = (isFalse) => {
    const w = world(); w.kit.joss.isFalse = () => isFalse; w.settle(); w.kit.joss.drop(w.p.x + 200, FEET - 2, 1, 5); w.simTicks(120);
    let big = 0, smoke = 0; const ys = new Set();
    for (let tick = 0; tick < 48; tick++) {
      const rects = []; w.kit.joss.draw({ rect: (x, y, rw, rh) => rects.push({ x, y, w: rw, h: rh }) }, tick);
      const Y = Math.round(w.kit.joss.at(0).y);
      if (rects.some((r) => r.w === 3 && r.h === 3)) big++;
      for (const r of rects) if (r.w === 1 && r.h === 1 && r.y <= Y - 4) { smoke++; ys.add(r.y - Y); }
    }
    return { big, smoke, rises: ys.size };
  };
  const f = look(true), t = look(false);
  if (FALSE_TELL.onF !== 12 || FALSE_TELL.everyF !== 24) problems.push(`the locked tell reads ${FALSE_TELL.onF} of ${FALSE_TELL.everyF}`);
  if (f.big !== 24 || f.smoke !== 48 || f.rises < 5) problems.push(`false mote over 48 ticks: 3x3 on ${f.big} (want 24), smoke pixel on ${f.smoke} at ${f.rises} heights`);
  // a true mote's twinkle puts single pixels beside it, never 3 x 3 and never 4 px or more above it
  gate('false-joss-tell', problems, t.big > 0 || t.smoke > 0, `a resting false mote shows 3 x 3 vermilion on ${f.big} of 48 ticks and its smoke pixel climbs through ${f.rises} heights; a true one shows neither`, 'a true mote showed the tell');
}

// ---- 7. the kill burst: the body's own colours along the blow, one pearl light ----------------------------------------
{
  const problems = [];
  const run = (look, from = 1, kills = 1) => { const events = createEvents(), fx = createCombatFx({ events, seed: 3 }); fx.setKillLook(look); fx.enter({ seed: 3 }); for (let k = 0; k < kills; k++) events.emit('kill', 5 + k, 100, 200, from); return { fx, parts: fx.parts(), info: fx.info() }; };
  const two = (id, out) => { out[0] = 0x112233; out[1] = 0x445566; return 2; };
  const right = run(two, 1), left = run(two, -1), many = run(two, 1, 100);
  if (right.parts.length < 6 || right.parts.length > 10 || !right.parts.every((q) => q.colour === 0x112233 || q.colour === 0x445566)) problems.push(`${right.parts.length} chips, colours ${[...new Set(right.parts.map((q) => q.colour.toString(16)))]}`);
  if (!right.parts.every((q) => q.vx < 0) || !left.parts.every((q) => q.vx > 0)) problems.push('chips do not fly along the blow');
  if (right.info.freedLights !== 1) problems.push(`freed lights ${right.info.freedLights}`);
  if (many.parts.length > 320 || many.info.freedLights > 4) problems.push(`100 kills: ${many.parts.length} particles, ${many.info.freedLights} lights (caps 320 / 4)`);
  // every enemy type in the three realms sheds colours of its OWN current frame
  const events = createEvents(), sets = {};
  const sample = (sys, types) => {
    sys.reset(flatMap(), { seed: 3, tick: 0 });
    for (const type of types) {
      const e = sys.spawn(type, 600, type === 'lantern_moth' ? 300 : FEET); sys.update(1 / 60, 1, { map: flatMap(), player: null });
      const out = new Int32Array(8), n = bodyColours(e, 1, out), own = new Set();
      for (const b of bodyBufs(e, 1)) for (let i = 0; i < b.w * b.h; i++) if (b.color[i * 4 + 3]) own.add((b.color[i * 4] << 16) | (b.color[i * 4 + 1] << 8) | b.color[i * 4 + 2]);
      sets[type] = [...out.slice(0, n)];
      if (n !== 8 || !sets[type].every((c) => own.has(c))) problems.push(`${type}: ${n} samples, ${sets[type].filter((c) => !own.has(c)).length} not in its frame`);
    }
  };
  sample(createEnemySystem({ events, seed: 3 }), ['needle_neck', 'lantern_moth', 'bone_broker']);
  sample(createNarakaEnemySystem({ events, seed: 3 }), ['ox_skull_warden', 'linewright', 'lotus_penitent']);
  const deva = createEnemySystem({ events, seed: 3 }); attachDeva(deva); sample(deva, [...DEVA_TYPES]);
  const distinct = new Set(Object.values(sets).map((s) => s.join())).size;
  if (Object.keys(sets).length !== 9 || distinct !== 9) problems.push(`${Object.keys(sets).length} types, ${distinct} distinct colour sets`);
  const ctl = run(() => 0, 1);
  gate('kill-burst', problems, ctl.parts.length > 0 || ctl.info.freedLights > 0, `${right.parts.length} chips in the sampled colours along the blow + 1 freed light; 100 kills stay under the caps (${many.parts.length} particles, ${many.info.freedLights} lights); all 9 enemy types give 8 colours of their own current frame, ${distinct} different sets; a body the sampler does not know gets nothing`, 'a body with no colours still burst');
}

console.log(failed ? `\nkill: ${failed} check(s) FAILED` : '\nkill: all checks passed');
process.exit(failed ? 1 : 0);
