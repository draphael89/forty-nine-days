#!/usr/bin/env node
// samsara/tools/fal.mjs — the project's only gateway to fal.ai (DECISIONS D4).
// Zero dependencies. Node >= 20 (global fetch). Reads FAL_KEY from the environment and never
// prints or writes it. Every submitted job is recorded in refs/fal-ledger.jsonl and checked
// against the hard cap in tools/fal-budget.json BEFORE it is sent.
//
// Subcommands: image | video | run | schema | spend | upload | resume   (see tools/README-fal.md)

import { readFileSync, existsSync, appendFileSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(TOOLS); // samsara/
const PRICES = path.join(TOOLS, 'fal-prices.json');
const BUDGET = path.join(TOOLS, 'fal-budget.json');
const LEDGER = path.join(ROOT, 'refs', 'fal-ledger.jsonl');
const DOCS = process.env.FAL_DOCS_DIR || '/Users/davidraphael/dev docs/Fal/models';
const QUEUE = 'https://queue.fal.run';
const API = 'https://api.fal.ai/v1';
const UPLOAD_INIT = 'https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3';

const DEFAULT_MODEL = {
  image: 'google/nano-banana-2.1',
  imageEdit: 'google/nano-banana-2.1/edit',
  video: 'minimax/h3-max-turbo/image-to-video',
};

// ---------------------------------------------------------------------------------------------
// small utils

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const round4 = (x) => Math.round(x * 1e4) / 1e4;

class FalError extends Error {}
function die(msg) { throw new FalError(msg); }

function redact(s) {
  const k = process.env.FAL_KEY;
  let out = String(s);
  if (k && k.length > 6) out = out.split(k).join('<FAL_KEY>');
  return out;
}

function key() {
  const k = process.env.FAL_KEY;
  if (!k) die('FAL_KEY is not set in the environment.');
  return k;
}
const authHeaders = () => ({ Authorization: `Key ${key()}` });

function parseArgs(argv) {
  const repeatable = new Set(['ref', 'end-ref']);
  const bools = new Set(['dry-run', 'force-over-cap', 'live', 'live-schema', 'json-out', 'help', 'no-download', 'verbose']);
  const a = { _: [] , ref: [], 'end-ref': [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (!t.startsWith('--')) { a._.push(t); continue; }
    let name = t.slice(2), val;
    const eq = name.indexOf('=');
    if (eq >= 0) { val = name.slice(eq + 1); name = name.slice(0, eq); }
    if (bools.has(name)) { a[name] = val === undefined ? true : val !== 'false'; continue; }
    if (val === undefined) {
      val = argv[++i];
      if (val === undefined) die(`--${name} needs a value`);
    }
    if (repeatable.has(name)) a[name].push(val); else a[name] = val;
  }
  return a;
}

function readJSON(p, fallback) {
  if (!existsSync(p)) return fallback;
  return JSON.parse(readFileSync(p, 'utf8'));
}

function slug(s) { return String(s).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase(); }
function stamp() { return new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-'); }

// fetch with retries — ONLY for idempotent GET/PUT-to-presigned calls. Never used for submit.
async function fetchRetry(url, opts = {}, { tries = 6, label = 'request', retryOn = [408, 425, 429, 500, 502, 503, 504] } = {}) {
  let delay = 1000, lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, opts);
      if (!retryOn.includes(res.status) || i === tries - 1) return res;
      const ra = Number(res.headers.get('retry-after'));
      lastErr = new Error(`${label}: HTTP ${res.status}`);
      await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : delay);
    } catch (e) {
      lastErr = e;
      if (i === tries - 1) break;
      await sleep(delay);
    }
    delay = Math.min(delay * 2, 15000);
  }
  throw new FalError(`${label} failed after ${tries} tries: ${redact(lastErr?.message || lastErr)}`);
}

// ---------------------------------------------------------------------------------------------
// schemas

function inputSchemaFromOpenAPI(doc) {
  for (const [p, v] of Object.entries(doc.paths || {})) {
    if (!v.post || p.includes('/requests/')) continue;
    const ref = v.post.requestBody?.content?.['application/json']?.schema?.$ref;
    if (!ref) continue;
    const name = ref.split('/').pop();
    const s = doc.components.schemas[name];
    return { props: s.properties || {}, required: s.required || [], components: doc.components.schemas, name };
  }
  die('could not find the input schema in this OpenAPI document');
}

async function fetchLiveOpenAPI(endpoint) {
  const u = `${API}/models?endpoint_id=${encodeURIComponent(endpoint)}&expand=openapi-3.0`;
  const res = await fetchRetry(u, { headers: authHeaders() }, { label: 'live schema' });
  if (!res.ok) die(`live schema lookup for ${endpoint}: HTTP ${res.status} ${redact(await res.text())}`);
  const body = await res.json();
  const m = body.models?.[0];
  if (!m?.openapi) die(`live schema lookup for ${endpoint}: no openapi in response (unlisted or unknown ID?)`);
  return { doc: m.openapi, status: m.metadata?.status };
}

