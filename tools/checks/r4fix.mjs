// Round-4 fixer gates (ENGINE-SHELL): every fix that changed behaviour has a gate here, each with a control that
// shows the gate can tell the two cases apart. Real game (index.html), swiftshader, stepped. Run alone:
//   node tools/checks/r4fix.mjs
//
//   fade-death      a lethal hit while a door fades out keeps its death (the transition is called off, deaths + 1,
//                   the death scene follows); control: the same walk without the hit arrives next door, alive
//   day-counter     the back door and the three-room loop never count a day twice (day <= 4 in the slice);
//                   control: the first door into a new room DOES turn the day (2 -> 3)
//   door-entry      a side-door arrival stands >= 40 px inside the room on its floor; control: x=4 still spawns at 4
//   door-lock       a room's exits are shut while its waves live, with a line saying so, and open when they fall;
//                   control: god mode (the harness's flow walks) still walks through
//   title-first-tick a confirm on the title's first tick starts the journey; control: a "back" press does not
//   pause-scope     Esc does not pause the title; the dive's pause menu has no 'Give up this life'; control: a room's has it
//   die-saves       the death is in the save two ticks after hp 0 (not 88 ticks later)
//   hero-ink        the hero's dark pixels sit >= 20 luma under the 4 px ring round it and carry the hero_ink-3 rim;
//                   control: ?herohi=0&herorimk=0 (the R4 look) is lighter and has no rim
//   water-far       the hub court's water holds the moon (brighter under it) and two spoke-shadow bands;
//                   controls: ?waterfar=0 and ?watershadowk=0
//   cyan-guard      no reserved soul-cyan pixel outside the hero in the test room; control: ?cyanguard=0 has some
//   light-cookie    Node: the slat cookie reaches the UBO after the header (R3 offsets unchanged); control: no slats = zeros
//   light-rig       Node: every rig tweak matches a light its room bakes; control: a tweak aimed at nothing matches none
//   hit-voice       Node: light / heavy / finisher / plunge hits ask for four different voices, all of them recipes
import { startServer } from '../serve.mjs';
import { withBrowser } from '../cdp.mjs';
import { decodePng } from '../png.mjs';
import { createLightSet, UBO_FLOATS, MAX_LIGHTS } from '../../src/engine/render/lights.js';
import { LIGHT_RIGS, applyRig, rigFor } from '../../src/game/scenes/light_rig.js';
import { hitVoice } from '../../src/engine/audio/audio.js';
import { sfxParams } from '../../src/engine/audio/synth.js';
import { parseRoom } from '../../src/engine/world/room.js';
import { bakeRoom } from '../../src/engine/world/bake.js';
import { ROOMS } from '../../src/game/rooms/index.js';

let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };
const check = (n, problems, d) => (problems.length ? fail(n, problems.join('; ')) : pass(n, d));

