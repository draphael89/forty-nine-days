#!/usr/bin/env node
// fnd: launch, check and drive Forty-Nine Days for verification. No dependencies (Node 22+).
//
// VERIFICATION SCAFFOLDING. Nothing in the game imports this file. It starts a static server for this
// checkout and Playwright's chrome-headless-shell (never the system Chrome), then drives the page over
// the DevTools protocol with real key and mouse events and reads state through window.__game.
//
//   fnd launch [--run NAME] [--query 'paused=1&mute=1'] [--evidence DIR]
//   fnd doctor                      read-only health check; exit 0 only when the instance is worth driving
//   fnd open [QUERY]                (re)load index.html?QUERY on the same browser profile
//   fnd info [dotted.path]          __game.info(), or one part of it
//   fnd press CODE [--times N] [--hold N] [--after N]   real keydown, N ticks, keyup, N ticks (KeyboardEvent.code)
//   fnd hold CODE --until 'JS using i' [--max-ticks N]  keydown, step until true, keyup (walk somewhere)
//   fnd click [left|right|back|forward] [--x X --y Y] [--hold N] [--after N]
//   fnd key down|up CODE            a bare key event (for chords; pair every down with an up)
//   fnd step N                      advance N simulation ticks (loop must be paused)
//   fnd until 'JS using i' [--max-ticks N] [--timeout MS] [--chunk N]   step or poll until true
//   fnd fight [--max-ticks N]       keys-only bot for a room's waves; reports why it stopped
//   fnd rt on|off                   run the loop in real time / pause it again
//   fnd shot NAME [--view final] [--page]    PNG of the game frame + info JSON into the evidence dir
//   fnd storage [key]               the page's localStorage (the save and the settings)
//   fnd errors                      page errors and console warnings since the last open
//   fnd eval 'JS'                   escape hatch; logged as eval in the action log
//   fnd runs                        runs of this checkout
//   fnd stop [--run NAME]           kill what this run started, remove its scratch, keep the evidence
//
// 'JS using i': an expression where i is __game.info(), e.g. 'i.scene === "hub" && !i.shell.transition'.
// Every command takes --run NAME (default "default"). Run dirs are per checkout, so two checkouts never
// share an instance. FND_VERIFY_DIR moves the base dir (default: <os tmp>/forty-nine-days-verify).

import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync, rmSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync, statSync, openSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, normalize, extname, dirname, sep, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const REPO = resolve(dirname(SELF), '..', '..', '..', '..');
const DEFAULT_QUERY = 'paused=1&mute=1';
const PAUSE_CODES = new Set(['Escape', 'KeyP']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- arguments ----------------------------------------------------------------------------------
const BOOL = new Set(['page', 'json', 'force']);
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); if (BOOL.has(k)) opt[k] = true; else opt[k] = argv[++i] ?? ''; }
    else pos.push(a);
  }
  return { pos, opt };
}
const { pos: POS, opt: OPT } = parseArgs(process.argv.slice(3));
const CMD = process.argv[2] ?? 'help';

// ---- where a run lives ---------------------------------------------------------------------------
const BASE = process.env.FND_VERIFY_DIR ? resolve(process.env.FND_VERIFY_DIR) : join(tmpdir(), 'forty-nine-days-verify');
const CHECKOUT = `${basename(REPO)}-${createHash('sha1').update(REPO).digest('hex').slice(0, 8)}`;
const RUN = String(OPT.run ?? process.env.FND_RUN ?? 'default');
if (!/^[a-z0-9_-]{1,40}$/i.test(RUN)) fail(`bad run name '${RUN}' (letters, digits, - and _)`);
const RUNS_DIR = join(BASE, CHECKOUT, 'runs');
const RUN_DIR = join(RUNS_DIR, RUN);
const STATE_FILE = join(RUN_DIR, 'state.json');

