// R4 slice gate (INTEGRATOR): the parts work TOGETHER in the real game (index.html, swiftshader, stepped).
// One fight in Lantern Street, measured from outside through __game.info(), then death and rebirth:
//   slice-registry   Node: the hub is the Ford of Lamps, day 2 opens Lantern Street, the run set is one
//                    closed world; control: the R3 registry shape (placeholder hub, no preta rooms) is caught
//   slice-fight      a needle-neck telegraphs >= TELEGRAPH_MIN_TICKS before its bite lands, the bite costs HP
//                    and freezes the sim (hurt hitstop), a mashed combo plays atk1..atk3 on the rig, lands hits
//                    and each hit freezes the sim; a kill drops Joss the purse collects
//                    controls: the same script under god=1 takes no hit; the same ticks without a single
//                    attack press land no hit and show no attack clip
//   slice-death      cheat 'kill' -> the hero stays in the room for the kneel + dissolve (TUNING.combat.deathF)
//                    -> death scene -> hub, deaths + 1, Bo speaks; the death screen names the last enemy that
//                    hurt the hero; control: a flow reroute (room.die -> room) never reaches the death scene
//   slice-determinism the whole fight replays to the same frame hash on a second fresh boot; seed 8 differs
// Run alone: node tools/checks/slice.mjs
import { startServer } from '../serve.mjs';
import { withBrowser } from '../cdp.mjs';
import { parseRoom } from '../../src/engine/world/room.js';
import { validateWorld } from '../../src/engine/world/validate.js';
import { ROOMS, RUN_SET, TEST_SET } from '../../src/game/rooms/index.js';
import { firstRoomId } from '../../src/game/scenes/flow.js';
import { TELEGRAPH_MIN_TICKS } from '../../src/game/enemies/index.js';
import { TUNING } from '../../src/game/player/tuning.js';

let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };

// ---- slice-registry (Node) -----------------------------------------------------------------------------
{
  const problems = (rooms, runSet) => {
    const out = [];
    if (!rooms.hub || rooms.hub.placeholder) out.push('hub is missing or the placeholder');
    else { const h = parseRoom(rooms.hub); if (!h.spawns.shore) out.push('hub has no shore spawn'); if (!h.markers.some((m) => m.type === 'trigger' && m.id === 'gate')) out.push('hub has no gate trigger'); if (!h.doors.some((d) => d.to)) out.push('hub has no door with a target'); if (!rooms.hub.hooks?.bake) out.push('hub has no bake hook'); }
    if (firstRoomId(rooms, null) !== 'lantern_street') out.push(`day 2 opens '${firstRoomId(rooms, null)}'`);
    const missing = runSet.filter((id) => !rooms[id]);
    if (missing.length) out.push(`run set rooms not registered: ${missing.join(', ')}`);
    else { const w = validateWorld(Object.fromEntries(runSet.map((id) => [id, parseRoom(rooms[id])]))); if (w.errors.length) out.push(`run set invalid: ${w.errors[0]}`); if (!runSet.some((id) => (parseRoom(rooms[id]).enemies ?? []).length)) out.push('no run room has enemy markers'); }
    return out;
  };
  const real = problems(ROOMS, RUN_SET);
  const testSet = validateWorld(Object.fromEntries(TEST_SET.map((id) => [id, parseRoom(ROOMS[id])]))).errors;
  const ctl = problems({ test: ROOMS.test, test2: ROOMS.test2, hub: ROOMS.hub_placeholder }, ['test', 'test2']);
  if (real.length || testSet.length) fail('slice-registry', [...real, ...testSet].join('; '));
  else if (!ctl.length) fail('slice-registry', 'CONTROL PASSED: the R3 registry (placeholder hub, test rooms only) was accepted');
  else pass('slice-registry', `hub = Ford of Lamps (shore, gate, descent door, hooks), day 2 = lantern_street, run set ${RUN_SET.join(' -> ')} valid with enemy markers, test set valid; R3-registry control rejected (${ctl.length} problems, e.g. "${ctl[0]}")`);
}

