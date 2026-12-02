// Room format v1: parse + validate. DOM-free (checks validate every room in Node).
// The format is specified in docs/ARCHITECTURE.md §6 (binding). Summary:
//   { format: 1, id, realm, kind?, placeholder?, legend: { char: LegendEntry }, tiles: string[],
//     back?: string[], markers?: MarkerDef[], env?: EnvDef }
// Grid units are 16 px tiles; markers use tile units (fractions allowed) and are returned in px.
//
// Spine (R3). The PHYS builder owns this file next; keep the format (bump `format` for breaking changes).

import { Tilemap, TK, TILE } from '../phys/tilemap.js';
import { MAT } from '../art/materials.js';
import { PALETTE_SETS, LIGHT_RECIPES, FOG_RECIPES, hex } from '../art/palette.js';
import { DEFAULT_PARALLAX, LAYER_COUNT } from '../render/layers.js';

/** Size rules (WORLD_BIBLE §5, DESIGN_LOCK resolution.min_room_tiles). */
export const ROOM_RULES = Object.freeze({ minW: 40, minH: 23, bossW: 40, bossH: 23 });

const KIND_OF = { empty: TK.EMPTY, solid: TK.SOLID, oneway: TK.ONEWAY, hazard: TK.HAZARD };
const MARKER_TYPES = new Set(['spawn', 'door', 'light', 'enemy', 'decor', 'prop', 'camera', 'trigger']);

/**
 * @typedef {{ kind?: 'empty'|'solid'|'oneway'|'hazard', mat?: string, mark?: string, [k: string]: any }} LegendEntry
 *   A tile entry (kind + mat) or a marker entry (mark: marker type, other fields copied onto the
 *   marker; the marker sits at the tile's bottom-centre and the cell is EMPTY unless `kind` is set too).
 * @typedef {{ type: string, x: number, y: number, [k: string]: any }} MarkerDef  x, y in tiles
 * @typedef {{ type: string, x: number, y: number, tx: number, ty: number, [k: string]: any }} Marker  x, y in px
 */

/**
 * @typedef {Object} RoomEnv  resolved lighting/fog environment (renderer.setEnv takes this)
 * @property {string} palette            palette set (realm) used for the snap
 * @property {[number, number, number]} ambient   light amount per channel (0..)
 * @property {number} voidColor          0xRRGGBB shown where nothing is painted
 * @property {number} fogColor           0xRRGGBB
 * @property {number[]} fogAmt           per layer 0..1 (layer 7 = darken toward fgColor)
 * @property {number} fgColor            0xRRGGBB near-black the foreground fogs toward
 * @property {number[][]} parallax       per layer [kx, ky]
 * @property {any} [key]                 directional key from the recipe (not lit yet in R3)
 */

/**
 * @typedef {Object} ParsedRoom
 * @property {string} id @property {string} realm @property {string} kind
 * @property {number} w tiles @property {number} h tiles @property {number} pxW @property {number} pxH
 * @property {Tilemap} map
 * @property {Uint8Array} back       back-wall material id per tile (0 = none)
 * @property {Marker[]} markers
 * @property {Record<string, Marker>} spawns  by id ('start' is the default)
 * @property {Marker[]} doors @property {Marker[]} lights @property {Marker[]} enemies @property {Marker[]} decor @property {Marker[]} props
 * @property {RoomEnv} env
 * @property {string[]} errors       validation errors (empty = valid)
 * @property {any} def               the source definition
 */

/** @param {string} name @returns {number} */
export function matId(name) {
  if (!name) return MAT.STONE;
  const id = MAT[name.toUpperCase().replace(/-/g, '_')];
  if (id === undefined) throw new Error(`unknown material '${name}'`);
  return id;
}

/**
 * @param {any} def room definition (format v1)
 * @returns {ParsedRoom}
 */