function fail(msg, code = 1) { console.error(`fnd: ${msg}`); process.exit(code); }
function readState(dir = RUN_DIR) { try { return JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')); } catch { return null; } }
function writeState(s) { writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)); }
function needState() {
  const s = readState();
  if (!s) fail(`no run '${RUN}' for this checkout (${RUN_DIR}). Start one with: fnd launch${RUN === 'default' ? '' : ` --run ${RUN}`}`);
  return s;
}
const alive = (pid) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch { return false; } };
const cmdline = (pid) => { try { return execFileSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' }).trim(); } catch { return ''; } };
/** PIDs whose command line names this run's directory: the only processes stop may kill. */
function ownPids(dir) {
  let out = '';
  try { out = execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8', maxBuffer: 16 << 20 }); } catch { return []; }
  return out.split('\n').map((l) => l.trim()).filter((l) => l.includes(dir)).map((l) => Number(l.split(/\s+/, 1)[0])).filter((p) => p && p !== process.pid);
}

// ---- the static server (runs as a detached child: `fnd.mjs __serve`) -------------------------------
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css',
  '.md': 'text/markdown; charset=utf-8', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
function serve(root, token, portFile, logFile) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    try {
      let file = normalize(join(root, path));
      if (file !== root && !file.startsWith(root + sep)) throw Object.assign(new Error('forbidden'), { code: 403 });
      if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store', 'x-fnd-run': token });
      res.end(body);
    } catch (e) {
      const code = e.code === 403 ? 403 : 404;
      if (path !== '/favicon.ico') appendFileSync(logFile, `${code} ${path}\n`);
      res.writeHead(code, { 'content-type': 'text/plain', 'x-fnd-run': token }).end(code === 403 ? 'forbidden' : 'not found');
    }
  });
  server.listen(0, '127.0.0.1', () => writeFileSync(portFile, String(server.address().port)));
}

// ---- the browser ---------------------------------------------------------------------------------
function findBrowser() {
  if (process.env.CHROME_HEADLESS) return process.env.CHROME_HEADLESS;
  for (const base of [join(homedir(), 'Library', 'Caches', 'ms-playwright'), join(homedir(), '.cache', 'ms-playwright')]) {
    const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
    for (const d of dirs) for (const sub of ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell-mac-x64', 'chrome-headless-shell-linux64']) {
      const p = join(base, d, sub, 'chrome-headless-shell');
      if (existsSync(p)) return p;
    }
  }
  fail('no headless Chromium found. Install one with `npx playwright install chromium-headless-shell`, or set CHROME_HEADLESS. Never point it at the system Google Chrome.');
}

/** One DevTools session on the run's page. Always close() it: an open socket keeps Node alive. */
async function connect(state) {
  let targets;
  if (!state.cdpPort) throw new Error(`run '${RUN}' has no browser (its launch did not finish). Run: fnd stop, then fnd launch`);
  try { targets = await (await fetch(`http://127.0.0.1:${state.cdpPort}/json/list`, { signal: AbortSignal.timeout(5000) })).json(); }
  catch { throw new Error(`the browser of run '${RUN}' does not answer on port ${state.cdpPort}. Run: fnd doctor`); }
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('the browser has no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('devtools socket failed')); });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(String(m.data));
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.j(new Error(msg.error.message)) : p.r(msg.result); }
  };
  const send = (method, params = {}) => new Promise((r, j) => { const id = nextId++; pending.set(id, { r, j }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expr) => {
    const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    return res.result.value;
  };
  return { send, evaluate, url: page.url, close() { ws.onmessage = null; ws.close(); } };
}

// Runs at document start on every `open`: records what the page reports. Observation only.
const COLLECTOR = `(() => {
  if (window.__fnd) return;
  const log = [];
  window.__fnd = { log, loadedAt: Date.now() };
  const push = (type, text) => { if (log.length < 200) log.push({ type, text: String(text).slice(0, 2000), at: Date.now() }); };
  addEventListener('error', (e) => { const t = e.target; if (t && t !== window && (t.src || t.href)) push('load', (t.src || t.href)); else push('error', (e.error && e.error.stack) || e.message); }, true);
  addEventListener('unhandledrejection', (e) => push('rejection', (e.reason && e.reason.stack) || e.reason));
  for (const k of ['error', 'warn']) { const o = console[k].bind(console); console[k] = (...a) => { push(k, a.map((x) => (x && x.stack) || String(x)).join(' ')); o(...a); }; }
})()`;

const BRIEF = `(() => { const g = window.__game; if (!g || !g.ready) return { ready: false }; const i = g.info();
  return { ready: true, scene: i.scene, room: i.room, tick: i.tick, paused: i.paused, transition: i.shell && i.shell.transition ? i.shell.transition.phase : null, pauseMenu: !!(i.shell && i.shell.menu && i.shell.menu.pause) }; })()`;

async function openPage(cdp, state, query) {
  const url = `${state.serverUrl}index.html${query ? `?${query}` : ''}`;
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: COLLECTOR });
  await cdp.send('Page.navigate', { url });
  const t0 = Date.now();
  for (;;) {
    const s = await cdp.evaluate(`(() => { const b = document.getElementById('boot-error'); return { ready: !!(window.__game && window.__game.ready), boot: b && !b.hidden ? b.textContent : null, href: location.href }; })()`).catch(() => null);
    if (s?.boot) throw new Error(`the game showed its boot error:\n${s.boot}`);
    if (s?.ready && s.href === url) break;
    if (Date.now() - t0 > 30000) throw new Error(`timed out after 30 s waiting for window.__game.ready at ${url}`);
    await sleep(100);
  }
  state.query = query; state.url = url; state.openedAt = Date.now();
  writeState(state);
  return url;
}

