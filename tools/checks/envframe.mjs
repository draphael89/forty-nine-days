// ENVIRONMENT frame checks (R4-fix, owner: environments). Rendered 'final' frames of the real game (index.html,
// swiftshader, stepped), because the faults these stand for only exist AFTER lighting, bloom and the palette snap:
// the Node palette checks (preta.mjs, hub.mjs) read painted albedo and passed while the street grates showed the
// hero's exact #7ff6ff and pure #ffffff on screen (round-4 style-preta blocker; LOCK 3.2, 3.5).
//   env-reserved   every preta room and both hub mood framings, with the hero, its reflections and every other
//                  actor masked: ZERO pixels inside the soul-cyan hue band (35 deg in OKLab, chroma > 0.06) and
//                  ZERO pure #ffffff.
//                  controls (each must FAIL the same counters): the same frame without the hero mask (the hero's
//                  own cyan must be counted) and the same frame with one planted #ffffff pixel.
//   env-shaft-rim  (R9) the soft grate shaft leaves no light in the air along a room's rim. The occluder map's
//                  outermost columns are open to the sky outside the shell, and the shaft's 25 px average once smeared
//                  that sliver into a pale bar down the frame's edge (found by a blind judge, round 9). Read in the
//                  'fog' view (shaft light only in the preta rooms): the outer 8 columns of Incense Garden and
//                  Mother's Larder carry none (the fade runs over the map's last 28 px). Control: the same measure on the beam's own columns must find light.
//   env-flat-walk  the hub: holding Right from the first spawn carries the hero past the old kerb (x 224), past the
//                  cloister and THROUGH the smithy stair's one-way treads (x 1152-1248) to the gate wall, with no
//                  jump (round-4 fresh-observer). The control here only shows the walk is input-driven (no input
//                  stays at the spawn). The control that a kerb WOULD be caught is in Node: hub.mjs `hub-flat-walk`
//                  rebuilds the old row-31 Shore and must fail on it.
// Run alone: node tools/checks/envframe.mjs
import { startServer } from '../serve.mjs';
import { withBrowser } from '../cdp.mjs';
import { decodePng } from '../png.mjs';
import { oklab } from '../../src/engine/core/math.js';

let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };

const hue = (r, g, b) => { const L = oklab(r, g, b); return [Math.atan2(L[2], L[1]) * 180 / Math.PI, Math.hypot(L[1], L[2])]; };
const CY = hue(0x7f, 0xf6, 0xff)[0];
const dHue = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const hueCache = new Map();
/** @returns {{ cyan: number, white: number, at: string }} counts outside `masks` ([x, y, w, h] in frame px) */
function reserved(img, masks) {
  let cyan = 0, white = 0, at = '';
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (masks.some(([mx, my, mw, mh]) => x >= mx && x < mx + mw && y >= my && y < my + mh)) continue;
    const o = (y * img.w + x) * 4, r = img.rgba[o], g = img.rgba[o + 1], b = img.rgba[o + 2], key = (r << 16) | (g << 8) | b;
    if (key === 0xffffff) { white++; if (!at) at = `#ffffff at ${x},${y}`; continue; }
    let q = hueCache.get(key); if (!q) { q = hue(r, g, b); hueCache.set(key, q); }
    if (q[1] > 0.06 && dHue(q[0], CY) < 35) { cyan++; if (!at) at = `#${key.toString(16).padStart(6, '0')} at ${x},${y}`; }
  }
  return { cyan, white, at };
}