export function parseRoom(def) {
  const errors = [];
  if (def.format !== 1) errors.push(`format must be 1 (got ${def.format})`);
  if (!def.id) errors.push('missing id');
  const rows = def.tiles ?? [];
  const h = rows.length, w = h ? rows[0].length : 0;
  rows.forEach((r, i) => { if (r.length !== w) errors.push(`tiles row ${i} has ${r.length} chars, expected ${w}`); });
  const kind = def.kind ?? 'combat';
  if (kind === 'boss') { if (w !== ROOM_RULES.bossW || h !== ROOM_RULES.bossH) errors.push(`boss rooms are exactly ${ROOM_RULES.bossW}x${ROOM_RULES.bossH} tiles (got ${w}x${h})`); }
  else {
    if (w < ROOM_RULES.minW) errors.push(`room is ${w} tiles wide, minimum ${ROOM_RULES.minW}`);
    if (h < ROOM_RULES.minH) errors.push(`room is ${h} tiles tall, minimum ${ROOM_RULES.minH}`);
  }
  const map = new Tilemap(w, h);
  const back = new Uint8Array(w * h);
  const legend = { '.': { kind: 'empty' }, ' ': { kind: 'empty' }, ...(def.legend ?? {}) };
  /** @type {Marker[]} */
  const markers = [];
  const pushMarker = (m, x, y) => {
    if (!MARKER_TYPES.has(m.type)) errors.push(`unknown marker type '${m.type}'`);
    markers.push({ ...m, x: x * TILE, y: y * TILE, tx: Math.floor(x), ty: Math.floor(y) });
  };

  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const ch = rows[ty][tx];
    const e = legend[ch];
    if (!e) { errors.push(`unknown tile char '${ch}' at ${tx},${ty}`); continue; }
    if (e.kind && e.kind !== 'empty') {
      const k = KIND_OF[e.kind];
      if (k === undefined) errors.push(`legend '${ch}': unknown kind '${e.kind}'`);
      else map.kinds[ty * w + tx] = k, map.mats[ty * w + tx] = safeMat(e.mat, errors);
    }
    if (e.mark) { const { mark, kind: _k, mat: _m, ...rest } = e; pushMarker({ type: mark, ...rest }, tx + 0.5, ty + 1); }
  }

  if (def.back) {
    if (def.back.length !== h) errors.push(`back has ${def.back.length} rows, expected ${h}`);
    for (let ty = 0; ty < Math.min(h, def.back.length); ty++) for (let tx = 0; tx < w; tx++) {
      const ch = def.back[ty][tx];
      if (ch === undefined) { errors.push(`back row ${ty} too short`); break; }
      const e = legend[ch];
      if (!e) { errors.push(`unknown back char '${ch}' at ${tx},${ty}`); continue; }
      if (e.kind && e.kind !== 'empty') back[ty * w + tx] = safeMat(e.backMat ?? e.mat ?? 'backwall', errors);
    }
  }

  for (const m of def.markers ?? []) pushMarker(m, m.x, m.y);

  const by = (t) => markers.filter((m) => m.type === t);
  /** @type {Record<string, Marker>} */
  const spawns = {};
  for (const m of by('spawn')) spawns[m.id ?? 'start'] = m;
  if (!spawns.start) errors.push("no spawn marker with id 'start' (or unnamed)");
  const doors = by('door');
  for (const d of doors) {
    const side = d.side ?? (d.tx <= 0 ? 'left' : d.tx >= w - 1 ? 'right' : d.ty <= 0 ? 'up' : 'down');
    d.side = side;
    const rowsOpen = d.h ?? 3;
    // a door on a side edge opens that edge for its rows (the door's y is its bottom)
    for (let k = 0; k < rowsOpen; k++) {
      const ty = d.ty - 1 - k;
      if (ty < 0 || ty >= h) continue;
      if (side === 'left') map.openLeft[ty] = 1;
      if (side === 'right') map.openRight[ty] = 1;
    }
  }
  for (const s of Object.values(spawns)) {
    if (map.kindAt(s.tx, s.ty - 1) === TK.SOLID) errors.push(`spawn '${s.id ?? 'start'}' is inside a solid tile`);
  }

  const realm = def.realm ?? 'hub';
  const env = resolveEnv(def.env ?? {}, realm, errors);
  return {
    id: def.id, realm, kind, w, h, pxW: w * TILE, pxH: h * TILE, map, back, markers, spawns, doors,
    lights: by('light'), enemies: by('enemy'), decor: by('decor'), props: by('prop'), env, errors, def,
  };
}

function safeMat(name, errors) {
  try { return matId(name); } catch (e) { errors.push(String(e.message)); return MAT.STONE; }
}

/**
 * Resolve a room's env against its palette set's recipes (DESIGN_LOCK palettes.<set>.light/fog).
 * Ambient = recipe colour normalised to its brightest channel x intensity, unless the room overrides it.
 * @param {any} e @param {string} realm @param {string[]} [errors]
 * @returns {RoomEnv}
 */
export function resolveEnv(e, realm, errors = []) {
  const palette = e.palette ?? (PALETTE_SETS[realm] ? realm : 'hub');
  if (!PALETTE_SETS[palette]) errors.push(`unknown palette set '${palette}'`);
  const rec = LIGHT_RECIPES[palette] ?? LIGHT_RECIPES.hub;
  const fog = FOG_RECIPES[palette] ?? FOG_RECIPES.hub;
  let ambient = e.ambient;
  if (!ambient) {
    const c = hex(rec.ambient.color), r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, m = Math.max(r, g, b, 1);
    ambient = [r / m * rec.ambient.intensity, g / m * rec.ambient.intensity, b / m * rec.ambient.intensity];
  }
  const fogAmt = e.fogAmt ?? [fog.far ?? 0.7, fog.back ?? 0.45, fog.mid ?? 0.2, 0.12, 0, 0, 0, 0.7];
  if (fogAmt.length !== LAYER_COUNT) errors.push(`env.fogAmt needs ${LAYER_COUNT} entries`);
  const firstRamp = Object.values(PALETTE_SETS[palette] ?? PALETTE_SETS.hub)[0];
  const out = {
    palette,
    ambient: /** @type {[number, number, number]} */ ([...ambient]),
    voidColor: e.voidColor !== undefined ? toCol(e.voidColor) : firstRamp[0],
    fogColor: e.fogColor !== undefined ? toCol(e.fogColor) : hex(fog.color),
    fogAmt: [...fogAmt],
    fgColor: e.fgColor !== undefined ? toCol(e.fgColor) : firstRamp[0],
    parallax: (e.parallax ?? DEFAULT_PARALLAX).map((p) => [...p]),
    key: e.key !== undefined ? e.key : (rec.key ?? null),
    // INTEGRATOR R3 fix: per-room sun / bloom reach renderer.setEnv (RENDER contract note). `sun` is
    // { angle, color, intensity } | null (no sun) | undefined (use `key`); bloomK overrides look.bloomK.
    ...(e.sun !== undefined ? { sun: e.sun } : {}),
    ...(e.bloomK !== undefined ? { bloomK: e.bloomK } : {}),
  };
  // INTEGRATOR R4 (contract requests RENDER / HUB / PRETA -> PHYS): the R4 per-room render keys pass through
  // verbatim; renderer.setEnv validates them (look.js sanitizeLook) and reports dropped keys in info().render.lookDropped.
  for (const k of ['look', 'fogColors', 'grade', 'shaft', 'water', 'shimmer']) if (e[k] !== undefined) /** @type {any} */ (out)[k] = e[k];
  return out;
}

const toCol = (v) => (typeof v === 'string' ? hex(v) : v >>> 0);