const schemaCache = new Map();
async function loadSchema(endpoint, { live = false, offline = false } = {}) {
  const ck = endpoint + (live ? '#live' : '');
  if (schemaCache.has(ck)) return schemaCache.get(ck);
  const local = path.join(DOCS, 'openapi', `${endpoint}.openapi.json`);
  let out;
  if (!live && existsSync(local)) {
    out = { ...inputSchemaFromOpenAPI(JSON.parse(readFileSync(local, 'utf8'))), source: 'local', file: local };
  } else {
    if (offline) die(`no local schema for ${endpoint} (${local}); rerun without --dry-run or pass --live-schema`);
    const { doc, status } = await fetchLiveOpenAPI(endpoint);
    out = { ...inputSchemaFromOpenAPI(doc), source: 'live', status };
  }
  schemaCache.set(ck, out);
  return out;
}

function fieldInfo(prop, components = {}) {
  const variants = prop.anyOf || prop.oneOf || [prop];
  const types = new Set();
  let en = prop.enum ? [...prop.enum] : null;
  let items = prop.items;
  for (const v of variants) {
    if (v.type) types.add(v.type);
    if (v.$ref) types.add(v.$ref.split('/').pop());
    if (v.enum) en = [...(en || []), ...v.enum];
    if (v.items) items = v.items;
  }
  if (!types.size && prop.type) types.add(prop.type);
  if (en) en = [...new Set(en)];
  let itemType = null;
  if (items) itemType = items.type || (items.$ref ? items.$ref.split('/').pop() : null);
  return {
    types: [...types], enum: en, default: prop.default, itemType,
    min: prop.minimum ?? prop.exclusiveMinimum, max: prop.maximum ?? prop.exclusiveMaximum,
    maxItems: prop.maxItems, description: prop.description || '',
  };
}

function coerce(field, raw, prop) {
  const fi = fieldInfo(prop);
  if (fi.enum) {
    const hit = fi.enum.find((e) => String(e).toLowerCase() === String(raw).toLowerCase());
    if (hit === undefined) die(`value ${JSON.stringify(raw)} is not allowed for '${field}'. Allowed: ${fi.enum.join(', ')}`);
    return hit;
  }
  const t = fi.types;
  if (t.includes('integer') || t.includes('number')) {
    const n = Number(raw);
    if (!Number.isFinite(n)) die(`'${field}' wants a number, got ${JSON.stringify(raw)}`);
    if (t.includes('integer') && !t.includes('number') && !Number.isInteger(n)) die(`'${field}' wants an integer, got ${raw}`);
    if (fi.min !== undefined && n < fi.min) die(`'${field}' must be >= ${fi.min}, got ${n}`);
    if (fi.max !== undefined && n > fi.max) die(`'${field}' must be <= ${fi.max}, got ${n}`);
    return n;
  }
  if (t.includes('boolean')) return raw === true || raw === 'true';
  return String(raw);
}

// ---------------------------------------------------------------------------------------------
// uploads

const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav',
  ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac', json: 'application/json', pdf: 'application/pdf',
};
const EXT = Object.fromEntries(Object.entries(MIME).map(([e, m]) => [m, e]));
EXT['image/jpeg'] = 'jpg';

const isUrl = (s) => /^(https?:|data:)/i.test(s);
const isVideoPath = (s) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s);
const isAudioPath = (s) => /\.(mp3|wav|ogg|m4a|flac)(\?|$)/i.test(s);

async function uploadFile(p, { dryRun = false } = {}) {
  if (!existsSync(p)) die(`file not found: ${p}`);
  const ext = path.extname(p).slice(1).toLowerCase();
  const ctype = MIME[ext] || 'application/octet-stream';
  const bytes = readFileSync(p);
  // Generic name: the local path can carry user and project names, which must not reach fal.
  const fileName = `ref-${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.${ext || 'bin'}`;
  if (dryRun) return `<upload:${fileName}>`;
  try {
    const init = await fetchRetry(UPLOAD_INIT, {
      method: 'POST',
      headers: {
        ...authHeaders(), 'Content-Type': 'application/json',
        // docs and SDKs disagree on the header name (guides/api.md "Conflict on the upload lifecycle header"); send both.
        'X-Fal-Object-Lifecycle-Preference': JSON.stringify({ expiration_duration_seconds: 2592000 }),
        'X-Fal-Object-Lifecycle': JSON.stringify({ expiration_duration_seconds: 2592000 }),
      },
      body: JSON.stringify({ file_name: fileName, content_type: ctype }),
    }, { label: 'upload initiate', tries: 3 });
    if (!init.ok) throw new Error(`initiate HTTP ${init.status}: ${await init.text()}`);
    const { upload_url, file_url } = await init.json();
    if (!upload_url || !file_url) throw new Error('initiate response lacked upload_url/file_url');
    const put = await fetchRetry(upload_url, { method: 'PUT', headers: { 'Content-Type': ctype }, body: bytes }, { label: 'upload PUT', tries: 3 });
    if (!put.ok) throw new Error(`PUT HTTP ${put.status}: ${await put.text()}`);
    return file_url;
  } catch (e) {
    if (bytes.length <= 1024 * 1024 && ctype !== 'application/octet-stream') {
      console.error(`warn: storage upload failed (${redact(e.message)}); falling back to a data URI (${bytes.length} B). Not every endpoint accepts data URIs.`);
      return `data:${ctype};base64,${bytes.toString('base64')}`;
    }
    die(`upload failed for ${path.basename(p)}: ${redact(e.message)}`);
  }
}

