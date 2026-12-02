// SHELL checks (ARCHITECTURE §10): fonts, typewriter, save/settings, SFX recipes, dialogue lines,
// the DOM-free rule for SHELL's pure modules, the flow table (title -> hub -> dive -> room -> death
// -> hub), the HUD kit's palette and numbers, the title painting (six spokes, value structure), and
// (in a headless browser) the UI fixture's palette discipline and the scripted run through the
// real game, with a rerouted flow edge as the control that must be caught.
// Every check that stands for something seen carries a negative control that must fail.
//   node tools/checks/shell.mjs            all
//   node tools/checks/shell.mjs --node     skip the browser section
// Owner: SHELL.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONTS, missingChars, measure, wrap, lineWidth } from '../../src/engine/ui/font.js';
import { createTypewriter } from '../../src/engine/ui/typewriter.js';
import { createSaveStore, defaultSave, memoryStorage, sanitizeSave, SAVE_VERSION } from '../../src/game/save.js';
import { newRunState, sanitizeRun } from '../../src/game/run/state.js';
import { createSettingsStore, defaultSettings, sanitizeSettings, applySettings } from '../../src/game/settings.js';
import { sfxParams, validateParams, SFX_NAMES, REQUIRED_SFX, ambienceParams, AMBIENCE_IDS } from '../../src/engine/audio/synth.js';
import { LINES, pickLine, killerLine } from '../../src/game/scenes/lines.js';
import { createRng } from '../../src/engine/core/rng.js';
import { ICONS, paintIcon } from '../../src/engine/ui/icons.js';
import { paletteFor, REALM_SETS } from '../../src/engine/art/palette.js';
import { runtimePalette } from '../../src/engine/render/lut.js';
import { FLOW, CANON_EVENTS, CANON_PATH, walkFlow, flowScenes, firstRoomId, newRun, realmOfDay } from '../../src/game/scenes/flow.js';
import { allHudArt, RING, AFFLICTIONS } from '../../src/game/hud/hud_art.js';
import { paintTitle, composeTitle, countSpokes, paintSoul, TITLE } from '../../src/game/scenes/title_art.js';
import { paintDiveBand, DIVE_REALMS } from '../../src/game/scenes/dive_art.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let failed = 0;
const pass = (n, d) => console.log(`PASS ${n} — ${d}`);
const fail = (n, d) => { failed++; console.log(`FAIL ${n} — ${d}`); };
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

// ---- 1. font coverage over the world bible's text ---------------------------------------------------
{
  const bible = read('docs/design/WORLD_BIBLE.md').replace(/```[\s\S]*?```/g, '');  // the layout diagram is not game text
  const lock = JSON.parse(read('docs/design/DESIGN_LOCK.json'));
  const strings = [];
  (function walk(o) { if (typeof o === 'string') strings.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) walk(v); })(lock);
  const game = LINES.map((l) => l.text).join('\n');
  const corpus = [bible, strings.join('\n'), game].join('\n');
  const missBody = missingChars('body', corpus);
  // display face: every title the game prints in it (it folds lower case to capitals)
  const displayStrings = ['FORTY-NINE DAYS', 'THE FORD OF LAMPS', 'PAUSED', 'OPTIONS', 'CONTINUE', 'NEW JOURNEY', 'THE LIGHT OF SKY WIND FIRE WATER EARTH', '0123456789', ...Array.from({ length: 50 }, (_, i) => `DAY ${i}`),
    'THE HUNGRY LANTERNS', 'THE BURNING AND THE FREEZING', 'THE GILDED WILT', 'THE HUB OF THE WHEEL', 'LANTERN STREET',
    'The Hungry Lanterns', 'The Burning and the Freezing', 'The Gilded Wilt', 'The Hub of the Wheel', killerLine('the spikes'), killerLine('the Linewright'), killerLine(null)];
  const missDisplay = missingChars('display', displayStrings.join(' '));
  const missSmall = missingChars('small', 'BEADS ON BO\'S STRING 0123456789 /+-%!?.,: R4 BUILD ESC SHIFT SELECT PAUSE RESUME LEFT RIGHT TO CHANGE SAVED AT ONCE COMMON RARE RADIANT ATTACK SPECIAL DASH SKILL SWAP PASSIVE '
    + 'SEVEN TIMES SEVEN DAYS BETWEEN DEATH AND BIRTH THE WHEEL WELL THE HUNGRY LANTERNS THE BURNING AND THE FREEZING THE GILDED WILT ' + Object.values(AFFLICTIONS).map((a) => a.label).join(' ') + ' abc');
  // controls: characters the faces cannot draw must be reported
  const ctlBody = missingChars('body', 'snow ☃ and 中');
  const ctlDisplay = missingChars('display', 'A § B');
  const charsChecked = new Set([...corpus]).size;
  if (missBody.length) fail('font-coverage', `body face cannot draw ${missBody.map((c) => `'${c}' U+${c.codePointAt(0).toString(16)}`).join(' ')}`);
  else if (missDisplay.length || missSmall.length) fail('font-coverage', `display misses [${missDisplay.join('')}], small misses [${missSmall.join('')}]`);
  else if (ctlBody.join('') !== '☃中' || ctlDisplay.join('') !== '§') fail('font-coverage', `CONTROL PASSED: unsupported characters were not reported (${ctlBody.join('')}|${ctlDisplay.join('')})`);
  else pass('font-coverage', `body draws all ${charsChecked} distinct characters of WORLD_BIBLE prose + DESIGN_LOCK strings + dialogue (incl. × § – — − ° · → ā ī ñ ḷ); display + small draw their strings; ☃/中/§-in-display controls caught`);
}

