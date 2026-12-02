// Headless-browser driver over the Chrome DevTools Protocol. No dependencies.
//
//   import { withBrowser } from './cdp.mjs';
//   await withBrowser({ gpu: 'swiftshader' }, async (page) => {
//     await page.goto(url);
//     await page.waitFor('window.__game && window.__game.ready', 'boot');
//     const v = await page.eval('__game.info()');
//     await page.screenshot('out/shot.png');
//   });
//
// Rules (from this machine's owner):
// - Never run /Applications/Google Chrome.app headless. This uses Playwright's
//   chrome-headless-shell, found in ~/Library/Caches/ms-playwright (or CHROME_HEADLESS).
// - Kill only the browser this process started (by its PID), always, even on failure.
// - Never wait on Browser.close: the browser can exit before it answers.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findBrowser() {
  if (process.env.CHROME_HEADLESS) return process.env.CHROME_HEADLESS;
  for (const base of [join(homedir(), 'Library', 'Caches', 'ms-playwright'), join(homedir(), '.cache', 'ms-playwright')]) {
    const dirs = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse() : [];
    for (const d of dirs) for (const sub of ['chrome-headless-shell-mac-arm64', 'chrome-headless-shell-mac-x64', 'chrome-headless-shell-linux64']) {
      const p = join(base, d, sub, 'chrome-headless-shell');
      if (existsSync(p)) return p;
    }
  }
  throw new Error('No chrome-headless-shell found. Install with `npx playwright install chromium-headless-shell`, or set CHROME_HEADLESS.');
}

/**
 * @param {{ gpu?: 'swiftshader'|'metal', width?: number, height?: number, audio?: boolean }} opts
 * @param {(page: Page) => Promise<any>} fn
 */
export async function withBrowser(opts, fn) {
  const { gpu = 'swiftshader', width = 1280, height = 720 } = opts ?? {};
  const profile = mkdtempSync(join(tmpdir(), 'samsara-cdp-'));
  const angle = gpu === 'metal' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = spawn(findBrowser(), [
    '--headless', ...angle, '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });
  let ws = null;
  try {
    let port = 0;
    for (let i = 0; i < 150 && !port; i++) {
      try { port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await sleep(100); }
    }
    if (!port) throw new Error('headless browser did not start');
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const target = targets.find((t) => t.type === 'page');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    const page = new Page(ws);
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    return await fn(page);
  } finally {
    try { if (ws) { ws.send(JSON.stringify({ id: 999999, method: 'Browser.close' })); await sleep(120); ws.onmessage = null; ws.onclose = null; ws.onerror = null; ws.close(); } } catch {}
    try { browser.kill('SIGKILL'); } catch {}
    // INTEGRATOR R3 fix (contract request: ENOTEMPTY while the killed browser still writes its profile)
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (e) { console.warn(`cdp: profile cleanup failed (${e.code ?? e}); left ${profile}`); }
  }
}

export class Page {
  constructor(ws) {
    this.ws = ws; this.nextId = 1; this.pending = new Map();
    /** @type {string[]} */ this.errors = [];
    /** @type {string[]} */ this.logs = [];
    /** per-send timeout in ms (0 = none). R3 FIXER: a crashed browser used to hang every tool forever. */
    this.timeoutMs = Number(process.env.CDP_TIMEOUT_MS ?? 300000);
    /** set once the socket closes; later sends reject at once */
    this.closed = null;
    const failAll = (why) => {
      if (!this.closed) this.closed = why;
      for (const [, p] of this.pending) p.j(new Error(`cdp: ${why}`));
      this.pending.clear();
    };
    ws.onclose = () => failAll('browser disconnected (the headless browser closed or crashed)');
    ws.onerror = () => failAll('websocket error (the headless browser closed or crashed)');
    ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? p.j(new Error(msg.error.message)) : p.r(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        this.errors.push(d?.exception?.description ?? d?.text ?? 'exception');
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value ?? a.description).join(' ');
        if (msg.params.type === 'error' || msg.params.type === 'warning') this.errors.push(`[${msg.params.type}] ${text}`);
        else this.logs.push(text);
      }
    };
  }
  /** @param {string} method @param {object} [params] @param {number} [timeoutMs] overrides this.timeoutMs (0 = none) */
  send(method, params = {}, timeoutMs = this.timeoutMs) {
    return new Promise((r, j) => {
      if (this.closed) { j(new Error(`cdp: ${this.closed}`)); return; }
      const id = this.nextId++;
      let timer = null;
      const done = (fn) => (v) => { if (timer) clearTimeout(timer); fn(v); };
      this.pending.set(id, { r: done(r), j: done(j) });
      if (timeoutMs > 0) timer = setTimeout(() => { if (this.pending.delete(id)) j(new Error(`cdp: ${method} timed out after ${timeoutMs} ms`)); }, timeoutMs);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async goto(url) { await this.send('Page.navigate', { url }); }
  /** Evaluate an expression in the page; awaits promises; returns by value. */
  async eval(expr) {
    const res = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    return res.result.value;
  }
  async waitFor(expr, what, ms = 30000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await this.eval(expr).catch(() => false)) return; await sleep(100); }
    throw new Error(`timed out waiting for ${what}${this.errors.length ? `\npage errors:\n  ${this.errors.join('\n  ')}` : ''}`);
  }
  async screenshot(file) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(data, 'base64'));
  }
  /** Save a data: URL (e.g. from __game.capture()) to a file. */
  static saveDataUrl(url, file) { writeFileSync(file, Buffer.from(String(url).split(',')[1], 'base64')); }
}