async function resolveRef(s, opts) { return isUrl(s) ? s : uploadFile(s, opts); }

// Upload any local path found in *_url / *_urls string fields of a raw input (for `run`).
async function uploadLocalPathsInInput(input, props, opts) {
  for (const [k, v] of Object.entries(input)) {
    if (!/_urls?$/.test(k)) continue;
    if (typeof v === 'string' && !isUrl(v) && existsSync(v)) input[k] = await uploadFile(v, opts);
    else if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) if (typeof v[i] === 'string' && !isUrl(v[i]) && existsSync(v[i])) v[i] = await uploadFile(v[i], opts);
    }
  }
  return input;
}

// ---------------------------------------------------------------------------------------------
// flag -> field mapping

const ASPECT_TO_IMAGE_SIZE = {
  '16:9': 'landscape_16_9', '4:3': 'landscape_4_3', '1:1': 'square_hd', '9:16': 'portrait_16_9', '3:4': 'portrait_4_3',
};

function pick(props, names) { return names.find((n) => n in props); }

async function buildInput(kind, a, schema, { dryRun }) {
  const P = schema.props;
  const input = {};
  const need = (flag, field, list) => { if (!field) die(`--${flag} has no matching field on this endpoint (looked for ${list.join(', ')}). Run: node tools/fal.mjs schema <endpoint>`); return field; };

  if (a.prompt !== undefined) {
    const names = ['prompt', 'text', 'text_prompt'];
    input[need('prompt', pick(P, names), names)] = a.prompt;
  }

  // references
  const refs = a.ref || [];
  if (refs.length) {
    const vids = refs.filter(isVideoPath), auds = refs.filter(isAudioPath);
    const imgs = refs.filter((r) => !isVideoPath(r) && !isAudioPath(r));
    if (imgs.length) {
      const multi = pick(P, ['image_urls', 'reference_image_urls']);
      const single = pick(P, ['image_url', 'start_image_url']);
      if (multi && (imgs.length > 1 || !single)) {
        const fi = fieldInfo(P[multi]);
        if (fi.maxItems && imgs.length > fi.maxItems) die(`'${multi}' takes at most ${fi.maxItems} images, got ${imgs.length}`);
        input[multi] = await Promise.all(imgs.map((r) => resolveRef(r, { dryRun })));
      } else if (single) {
        if (imgs.length > 1) die(`this endpoint takes one image ('${single}'), got ${imgs.length} --ref images`);
        input[single] = await resolveRef(imgs[0], { dryRun });
      } else need('ref', null, ['image_urls', 'reference_image_urls', 'image_url', 'start_image_url']);
    }
    if (vids.length) {
      const f = need('ref (video)', pick(P, ['video_url', 'reference_video_urls', 'video_urls']), ['video_url', 'reference_video_urls', 'video_urls']);
      input[f] = f.endsWith('s') ? await Promise.all(vids.map((r) => resolveRef(r, { dryRun }))) : await resolveRef(vids[0], { dryRun });
    }
    if (auds.length) {
      const f = need('ref (audio)', pick(P, ['audio_url', 'target_audio_url', 'reference_audio_urls', 'audio_urls']), ['audio_url', 'target_audio_url', 'reference_audio_urls', 'audio_urls']);
      input[f] = f.endsWith('s') ? await Promise.all(auds.map((r) => resolveRef(r, { dryRun }))) : await resolveRef(auds[0], { dryRun });
    }
  }
  if ((a['end-ref'] || []).length) {
    if (a['end-ref'].length > 1) die('only one --end-ref is allowed');
    const f = need('end-ref', pick(P, ['end_image_url', 'last_image_url', 'tail_image_url']), ['end_image_url', 'last_image_url', 'tail_image_url']);
    input[f] = await resolveRef(a['end-ref'][0], { dryRun });
  }

  if (a.aspect !== undefined) {
    if ('aspect_ratio' in P) input.aspect_ratio = coerce('aspect_ratio', a.aspect, P.aspect_ratio);
    else if ('image_size' in P) {
      const v = ASPECT_TO_IMAGE_SIZE[a.aspect] || a.aspect;
      input.image_size = coerce('image_size', v, P.image_size);
    } else need('aspect', null, ['aspect_ratio', 'image_size']);
  }
  if (a.n !== undefined) {
    const names = ['num_images', 'num_samples', 'num_outputs', 'num_videos'];
    const f = need('n', pick(P, names), names); input[f] = coerce(f, a.n, P[f]);
  }
  if (a.duration !== undefined) {
    const names = ['duration', 'duration_seconds', 'seconds'];
    const f = need('duration', pick(P, names), names); input[f] = coerce(f, a.duration, P[f]);
  }
  if (a.resolution !== undefined) {
    const f = need('resolution', pick(P, ['resolution']), ['resolution']); input[f] = coerce(f, a.resolution, P[f]);
  }
  if (a.seed !== undefined) {
    const f = need('seed', pick(P, ['seed']), ['seed']); input[f] = coerce(f, a.seed, P[f]);
  }
  if (a.extra) {
    let extra;
    try { extra = JSON.parse(a.extra); } catch (e) { die(`--extra is not valid JSON: ${e.message}`); }
    Object.assign(input, extra);
  }
  return input;
}