// ---- 2. glyph metrics ---------------------------------------------------------------------------------
{
  const bad = [];
  for (const [id, f] of Object.entries(FONTS)) for (const [ch, g] of f.glyphs) {
    if (g.h > f.cellH) bad.push(`${id} '${ch}' ${g.h} rows > cell ${f.cellH}`);
    if (g.w > 11) bad.push(`${id} '${ch}' ${g.w} wide`);
    if (!g.bits.some((b) => b)) bad.push(`${id} '${ch}' is empty`);
  }
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') { const g = FONTS.body.glyphs.get(ch); if (g.h !== 7) bad.push(`body '${ch}' is ${g.h} rows, caps are 7`); }
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') { const g = FONTS.display.glyphs.get(ch); if (g.h !== 11) bad.push(`display '${ch}' is ${g.h} rows, caps are 11`); }
  for (const ch of 'gjpqy') { const g = FONTS.body.glyphs.get(ch); if (g.h !== 9) bad.push(`body '${ch}' has no descender`); }
  const m = measure('Ab\nC', 'body'), wr = wrap('one two three four five six', 'body', 40);
  const wrapOk = wr.length > 1 && wr.every((l) => lineWidth(l, 'body') <= 40);
  // control: a 30 px wrap of a long word must break it (and the wrapper must not leave an over-wide line)
  const brk = wrap('Forty-Nine-Days-Forty-Nine', 'body', 30);
  if (bad.length) fail('glyph-metrics', bad.slice(0, 8).join('; '));
  else if (m.h !== 18 || !wrapOk || !brk.every((l) => lineWidth(l, 'body') <= 30)) fail('glyph-metrics', `measure ${JSON.stringify(m)} wrap ${JSON.stringify(wr)} break ${JSON.stringify(brk)}`);
  else pass('glyph-metrics', `${[...Object.values(FONTS)].reduce((a, f) => a + f.glyphs.size, 0)} glyphs fit their cells; caps 7 (body) / 11 (display); descenders on gjpqy; wrap keeps lines <= maxW and breaks long words`);
}

// ---- 3. typewriter: tick-driven and deterministic ----------------------------------------------------
{
  const text = 'Again. No, you don\'t remember.\nSit; the lamp is still lit.';
  const run = (cps) => { const tw = createTypewriter(text, { cps }); const seq = []; let n = 0; while (!tw.done && n < 2000) { tw.update(1); seq.push(tw.shown); n++; } return { seq, n, blips: tw.blips }; };
  const a = run(42), b = run(42), c = run(30);
  const same = JSON.stringify(a.seq) === JSON.stringify(b.seq);
  // the sentence pause: right after "Again." the count holds for 13 ticks
  const idx = a.seq.indexOf(6), held = a.seq.lastIndexOf(6) - idx + 1;
  if (!same) fail('typewriter', 'two runs revealed differently');
  else if (JSON.stringify(a.seq) === JSON.stringify(c.seq)) fail('typewriter', 'CONTROL PASSED: a different speed revealed identically');
  else if (held < 13) fail('typewriter', `no sentence pause after "Again." (held ${held} ticks)`);
  else pass('typewriter', `${text.length} chars in ${a.n} ticks at 42 cps (pauses after . , ; and newline: "Again." holds ${held} ticks), ${a.blips} blips; identical twice; 30 cps control differs`);
}

// ---- 4. save: round trip, migration, corrupt-save recovery ----------------------------------------
{
  const problems = [];
  const st = memoryStorage();
  const store = createSaveStore({ storage: st });
  if (store.load() !== null || store.lastLoad !== 'empty') problems.push('empty storage did not load as null/empty');
  const s = defaultSave();
  s.meta.deaths = 3; s.meta.lastKiller = 'the spikes'; s.meta.relationships.bo = 4; s.meta.flags.met_bo = true; s.meta.seenLines.push('bo_first');
  // R5: a whole run state mid-run (sanitized once: what the game writes) and the Echo of the last death
  s.run = sanitizeRun({ ...newRunState(100, { seed: 9 }), day: 5, realm: 'preta', room: 'lantern_street', hp: 64, joss: 130, pull: 2, merit: 12, boons: [{ id: 'kindling_strike', rarity: 'rare', light: 'fire', slot: 'attack' }], path: [0, 0, 0, 0, 1, 0], today: { day: 5, phase: 'reward', rewarded: false, shop: [] } });
  s.meta.echo = { day: 7, realm: 'preta', room: 'ash_stair', weapon: 'ferry_pole', mask: 'ox', boons: [{ id: 'kindling_strike', rarity: 'rare' }], hp: 60, joss: 88 };
  store.save(s);
  const back = store.load();
  if (JSON.stringify(back) !== JSON.stringify(s)) problems.push(`round trip differs: ${JSON.stringify(back)}`);
  // control for the comparator: a changed field must be seen
  const mut = JSON.parse(JSON.stringify(back)); mut.meta.deaths++;
  const ctlRound = JSON.stringify(mut) !== JSON.stringify(s);
  // corrupt JSON: null, quarantined (kept under .corrupt), and the next save works
  st.setItem(store.key, '{"v":1,"meta":{"deaths":');
  let naiveThrew = false; try { JSON.parse(st.getItem(store.key)); } catch { naiveThrew = true; }      // control: the blob really is corrupt
  const c1 = store.load();
  if (c1 !== null || store.lastLoad !== 'corrupt') problems.push(`corrupt JSON loaded as ${store.lastLoad}`);
  if (store.corruptBlob() !== '{"v":1,"meta":{"deaths":') problems.push('corrupt blob was not kept');
  if (st.getItem(store.key) !== null) problems.push('corrupt blob still under the live key');
  store.save(defaultSave());
  if (store.load()?.meta.deaths !== 0) problems.push('save after recovery did not load');
  // wrong shapes, a future version, a v0 save (migration), clamping
  for (const [raw, want] of [['[1,2]', 'corrupt'], ['{"v":1}', 'corrupt'], ['{"v":"x","meta":{}}', 'corrupt'], [`{"v":${SAVE_VERSION + 1},"meta":{}}`, 'future']]) {
    st.setItem(store.key, raw); const r = store.load();
    if (r !== null || store.lastLoad !== want) problems.push(`${raw} -> ${store.lastLoad} (want ${want})`);
  }
  st.setItem(store.key, JSON.stringify({ version: 0, deaths: 12, merit: 40, killer: 'the fire', lamps: 9 }));
  const mig = store.load();
  if (store.lastLoad !== 'migrated' || mig?.meta.deaths !== 12 || mig?.meta.lampsLit !== 9 || mig?.v !== SAVE_VERSION) problems.push(`v0 migration gave ${store.lastLoad} ${JSON.stringify(mig?.meta)}`);
  // R5: a v1 save (R4's shape, a five-key run) keeps its meta and drops the run
  st.setItem(store.key, JSON.stringify({ v: 1, meta: { deaths: 4, merit: 30 }, run: { day: 3, realm: 'preta', room: 'ash_stair', hp: 50, seed: 7 } }));
  const m1 = store.load();
  if (store.lastLoad !== 'migrated' || m1?.meta.deaths !== 4 || m1?.run !== null || m1?.meta.echo !== null) problems.push(`v1 migration gave ${store.lastLoad} ${JSON.stringify(m1)}`);
  if (JSON.parse(st.getItem(store.key) ?? '{}').v !== SAVE_VERSION) problems.push('migrated save was not written back');
  const cl = sanitizeSave({ v: 1, meta: { deaths: -5, lampsLit: 999, merit: 1e9, relationships: { bo: 50 }, flags: { ok: true, bad: 'x' } } });
  if (cl.meta.deaths !== 0 || cl.meta.lampsLit !== 49 || cl.meta.merit !== 99999 || cl.meta.relationships.bo !== 10 || cl.meta.flags.bad) problems.push(`clamp: ${JSON.stringify(cl.meta)}`);
  // storage that throws (private mode): load -> null 'unreadable', saves fall back to memory
  const boom = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceeded'); }, removeItem() { throw new Error('x'); } };
  const s2 = createSaveStore({ storage: boom });
  const r2 = s2.load();
  const saved = s2.save(s);
  if (r2 !== null || s2.lastLoad !== 'unreadable' || s2.load()?.meta.deaths !== 3) problems.push(`throwing storage: ${s2.lastLoad}, saved ${saved}`);
  if (problems.length) fail('save', problems.join('; '));
  else if (!ctlRound || !naiveThrew) fail('save', 'CONTROL PASSED: the comparator missed a change, or the corrupt fixture parses');
  else pass('save', 'round trip exact (a mid-run RunState + the Echo record, v2); v1 migrates (meta kept, run dropped); corrupt JSON / wrong shapes / future version -> null with the blob kept under .corrupt; v0 migrates and is written back; clamps; throwing storage falls back to memory; controls (changed field seen, corrupt blob really unparseable) hold');
}