// ---- evidence ------------------------------------------------------------------------------------
function logAction(state, entry) {
  mkdirSync(state.evidence, { recursive: true });
  appendFileSync(join(state.evidence, 'actions.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
}
/** Run one driving command inside a session, with the brief state before and after written to the action log. */
async function act(name, args, fn) {
  const state = needState();
  const cdp = await connect(state);
  try {
    const before = await cdp.evaluate(BRIEF).catch(() => null);
    const result = await fn(cdp, state, before);
    const after = await cdp.evaluate(BRIEF).catch(() => null);
    logAction(state, { cmd: name, args, before, after, ...(result !== undefined ? { result } : {}) });
    console.log(JSON.stringify({ ok: true, cmd: name, ...(result !== undefined ? { result } : {}), after }));
  } finally { cdp.close(); }
}

// ---- real input ----------------------------------------------------------------------------------
function keyParams(code) {
  const named = { Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9], Backspace: ['Backspace', 8], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], ShiftLeft: ['Shift', 16], ShiftRight: ['Shift', 16] };
  let m;
  if (named[code]) return { code, key: named[code][0], windowsVirtualKeyCode: named[code][1] };
  if ((m = /^Key([A-Z])$/.exec(code))) return { code, key: m[1].toLowerCase(), windowsVirtualKeyCode: m[1].charCodeAt(0) };
  if ((m = /^Digit([0-9])$/.exec(code))) return { code, key: m[1], windowsVirtualKeyCode: m[1].charCodeAt(0) };
  fail(`unknown key code '${code}'. Use KeyboardEvent.code names: ArrowLeft ArrowRight ArrowUp ArrowDown Space Enter Escape Tab Backspace ShiftLeft KeyA..KeyZ Digit0..Digit9`);
}
const keyEvent = (cdp, type, code) => cdp.send('Input.dispatchKeyEvent', { type: type === 'down' ? 'rawKeyDown' : 'keyUp', ...keyParams(code) });
const BUTTONS = { left: 1, right: 2, back: 8, forward: 16 };
function mouseEvent(cdp, type, button, x, y) {
  if (!BUTTONS[button]) fail(`unknown mouse button '${button}' (left right back forward)`);
  return cdp.send('Input.dispatchMouseEvent', { type: type === 'down' ? 'mousePressed' : 'mouseReleased', x, y, button, buttons: type === 'down' ? BUTTONS[button] : 0, clickCount: 1 });
}
/**
 * How a press is timed. 'step': the loop is paused by the harness, so ticks are stepped (deterministic).
 * 'menu': the game's own pause menu is open; it reads DOM key events and the simulation must not move.
 * 'live': the loop runs in real time.
 */
function pressMode(before, code) {
  if (!before?.ready) fail('the game is not ready. Run: fnd doctor');
  if (before.pauseMenu) return 'menu';
  if (!before.paused) return 'live';
  if (code && PAUSE_CODES.has(code)) fail(`${code} toggles the loop's pause, so on a stepped (paused=1) page it would start real time instead of opening the pause menu. Run \`fnd rt on\` first, then press ${code}.`);
  return 'step';
}
async function pressed(cdp, before, code, down, up) {
  const mode = pressMode(before, code);
  const hold = Math.max(1, Number(OPT.hold ?? 2) | 0), after = Math.max(0, Number(OPT.after ?? 1) | 0);
  await down();
  if (mode === 'step') await cdp.evaluate(`__game.step(${hold})`); else await sleep(mode === 'menu' ? 40 : Math.round(hold * 1000 / 60) + 40);
  await up();
  if (mode === 'step') { if (after) await cdp.evaluate(`__game.step(${after})`); } else await sleep(60);
  return { mode, ...(mode === 'step' ? { ticks: hold + after } : {}) };
}