// Check every input key exists; re-check against the live schema before failing (local docs drift).
async function validateInput(endpoint, input, schema, { offline }) {
  let unknown = Object.keys(input).filter((k) => !(k in schema.props));
  if (unknown.length && schema.source === 'local' && !offline) {
    const live = await loadSchema(endpoint, { live: true });
    unknown = Object.keys(input).filter((k) => !(k in live.props));
    if (!unknown.length) { console.error(`note: field(s) found only in the LIVE schema (local docs are stale)`); schema = live; }
  }
  if (unknown.length) die(`field(s) not in the ${endpoint} schema: ${unknown.join(', ')}. Run: node tools/fal.mjs schema ${endpoint}${offline ? ' (dry run used the local schema only; try --live-schema)' : ''}`);
  // Required fields: fill from schema default where one exists (e.g. prompt_expansion_mode on MiniMax H3).
  for (const r of schema.required) {
    if (input[r] !== undefined) continue;
    const d = schema.props[r]?.default;
    if (d !== undefined) { input[r] = d; console.error(`note: required field '${r}' filled with its schema default ${JSON.stringify(d)}`); }
    else die(`required field '${r}' is missing for ${endpoint}`);
  }
  return schema;
}

// ---------------------------------------------------------------------------------------------
// cost

function effectiveInput(input, schema) {
  const eff = {};
  for (const [k, p] of Object.entries(schema.props)) if (p.default !== undefined) eff[k] = p.default;
  return { ...eff, ...input };
}

function lookupTier(rates, v) {
  if (v === undefined || v === null) return rates.default;
  const hit = Object.keys(rates).find((k) => k.toLowerCase() === String(v).toLowerCase());
  return hit !== undefined ? rates[hit] : rates.default;
}

// Returns { usd, detail } or { usd: null, detail } when the price cannot be computed.
function estimateCost(endpoint, input, schema, a) {
  const prices = readJSON(PRICES, { models: {} }).models || {};
  const p = prices[endpoint];
  if (!p) return { usd: null, detail: `no entry for ${endpoint} in tools/fal-prices.json` };
  const eff = effectiveInput(input, schema);
  const count = p.countField ? Number(eff[p.countField] ?? 1) || 1 : 1;
  let rate = p.tierField ? lookupTier(p.rates, eff[p.tierField]) : (p.rates?.default ?? p.rate);
  for (const c of p.conditional || []) if (eff[c.field] !== undefined && eff[c.field] !== null && eff[c.field] !== '') rate = c.rate;
  if (rate === undefined || rate === null) return { usd: null, detail: `no rate for ${p.tierField}=${eff[p.tierField]} on ${endpoint}` };
  let refs = 0;
  if (p.refsField) { const r = eff[p.refsField]; refs = Array.isArray(r) ? r.length : r ? 1 : 0; }
  const extraRefs = Math.max(0, refs - (p.freeRefs ?? 1));
  let usd, how;
  switch (p.formula) {
    case 'per_output': usd = (rate + extraRefs * (p.perExtraRef || 0)) * count; how = `${rate}/output${extraRefs ? ` + ${extraRefs}x${p.perExtraRef} extra refs` : ''} x ${count}`; break;
    case 'per_call': usd = rate; how = `${rate}/call`; break;
    case 'per_second': {
      let d = Number(eff[p.durationField]);
      if (!Number.isFinite(d) || d <= 0) d = p.durationFallback;
      if (!Number.isFinite(d)) return { usd: null, detail: `cannot read duration from '${p.durationField}'` };
      if (p.minSeconds) d = Math.max(d, p.minSeconds);
      if (p.roundUpSeconds) d = Math.ceil(d / p.roundUpSeconds) * p.roundUpSeconds;
      usd = rate * d * count; how = `${rate}/s x ${d}s x ${count}`; break;
    }
    case 'per_input_second': {
      const d = Number(a['input-seconds']);
      if (!Number.isFinite(d)) return { usd: null, detail: `${endpoint} bills on input length: pass --input-seconds <s> or --est` };
      usd = rate * d; how = `${rate}/input-s x ${d}s`; break;
    }
    default: return { usd: null, detail: `unknown formula '${p.formula}' for ${endpoint}` };
  }
  return { usd: round4(usd), detail: `${how} (${p.confidence || 'ESTIMATE'}; ${p.unit})` };
}

// Live unit price (free metadata call). actual cost = X-Fal-Billable-Units x unit_price.
async function liveUnitPrice(endpoint) {
  try {
    const r = await fetchRetry(`${API}/models/pricing?endpoint_id=${encodeURIComponent(endpoint)}`, { headers: authHeaders() }, { tries: 3, label: 'pricing' });
    if (!r.ok) return null;
    const p = (await r.json()).prices?.[0];
    return p ? { unit_price: p.unit_price, unit: p.unit } : null;
  } catch { return null; }
}