// ---- the fight, in the page ----------------------------------------------------------------------------
// Runs tick by tick inside the page (one round trip) and returns what an observer could measure.
const FIGHT = `(async (attack) => {
  const g = window.__game, out = { windupAt: -1, hurtAt: -1, hpAfterBite: -1, stopAtBite: 0, anims: [], hits: 0, hitFrames: 0, stops: 0, kills: 0, joss: 0, enemyHp0: 0, enemyHpMin: 1e9, errors: 0, waveAlive: -1 };
  const I = () => g.info();
  const play = (i) => i.shell.play;
  g.step(30); g.input.hold('right'); g.step(150); g.input.release('right'); g.step(1);
  let i = I();
  out.enemyHp0 = Math.max(...i.enemies.filter((e) => e.type === 'needle_neck').map((e) => e.hp));
  // 1. wait for the bite: first tick an enemy is in 'windup', first tick the hero's hurt counter moves
  for (let t = 0; t < 240 && out.hurtAt < 0; t++) {
    g.step(1); i = I();
    if (out.windupAt < 0 && i.enemies.some((e) => e.state === 'windup' && e.type === 'needle_neck')) out.windupAt = i.tick;
    if (play(i).combat.stats.hurts > 0 || i.player.state === 'hurt') { out.hurtAt = i.tick; out.hpAfterBite = i.player.hp; out.stopAtBite = play(i).feel.lastStop; }
  }
  out.framesAfterBite = play(i).feel.frames;
  g.step(50);
  // 2. the combo: mash (a press during startup is dropped, so a bot taps every 6 ticks)
  const seen = new Set();
  for (let k = 0; k < 40; k++) {
    if (attack) g.input.tap('attack');
    for (let s = 0; s < 6; s++) { g.step(1); i = I(); seen.add(i.player.anim); for (const e of i.enemies) if (e.type === 'needle_neck') out.enemyHpMin = Math.min(out.enemyHpMin, e.hp); }
  }
  g.step(90); i = I();
  out.anims = [...seen]; out.hits = play(i).combat.stats.hits; out.kills = play(i).combat.stats.kills; out.stops = play(i).feel.stops;
  out.hitFrames = play(i).feel.frames - out.framesAfterBite; out.joss = i.run ? i.run.joss : 0; out.hp = i.player.hp; out.waveAlive = play(i).wave ? play(i).wave.alive : -1;
  out.hash = g.hash('final'); out.tick = i.tick;
  return JSON.stringify(out);
})`;