// ---- Node gates ----------------------------------------------------------------------------------------------
{
  const mk = (slats) => { const s = createLightSet(); s.add(100, 100, 20, 80, 1, 1, 1, false, 0, 0, -2, -2, ...(slats ? [-14, 0.3, 0.6, 10] : [])); s.select(0, 0, 642, 362, 32); const u = new Float32Array(UBO_FLOATS); s.pack(u, 0, 0); return u; };
  const a = mk(true), b = mk(false), f = MAX_LIGHTS * 12 + 4, p = [];
  if (a[MAX_LIGHTS * 12] !== 1) p.push('header count moved');
  if (a[0] !== 100.5 || a[3] !== 80) p.push('lpos moved');
  if (a[f] !== -14 || Math.abs(a[f + 1] - 0.3) > 1e-6 || Math.abs(a[f + 2] - 0.6) > 1e-6 || a[f + 3] !== 10) p.push(`lfx wrong: ${[...a.slice(f, f + 4)]}`);
  if (b[f] !== 0 || b[f + 2] !== 0) p.push('control: a light without slats carries a cookie');
  check('light-cookie', p, `slat cookie packed at float ${f} (after the header at ${MAX_LIGHTS * 12}); control without slats is zero`);
}
{
  const p = []; const seen = [];
  for (const [id, rig] of Object.entries(LIGHT_RIGS)) {
    if (!ROOMS[id]) { p.push(`rig '${id}' has no room`); continue; }
    if (rigFor(`preta/${id}`) !== rig) p.push(`rigFor does not strip the realm for '${id}'`);
    const room = parseRoom(ROOMS[id]);
    for (const t of rig.tweak ?? []) {
      const baked = bakeRoom(room, 7), r = applyRig(baked, { tweak: [t] });
      if (!r.tweaked) p.push(`${id}: tweak ${JSON.stringify({ kind: t.kind, near: t.near })} matches no baked light`);
      seen.push(`${id}:${t.kind}x${r.tweaked}`);
    }
    const baked = bakeRoom(room, 7), n0 = baked.lights.length, r = applyRig(baked, rig);
    if (baked.lights.length !== n0 + (rig.add ?? []).length || r.added !== (rig.add ?? []).length) p.push(`${id}: added lights missing`);
    if (baked.lights.length > 0 && baked.lights.some((L) => !Number.isFinite(L.x + L.y + L.radius + L.intensity))) p.push(`${id}: a rigged light is not finite`);
  }
  const ctl = applyRig(bakeRoom(parseRoom(ROOMS.hub), 7), { tweak: [{ kind: 'bounce', near: [2, 2], mul: 2 }] });
  if (ctl.tweaked !== 0) p.push('control: a tweak aimed at tile 2,2 matched a light');
  check('light-rig', p, `tweaks match baked lights (${seen.join(' ')}); control tweak at tile 2,2 matches none`);
}
{
  const v = [hitVoice(0), hitVoice(4), hitVoice(2), hitVoice(16), hitVoice(2 | 4), hitVoice(16 | 4)], p = [];
  if (new Set(v.slice(0, 4)).size !== 4) p.push(`voices not distinct: ${v.slice(0, 4)}`);
  if (v[4] !== 'hit_finisher' || v[5] !== 'hit_plunge') p.push(`priority wrong: ${v[4]}, ${v[5]}`);
  const rng = { float: () => 0.5 };
  for (const n of [...new Set(v), 'ember_spend']) { try { const s = sfxParams(n, rng); if (!s || !s.layers || !s.layers.length) p.push(`'${n}' has no layers`); } catch (e) { p.push(`'${n}': ${e.message}`); } }
  if (v.includes('slash_heavy')) p.push('control: a hit still asks for the swing voice');
  check('hit-voice', p, `light/heavy/finisher/plunge -> ${v.slice(0, 4).join(', ')}; all are synth recipes; none is a swing voice`);
}