function ledgerLines() {
  if (!existsSync(LEDGER)) return [];
  return readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map((l, i) => {
    try { return JSON.parse(l); } catch { console.error(`warn: ledger line ${i + 1} is not JSON; ignored`); return null; }
  }).filter(Boolean);
}
// Each submitted job has exactly one kind:"call" line carrying its estimate (written right after
// submit, so a killed process still counts). Later kind:"result" lines carry outcome and files.
// A call's cost is the actual (billable units x live unit price) from its result line when known,
// otherwise its estimate.
function callCost(call, results) {
  const r = call.request_id && results.get(call.request_id);
  if (r && Number.isFinite(r.actual_usd)) return r.actual_usd;
  return Number(call.est_usd) || 0;
}
function resultsMap(lines) { return new Map(lines.filter((l) => l.kind === 'result').map((l) => [l.request_id, l])); }
function ledgerTotal() {
  const lines = ledgerLines(); const res = resultsMap(lines);
  return round4(lines.filter((l) => l.kind === 'call').reduce((s, l) => s + callCost(l, res), 0));
}
function appendLedger(obj) {
  mkdirSync(path.dirname(LEDGER), { recursive: true });
  appendFileSync(LEDGER, JSON.stringify(obj) + '\n');
}

function capCheck(est, a) {
  const cap = Number(readJSON(BUDGET, { capUSD: 75 }).capUSD);
  const spent = ledgerTotal();
  const after = round4(spent + est);
  if (after > cap) {
    const override = a['force-over-cap'] && process.env.SAMSARA_FAL_OVERRIDE === '1';
    if (!override) die(`REFUSED: ledger $${spent} + estimate $${est} = $${after} exceeds cap $${cap} (tools/fal-budget.json). Override needs --force-over-cap AND SAMSARA_FAL_OVERRIDE=1, and the user's word.`);
    console.error(`WARNING: over cap by $${round4(after - cap)} — proceeding under explicit override.`);
  }
  return { cap, spent, after };
}

// ---------------------------------------------------------------------------------------------
// errors

function explainError(status, bodyText) {
  let msg = `HTTP ${status}`;
  let body;
  try { body = JSON.parse(bodyText); } catch { return `${msg}: ${redact(bodyText).slice(0, 2000)}`; }
  const d = body.detail;
  if (Array.isArray(d)) {
    const lines = d.map((e) => `  - field ${Array.isArray(e.loc) ? e.loc.filter((x) => x !== 'body').join('.') : '?'}: ${e.msg} [${e.type}]${e.ctx ? ' ctx=' + JSON.stringify(e.ctx) : ''}`);
    return `${msg} validation error:\n${lines.join('\n')}\nraw: ${redact(bodyText).slice(0, 2000)}`;
  }
  return `${msg}: ${redact(bodyText).slice(0, 2000)}`;
}

// ---------------------------------------------------------------------------------------------
// queue flow

function findMedia(obj, acc = [], trail = '') {
  if (Array.isArray(obj)) obj.forEach((v, i) => findMedia(v, acc, `${trail}[${i}]`));
  else if (obj && typeof obj === 'object') {
    if (typeof obj.url === 'string' && /^https?:/.test(obj.url)) acc.push({ at: trail || '.', url: obj.url, content_type: obj.content_type, file_name: obj.file_name, width: obj.width, height: obj.height });
    for (const [k, v] of Object.entries(obj)) if (k !== 'url') findMedia(v, acc, `${trail}.${k}`);
  }
  return acc;
}

function extFor(m) {
  if (m.content_type && EXT[m.content_type.split(';')[0]]) return EXT[m.content_type.split(';')[0]];
  const src = m.file_name || m.url;
  const e = path.extname(new URL(src, 'https://x/').pathname).slice(1).toLowerCase();
  return e || 'bin';
}

async function pollAndCollect(job, ctx) {
  const t0 = ctx.t0;
  const deadline = Date.now() + (Number(ctx.a.timeout) || 900) * 1000;
  let delay = 1000, last = '', firstRunning = null, statusBody;
  for (;;) {
    if (Date.now() > deadline) die(`still running after --timeout; NOT cancelled. Resume with: node tools/fal.mjs resume ${job.request_id}`);
    let res;
    try { res = await fetch(job.status_url, { headers: authHeaders() }); }
    catch (e) { console.error(`  poll network error (${e.message}); retrying`); await sleep(delay); continue; }
    if ([429, 500, 502, 503, 504].includes(res.status)) { await sleep(Math.max(delay, 1000 * (Number(res.headers.get('retry-after')) || 0))); continue; }
    const text = await res.text();
    if (!res.ok && res.status !== 202) die(`status poll ${explainError(res.status, text)}`);
    statusBody = JSON.parse(text);
    if (statusBody.status !== last) {
      last = statusBody.status;
      if (last === 'IN_PROGRESS' && !firstRunning) firstRunning = Date.now();
      console.error(`  ${((Date.now() - t0) / 1000).toFixed(1)}s ${last}${statusBody.queue_position !== undefined ? ' (queue ' + statusBody.queue_position + ')' : ''}`);
    }
    if (statusBody.status === 'COMPLETED') break;
    await sleep(delay * (0.85 + Math.random() * 0.3));
    delay = Math.min(delay * 1.4, 8000);
  }
  const completedAt = Date.now();
  // Fetch result immediately at first COMPLETED (results >= 10 KB can expire in ~6 min).
  let res, text;
  for (let i = 0; i < 6; i++) {
    res = await fetchRetry(job.response_url, { headers: authHeaders() }, { label: 'result' });
    text = await res.text();
    if (res.status === 400 && /in progress/i.test(text)) { await sleep(1500); continue; }
    break;
  }
  const billable = res.headers.get('x-fal-billable-units');
  const timings = {
    total_s: round4((completedAt - t0) / 1000),
    queue_s: firstRunning ? round4((firstRunning - t0) / 1000) : null,
    inference_s: statusBody?.metrics?.inference_time ?? null,
  };
  if (!res.ok) {
    return { ok: false, error: explainError(res.status, text), http: res.status, statusBody, timings, billable };
  }
  const output = JSON.parse(text);
  if (statusBody?.error) console.error(`  status reported error: ${statusBody.error_type} ${redact(statusBody.error)}`);
  return { ok: true, output, statusBody, timings, billable };
}