// ---- 5. settings ------------------------------------------------------------------------------------
{
  const st = memoryStorage(), store = createSettingsStore({ storage: st });
  const problems = [];
  if (JSON.stringify(store.load()) !== JSON.stringify(defaultSettings())) problems.push('empty -> not defaults');
  const s = defaultSettings(); s.volumes.music = 0.3; s.screenShake = 0.5; s.flashes = false; s.scale = 3; s.bindings.keys.jump = ['KeyK'];
  store.save(s);
  if (JSON.stringify(store.load()) !== JSON.stringify(s)) problems.push('round trip differs');
  st.setItem('fortynine.settings', 'not json');
  if (JSON.stringify(store.load()) !== JSON.stringify(defaultSettings())) problems.push('corrupt -> not defaults');
  const junk = sanitizeSettings({ volumes: { master: 7, music: 'loud' }, scale: 99, quality: 'ultra', screenShake: 0.7, bindings: { keys: { jump: [1, 2] }, pad: { interact: [99] } } });
  if (junk.volumes.master !== 1 || junk.volumes.music !== 0.7 || junk.scale !== 0 || junk.quality !== 'auto' || junk.screenShake !== 1 || junk.bindings.keys.jump || junk.bindings.pad.interact[0] !== 12) problems.push(`sanitize: ${JSON.stringify(junk)}`);
  // apply: volumes reach the audio buses; bindings reach input; interact gets a pad button
  const calls = [];
  const audio = { setVolume: (b, v) => calls.push(`${b}=${v}`) };
  const input = { ACTIONS: ['jump', 'interact'], bind: (a, c) => calls.push(`bind ${a} ${c}`), bindPad: (a, b) => calls.push(`pad ${a} ${b}`) };
  const ro = applySettings(s, { audio, input });
  if (!calls.includes('music=0.3') || !calls.includes('bind jump KeyK') || !calls.includes('pad interact 12') || ro.scale !== 3) problems.push(`apply: ${calls.join(', ')}`);
  if (problems.length) fail('settings', problems.join('; '));
  else pass('settings', 'round trip; corrupt -> defaults; junk sanitised (volumes clamped, unknown scale/quality/shake rejected); apply reaches audio buses, key binds and the pad interact button (12)');
}

// ---- 6. SFX recipes: deterministic given a seed, varied across plays ------------------------------------
{
  const problems = [];
  const missing = REQUIRED_SFX.filter((n) => !SFX_NAMES.includes(n));
  let same = 0, varied = 0;
  for (const n of SFX_NAMES) {
    const a = JSON.stringify(sfxParams(n, createRng(42))), b = JSON.stringify(sfxParams(n, createRng(42)));
    if (a !== b) problems.push(`${n} differs for the same seed`); else same++;
    if (a !== JSON.stringify(sfxParams(n, createRng(43)))) varied++; else problems.push(`${n} has no seeded variation`);
    const r = createRng(7);
    const p1 = JSON.stringify(sfxParams(n, r)), p2 = JSON.stringify(sfxParams(n, r));
    if (p1 === p2) problems.push(`${n}: consecutive plays are identical`);
    for (let s = 1; s <= 25; s++) problems.push(...validateParams(sfxParams(n, createRng(s))));
  }
  for (const id of AMBIENCE_IDS) { const A = ambienceParams(id); for (const d of A.drones) if (!(d.freq >= 20 && d.freq <= 8000 && d.g > 0 && d.g <= 0.3)) problems.push(`ambience ${id} drone ${d.freq}`); }
  // control: a recipe fed by Math.random must be caught by the same comparator
  const rnd = { float: () => Math.random() };
  const ctl = JSON.stringify(sfxParams('jump', rnd)) !== JSON.stringify(sfxParams('jump', rnd));
  // control: validateParams must reject a broken graph
  const broken = sfxParams('jump', createRng(1)); broken.layers[0].f0 = 5; broken.layers[0].a = 0;
  const ctlVal = validateParams(broken).length >= 2;
  if (missing.length) fail('sfx-synth', `missing required sounds: ${missing.join(' ')}`);
  else if (problems.length) fail('sfx-synth', problems.slice(0, 10).join('; '));
  else if (!ctl || !ctlVal) fail('sfx-synth', 'CONTROL PASSED: Math.random params looked deterministic, or a broken graph validated');
  else pass('sfx-synth', `${SFX_NAMES.length} recipes (all ${REQUIRED_SFX.length} required): same seed -> identical graph (${same}/${SFX_NAMES.length}), other seed / next play varies (${varied}); ${SFX_NAMES.length * 25} graphs in range (freq 20 Hz-16 kHz, no zero attack, summed gain <= 1.6); ${AMBIENCE_IDS.length} ambience beds; Math.random and broken-graph controls caught`);
}