const Q = 'paused=1&scene=room&room=lantern_street&save=0&mute=1';
const server = await startServer({ quiet: true });
try {
  const boot = async (page, extra) => {
    await page.goto(`${server.url}index.html?${Q}&${extra}`);
    await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
  };
  const fight = async (extra, attack) => withBrowser({ gpu: 'swiftshader' }, async (page) => {
    await boot(page, extra);
    const r = JSON.parse(await page.eval(`${FIGHT}(${attack})`));
    r.pageErrors = page.errors.slice();
    return r;
  });

  const real = await fight('seed=7', true);
  const again = await fight('seed=7', true);
  const other = await fight('seed=8', true);
  const god = await fight('seed=7&god=1', true);
  const idle = await fight('seed=7', false);

  {
    const p = [], tel = real.hurtAt - real.windupAt, atk = ['atk1', 'atk2', 'atk3'].filter((a) => real.anims.includes(a));
    if (real.pageErrors.length) p.push(`page errors: ${real.pageErrors.slice(0, 2).join(' | ')}`);
    if (real.windupAt < 0 || real.hurtAt < 0) p.push(`no bite landed (windup ${real.windupAt}, hurt ${real.hurtAt})`);
    else if (tel < TELEGRAPH_MIN_TICKS) p.push(`telegraph ${tel} ticks < ${TELEGRAPH_MIN_TICKS}`);
    if (!(real.hpAfterBite < TUNING.maxHp)) p.push(`the bite cost no HP (${real.hpAfterBite})`);
    if (real.stopAtBite !== TUNING.hitstop.playerHurt) p.push(`hurt hitstop ${real.stopAtBite}, tuning says ${TUNING.hitstop.playerHurt}`);
    if (atk.length < 3) p.push(`combo clips seen: ${atk.join(' ') || 'none'}`);
    if (real.hits < 3) p.push(`only ${real.hits} hits landed`);
    if (real.hitFrames < real.hits * TUNING.hitstop.light) p.push(`${real.hits} hits froze only ${real.hitFrames} ticks`);
    if (!(real.enemyHpMin < real.enemyHp0)) p.push('no needle-neck lost HP');
    if (real.kills < 1) p.push('nothing died');
    if (real.kills >= 1 && real.joss < 1) p.push('a kill put no Joss in the purse');
    const ctlGod = god.hurtAt >= 0 || god.hp < TUNING.maxHp;
    const ctlIdle = idle.hits > 0 || idle.anims.some((a) => /^atk/.test(a));
    if (p.length) fail('slice-fight', p.join('; '));
    else if (ctlGod) fail('slice-fight', `CONTROL PASSED: under god=1 the hero was still hurt (hurtAt ${god.hurtAt}, hp ${god.hp})`);
    else if (ctlIdle) fail('slice-fight', `CONTROL PASSED: with no attack press ${idle.hits} hits landed / attack clips ${idle.anims.join(' ')}`);
    else pass('slice-fight', `needle-neck telegraph ${tel} ticks (>= ${TELEGRAPH_MIN_TICKS}) then the bite: hp ${TUNING.maxHp} -> ${real.hpAfterBite}, ${real.stopAtBite} f hurt stop; mashed combo showed ${atk.join(' ')}, ${real.hits} hits froze ${real.hitFrames} ticks over ${real.stops - 1} stops, needle-neck hp ${real.enemyHp0} -> ${Math.max(0, real.enemyHpMin)}, ${real.kills} kill(s), purse ${real.joss} Joss; controls: god=1 takes no hit (hp ${god.hp}), no presses -> ${idle.hits} hits and no attack clip (hero hp ${idle.hp})`);
    if (real.hash !== again.hash || real.tick !== again.tick) fail('slice-determinism', `the fight ended on ${real.hash} @${real.tick}, the second boot on ${again.hash} @${again.tick}`);
    else if (other.hash === real.hash) fail('slice-determinism', 'CONTROL PASSED: seed 8 ended on the same frame');
    else pass('slice-determinism', `fight with hitstop, kills and drops replays to ${real.hash} at tick ${real.tick} on a second fresh boot; seed 8 ends on ${other.hash} (differs)`);
  }

  // ---- slice-death ---------------------------------------------------------------------------------------
  await withBrowser({ gpu: 'swiftshader' }, async (page) => {
    const info = () => page.eval('__game.info()');
    const until = async (js, max) => { for (let t = 0; t < max; t += 4) { if (await page.eval(`(() => { const i = __game.info(); return !!(${js}); })()`)) return true; await page.eval('(__game.step(4), true)'); } return false; };
    // control first: with room.die rerouted to room, a kill must NOT reach the death scene
    await boot(page, 'seed=7');
    await page.eval('(__game.step(20), __game.cheat("flow", "room", "die", "room"), __game.cheat("kill"), true)');
    const ctlReached = await until('i.scene === "death"', TUNING.combat.deathF + 80);
    // the real run: get bitten (so the killer is known), then die
    await boot(page, 'seed=7');
    await page.eval('(__game.step(30), __game.input.hold("right"), __game.step(150), __game.input.release("right"), true)');
    const bitten = await until('i.shell.play.combat.stats.hurts > 0', 260);
    await page.eval('(__game.step(60), __game.cheat("kill"), __game.step(1), true)');
    const i0 = await info();
    const stay = Math.max(1, TUNING.combat.deathF - 12);
    await page.eval(`(__game.step(${stay}), true)`);
    const i1 = await info();
    const reached = await until('i.scene === "death"', 120);
    const i2 = await info();
    const hub = await until('i.scene === "hub" && !i.shell.transition', 800);
    const i3 = await info();
    const p = [];
    if (!bitten) p.push('no enemy hurt the hero before the kill');
    if (!i0.shell.play.dead || i0.player.state !== 'dead') p.push(`after cheat kill: dead ${i0.shell.play.dead}, state ${i0.player.state}`);
    if (i1.scene !== 'room' || i1.player.anim !== 'death') p.push(`${stay} ticks after the kill: scene ${i1.scene}, clip ${i1.player?.anim} (the kneel and dissolve must play in the room)`);
    else if (!i1.shell.play.cfx.dissolving) p.push('the dissolve is not running late in the death');
    if (!reached) p.push('the death scene never came');
    else if (!/needle-neck/i.test(JSON.stringify(i2.shell.death ?? {}))) p.push(`the death screen does not name the needle-neck: ${JSON.stringify(i2.shell.death)}`);
    if (!hub) p.push('never reborn in the hub');
    else { if (i3.shell.save.deaths !== 1) p.push(`deaths ${i3.shell.save.deaths}`); if (i3.shell.play?.dialogue?.speaker !== 'Bo') p.push('Bo does not speak at rebirth'); if (i3.room !== 'hub' || i3.run) p.push(`reborn in ${i3.room}, run ${JSON.stringify(i3.run)}`); }
    if (page.errors.length) p.push(`page errors: ${page.errors.slice(0, 2).join(' | ')}`);
    if (p.length) fail('slice-death', p.join('; '));
    else if (ctlReached) fail('slice-death', 'CONTROL PASSED: with room.die rerouted to room the kill still reached the death scene');
    else pass('slice-death', `bitten, then killed: the hero kneels and dissolves in the room for ${TUNING.combat.deathF} ticks (clip 'death', dissolve live at +${stay}), then the death scene names the needle-neck, then the hub: deaths 1, Bo speaks, no run; control: room.die rerouted -> no death scene (caught)`);
  });
} finally { await server.close(); }

if (failed) { console.log(`slice: ${failed} check(s) failed`); process.exit(1); }
console.log('slice: all checks passed');