async function downloadAll(output, outDir, name, noDownload) {
  const media = findMedia(output);
  const files = [];
  if (noDownload) return { media, files };
  mkdirSync(outDir, { recursive: true });
  for (let i = 0; i < media.length; i++) {
    const m = media[i];
    const fp = path.join(outDir, `${name}-${i}.${extFor(m)}`);
    const r = await fetchRetry(m.url, {}, { label: `download ${i}` });
    if (!r.ok) { console.error(`  download ${i} failed: HTTP ${r.status}`); continue; }
    writeFileSync(fp, Buffer.from(await r.arrayBuffer()));
    files.push(fp);
  }
  return { media, files };
}

// Input as stored in the ledger: data URIs shortened so lines stay small.
function compactInput(input) {
  return JSON.parse(JSON.stringify(input, (k, v) => (typeof v === 'string' && v.startsWith('data:') && v.length > 120 ? `${v.slice(0, 60)}…(${v.length} chars)` : v)));
}

async function execute(endpoint, input, schema, a, kind) {
  const offline = !!a['dry-run'];
  // cost
  const comp = estimateCost(endpoint, input, schema, a);
  let est = comp.usd, estSource = 'prices';
  if (a.est !== undefined) { est = Number(a.est); estSource = '--est'; if (!Number.isFinite(est) || est < 0) die('--est must be a non-negative number'); }
  if (est === null && !offline) die(`REFUSED: price unknown (${comp.detail}). Pass --est <usd> with your own estimate.`);
  if (est === null) console.error(`would be REFUSED: price unknown (${comp.detail}); a real call needs --est <usd>.`);
  const cap = est === null ? null : (() => { try { return capCheck(est, a); } catch (e) { if (offline) { console.error(redact(e.message)); return null; } throw e; } })();

  const name = a.name ? slug(a.name) : `${slug(endpoint.split('/').slice(-2).join('-'))}-${stamp()}`;
  const outDir = path.resolve(a.out || path.join(ROOT, 'refs', 'raw', kind === 'video' ? 'video' : 'image'));

  if (offline) {
    console.log(JSON.stringify({
      dry_run: true, method: 'POST', url: `${QUEUE}/${endpoint}`, headers: { Authorization: 'Key <FAL_KEY>', 'Content-Type': 'application/json' },
      body: input, schema_source: schema.source,
      estimate_usd: est, estimate_source: estSource, estimate_detail: comp.detail,
      ledger_spent_usd: ledgerTotal(), cap_usd: Number(readJSON(BUDGET, { capUSD: 75 }).capUSD), would_refuse: cap === null,
      out: path.join(outDir, `${name}-<i>.<ext>`),
    }, null, 2));
    return;
  }

  const promptText = input.prompt ?? input.text ?? input.text_prompt ?? '';
  const excerpt = String(promptText).slice(0, 120);
  const t0 = Date.now();
  console.error(`submit ${endpoint}  est $${est} (${estSource}: ${comp.detail})  ledger $${cap.spent} -> $${cap.after} of $${cap.cap}`);

  // ONE POST. Never retried: a lost response after acceptance would double-bill.
  let res, text;
  try {
    res = await fetch(`${QUEUE}/${endpoint}`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json', 'X-Fal-Request-Start-Timeout': String(Number(a['start-timeout']) || 600) },
      body: JSON.stringify(input),
    });
    text = await res.text();
  } catch (e) {
    // Unknown whether fal accepted it. Count the estimate, so the cap stays honest.
    appendLedger({ kind: 'call', time: now(), model: endpoint, est_usd: est, request_id: null, status: 'submit_unknown', error: redact(e.message), prompt: excerpt });
    die(`submit network error (${redact(e.message)}). The job MAY have been accepted; estimate was recorded. Check https://fal.ai/dashboard before resubmitting.`);
  }
  if (!res.ok) {
    appendLedger({ kind: 'call', time: now(), model: endpoint, est_usd: 0, request_id: null, status: `submit_rejected_${res.status}`, prompt: excerpt });
    die(`submit rejected: ${explainError(res.status, text)}`);
  }
  const job = JSON.parse(text);
  appendLedger({
    kind: 'call', time: now(), model: endpoint, est_usd: est, est_source: estSource, request_id: job.request_id, status: 'submitted',
    status_url: job.status_url, response_url: job.response_url, out_dir: path.relative(ROOT, outDir), name, prompt: excerpt,
    input: compactInput(input),
  });
  console.error(`  request_id ${job.request_id}`);
  const onSig = () => {
    console.error(`\ninterrupted. Job ${job.request_id} keeps running and is billed. Resume with: node tools/fal.mjs resume ${job.request_id}`);
    process.exit(130);
  };
  process.once('SIGINT', onSig); process.once('SIGTERM', onSig);

  const meta = { model: endpoint, kind, request_id: job.request_id, input, schema_source: schema.source, est_usd: est, est_source: estSource, est_detail: comp.detail, submitted_at: new Date(t0).toISOString() };
  await finish(job, meta, { a, t0, outDir, name });
  process.removeListener('SIGINT', onSig); process.removeListener('SIGTERM', onSig);
}