// ---- 7. dialogue lines --------------------------------------------------------------------------------
{
  const bible = read('docs/design/WORLD_BIBLE.md');
  const problems = [];
  const src = read('src/game/scenes/lines.js');
  const bibleIds = [...src.matchAll(/\{ id: '(\w+)'[^\n]*\/\/ \(bible\)/g)].map((m) => m[1]);
  for (const id of bibleIds) { const L = LINES.find((l) => l.id === id); if (!L || !bible.replace(/\s+/g, ' ').includes(L.text)) problems.push(`${id} is not quoted verbatim from WORLD_BIBLE`); }
  const st = { deaths: 1, last_killer: 'the spikes', last_realm: 'hub', last_day: 1, relationship: 0, links_cut: 0, flags: {}, rebirth: true };
  const a = pickLine('bo', st, []), b = pickLine('bo', st, []), c = pickLine('bo', st, ['bo_death1']);
  if (!a || a.id !== 'bo_death1' || b?.id !== a.id) problems.push(`first rebirth line ${a?.id}`);
  if (!c || c.id === 'bo_death1') problems.push('a once-line repeated');
  const ctl = pickLine('bo', { ...st, rebirth: false, deaths: 5 }, []);   // control: a different state picks a different line
  if (problems.length) fail('dialogue-lines', problems.join('; '));
  else if (!ctl || ctl.id === a.id) fail('dialogue-lines', 'CONTROL PASSED: a different state picked the same line');
  else pass('dialogue-lines', `${LINES.length} lines; ${bibleIds.length} (bible) lines quoted verbatim; highest-priority match wins, once-lines never repeat; state control picks '${ctl.id}'`);
}

// ---- 8. DOM-free: SHELL's pure modules ----------------------------------------------------------------
{
  const FORBIDDEN = /\b(document|window|navigator|localStorage|sessionStorage|requestAnimationFrame|XMLHttpRequest|WebGL2?RenderingContext|HTMLCanvasElement|Image\(|fetch\()|\bperformance\.now\b|\bDate\.now\b|\bMath\.random\b|\bnew Date\b/;
  // block comments become the same number of newlines, so line numbers stay aligned with the raw file
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''");
  const ALLOW = /\/\/ dom-ok\b/;
  const files = ['src/engine/ui/font.js', 'src/engine/ui/typewriter.js', 'src/engine/ui/icons.js', 'src/engine/audio/synth.js', 'src/game/save.js', 'src/game/settings.js', 'src/game/scenes/lines.js', 'src/game/scenes/hub_room.js', 'src/engine/audio/tracks.js',
    'src/game/scenes/flow.js', 'src/game/scenes/title_art.js', 'src/game/scenes/dive_art.js', 'src/game/hud/hud_art.js'];
  const bad = [];
  for (const f of files) {
    const raw = read(f).split('\n'), lines = strip(read(f)).split('\n');
    lines.forEach((l, i) => { if (FORBIDDEN.test(l) && !ALLOW.test(raw[i] ?? '')) bad.push(`${f}:${i + 1}: ${l.trim()}`); });
  }
  const control = FORBIDDEN.test(strip('const v = Math.random();')) && FORBIDDEN.test(strip('localStorage.getItem(k)')) && !FORBIDDEN.test(strip('// Math.random'));
  if (bad.length) fail('shell-dom-free', bad.slice(0, 8).join('\n  '));
  else if (!control) fail('shell-dom-free', 'CONTROL PASSED: planted Math.random/localStorage not flagged (or a comment was)');
  else pass('shell-dom-free', `${files.length} SHELL modules import no DOM, clock or Math.random (one // dom-ok storage line in save.js); planted control caught`);
}

// ---- 9. icons are on the palette of every realm ----------------------------------------------------------
{
  const bad = [];
  const pals = [...REALM_SETS];
  const sets = pals.map((s) => new Set(runtimePalette(paletteFor(s)).palette));
  for (const [id, art] of Object.entries(ICONS)) {
    const b = paintIcon(art);
    for (let i = 0; i < b.w * b.h; i++) {
      if (b.color[i * 4 + 3] === 0) continue;
      const c = (b.color[i * 4] << 16) | (b.color[i * 4 + 1] << 8) | b.color[i * 4 + 2];
      sets.forEach((S, k) => { if (!S.has(c)) bad.push(`ui.${id} #${c.toString(16)} not in ${pals[k]}`); });
    }
  }
  const ctl = sets.every((S) => !S.has(0x123456));
  if (bad.length) fail('icons-on-palette', [...new Set(bad)].slice(0, 6).join('; '));
  else if (!ctl) fail('icons-on-palette', 'CONTROL PASSED: an off-palette colour is in a realm palette');
  else pass('icons-on-palette', `${Object.keys(ICONS).length} icons use only colours present in all ${pals.length} realm runtime palettes; #123456 control absent`);
}

// ---- 9b. the flow table: the scripted run visits title -> hub -> dive -> room -> room -> death -> hub ------
{
  const path = walkFlow(FLOW, 'title', CANON_EVENTS);
  const problems = [];
  if (path.join(' ') !== CANON_PATH.join(' ')) problems.push(`walk gave ${path.join(' ')}`);
  // every scene the table names has edges out (no dead end), and 'quit' always reaches the title
  for (const sc of flowScenes(FLOW)) if (!FLOW[sc] || !Object.keys(FLOW[sc]).length) problems.push(`scene '${sc}' is a dead end`);
  for (const sc of ['hub', 'dive', 'room']) if (FLOW[sc].quit !== 'title') problems.push(`${sc}.quit does not reach the title`);
  // the run plan: day 1 is the dive, day 2 opens Lantern Street when the registry has it
  if (firstRoomId({ hub: {}, test: {}, 'preta/lantern_street': {} }, { room: 'test' }) !== 'preta/lantern_street') problems.push('Lantern Street is not preferred for day 2');
  if (firstRoomId({ hub: {}, test: {}, other: {} }, { room: 'other' }) !== 'other') problems.push("the hub door's own target is ignored");
  if (firstRoomId({ hub: {}, test: {} }, null) !== 'test') problems.push('no fallback to the test room');
  if ([1, 2, 16, 17, 32, 33, 48, 49].map(realmOfDay).join() !== 'wheel,preta,preta,naraka,naraka,deva,deva,wheel') problems.push(`realmOfDay ${[1, 2, 16, 17, 32, 33, 48, 49].map(realmOfDay)}`);
  // controls: a broken transition must change the walk (the gate would catch it)
  const broken = { ...FLOW, hub: { ...FLOW.hub, descend: 'room' } }, cut = { ...FLOW, death: {} };
  const ctl1 = walkFlow(broken, 'title', CANON_EVENTS).join(' '), ctl2 = walkFlow(cut, 'title', CANON_EVENTS).join(' ');
  if (problems.length) fail('flow-table', problems.join('; '));
  else if (ctl1 === CANON_PATH.join(' ') || ctl2 === CANON_PATH.join(' ')) fail('flow-table', 'CONTROL PASSED: a rerouted or missing edge walked the same path');
  else pass('flow-table', `${CANON_EVENTS.join(' > ')} walks ${path.join(' -> ')}; no dead ends, quit reaches the title; day 2 prefers Lantern Street; controls: hub.descend>room walks "${ctl1}", a missing death.reborn walks "${ctl2}"`);
}

// ---- 9c. HUD, dive and title art stay on the runtime palettes -------------------------------------------------
{
  const pals = [...REALM_SETS];
  const sets = pals.map((s) => new Set(runtimePalette(paletteFor(s)).palette));
  const hubSet = sets[pals.indexOf('hub')];
  const colours = (b) => { const out = new Set(); for (let i = 0; i < b.w * b.h; i++) if (b.color[i * 4 + 3]) out.add((b.color[i * 4] << 16) | (b.color[i * 4 + 1] << 8) | b.color[i * 4 + 2]); return out; };
  const bad = [];
  const everywhere = [...allHudArt(), ...DIVE_REALMS.map((r) => [`dive.${r}`, paintDiveBand(r)]), ['soul', paintSoul(0)], ['soul.up', paintSoul(1, 'up')]];
  for (const [name, b] of everywhere) for (const c of colours(b)) sets.forEach((S, k) => { if (!S.has(c)) bad.push(`${name} #${c.toString(16).padStart(6, '0')} not in ${pals[k]}`); });
  const t = paintTitle(49);
  for (const [name, b] of [['title.back', t.back], ['title.fg', t.fg], ['title.logo', t.logo]]) for (const c of colours(b)) if (!hubSet.has(c)) bad.push(`${name} #${c.toString(16).padStart(6, '0')} not in hub`);
  // control: the merged-out grey (#8a8494 shares a LUT cell with #8a8496) must be reported if a bake used it
  const ctl = sets.every((S) => !S.has(0x8a8494)) && sets.every((S) => !S.has(0x123456));
  if (bad.length) fail('hud-on-palette', [...new Set(bad)].slice(0, 6).join('; '));
  else if (!ctl) fail('hud-on-palette', 'CONTROL PASSED: #8a8494 / #123456 are in a runtime palette, so the test cannot see an off-palette pixel');
  else pass('hud-on-palette', `${everywhere.length} HUD / dive / soul bakes use only colours present in all ${pals.length} realm runtime palettes; the title painting (back, frame, logo) is on the hub palette; #8a8494 and #123456 controls are absent`);
}

// ---- 9d. the title painting: six spokes (D10), twelve rim segments, value structure, frame budget ---------------
{
  const problems = [];
  const n = countSpokes(49), ctl8 = countSpokes(49, 8);
  if (n !== 6) problems.push(`the Wheel shows ${n} spokes (D10: six)`);
  if (TITLE.wheel.segments !== 12) problems.push(`rim of ${TITLE.wheel.segments} segments (D10: twelve)`);
  const flat = composeTitle(49), t = paintTitle(49);
  const lum = [];
  for (let i = 0; i < flat.w * flat.h; i++) lum.push(0.2126 * flat.color[i * 4] + 0.7152 * flat.color[i * 4 + 1] + 0.0722 * flat.color[i * 4 + 2]);
  lum.sort((a, b) => a - b);
  const p50 = lum[(lum.length * 0.5) | 0], p95 = lum[(lum.length * 0.95) | 0];
  let fg = 0; for (let y = 0; y < 360; y++) for (let x = 12; x < 652; x++) if (t.fg.covered(x, y)) fg++;
  const fgPct = (fg / (640 * 360)) * 100;
  // lead note R4: the placeholder frame was low-key and flat (p95 luma ~42 against ~78 for Emberwick's darkest room)
  if (p95 < 78) problems.push(`p95 luma ${p95.toFixed(1)} < 78: the frame is low-key`);
  if (p95 - p50 < 40) problems.push(`p95 - p50 = ${(p95 - p50).toFixed(1)}: the values are compressed`);
  if (fgPct < 8 || fgPct > 15) problems.push(`foreground frame covers ${fgPct.toFixed(1)}% (LOCK 5.3: 8-15%)`);
  if (t.lamps.length < 20) problems.push(`only ${t.lamps.length} lit niches`);
  // controls: an 8-spoke bake must count 8 (the count is real), and the dark half of the same frame must fail the luma test
  const ctlLum = lum[(lum.length * 0.45) | 0];
  if (problems.length) fail('title-painting', problems.join('; '));
  else if (ctl8 !== 8) fail('title-painting', `CONTROL: an 8-spoke Wheel counted ${ctl8} spokes`);
  else if (ctlLum >= 78) fail('title-painting', 'CONTROL PASSED: the frame\'s dark half also clears the luma bar');
  else pass('title-painting', `the Wheel has ${n} spokes and ${TITLE.wheel.segments} rim segments (an 8-spoke bake counts ${ctl8}: caught); luma p50 ${p50.toFixed(0)} / p95 ${p95.toFixed(0)} (bar 78; the frame's 45th percentile is ${ctlLum.toFixed(0)}: fails, as it must); frame covers ${fgPct.toFixed(1)}% (8-15%); ${t.lamps.length} lit niches`);
}

// ---- 9e. HUD numbers come from DESIGN_LOCK -------------------------------------------------------------------------
{
  const lock = JSON.parse(read('docs/design/DESIGN_LOCK.json'));
  const { HUD_NUMBERS } = await import('../../src/game/scenes/play.js');
  const find = (o, key) => { if (!o || typeof o !== 'object') return undefined; if (key in o) return o[key]; for (const v of Object.values(o)) { const r = find(v, key); if (r !== undefined) return r; } return undefined; };
  const fh = find(lock.player, 'fading_health'), em = find(lock.player, 'ember'), hl = lock.palettes.hero.heart_light;
  const run = newRun(100);
  const swapF = Number(String(lock.mask_rules.swap).match(/(\d+)\s*f/)?.[1]);
  const want = { fadingConvertPct: fh.convert_pct, fadingDelayF: fh.drain_delay_f, fadingDrainPerS: fh.drain_hp_per_s, emberRegenF: em.regen_f, heartRadiusFull: hl.radius_full_hp, heartRadiusLow: hl.radius_10pct_hp, greedJoss: lock.run.realm_afflictions.preta_craving.greed_threshold_joss };
  const cmp = (got) => Object.entries(want).filter(([k, v]) => Math.abs(got[k] - v) > 1e-9).map(([k, v]) => `${k} ${got[k]} != ${v}`);
  const bad = cmp(HUD_NUMBERS);
  if (run.emberMax !== em.max || run.embers !== em.max) bad.push(`a new run has ${run.embers}/${run.emberMax} Embers (lock ${em.max})`);
  if (run.swapCdMax !== swapF) bad.push(`swap cooldown ${run.swapCdMax} f (lock ${swapF})`);
  if (run.masks.length !== lock.mask_rules.carried) bad.push(`${run.masks.length} mask slots (lock ${lock.mask_rules.carried})`);
  if (RING.steps < 32) bad.push('the HP ring has fewer than 32 arc steps');
  const ctl = cmp({ ...HUD_NUMBERS, fadingConvertPct: 70 });
  if (bad.length) fail('hud-numbers', bad.join('; '));
  else if (!ctl.length) fail('hud-numbers', 'CONTROL PASSED: a 70% Fading conversion compared equal');
  else pass('hud-numbers', `Fading ${want.fadingConvertPct}% / ${want.fadingDelayF} f / ${want.fadingDrainPerS} per s, Ember ${em.max} x ${em.regen_f} f, swap ${swapF} f, heart-light ${hl.radius_full_hp} -> ${hl.radius_10pct_hp} px, greed ${want.greedJoss} Joss: all equal to DESIGN_LOCK; control (70%) caught`);
}

// ---- 10. browser: UI fixture palette + scene flow -------------------------------------------------------
if (!process.argv.includes('--node')) {
  const { startServer } = await import('../serve.mjs');
  const { withBrowser } = await import('../cdp.mjs');
  const { decodePng } = await import('../png.mjs');
  const HUB_PAL = new Set(runtimePalette(paletteFor('hub')).palette);
  const server = await startServer({ quiet: true });
  try {
    // 10a. every UI fixture page keeps every final pixel on the runtime palette
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      await page.goto(`${server.url}tools/fixtures/ui-test.html`);
      await page.waitFor('window.__game && window.__game.ready', 'the UI fixture', 60000);
      const res = [];
      for (const p of ['kit', 'hud', 'hud-deva', 's9a', 'cards', 'dialogue', 'title', 'dive', 'fades']) { await page.eval(`__game.goto(${JSON.stringify(p)})`); await page.eval('(__game.step(30), true)'); res.push([p, await page.eval('__game.cheat("palette")')]); }
      const ctl = await page.eval('__game.cheat("palette", "control")');
      const off = res.filter(([, r]) => r.off > 0);
      const errs = page.errors.slice();
      if (errs.length) fail('ui-palette', `page errors: ${errs.slice(0, 4).join(' | ')}`);
      else if (off.length) fail('ui-palette', off.map(([p, r]) => `${p}: ${r.off} px off-palette (${r.samples.join(' ')})`).join('; '));
      else if (!(ctl.off >= 64)) fail('ui-palette', `CONTROL PASSED: an off-palette 8x8 rect was not caught (${ctl.off})`);
      else pass('ui-palette', `UI fixture pages ${res.map(([p]) => p).join('/')}: 0 off-palette pixels in 'final' (${res[0][1].palette} colours); planted #123456 rect caught (${ctl.off} px)`);
      // 10a'. the WebAudio graph: every recipe rendered offline through the real engine
      const au = await page.eval('__game.cheat("audio")');
      const sil = await page.eval('__game.cheat("audio-silent")');
      const quiet = Object.entries(au).filter(([k, r]) => k !== 'repeat' && (!(r.peak > 0.004) || r.nan > 0 || r.peak > 1.0));
      if (quiet.length) fail('sfx-render', quiet.map(([k, r]) => `${k} ${JSON.stringify(r)}`).join('; '));
      else if (!au.repeat?.same) fail('sfx-render', 'the same seed rendered differently');
      else if (!(sil.silent.peak === 0)) fail('sfx-render', `CONTROL PASSED: an engine that played nothing rendered peak ${sil.silent.peak}`);
      else pass('sfx-render', `${Object.keys(au).length - 1} sounds rendered through the engine graph on an OfflineAudioContext: all audible (peak ${Math.min(...Object.entries(au).filter(([k]) => k !== 'repeat').map(([, r]) => r.peak))}..${Math.max(...Object.entries(au).filter(([k]) => k !== 'repeat').map(([, r]) => r.peak))}), no NaN, under the limiter; same seed renders identically; silent-engine control is silent`);
    });
    // 10b. the flow in the real game (fresh profile, swiftshader, stepped): a scripted run walks
    //      title -> hub -> dive -> room -> (door) room -> death -> hub twice, through named places (cheat
    //      'warp'), never hard-coded pixels. Control: the same script with one edge rerouted must NOT pass.
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      const info = () => page.eval('__game.info()');
      const step = (n) => page.eval(`(__game.step(${n}), true)`);
      /** step until the predicate holds (checked every 5 ticks); false on timeout */
      const until = async (js, max = 900) => { for (let t = 0; t < max; t += 5) { if (await page.eval(`(() => { const i = __game.info(); return !!(${js}); })()`)) return true; await step(5); } return false; };
      const settle = () => until('!i.shell.transition', 120);
      /** walk out through the room's exit door; false when the room has none */
      const walkOut = async () => {
        // R5: the hub's Descent Gate is taken with E only (one rule, round-4 fresh-observer); rooms are walked out of
        if ((await info()).scene === 'hub') {
          const g = await page.eval('__game.cheat("warp", "gate")');
          if (!g || g.error) return false;
          await page.eval('(__game.step(2), __game.input.tap("interact"), __game.step(2), true)');
          return true;
        }
        const at = await page.eval('__game.cheat("warp", "exit")');
        if (!at || at.error) return false;
        const dir = at.side === 'left' ? 'left' : at.side === 'right' ? 'right' : null;
        if (dir) await page.eval(`(__game.input.hold("${dir}"), true)`);
        await step(70);
        await page.eval('(__game.input.releaseAll(), true)');
        return true;
      };
      /** one scripted run from the title; returns what happened */
      const play = async (label) => {
        const seen = [], notes = [], problems = [];
        const mark = async (want) => { const i = await info(); seen.push(i.scene); if (i.scene !== want) problems.push(`${label}: expected ${want}, in ${i.scene} (${JSON.stringify(i.shell.flow.log.slice(-3))})`); return i; };
        await page.goto(`${server.url}index.html?paused=1&seed=7&mute=1`);
        await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
        let i = await mark('title');
        const titleHash = await page.eval('__game.hash()');
        if (i.shell.title?.canContinue) problems.push(`${label}: a fresh save offers CONTINUE`);
        // one OK press on a fresh save starts a journey
        await page.eval('(__game.step(20), __game.input.tap("jump"), __game.step(2), true)');
        i = await info(); if (!i.shell.transition) problems.push(`${label}: OK on the title started no transition`);
        await until('i.scene === "hub" && !i.shell.transition', 200);
        i = await mark('hub');
        if (!i.player) problems.push(`${label}: no player in the hub`);
        if (i.run) problems.push(`${label}: a run exists before the Descent Gate`);
        for (let death = 1; death <= 2; death++) {
          // the Descent Gate: walked through, not goto
          if (!(await walkOut())) { problems.push(`${label}: the hub has no exit door to walk through`); break; }
          await until('i.scene !== "hub"', 200);
          i = await mark('dive');
          if (i.run?.day !== 1) problems.push(`${label}: the dive is day ${i.run?.day}`);
          if (death === 1 && i.shell.save.runs !== 1) problems.push(`${label}: runs ${i.shell.save.runs} after the first descent`);
          await until('i.scene === "room" && !i.shell.transition', 600);
          i = await mark('room');
          if (i.run?.day !== 2) problems.push(`${label}: the first room is day ${i.run?.day}`);
          const firstRoom = i.room;
          // a door to the next day (rooms without an exit yet skip this leg; it is reported, not hidden)
          // INTEGRATOR R4: the first room is Lantern Street with live enemies now. This leg checks the FLOW (day, hp
          // carry), not the fight, so the hero is untouchable while it walks to the door (god: enemy boxes cannot
          // hit; the 'hurt' cheat still goes through Fading health). God is off again before the death below.
          await page.eval('__game.cheat("hurt", 30)');
          await page.eval('__game.cheat("god", true)');
          const hpBefore = (await info()).player?.hp;
          if (await walkOut()) {
            await until('i.run && i.run.day === 3 && !i.shell.transition', 300);
            i = await mark('room');
            if (i.run?.day !== 3) problems.push(`${label}: after a door the day is ${i.run?.day}`);
            if (i.player?.hp !== hpBefore) problems.push(`${label}: hp ${hpBefore} did not carry through the door (${i.player?.hp})`);
          } else { seen.push('room'); notes.push(`room '${firstRoom}' has no exit door: door leg skipped`); }
          // death -> the rebirth sequence -> the hub, one more bead
          await settle();
          await page.eval('__game.cheat("god", false)');
          await page.eval('(__game.cheat("hp", 0), __game.step(1), true)');
          // INTEGRATOR R4: the hero kneels and dissolves for TUNING.combat.deathF (88) ticks before the death scene fades in
          await until('i.scene === "death"', 260);
          i = await mark('death');
          const t0 = (await info()).tick;
          await until('i.shell.death && i.shell.death.phase === "lights"', 200);
          const lightsHash = await page.eval('__game.hash()');
          if (lightsHash === titleHash) problems.push(`${label}: the death frame hashes like the title`);
          await until('i.scene === "hub" && !i.shell.transition', 700);
          i = await mark('hub');
          const took = i.tick - t0;
          if (i.shell.save.deaths !== death) problems.push(`${label}: deaths ${i.shell.save.deaths} after death ${death}`);
          if (i.shell.play?.dialogue?.speaker !== 'Bo') problems.push(`${label}: Bo does not speak after rebirth (${JSON.stringify(i.shell.play?.dialogue)})`);
          if (i.run) problems.push(`${label}: the run survived death`);
          if (took < 240 || took > 420) problems.push(`${label}: death to the hub took ${took} ticks (the sequence is about 6 s)`);
          notes.push(`death ${death}: ${took} ticks`);
          // dismiss Bo's line (skip the typewriter, then close) before walking on
          await page.eval('(__game.input.tap("jump"), __game.step(3), __game.input.tap("jump"), __game.step(3), true)');
        }
        i = await info();
        return { seen, notes, problems, flow: i.shell.flow, deaths: i.shell.save.deaths, errs: page.errors.slice() };
      };
      const real = await play('run');
      // the pause menu follows the harness rules (checked on the hub the run ended in)
      await page.eval('__game.cheat("menu", "pause")');
      const menuOpen = (await info()).shell.menu.pause;
      await page.eval('__game.cheat("menu", "close")');
      const menuClosed = !(await info()).shell.menu.pause;
      // after two deaths the title offers CONTINUE and one OK press takes it
      await page.eval('__game.goto("title")');
      await page.eval('(__game.step(20), true)');
      const t2 = (await info()).shell.title;
      // control: break one transition (the Descent Gate skips the dive) and replay the first leg
      await page.eval('__game.cheat("flow", "hub", "descend", "room")');
      await page.eval('(__game.input.tap("jump"), __game.step(2), true)');
      await until('i.scene === "hub" && !i.shell.transition', 200);
      const bWalk = await walkOut();
      await until('i.scene !== "hub"', 200);
      const broken = await info();
      const expect = ['title', 'hub', 'dive', 'room', 'room', 'death', 'hub', 'dive', 'room', 'room', 'death', 'hub'];
      const problems = real.problems.slice();
      if (real.seen.join(' ') !== expect.join(' ')) problems.push(`scenes seen: ${real.seen.join(' ')}`);
      if (real.deaths !== 2) problems.push(`deaths ${real.deaths} after two deaths`);
      if (!menuOpen || !menuClosed) problems.push(`pause menu open ${menuOpen} / closed ${menuClosed}`);
      if (!t2?.canContinue || t2.item !== 'CONTINUE') problems.push(`the title after two deaths: ${JSON.stringify(t2)}`);
      if (real.errs.length) problems.push(`page errors: ${real.errs.slice(0, 3).join(' | ')}`);
      if (problems.length) fail('scene-flow', problems.slice(0, 6).join('; '));
      else if (!bWalk || broken.scene === 'dive') fail('scene-flow', `CONTROL PASSED: with hub.descend rerouted to room the gate still reached '${broken.scene}' (walked ${bWalk})`);
      else pass('scene-flow', `scripted run: ${real.seen.join(' -> ')}; deaths 0 -> 1 -> 2, dive is day 1, first room day 2, door day 3 with hp carried, Bo speaks at each rebirth (${real.notes.join('; ')}); CONTINUE offered after a death; control: hub.descend rerouted to room lands in '${broken.scene}', not the dive (caught)`);
    });
    // 10c. pause menu <-> loop (R3 FIXER): menu keys never replay as gameplay after an Esc resume; the
    //      loop's pause flag is the one source of truth (harness resume closes the menu; P while the GL
    //      context is lost opens nothing). Real CDP key events on a running loop.
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      const { sleep } = await import('../cdp.mjs');
      const KEYS = { Escape: ['Escape', 27], ArrowDown: ['ArrowDown', 40], Space: [' ', 32], KeyP: ['p', 80] };
      const key = async (code) => {
        const [k, vk] = KEYS[code];
        await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: k, windowsVirtualKeyCode: vk });
        await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k, windowsVirtualKeyCode: vk });
        await sleep(80);
      };
      await page.goto(`${server.url}index.html?scene=room&room=test&seed=7&mute=1&save=0`);
      await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000);
      await page.waitFor('__game.info().tick >= 30', 'the loop to run 30 ticks', 30000);
      // jump detector: lowest y over 1.2 s of real time after a key sequence
      const jumpAfter = async (seq) => {
        const y0 = (await page.eval('__game.info().player')).y;
        await page.eval('window.__minY = 1e9; window.__iv = setInterval(() => { const p = __game.info().player; if (p) __minY = Math.min(__minY, p.y); }, 10); true');
        for (const c of seq) await key(c);
        // wait for 45 sim ticks (a full jump arc), not a fixed time: under load swiftshader runs few frames
        const t0 = await page.eval('__game.info().tick');
        await page.waitFor(`__game.info().tick >= ${t0} + 45`, '45 ticks after the keys', 30000).catch(() => null);
        const minY = await page.eval('(clearInterval(__iv), __minY)');
        return { y0, minY, jumped: minY < y0 - 8 };
      };
      const problems = [];
      const menuSeq = await jumpAfter(['Escape', 'ArrowDown', 'Space', 'Escape', 'Escape']);
      const st = await page.eval('({ paused: __game.paused(), menu: __game.info().shell.menu.pause })');
      if (menuSeq.jumped) problems.push(`Esc, Down, Space (Settings), Esc, Esc resume made the hero jump (y ${menuSeq.y0} -> ${menuSeq.minY})`);
      if (st.paused || st.menu) problems.push(`after the Esc resume: paused ${st.paused}, menu ${st.menu}`);
      // key pause, then a harness resume: the menu must close with it
      await key('KeyP');
      const opened = await page.eval('__game.info().shell.menu.pause');
      await page.eval('(__game.pause(false), true)');
      await page.waitFor('!__game.info().shell.menu.pause', 'the menu to close after a harness resume', 5000).catch(() => null);
      const afterHarness = await page.eval('({ paused: __game.paused(), menu: __game.info().shell.menu.pause })');
      if (!opened) problems.push('P did not open the pause menu');
      if (afterHarness.paused || afterHarness.menu) problems.push(`P then __game.pause(false): paused ${afterHarness.paused}, menu still ${afterHarness.menu}`);
      // control: Space pressed in play (not in the menu) must jump, so the detector can see a jump
      const ctl = await jumpAfter(['Space']);
      // P while the context is lost opens no menu; after restore the loop runs with no menu
      // (swiftshader rebuilds shaders for a few seconds after a restore: wait for ticks, not a fixed sleep)
      await page.eval('(() => { window.__gl = document.getElementById("game").getContext("webgl2"); window.__lose = __gl.getExtension("WEBGL_lose_context"); __lose.loseContext(); return true; })()');
      await page.waitFor('__game.info().render.lost === true', 'the context loss to land', 15000);
      await key('KeyP');
      const lostMenu = await page.eval('__game.info().shell.menu.pause');
      // a frame read while lost must fail loudly, not return a black frame that hashes like any other lost frame
      const lostHash = await page.eval('__game.hash()').then((h) => `returned ${h}`, (e) => (/context is lost/.test(String(e)) ? 'threw' : `threw ${e}`));
      await page.eval('(__lose.restoreContext(), true)');
      await page.waitFor('!__gl.isContextLost() && document.getElementById("ctx-lost").hidden', 'context restore', 15000);
      const t0 = await page.eval('__game.info().tick');
      await page.waitFor(`__game.info().tick > ${t0} + 20`, 'ticks after restore', 30000).catch(() => null);
      const restored = await page.eval('({ paused: __game.paused(), menu: __game.info().shell.menu.pause })');
      if (lostMenu) problems.push('P while the context was lost opened the pause menu');
      if (lostHash !== 'threw') problems.push(`__game.hash() while the context was lost ${lostHash}`);
      const restoredHash = await page.eval('__game.hash()').catch((e) => `threw ${e}`);
      if (!/^[0-9a-f]{8}$/.test(String(restoredHash))) problems.push(`CONTROL: __game.hash() after restore gave ${restoredHash}`);
      if (restored.paused || restored.menu) problems.push(`after restore: paused ${restored.paused}, menu ${restored.menu}`);
      const errs = page.errors.slice();
      if (errs.length) problems.push(`page errors: ${errs.slice(0, 3).join(' | ')}`);
      if (problems.length) fail('pause-resume', problems.join('; '));
      else if (!ctl.jumped) fail('pause-resume', `CONTROL PASSED: Space in play did not register as a jump (y ${ctl.y0} -> ${ctl.minY}), so the detector is blind`);
      else pass('pause-resume', `menu keys (Down, Space, Esc) then Esc resume: no jump (y ${menuSeq.y0} min ${menuSeq.minY}); P then __game.pause(false) closes the menu; P while the context is lost opens none, hash() while lost throws (after restore it works), and the loop runs after restore; Space-in-play control jumped (y ${ctl.y0} -> ${ctl.minY})`);
    });
    // 10d. saved Quality applies when the URL names none (R3 FIXER: parseFlags' default 'med' used to win);
    //      q= in the URL wins over it (control); save=0 ignores storage
    await withBrowser({ gpu: 'swiftshader' }, async (page) => {
      const boot = async (q) => { await page.goto(`${server.url}index.html?paused=1&scene=room&room=test&seed=7${q}`); await page.waitFor('window.__game && window.__game.ready', 'the game to boot', 60000); return page.eval('__game.perf().quality'); };
      await boot('');
      await page.eval('(async () => { const m = await import("./src/game/settings.js"); const st = m.createSettingsStore(); const s = st.load(); s.quality = "low"; return st.save(s); })()');
      const saved = await boot(''), url = await boot('&q=high'), mem = await boot('&save=0');
      const errs = page.errors.slice();
      if (errs.length) fail('saved-quality', `page errors: ${errs.slice(0, 3).join(' | ')}`);
      else if (saved !== 'low') fail('saved-quality', `saved 'low', reload without q -> renderer runs ${saved}`);
      else if (url !== 'high') fail('saved-quality', `CONTROL: q=high in the URL gave ${url}`);
      else if (mem !== 'med') fail('saved-quality', `save=0 still read the saved quality (${mem})`);
      else pass('saved-quality', `saved 'low' + reload without q -> ${saved}; q=high in the URL -> ${url} (control); save=0 ignores storage -> ${mem}`);
    });
  } finally { await server.close(); }
}

if (failed) { console.log(`shell: ${failed} check(s) failed`); process.exit(1); }
console.log('shell: all checks passed');