const Q = 'paused=1&nohud=1&save=0&mute=1&god=1&seed=7';
const FRAMES = [
  ['lantern_street west', 'scene=room&room=lantern_street&x=50'],
  ['lantern_street east', 'scene=room&room=lantern_street&x=960'],
  ['ash_stair', 'scene=room&room=ash_stair'],
  // R9 (change 4): the other two Preta fight rooms the stage band repaints (unlit haze steps under the sky shafts)
  ['mirage_fountain_court', 'scene=room&room=mirage_fountain_court&x=120'],   // x: clear of the first needle-neck's mask
  ['bone_market', 'scene=room&room=bone_market&x=200'],   // x: clear of the shaft's near rock edge (the unmasked-hero control needs the hero in view)
  ['incense_garden', 'scene=room&room=incense_garden'],
  ['hub shore', 'scene=hub&x=328'],
  ['hub court', 'scene=hub&x=1130'],
];
const server = await startServer({ quiet: true });
try {
  // ---- env-reserved ------------------------------------------------------------------------------------
  const problems = [], notes = [];
  let ctlCyan = 0, ctlWhite = 0;
  for (const [name, q] of FRAMES) {
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      await page.goto(`${server.url}index.html?${Q}&${q}`);
      await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
      await page.eval('(__game.step(12), true)');
      const info = await page.eval('__game.info()');
      const url = await page.eval('__game.capture("final")');
      const img = decodePng(Buffer.from(String(url).split(',')[1], 'base64'));
      const cam = info.cam, sx = (wx) => Math.round(wx - cam.x), sy = (wy) => Math.round(wy - cam.y);
      // the hero (scarf and strike reach about 40 px), its water reflection under it, every other actor,
      // and in the hub the Mirror (it shows the hero's cyan slits by design)
      const hero = [sx(info.player.x) - 44, sy(info.player.y) - 24, 100, 72], refl = [sx(info.player.x) - 44, sy(info.player.y) + 30, 100, 80];
      const masks = [hero, refl, ...(info.enemies ?? []).map((e) => [sx(e.x) - 40, sy(e.y) - 40, 100, 100])];
      if (info.scene === 'hub') masks.push([sx(18 * 16) - 32, sy(480) - 74, 64, 76]);
      const r = reserved(img, masks);
      notes.push(`${name}: cyan ${r.cyan}, white ${r.white}`);
      if (r.cyan || r.white) problems.push(`${name}: ${r.cyan} px in the soul-cyan band, ${r.white} px of #ffffff outside the hero (first: ${r.at})`);
      // controls on the same frame
      ctlCyan += reserved(img, masks.slice(1)).cyan > 0 ? 1 : 0;                       // hero unmasked: its cyan must be counted
      const planted = { w: img.w, h: img.h, rgba: Uint8Array.from(img.rgba) }; planted.rgba.set([255, 255, 255, 255], (8 * img.w + 320) * 4);
      ctlWhite += reserved(planted, masks).white > 0 ? 1 : 0;
    });
  }
  if (ctlCyan !== FRAMES.length) fail('env-reserved', `CONTROL PASSED: with the hero unmasked only ${ctlCyan} of ${FRAMES.length} frames reported soul-cyan`);
  else if (ctlWhite !== FRAMES.length) fail('env-reserved', `CONTROL PASSED: a planted #ffffff pixel went uncounted in ${FRAMES.length - ctlWhite} frame(s)`);
  else if (problems.length) fail('env-reserved', problems.join('; '));
  else pass('env-reserved', `${notes.join('; ')}; unmasked-hero and planted-white controls trip the counters in all ${FRAMES.length} frames`);

  // ---- env-shaft-rim (R9) --------------------------------------------------------------------------------
  {
    const p = [], out = []; let ctl = 0, rooms = 0;
    for (const room of ['incense_garden', 'mothers_larder']) {
      await withBrowser({ gpu: 'swiftshader' }, async (page) => {
        await page.goto(`${server.url}index.html?${Q}&scene=room&room=${room}`);
        await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
        await page.eval('(__game.step(12), true)');
        const img = decodePng(Buffer.from(String(await page.eval('__game.capture("fog")')).split(',')[1], 'base64'));
        const colLight = (x) => { let s = 0; for (let y = 30; y < 250; y++) { const o = (y * img.w + x) * 4; s += Math.max(img.rgba[o], img.rgba[o + 1], img.rgba[o + 2]); } return s / 220; };
        let rim = 0; for (let x = img.w - 8; x < img.w; x++) rim = Math.max(rim, colLight(x));
        let lf = 0; for (let x = 0; x < 8; x++) lf = Math.max(lf, colLight(x));
        let beam = 0; for (let x = 40; x < img.w - 40; x++) beam = Math.max(beam, colLight(x));
        rooms++; out.push(`${room}: rim ${Math.max(rim, lf).toFixed(1)} against ${beam.toFixed(1)} in the beam`);
        if (Math.max(rim, lf) > 1) p.push(`${room}: shaft light ${Math.max(rim, lf).toFixed(1)} in the frame's outer 8 columns (want <= 1)`);
        if (beam > 8) ctl++;                                   // the same measure on the beam's own columns sees light
      });
    }
    if (ctl !== rooms) fail('env-shaft-rim', `CONTROL PASSED: the measure found no shaft light in the beam itself in ${rooms - ctl} room(s) (${out.join('; ')})`);
    else if (p.length) fail('env-shaft-rim', p.join('; '));
    else pass('env-shaft-rim', `${out.join('; ')} (mean of the brightest channel, rows 30-250, 'fog' view); the beam's own columns trip the measure`);
  }

  // ---- env-flat-walk --------------------------------------------------------------------------------------
  const walk = async (hold) => withBrowser({ gpu: 'swiftshader' }, async (page) => {
    await page.goto(`${server.url}index.html?${Q}&scene=hub`);
    await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
    await page.eval(`(__game.step(20), ${hold ? '__game.input.hold("right"), ' : ''}__game.step(260), true)`);
    const mid = await page.eval('__game.info()');
    await page.eval('(__game.step(250), __game.input.releaseAll(), true)');
    const i = await page.eval('__game.info()');
    return { x: i.player.x, scene: i.scene, xMid: mid.player.x, yMid: mid.player.y, y: i.player.y };
  });
  const a = await walk(true), c = await walk(false);
  if (c.x > 200) fail('env-flat-walk', `CONTROL PASSED: with no input the hero is at x ${Math.round(c.x)} (it should still be at the spawn)`);
  else if (a.xMid < 600) fail('env-flat-walk', `holding Right for 260 ticks from the first spawn ends at x ${Math.round(a.xMid)} (the old kerb is at 224; want > 600)`);
  else if (a.scene !== 'hub' || a.x < 1260 || a.y !== a.yMid) fail('env-flat-walk', `holding Right for 510 ticks ends at x ${Math.round(a.x)}, y ${a.y} in scene '${a.scene}' (the smithy stair is at x 1152-1248: want x > 1260 on the same floor, still in the hub)`);
  else pass('env-flat-walk', `holding Right from the spawn: x ${Math.round(a.xMid)} after 260 ticks (old kerb at 224), x ${Math.round(a.x)} after 510, through the stair's one-way treads, same floor, no jump; no-input control stays at x ${Math.round(c.x)}`);
} finally {
  await server.close?.();
}
if (failed) { console.log(`envframe: ${failed} check(s) failed`); process.exit(1); }
console.log('envframe: all checks passed');
process.exit(0);