async function finish(job, meta, { a, t0, outDir, name }) {
  const r = await pollAndCollect(job, { a, t0 });
  meta.timings = r.timings; meta.billable_units = r.billable; meta.completed_at = now();
  const lp = r.billable != null ? await liveUnitPrice(meta.model) : null;
  const actual = lp && Number.isFinite(Number(r.billable)) ? round4(Number(r.billable) * lp.unit_price) : null;
  meta.actual_usd = actual; meta.live_unit_price = lp;
  if (actual !== null) console.error(`  actual ~$${actual} (${r.billable} units x $${lp.unit_price}/${lp.unit}) vs estimate $${meta.est_usd}`);
  mkdirSync(outDir, { recursive: true });
  const metaPath = path.join(outDir, `${name}.meta.json`);
  if (!r.ok) {
    meta.error = r.error;
    writeFileSync(metaPath, JSON.stringify(meta, null, 2));
    appendLedger({ kind: 'result', time: now(), model: meta.model, request_id: job.request_id, status: `failed_${r.http}`, billable_units: r.billable, actual_usd: actual, timings: r.timings, out: [path.relative(ROOT, metaPath)] });
    die(`job failed: ${r.error}`);
  }
  const { media, files } = await downloadAll(r.output, outDir, name, a['no-download']);
  meta.seed = r.output.seed ?? null;
  meta.output_urls = media;
  meta.out_files = files.map((f) => path.relative(ROOT, f));
  meta.output = r.output;
  writeFileSync(metaPath, JSON.stringify(meta, null, 2));
  appendLedger({ kind: 'result', time: now(), model: meta.model, request_id: job.request_id, status: 'completed', billable_units: r.billable, actual_usd: actual, timings: r.timings, out: [...meta.out_files, path.relative(ROOT, metaPath)] });
  console.error(`  done in ${r.timings.total_s}s (inference ${r.timings.inference_s ?? '?'}s), billable units ${r.billable ?? '?'}`);
  for (const f of files) console.log(f);
  console.log(metaPath);
  if (a['json-out']) console.log(JSON.stringify(r.output, null, 2));
}

// ---------------------------------------------------------------------------------------------
// subcommands

async function cmdGenerate(kind, a) {
  let model = a.model;
  if (!model) model = kind === 'video' ? DEFAULT_MODEL.video : (a.ref.length ? DEFAULT_MODEL.imageEdit : DEFAULT_MODEL.image);
  const offline = !!a['dry-run'] && !a['live-schema'];
  const schema0 = await loadSchema(model, { live: !!a['live-schema'], offline });
  const input = await buildInput(kind, a, schema0, { dryRun: !!a['dry-run'] });
  const schema = await validateInput(model, input, schema0, { offline });
  await execute(model, input, schema, a, kind);
}

async function cmdRun(a) {
  const model = a.model || die('run needs --model <endpoint>');
  let input;
  if (a['json-file']) input = JSON.parse(readFileSync(a['json-file'], 'utf8'));
  else if (a.json) input = JSON.parse(a.json);
  else die('run needs --json \'{...}\' or --json-file <path>');
  const offline = !!a['dry-run'] && !a['live-schema'];
  const schema0 = await loadSchema(model, { live: !!a['live-schema'], offline });
  await uploadLocalPathsInInput(input, schema0.props, { dryRun: !!a['dry-run'] });
  // convenience flags are allowed on run too, merged over the JSON
  const extraFlags = await buildInput('run', { ...a, prompt: a.prompt, ref: a.ref, 'end-ref': a['end-ref'] }, schema0, { dryRun: !!a['dry-run'] });
  Object.assign(input, extraFlags);
  const schema = await validateInput(model, input, schema0, { offline });
  const kind = /video/.test(model) ? 'video' : 'image';
  await execute(model, input, schema, a, a.kind || kind);
}