// ---- doctor --------------------------------------------------------------------------------------
function newestSource() {
  let newest = statSync(join(REPO, 'index.html')).mtimeMs, file = 'index.html';
  const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else { const m = statSync(p).mtimeMs; if (m > newest) { newest = m; file = p.slice(REPO.length + 1); } } } };
  walk(join(REPO, 'src'));
  return { newest, file };
}
function gitRev() {
  try {
    const head = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['-C', REPO, 'status', '--porcelain', '--', 'index.html', 'src', 'assets'], { encoding: 'utf8' }).trim() !== '';
    return `${head}${dirty ? '+dirty' : ''}`;
  } catch { return 'unknown'; }
}
async function doctor() {
  const checks = [];
  const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); return !!ok; };
  const state = readState();
  const out = { run: RUN, runDir: RUN_DIR, checkout: REPO, rev: gitRev(), ok: false, checks };
  const done = () => { out.ok = checks.every((c) => c.ok); console.log(JSON.stringify(out, null, 2)); process.exit(out.ok ? 0 : 1); };
  if (!check('run exists', state, state ? `launched ${state.createdAt}` : `no state at ${STATE_FILE}; run fnd launch`)) done();
  out.evidence = state.evidence; out.url = state.url;
  check('server process is ours', alive(state.serverPid) && cmdline(state.serverPid).includes(RUN_DIR), `pid ${state.serverPid}`);
  check('browser process is ours', alive(state.browserPid) && cmdline(state.browserPid).includes(RUN_DIR), `pid ${state.browserPid}`);
  let served = null;
  try { const r = await fetch(`${state.serverUrl}index.html`, { signal: AbortSignal.timeout(3000) }); served = { token: r.headers.get('x-fnd-run'), body: await r.text() }; } catch { /* reported below */ }
  check('port answers with this run\'s token', served && served.token === state.token, `${state.serverUrl} ${served ? (served.token === state.token ? 'token matches' : 'another server owns this port') : 'no answer'}`);
  check('serves this checkout', served && served.body === readFileSync(join(REPO, 'index.html'), 'utf8'), REPO);
  let page = null;
  try {
    const targets = await (await fetch(`http://127.0.0.1:${state.cdpPort}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
    page = targets.find((t) => t.type === 'page') ?? null;
  } catch { /* reported below */ }
  if (!check('devtools answers', page, `port ${state.cdpPort}`)) done();
  check('page is this run\'s game', page.url.startsWith(state.serverUrl), page.url);
  const cdp = await connect(state);
  let p;
  try {
    p = await cdp.evaluate(`(() => { const g = window.__game, b = document.getElementById('boot-error'), c = document.getElementById('ctx-lost'); const i = g && g.ready ? g.info() : null;
      return { ready: !!(g && g.ready), boot: b && !b.hidden ? b.textContent.slice(0, 600) : null, ctxLost: !!(c && !c.hidden), collector: !!window.__fnd, errors: window.__fnd ? window.__fnd.log.filter((e) => e.type !== 'warn').length : null, warnings: window.__fnd ? window.__fnd.log.filter((e) => e.type === 'warn').length : null,
        scene: i && i.scene, room: i && i.room, tick: i && i.tick, paused: i && i.paused, seed: i && i.seed, stubs: i && i.stubs || null, storage: i && i.shell.save.storage, lastLoad: i && i.shell.save.lastLoad, pauseMenu: !!(i && i.shell.menu.pause), transition: i && i.shell.transition, quality: i && i.render.quality, failed: i && i.shell.failed || 0 }; })()`);
  } finally { cdp.close(); }
  out.game = p;
  check('game booted (window.__game.ready)', p.ready, p.boot ?? '');
  check('no boot error on screen', !p.boot, p.boot ?? '');
  check('graphics context alive', !p.ctxLost, '');
  check('no page errors since open', p.errors === 0, p.collector ? `${p.errors} error(s), ${p.warnings} warning(s); see fnd errors` : 'error collector missing: reload with fnd open');
  check('no scene failed to enter', !p.failed, `${p.failed} failed transition(s)`);
  check('saves go to this profile\'s localStorage', p.storage === 'localStorage' || /(^|&)save=(0|false)(&|$)/.test(state.query ?? ''), `storage: ${p.storage}`);
  const src = newestSource();
  check('page is newer than the source', src.newest <= state.openedAt, src.newest <= state.openedAt ? 'no source file changed since the page loaded' : `${src.file} changed after the page loaded; run fnd open`);
  let missing = '';
  try { missing = readFileSync(join(RUN_DIR, 'server.log'), 'utf8').trim(); } catch { /* no log yet */ }
  check('no missing files requested', missing === '', missing ? missing.split('\n').slice(0, 8).join('; ') : '');
  done();
}

// ---- stop ----------------------------------------------------------------------------------------
async function stop() {
  const state = readState();
  if (!state && !existsSync(RUN_DIR)) { console.log(JSON.stringify({ ok: true, run: RUN, stopped: false, note: 'no such run' })); return; }
  // ask the browser to close, but only while the PID on record is still this run's browser (a dead browser's port may be someone else's now)
  if (state?.cdpPort && alive(state.browserPid) && cmdline(state.browserPid).includes(RUN_DIR)) {
    try { const cdp = await connect(state); cdp.send('Browser.close').catch(() => {}); await sleep(200); cdp.close(); } catch { /* already gone */ }
  }
  // only processes whose command line names this run's directory (the profile dir and the server's port file live in it)
  let pids = ownPids(RUN_DIR);
  for (const pid of pids) { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
  for (let i = 0; i < 30 && (pids = ownPids(RUN_DIR)).length; i++) await sleep(100);
  for (const pid of pids) { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
  await sleep(100);
  const left = ownPids(RUN_DIR);
  rmSync(RUN_DIR, { recursive: true, force: true });
  const evidence = state?.evidence ?? null;
  const files = evidence && existsSync(evidence) ? readdirSync(evidence).length : 0;
  console.log(JSON.stringify({ ok: left.length === 0, run: RUN, stopped: true, processesLeft: left, removed: RUN_DIR, evidence, evidenceFiles: files }));
  if (left.length) process.exit(1);
}

// ---- commands ------------------------------------------------------------------------------------
async function launch() {
  if (Number(process.versions.node.split('.')[0]) < 22) fail(`Node 22 or later is needed (this is ${process.version})`);
  if (!existsSync(join(REPO, 'index.html')) || !existsSync(join(REPO, 'src', 'main.js'))) fail(`${REPO} is not a Forty-Nine Days checkout (no index.html / src/main.js)`);
  if (existsSync(RUN_DIR)) fail(`run '${RUN}' already exists for this checkout. Check it with \`fnd doctor\`, end it with \`fnd stop\`, or start a second one with --run OTHER.`);
  const browserBin = findBrowser();
  if (/Google Chrome\.app/.test(browserBin)) fail('CHROME_HEADLESS points at the system Google Chrome; use Playwright\'s chrome-headless-shell');
  mkdirSync(RUN_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
  const evidence = OPT.evidence ? resolve(OPT.evidence) : join(BASE, CHECKOUT, 'evidence', `${RUN}-${stamp}`);
  const state = { run: RUN, token: randomBytes(8).toString('hex'), checkout: REPO, rev: gitRev(), evidence, createdAt: new Date().toISOString(), profile: join(RUN_DIR, 'profile') };
  mkdirSync(evidence, { recursive: true });
  writeState(state);   // before anything is spawned: `fnd stop` works after a failed launch
  try {
    const portFile = join(RUN_DIR, 'server.port'), logFile = join(RUN_DIR, 'server.log');
    const server = spawn(process.execPath, [SELF, '__serve', REPO, state.token, portFile, logFile], { detached: true, stdio: 'ignore' });
    server.unref(); state.serverPid = server.pid; writeState(state);
    let port = 0;
    for (let i = 0; i < 100 && !port; i++) { try { port = Number(readFileSync(portFile, 'utf8')); } catch { await sleep(50); } }
    if (!port) throw new Error('the static server did not start');
    state.serverUrl = `http://127.0.0.1:${port}/`; writeState(state);
    const blog = openSync(join(RUN_DIR, 'browser.log'), 'a');
    const browser = spawn(browserBin, ['--headless', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--mute-audio',
      '--remote-debugging-port=0', `--user-data-dir=${state.profile}`, '--window-size=1280,720', 'about:blank'], { detached: true, stdio: ['ignore', blog, blog] });
    browser.unref(); state.browserPid = browser.pid; state.browserBin = browserBin; writeState(state);
    let cdpPort = 0;
    for (let i = 0; i < 150 && !cdpPort; i++) { try { cdpPort = Number(readFileSync(join(state.profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await sleep(100); } }
    if (!cdpPort) throw new Error('the headless browser did not start (see browser.log in the run dir)');
    state.cdpPort = cdpPort; writeState(state);
    const cdp = await connect(state);
    try {
      const url = await openPage(cdp, state, OPT.query ?? DEFAULT_QUERY);
      const after = await cdp.evaluate(BRIEF);
      logAction(state, { cmd: 'launch', args: { query: state.query, rev: state.rev, browser: basename(dirname(dirname(browserBin))) }, after });
      console.log(JSON.stringify({ ok: true, run: RUN, url, rev: state.rev, runDir: RUN_DIR, evidence, after }));
    } finally { cdp.close(); }
  } catch (e) {
    console.error(`fnd: launch failed: ${e.message}\nThe run dir is kept for inspection (${RUN_DIR}). Clean up with: fnd stop${RUN === 'default' ? '' : ` --run ${RUN}`}`);
    process.exit(1);
  }
}

const COMMANDS = {
  async __serve() { serve(process.argv[3], process.argv[4], process.argv[5], process.argv[6]); },
  launch, doctor, stop,
  async open() {
    await act('open', { query: POS[0] ?? DEFAULT_QUERY }, async (cdp, state) => ({ url: await openPage(cdp, state, POS[0] ?? DEFAULT_QUERY) }));
  },
  async info() {
    const state = needState(), cdp = await connect(state);
    try {
      let v = await cdp.evaluate('__game.info()');
      for (const k of (POS[0] ?? '').split('.').filter(Boolean)) v = v?.[k];
      console.log(JSON.stringify(v ?? null, null, 2));
    } finally { cdp.close(); }
  },
  async press() {
    const code = POS[0]; if (!code) fail('press needs a key code, e.g. fnd press ArrowDown');
    keyParams(code);
    const times = Math.max(1, Math.min(200, Number(OPT.times ?? 1) | 0));
    await act('press', { code, hold: OPT.hold, after: OPT.after, times }, async (cdp, _s, before) => {
      let r;
      for (let n = 0; n < times; n++) r = await pressed(cdp, before, code, () => keyEvent(cdp, 'down', code), () => keyEvent(cdp, 'up', code));
      return { ...r, times, ...(r.ticks ? { ticks: r.ticks * times } : {}) };
    });
  },
  /** Hold one key while stepping until an expression over info() is true. The key is always released. */
  async hold() {
    const code = POS[0], expr = OPT.until;
    if (!code || !expr) fail("usage: fnd hold CODE --until 'JS using i', e.g. fnd hold ArrowRight --until 'i.shell.play.zone === \"gate\"'");
    keyParams(code);
    const maxTicks = Number(OPT['max-ticks'] ?? 3600) | 0, chunk = Math.max(1, Number(OPT.chunk ?? 2) | 0);
    const test = `(() => { const i = __game.info(); return !!(${expr}); })()`;
    await act('hold', { code, until: expr }, async (cdp, _s, before) => {
      if (pressMode(before, code) !== 'step') fail('hold needs a stepped page: no pause menu, loop paused (fnd rt off)');
      let ticks = 0, met = false;
      await keyEvent(cdp, 'down', code);
      try {
        while (!(met = await cdp.evaluate(test)) && ticks < maxTicks) { await cdp.evaluate(`__game.step(${chunk})`); ticks += chunk; }
      } finally { await keyEvent(cdp, 'up', code).catch(() => {}); }
      await cdp.evaluate('__game.step(2)');
      if (!met) { const now = await cdp.evaluate(BRIEF); logAction(needState(), { cmd: 'hold', args: { code, until: expr }, result: { met: false, ticks }, after: now }); fail(`hold: not true after ${ticks} ticks of ${code}: ${expr}\nnow: ${JSON.stringify(now)}`); }
      return { met, ticks: ticks + 2 };
    });
  },
  /** A keys-only bot for one room's waves: walk to the nearest enemy, face it, strike; jump for one overhead,
   *  double jump and swing in the air for one higher. Stops at a target that four leaps in a row did not hurt. */
  async fight() {
    const maxTicks = Number(OPT['max-ticks'] ?? 5400) | 0;
    const SNAP = `(() => { const i = __game.info(), p = i.player, w = i.shell.play && i.shell.play.wave, c = i.shell.play && i.shell.play.choice;
      return { scene: i.scene, busy: !!i.shell.transition, x: p ? p.x : 0, y: p ? p.y : 0, hp: p ? p.hp : 0, dead: !!(i.shell.play && i.shell.play.dead), choice: !!(c && c.open), cleared: w ? w.cleared : true,
        kills: i.shell.play && i.shell.play.combat ? i.shell.play.combat.stats.kills : 0, enemies: (i.enemies || []).filter((e) => e.hp > 0 && e.state !== 'dead').map((e) => ({ id: e.id, x: e.x, y: e.y, hp: e.hp })) }; })()`;
    await act('fight', { maxTicks }, async (cdp, _s, before) => {
      if (pressMode(before) !== 'step') fail('fight needs a stepped page: no pause menu, loop paused (fnd rt off)');
      const held = new Set();
      const set = async (code, on) => { if (on === held.has(code)) return; await keyEvent(cdp, on ? 'down' : 'up', code); if (on) held.add(code); else held.delete(code); };
      let ticks = 0, why = 'max-ticks', s = null, waited = 0;
      const missed = new Map();                           // enemy id -> leaps in a row that did not hurt it
      const step = async (n) => { await cdp.evaluate(`__game.step(${n})`); ticks += n; };
      const tap = async (code, n, hold = 2) => { await keyEvent(cdp, 'down', code); await step(hold); await keyEvent(cdp, 'up', code); await step(n); };
      const OUT = 'an enemy stayed above the hero, out of reach (a flyer that will not come down, or one on a ledge: fight it by hand)';
      try {
        while (ticks < maxTicks) {
          s = await cdp.evaluate(SNAP);
          if (s.scene !== 'room' || s.busy) { why = 'left the room'; break; }
          if (s.dead) { why = 'the hero died'; break; }
          if (s.choice) { why = 'a choice opened'; break; }
          if (!s.enemies.length) { if (s.cleared) { why = 'room cleared'; break; } await set('ArrowLeft', false); await set('ArrowRight', false); await step(6); continue; }
          const cx = s.x + 6, feet = s.y + 28;
          // nearest first; one more than a jump above the hero's feet (a flyer, or on a ledge) waits until the rest are
          // down, and one that four leaps in a row could not hurt (on a ledge, behind a shield) waits until last
          const cost = (e) => Math.abs(e.x - cx) + (feet - e.y > 70 ? 2000 : 0) + ((missed.get(e.id) ?? 0) >= 4 ? 4000 : 0);
          const t = s.enemies.reduce((a, b) => (cost(b) < cost(a) ? b : a));
          const up = feet - t.y, leap = up > 70 && up <= 190;
          // a leap wants the hero right under the target; a swing from the ground wants it a pole's length away
          const dx = leap ? t.x + 8 - cx : t.x - cx, toward = dx < 0 ? 'ArrowLeft' : 'ArrowRight';
          await set(dx < 0 ? 'ArrowRight' : 'ArrowLeft', false);
          if (Math.abs(dx) > (leap ? 8 : 30)) { await set(toward, true); await step(leap ? 2 : 4); continue; }
          if (!leap) { await set(toward, true); await step(1); }   // one tick of the direction turns the hero to face it
          await set(toward, false);
          if (up > 190) {
            // above a double jump: a flyer comes down sooner or later, so wait under it; one on a high ledge never does
            if (waited > 900) { why = OUT; break; }
            await step(6); waited += 6;
            continue;
          }
          waited = 0;
          if (leap) {
            // within a double jump: full jump, second jump, then the three air swings on the way up and down
            if ((missed.get(t.id) ?? 0) >= 4) { why = OUT; break; }
            await tap('Space', 1, 21); await tap('Space', 0, 8);
            for (let k = 0; k < 3; k++) await tap('KeyX', 4);
            for (let k = 0; k < 40; k++) { if (await cdp.evaluate('__game.info().player.grounded')) break; await step(4); }
            const t2 = (await cdp.evaluate(SNAP)).enemies.find((e) => e.id === t.id);
            missed.set(t.id, !t2 || t2.hp < t.hp ? 0 : (missed.get(t.id) ?? 0) + 1);
            continue;
          }
          if (up > 40) await tap('Space', 5);             // overhead: strike from a jump
          await tap('KeyX', 11);
        }
      } finally { for (const c of [...held]) await keyEvent(cdp, 'up', c).catch(() => {}); }
      s = await cdp.evaluate(SNAP);
      return { why, ticks, hp: s.hp, kills: s.kills, enemiesLeft: s.enemies.length, cleared: s.cleared };
    });
  },
  async click() {
    const button = POS[0] ?? 'left', x = Number(OPT.x ?? 640), y = Number(OPT.y ?? 360);
    await act('click', { button, x, y }, (cdp, _s, before) => pressed(cdp, before, null, () => mouseEvent(cdp, 'down', button, x, y), () => mouseEvent(cdp, 'up', button, x, y)));
  },
  async key() {
    const [dir, code] = POS; if ((dir !== 'down' && dir !== 'up') || !code) fail('usage: fnd key down|up CODE');
    await act('key', { dir, code }, async (cdp, _s, before) => { if (dir === 'down') pressMode(before, code); await keyEvent(cdp, dir, code); });
  },
  async step() {
    const n = Number(POS[0] ?? 1) | 0; if (n < 1 || n > 36000) fail('step needs a tick count from 1 to 36000');
    await act('step', { n }, async (cdp, _s, before) => {
      if (before?.pauseMenu) fail('the pause menu is open: stepping would move the simulation under it. Close the menu first.');
      if (!before?.paused) fail('the loop is running in real time. Run `fnd rt off` before stepping.');
      for (let left = n; left > 0; left -= 120) await cdp.evaluate(`__game.step(${Math.min(120, left)})`);
    });
  },
  async until() {
    const expr = POS[0]; if (!expr) fail("until needs an expression over i (= __game.info()), e.g. fnd until 'i.scene === \"hub\" && !i.shell.transition'");
    const maxTicks = Number(OPT['max-ticks'] ?? 1800) | 0, timeout = Number(OPT.timeout ?? 30000), chunk = Math.max(1, Number(OPT.chunk ?? 4) | 0);
    const test = `(() => { const i = __game.info(); return !!(${expr}); })()`;
    await act('until', { expr }, async (cdp, _s, before) => {
      const stepping = before?.paused && !before.pauseMenu, t0 = Date.now();
      let ticks = 0;
      for (;;) {
        if (await cdp.evaluate(test)) return { met: true, ticks, ms: Date.now() - t0, mode: stepping ? 'step' : 'poll' };
        if (stepping ? ticks >= maxTicks : Date.now() - t0 > timeout) break;
        if (stepping) { await cdp.evaluate(`__game.step(${chunk})`); ticks += chunk; } else await sleep(100);
      }
      const now = await cdp.evaluate(BRIEF);
      logAction(needState(), { cmd: 'until', args: { expr }, result: { met: false, ticks }, after: now });
      fail(`until: not true after ${stepping ? `${ticks} ticks` : `${timeout} ms`}: ${expr}\nnow: ${JSON.stringify(now)}`);
    });
  },
  async rt() {
    const on = POS[0]; if (on !== 'on' && on !== 'off') fail('usage: fnd rt on|off');
    await act('rt', { on }, async (cdp) => { await cdp.evaluate(`__game.pause(${on === 'off'})`); });
  },
  async shot() {
    const name = POS[0]; if (!name || !/^[a-z0-9_-]+$/i.test(name)) fail('shot needs a name (letters, digits, - and _)');
    const view = String(OPT.view ?? 'final');
    await act('shot', { name, view }, async (cdp, state, before) => {
      mkdirSync(state.evidence, { recursive: true });
      // capture() replays the last frame the game drew. A step draws one at once; in real time and under the pause
      // menu the next animation frame does, so wait for two of them or the shot can miss what just opened.
      if (before?.ready && (!before.paused || before.pauseMenu)) await cdp.evaluate('new Promise((r) => { const t = setTimeout(r, 3000); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(true); })); })');
      const n = String(readdirSync(state.evidence).filter((f) => /^\d\d-.*\.json$/.test(f)).length + 1).padStart(2, '0');
      const stem = join(state.evidence, `${n}-${name}`);
      const r = await cdp.evaluate(`(() => { const v = ${JSON.stringify(view)}; if (!__game.views().includes(v)) return { error: 'unknown view ' + v + ' (have ' + __game.views().join(' ') + ')' }; return { png: __game.capture(v), hash: __game.hash(v), info: __game.info(), errors: window.__fnd ? window.__fnd.log : null }; })()`);
      if (r.error) fail(r.error);
      writeFileSync(`${stem}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
      writeFileSync(`${stem}.json`, JSON.stringify({ name, view, hash: r.hash, url: state.url, rev: state.rev, at: new Date().toISOString(), pageErrors: r.errors, info: r.info }, null, 2));
      const files = [`${stem}.png`, `${stem}.json`];
      if (OPT.page) { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${stem}.page.png`, Buffer.from(data, 'base64')); files.push(`${stem}.page.png`); }
      return { files, hash: r.hash };
    });
  },
  async storage() {
    const state = needState(), cdp = await connect(state);
    try {
      const all = await cdp.evaluate(`(() => { const o = {}; for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); const raw = localStorage.getItem(key); try { o[key] = JSON.parse(raw); } catch { o[key] = raw; } } return o; })()`);
      console.log(JSON.stringify(POS[0] ? all[POS[0]] ?? null : all, null, 2));
    } finally { cdp.close(); }
  },
  async errors() {
    const state = needState(), cdp = await connect(state);
    try { console.log(JSON.stringify(await cdp.evaluate('window.__fnd ? window.__fnd.log : null'), null, 2)); } finally { cdp.close(); }
  },
  async eval() {
    const js = POS[0]; if (!js) fail('eval needs an expression');
    await act('eval', { js }, (cdp) => cdp.evaluate(js));
  },
  async runs() {
    const names = existsSync(RUNS_DIR) ? readdirSync(RUNS_DIR) : [];
    console.log(JSON.stringify(names.map((n) => { const s = readState(join(RUNS_DIR, n)); return { run: n, url: s?.url ?? null, browserAlive: alive(s?.browserPid), serverAlive: alive(s?.serverPid), evidence: s?.evidence ?? null, createdAt: s?.createdAt ?? null }; }), null, 2));
  },
  async help() { const lines = readFileSync(SELF, 'utf8').split('\n').slice(1); console.log(lines.slice(0, lines.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n')); },
};

if (!COMMANDS[CMD]) fail(`unknown command '${CMD}'. Run: fnd help`);
COMMANDS[CMD]().catch((e) => { console.error(`fnd: ${e.message}`); process.exit(1); });