// ---- browser gates -------------------------------------------------------------------------------------------
const server = await startServer({ quiet: true });
try {
  await withBrowser({ gpu: 'swiftshader', width: 1280, height: 720 }, async (page) => {
    const boot = async (q) => { await page.goto(`${server.url}index.html?paused=1&save=0&mute=1&seed=7&${q}`); await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000); };
    const ev = (js) => page.eval(js);
    const info = async () => JSON.parse(await ev('JSON.stringify(__game.info())'));
    const step = (n) => ev(`(__game.step(${n}), true)`);
    const walk = async (dir, n) => { await ev(`__game.input.hold('${dir}')`); await step(n); await ev(`__game.input.release('${dir}')`); };
    const grab = async (v = 'final') => decodePng(Buffer.from(String(await ev(`__game.capture("${v}")`)).split(',')[1], 'base64'));
    const lum = (I, i) => 0.299 * I.rgba[i] + 0.587 * I.rgba[i + 1] + 0.114 * I.rgba[i + 2];

    // fade-death
    {
      const run = async (hit) => {
        await boot('scene=room&room=lantern_street');
        await ev("__game.cheat('god')"); await ev("__game.cheat('warp')"); await walk('right', 12);
        const a = await info();
        if (hit) { await ev("__game.cheat('god', false)"); await ev("__game.cheat('hurt', 999)"); }
        await step(1); const b = await info(); await step(60); const c = await info(); await step(160); const d = await info();
        return { fading: a.shell.transition?.phase, leaving: a.shell.play?.leaving, b, c, d };
      };
      const r = await run(true), ctl = await run(false), p = [];
      if (r.fading !== 'out' || !r.leaving) p.push(`the walk did not start a door fade (phase ${r.fading}, leaving ${r.leaving})`);
      if (r.b.shell.transition) p.push('the fade kept running over a dead body');
      if (!r.b.shell.play?.dead || r.b.shell.save.deaths !== 1) p.push(`death not counted on the hit tick (dead ${r.b.shell.play?.dead}, deaths ${r.b.shell.save.deaths})`);
      if (r.c.room !== 'lantern_street' || r.c.scene !== 'room') p.push(`the dead body left the room (${r.c.scene}/${r.c.room})`);
      if (r.d.scene !== 'death' && r.d.scene !== 'hub') p.push(`no death scene after the kneel (scene ${r.d.scene})`);
      if (r.d.shell.save.deaths !== 1) p.push(`deaths ${r.d.shell.save.deaths} after the death scene`);
      if (!(ctl.c.room === 'ash_stair' && ctl.c.player.hp > 0 && ctl.c.shell.save.deaths === 0)) p.push(`control: without the hit the walk should arrive in ash_stair alive (got ${ctl.c.room}, hp ${ctl.c.player?.hp}, deaths ${ctl.c.shell.save.deaths})`);
      check('fade-death', p, `hit during the fade: dead in lantern_street on that tick, deaths 1, then scene '${r.d.scene}'; control without the hit arrives in ${ctl.c.room} at hp ${ctl.c.player.hp}, deaths 0`);
    }
    // day-counter + door-entry
    {
      await boot('scene=room&room=lantern_street&god=1');
      const days = [], xs = [];
      for (let k = 0; k < 7; k++) {
        await ev("__game.cheat('warp', 'exit')"); await walk('right', 20); await step(34);
        const i = await info(); days.push(`${i.room}:${i.run.day}`); xs.push({ room: i.room, x: i.player.x, grounded: i.player.grounded, w: 0 });
      }
      await boot('scene=room&room=lantern_street&god=1');
      const back = [];
      for (let k = 0; k < 6; k++) { await ev("__game.cheat('warp', 'west')"); await walk('left', 20); await step(34); const i = await info(); back.push(i.run.day); }
      const p = [];
      if (days[0] !== 'ash_stair:3') p.push(`control: the first door should turn day 2 into 3 (got ${days[0]})`);
      const maxDay = Math.max(...days.map((d) => Number(d.split(':')[1])), ...back);
      if (maxDay > 4) p.push(`the loop counted days it had already counted: ${days.join(' ')} / back ${back.join(' ')}`);
      check('day-counter', p, `forward loop ${days.join(' ')}; back door x6 days ${back.join(' ')}; never above 4 with three rooms`);
      const q = [];
      const ash = xs.find((e) => e.room === 'ash_stair');
      if (!ash || ash.x < 40) q.push(`ash_stair arrival at x ${ash?.x}`);
      for (const e of xs) if (!e.grounded) q.push(`${e.room}: arrival not on the floor`);
      await boot('scene=room&room=ash_stair&god=1&x=10'); const ctl = await info();
      if (ctl.player.x > 12) q.push(`control: x=10 should still spawn at the edge (got ${ctl.player.x})`);
      check('door-entry', q, `door arrivals: ${xs.slice(0, 3).map((e) => `${e.room} x ${e.x}`).join(', ')} (all grounded); control x=10 spawns at x ${ctl.player.x}`);
    }
    // door-lock
    {
      await boot('scene=room&room=lantern_street');
      await ev("__game.cheat('warp')"); await walk('right', 50); await step(30);
      const a = await info(), p = [];
      if (a.room !== 'lantern_street' || !a.shell.play.shut) p.push(`with live enemies the east door let the hero out (${a.room}, shut ${a.shell.play.shut})`);
      if (a.shell.toast !== 'The way is shut while they hunger.') p.push(`no line at the shut door (toast ${JSON.stringify(a.shell.toast)})`);
      let n = 0;
      for (; n < 8; n++) { await ev("__game.cheat('kill-all')"); await step(70); if ((await info()).shell.play.wave?.cleared) break; }
      await ev("__game.cheat('warp')"); await walk('right', 30); await step(34);
      const b = await info();
      if (b.room !== 'ash_stair') p.push(`after the waves fell the east door stayed shut (${b.room}, cleared ${b.shell.play.wave?.cleared})`);
      await boot('scene=room&room=lantern_street&god=1'); await ev("__game.cheat('warp')"); await walk('right', 30); await step(34);
      const c = await info();
      if (c.room !== 'ash_stair') p.push(`control: under god mode the harness should still walk through (${c.room})`);
      check('door-lock', p, `live enemies: held in lantern_street with "The way is shut while they hunger."; after ${n + 1} kill-all(s) the door leads to ${b.room}; control: god mode walks through to ${c.room}`);
    }
    // title-first-tick
    {
      await boot('scene=title'); await ev("__game.input.tap('jump')"); await step(1); const a = await info(); await step(40); const b = await info();
      await boot('scene=title'); await ev("__game.input.tap('special')"); await step(41); const c = await info();
      const p = [];
      if (a.shell.transition?.phase !== 'out' || b.scene !== 'hub') p.push(`a confirm on tick 0 did not start the journey (transition ${a.shell.transition?.phase}, scene ${b.scene})`);
      if (c.scene !== 'title') p.push(`control: a back press left the title (${c.scene})`);
      check('title-first-tick', p, `confirm on the first tick fades out and lands in '${b.scene}'; control: back stays on '${c.scene}'`);
    }
    // pause-scope
    {
      const esc = async (q) => { await boot(q); await ev('__game.pause(false)'); await ev("window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })), true"); await new Promise((r) => setTimeout(r, 150)); const i = await info(); return { paused: i.paused, menu: i.shell.menu.pause, items: i.shell.menu.items }; };
      const t = await esc('scene=title'), d = await esc('scene=dive'), r = await esc('scene=room&room=test'), p = [];
      if (t.paused || t.menu) p.push('Esc paused the title');
      if (!d.menu || (d.items ?? []).includes('Give up this life')) p.push(`the dive's pause menu: ${JSON.stringify(d.items)}`);
      if (!r.menu || !(r.items ?? []).includes('Give up this life')) p.push(`control: a room's pause menu should offer the give-up item (${JSON.stringify(r.items)})`);
      check('pause-scope', p, `title: no pause; dive: ${JSON.stringify(d.items)}; control room: ${JSON.stringify(r.items)}`);
    }
    // die-saves
    {
      await boot('scene=room&room=lantern_street'); await ev("__game.cheat('god')"); await ev("__game.cheat('kill')"); await step(2);
      const i = await info(), p = [];
      if (i.scene !== 'room' || i.shell.save.deaths !== 1) p.push(`two ticks after hp 0: scene ${i.scene}, deaths ${i.shell.save.deaths}`);
      await step(200); const j = await info();
      if (j.shell.save.deaths !== 1) p.push(`counted twice: deaths ${j.shell.save.deaths} after the death scene`);
      check('die-saves', p, `deaths 1 two ticks after hp 0 (still in the room), still 1 after the death scene ('${j.scene}')`);
    }
    // hero-ink
    {
      const INK3 = 0x3e3650;
      const measure = async (q) => {
        await boot(`nohud=1&${q}`); await step(30);
        const A = await grab(), L = await grab('layerid'), i = await info();
        const sx = Math.round(i.player.x - i.cam.x), sy = Math.round(i.player.y - i.cam.y);
        const mask = new Uint8Array(640 * 360), cloak = [], ring = []; let rim = 0;
        for (let y = Math.max(0, sy - 8); y < Math.min(360, sy + 30); y++) for (let x = Math.max(0, sx - 14); x < Math.min(640, sx + 26); x++) { const k = (y * 640 + x) * 4; if (L.rgba[k] === 5 && L.rgba[k + 1] === 128) mask[y * 640 + x] = 1; }
        for (let y = Math.max(0, sy - 14); y < Math.min(360, sy + 34); y++) for (let x = Math.max(0, sx - 26); x < Math.min(640, sx + 38); x++) {
          const k = (y * 640 + x) * 4, l = lum(A, k);
          if (mask[y * 640 + x]) { const r = A.rgba[k], g = A.rgba[k + 1], b = A.rgba[k + 2]; if (((r << 16) | (g << 8) | b) === INK3) rim++; if (l < 70 && !(b > r + 40 && g > r + 40)) cloak.push(l); continue; }
          let near = false;
          for (let dy = -4; dy <= 4 && !near; dy++) for (let dx = -4; dx <= 4; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < 640 && yy < 360 && mask[yy * 640 + xx]) { near = true; break; } }
          if (near) ring.push(l);
        }
        const med = (a) => { a.sort((u, v) => u - v); return a[a.length >> 1] ?? NaN; };
        return { cloak: Math.round(med(cloak)), ring: Math.round(med(ring)), rim, n: cloak.length };
      };
      const p = [], out = [];
      for (const [name, q] of [['lantern_street', 'scene=room&room=lantern_street&god=1&x=188'], ['test', 'scene=room&room=test'], ['hub', 'scene=hub']]) {
        const a = await measure(q), c = await measure(`${q}&herohi=0&herorimk=0`);
        out.push(`${name} cloak ${a.cloak} ring ${a.ring} rim ${a.rim}px (control ${c.cloak} / ${c.rim}px)`);
        if (!(a.n > 60)) p.push(`${name}: hero mask not found (${a.n} px)`);
        if (!(a.ring - a.cloak >= 20)) p.push(`${name}: cloak ${a.cloak} is not 20 under its ring ${a.ring}`);
        if (!(a.cloak <= 30)) p.push(`${name}: cloak median ${a.cloak} is above hero_ink step 1`);
        if (!(a.rim >= 4)) p.push(`${name}: only ${a.rim} rim pixels`);
        if (!(c.cloak > a.cloak && c.rim < a.rim)) p.push(`${name}: control (herohi=0, herorimk=0) is not lighter / rimless (${c.cloak}, ${c.rim} px)`);
      }
      check('hero-ink', p, out.join('; '));
    }
    // water-far
    {
      const cap = async (extra) => { await boot(`scene=hub&x=1130&nohud=1${extra}`); await step(30); return grab(); };
      const A = await cap(''), F = await cap('&waterfar=0'), S = await cap('&watershadowk=0');
      const mean = (I, x, y, w, h) => { let s = 0; for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) s += lum(I, (yy * 640 + xx) * 4); return s / (w * h); };
      // pixels of the water strip that the bands darken by 8 luma or more against the same frame without them
      const darker = (I, J) => { let n = 0; for (let y = 306; y < 346; y++) for (let x = 100; x < 260; x++) { const k = (y * 640 + x) * 4; if (lum(J, k) - lum(I, k) >= 8) n++; } return n; };
      const moonA = mean(A, 186, 318, 56, 14), moonF = mean(F, 186, 318, 56, 14), p = [];
      if (!(moonA > moonF + 2)) p.push(`no moon in the water: luma ${moonA.toFixed(1)} vs ${moonF.toFixed(1)} without the far mirror`);
      const dA = darker(A, S), dS = darker(S, S);
      if (!(dA > dS + 120)) p.push(`no spoke shadow bands: ${dA} water px darkened by the bands (control watershadowk=0 against itself: ${dS})`);
      check('water-far', p, `water under the moon: luma ${moonA.toFixed(1)} (control waterfar=0: ${moonF.toFixed(1)}); spoke bands darken ${dA} px by 8 luma or more (control watershadowk=0: ${dS})`);
    }
    // cyan-guard
    {
      const RES = new Set([0x2fd3e0, 0x7ff6ff, 0xe6ffff]);
      const count = async (extra) => {
        await boot(`scene=room&room=test&nohud=1${extra}`); await step(30);
        const A = await grab(), L = await grab('layerid'); let n = 0;
        for (let k = 0; k < 640 * 360 * 4; k += 4) { if (L.rgba[k] === 5 || L.rgba[k] === 6) continue; if (RES.has((A.rgba[k] << 16) | (A.rgba[k + 1] << 8) | A.rgba[k + 2])) n++; }
        return n;
      };
      const a = await count(''), c = await count('&cyanguard=0'), p = [];
      if (a !== 0) p.push(`${a} reserved soul-cyan pixels outside the actor / effect layers`);
      if (!(c > 0)) p.push('control: cyanguard=0 shows no environment cyan either (the gate cannot tell)');
      check('cyan-guard', p, `0 reserved cyan pixels outside actors in the test room; control cyanguard=0: ${c}`);
    }
  });
} catch (e) { fail('r4fix-browser', String(e?.stack ?? e)); }
finally { await server.close?.(); }
console.log(failed ? `\n${failed} r4fix gate(s) FAILED` : '\nall r4fix gates passed');
process.exit(failed ? 1 : 0);