async function cmdSchema(a) {
  const endpoint = a._[1] || die('usage: schema <endpoint> [--live]');
  const s = await loadSchema(endpoint, { live: !!a.live });
  console.log(`${endpoint}  (schema: ${s.source}${s.file ? ' ' + s.file : ''}${s.status ? ', status ' + s.status : ''})`);
  console.log(`required: ${s.required.join(', ') || '(none)'}`);
  for (const [k, p] of Object.entries(s.props)) {
    const fi = fieldInfo(p);
    let t = fi.types.join('|') || '?';
    if (fi.itemType) t = t.replace('array', `array<${fi.itemType}>`);
    const bits = [];
    if (s.required.includes(k)) bits.push('REQUIRED');
    if (fi.enum) bits.push(`enum=${fi.enum.join(',')}`);
    if (fi.default !== undefined) bits.push(`default=${JSON.stringify(fi.default)}`);
    if (fi.min !== undefined) bits.push(`min=${fi.min}`);
    if (fi.max !== undefined) bits.push(`max=${fi.max}`);
    if (fi.maxItems !== undefined) bits.push(`maxItems=${fi.maxItems}`);
    console.log(`  ${k}: ${t}${bits.length ? '  ' + bits.join('  ') : ''}`);
    if (a.verbose && fi.description) console.log(`      ${fi.description.replace(/\s+/g, ' ').slice(0, 300)}`);
  }
  const price = readJSON(PRICES, { models: {} }).models?.[endpoint];
  console.log(price ? `price: ${price.formula} ${JSON.stringify(price.rates ?? price.rate)} per ${price.unit} — ${price.note || ''} [${price.confidence}]` : 'price: not in tools/fal-prices.json (calls need --est)');
}

function cmdSpend() {
  const lines = ledgerLines();
  const calls = lines.filter((l) => l.kind === 'call');
  const results = resultsMap(lines);
  const by = {};
  for (const c of calls) {
    const m = (by[c.model] ||= { calls: 0, est_usd: 0, usd: 0, completed: 0, failed: 0, pending: 0 });
    m.calls++; m.est_usd = round4(m.est_usd + (Number(c.est_usd) || 0)); m.usd = round4(m.usd + callCost(c, results));
    const r = c.request_id && results.get(c.request_id);
    if (r?.status === 'completed') m.completed++; else if (r || /rejected|unknown/.test(c.status)) m.failed++; else m.pending++;
  }
  const cap = Number(readJSON(BUDGET, { capUSD: 75 }).capUSD);
  const total = ledgerTotal();
  console.log('model'.padEnd(46) + 'calls  done  fail  pend   est_usd   cost_usd');
  for (const [m, v] of Object.entries(by).sort((x, y) => y[1].usd - x[1].usd)) {
    console.log(m.padEnd(46) + String(v.calls).padStart(5) + String(v.completed).padStart(6) + String(v.failed).padStart(6) + String(v.pending).padStart(6) + ('$' + v.est_usd.toFixed(4)).padStart(10) + ('$' + v.usd.toFixed(4)).padStart(11));
  }
  console.log('-'.repeat(90));
  console.log(`total $${total.toFixed(4)} (cost = actual where fal returned billable units, else estimate)   cap $${cap.toFixed(2)}   remaining $${round4(cap - total).toFixed(4)}`);
  console.log('actual = X-Fal-Billable-Units x live unit price (GET /v1/models/pricing); authoritative billing: https://fal.ai/dashboard.');
}

async function cmdUpload(a) {
  const p = a._[1] || die('usage: upload <file>');
  console.log(await uploadFile(p));
}

async function cmdResume(a) {
  const id = a._[1] || die('usage: resume <request_id>');
  const call = ledgerLines().find((l) => l.kind === 'call' && l.request_id === id);
  if (!call?.status_url) die(`no ledger call line with status_url for ${id}`);
  const outDir = path.resolve(a.out || path.join(ROOT, call.out_dir || 'refs/raw'));
  // Default name gets a -resumed suffix so an existing full sidecar is never overwritten.
  const name = a.name ? slug(a.name) : `${call.name || id}-resumed`;
  const meta = { model: call.model, request_id: id, resumed: true, est_usd: call.est_usd, input: call.input ?? '(not recorded: job submitted before fal.mjs stored inputs in the ledger)', submitted_at: call.time };
  await finish({ request_id: id, status_url: call.status_url, response_url: call.response_url }, meta, { a, t0: Date.parse(call.time), outDir, name });
}

function usage() {
  console.log(`usage: node tools/fal.mjs <image|video|run|schema|spend|upload|resume> [flags]   (details: tools/README-fal.md)
  image|video  --model <id> --prompt <text> [--ref <path|url>]... [--end-ref <path|url>] [--aspect 16:9] [--n 1]
               [--duration 5] [--resolution 768P] [--seed 1] [--extra '{...}'] [--out dir] [--name stem]
               [--est usd] [--input-seconds s] [--dry-run] [--live-schema] [--timeout 900] [--force-over-cap]
  run          --model <id> (--json '{...}' | --json-file f) [same output/cost flags]
  schema <id>  [--live] [--verbose]      spend      upload <file>      resume <request_id>`);
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const cmd = a._[0];
  switch (cmd) {
    case 'image': case 'video': return cmdGenerate(cmd, a);
    case 'run': return cmdRun(a);
    case 'schema': return cmdSchema(a);
    case 'spend': return cmdSpend();
    case 'upload': return cmdUpload(a);
    case 'resume': return cmdResume(a);
    default: usage(); if (cmd && cmd !== 'help') process.exitCode = 2;
  }
}

main().catch((e) => {
  console.error(e instanceof FalError ? `fal.mjs: ${e.message}` : `fal.mjs crashed: ${redact(e.stack || e)}`);
  process.exitCode = 1;
});
