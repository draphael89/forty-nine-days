// Room validation beyond the format rules in room.js: exits reachable from the spawn, spawn on
// standable ground, doors on the edge they open, and (for a set of rooms) exits paired.
// DOM-free (tools/checks/world.mjs runs it in Node). Owner: PHYS.
//
// parseRoom() (room.js) keeps the format rules (size >= 40x23, boss exactly 40x23, spawn not in
// a solid, legend, materials). validateRoom() adds movement rules; validateWorld() adds pairing.
// They are separate so a room that is mid-authoring still parses, and so game.js's enterRoom
// (which throws on parse errors) is not broken by a stricter rule.
//
// Reachability model (tile graph, approximate, deliberately simple):
//   - the body fills 1 x 2 tiles (12 x 28 px in 16 px tiles); a "stand" cell (tx, ty) has body rows
//     ty-1 and ty free (EMPTY or ONEWAY; HAZARD is never entered) and a SOLID or ONEWAY floor at ty+1;
//   - moves: walk one tile; step off a ledge and fall; drop through a one-way floor; jump = rise up
//     to `up` tiles in the start column, then go up to `across` tiles sideways at that height, then
//     fall (an L-shaped path, so it never cuts corners); wall climb = keep rising past `up` inside a
//     shaft (SOLID on both sides, at most `shaft` tiles wide: wall jumps climb it), plus `wallTop`
//     tiles above the shaft's top (the last wall jump: 360 px/s rises about 3.8 tiles);
//   - defaults: up 6 tiles (full jump 68 px + double jump 45 px = 113 px = 7.06 tiles, minus one
//     tile of slack), across 7 tiles (flat jump 91 px + dash 72 px = 163 px = 10 tiles, minus slack).
//   A door is reachable when the body can occupy the door's opening (side doors: the column just
//   outside the map, in the door's rows; down doors: a fall out of the bottom under the door; up
//   doors: the top row under the door).

import { TK } from '../phys/tilemap.js';

export const REACH_DEFAULTS = Object.freeze({ up: 6, across: 7, wallClimb: true, shaft: 5, wallTop: 3 });

/**
 * @param {import('./room.js').ParsedRoom} room
 * @param {Partial<typeof REACH_DEFAULTS>} [opts]
 * @returns {{ errors: string[], notes: string[], reached: Uint8Array, touched: Uint8Array, W: number, H: number, doorsReached: Record<string, boolean> }}
 *   reached/touched are (w+2) x (h+1) grids with a 1-column border (x index = tx + 1)
 */
export function validateRoom(room, opts = {}) {
  const o = { ...REACH_DEFAULTS, ...opts };
  const errors = [], notes = [];
  const { map, w, h } = room;
  const W = w + 2, H = h + 1; // columns -1..w, rows 0..h (row h = just below the map, for falls)
  const idx = (tx, ty) => ty * W + tx + 1;
  const inGrid = (tx, ty) => tx >= -1 && tx <= w && ty >= 0 && ty < H;
  const free = (tx, ty) => { const k = map.kindAt(tx, ty); return k === TK.EMPTY || k === TK.ONEWAY; };
  const body = (tx, ty) => free(tx, ty) && free(tx, ty - 1);
  const floorAt = (tx, ty) => { const k = map.kindAt(tx, ty + 1); return k === TK.SOLID || k === TK.ONEWAY; };
  const stand = (tx, ty) => ty < h && body(tx, ty) && floorAt(tx, ty);
  /** walls on both sides with a gap of at most `shaft` tiles (wall jumps climb it; measured with the real controller: 2-5 tile shafts climb freely, 6+ do not) */
  const inShaft = (tx, y) => {
    let a = 0, b = 0;
    for (let k = 1; k <= o.shaft + 1 && !a; k++) if (map.kindAt(tx - k, y) === TK.SOLID || map.kindAt(tx - k, y - 1) === TK.SOLID) a = k;
    for (let k = 1; k <= o.shaft + 1 && !b; k++) if (map.kindAt(tx + k, y) === TK.SOLID || map.kindAt(tx + k, y - 1) === TK.SOLID) b = k;
    return a > 0 && b > 0 && a + b - 1 <= o.shaft;
  };
  const reached = new Uint8Array(W * H), touched = new Uint8Array(W * H);
  const fellOut = new Uint8Array(W);
  /** @type {number[]} */ const queue = [];
  const touch = (tx, ty) => { if (inGrid(tx, ty)) touched[idx(tx, ty)] = 1; };
  const visit = (tx, ty) => { if (!inGrid(tx, ty) || reached[idx(tx, ty)]) return; reached[idx(tx, ty)] = 1; touch(tx, ty); queue.push(tx, ty); };
  /** fall from a free body position until it stands (visit) or leaves the map */
  const fall = (tx, ty) => {
    for (let y = ty; ; y++) {
      if (y >= h) { if (tx >= -1 && tx <= w) fellOut[tx + 1] = 1; touch(tx, Math.min(y, h)); return; }
      if (!body(tx, y)) return;
      touch(tx, y);
      if (stand(tx, y)) { visit(tx, y); return; }
    }
  };

  // spawn
  const sp = room.spawns.start;
  if (sp) {
    const tx = sp.tx, ty = sp.ty - 1; // the marker sits at the tile's bottom-centre: body bottom row = ty
    if (!body(tx, ty)) errors.push(`spawn 'start' at tile ${tx},${ty} has no room for the 1x2-tile body`);
    else if (stand(tx, ty)) visit(tx, ty);
    else { notes.push(`spawn 'start' is in the air at ${tx},${ty}; it falls`); fall(tx, ty); if (!queue.length) errors.push("spawn 'start' falls out of the room"); }
  }

  while (queue.length) {
    const ty = /** @type {number} */ (queue.pop()), tx = /** @type {number} */ (queue.pop());
    // walk / step off
    for (const d of [-1, 1]) {
      const nx = tx + d;
      if (!inGrid(nx, ty) || !body(nx, ty)) continue;
      if (stand(nx, ty)) visit(nx, ty); else fall(nx, ty);
    }
    // drop through a one-way floor
    if (map.kindAt(tx, ty + 1) === TK.ONEWAY) fall(tx, ty + 1);
    // jump: rise u tiles, then across
    let top = 0, lastShaft = -1;
    for (let u = 1; ; u++) {
      const y = ty - u;
      if (y < 1 || !body(tx, y)) break;
      if (o.wallClimb && inShaft(tx, y)) lastShaft = u;
      if (u > o.up && !(lastShaft >= 0 && u - lastShaft <= o.wallTop)) break;
      touch(tx, y); top = u;
    }
    for (let u = 0; u <= top; u++) {
      const y = ty - u;
      if (u > 0 && stand(tx, y)) visit(tx, y);
      for (const d of [-1, 1]) for (let a = 1; a <= o.across; a++) {
        const nx = tx + d * a;
        if (!inGrid(nx, y) || !body(nx, y)) break;
        touch(nx, y);
        if (stand(nx, y)) visit(nx, y); else fall(nx, y);
      }
    }
  }

  /** @type {Record<string, boolean>} */
  const doorsReached = {};
  for (const d of room.doors) {
    const hgt = d.h ?? 3;
    let ok = false;
    if (d.side === 'left' || d.side === 'right') {
      const col = d.side === 'left' ? -1 : w;
      const edgeOk = d.side === 'left' ? d.tx <= 0 : d.tx >= w - 1;
      if (!edgeOk) errors.push(`door '${d.id}' (side ${d.side}) is not on the ${d.side} edge (tile x ${d.tx})`);
      for (let r = d.ty - hgt; r <= d.ty - 1 && !ok; r++) if (r >= 0 && r < h && touched[idx(col, r)]) ok = true;
      // also count the inner column (the body standing in the opening, about to step out)
      if (!ok) { const inner = d.side === 'left' ? 0 : w - 1; for (let r = d.ty - hgt; r <= d.ty - 1 && !ok; r++) if (r >= 1 && r < h && reached[idx(inner, r)] && map.kindAt(col, r) === TK.EMPTY && map.kindAt(col, r - 1) === TK.EMPTY) ok = true; }
    } else if (d.side === 'down') {
      for (let c = d.tx - 1; c <= d.tx + 1 && !ok; c++) if (c >= -1 && c <= w && fellOut[c + 1]) ok = true;
    } else { // up
      // R3 FIXER: the Tilemap has no open-top columns (the edge above the map is SOLID), so findExit can
      // never fire for an up door: reject it until PHYS adds openTop (code review finding 7)
      errors.push(`door '${d.id}' is an 'up' door: up doors cannot be used yet (the top edge is solid; no openTop in Tilemap)`);
      for (let c = d.tx - 1; c <= d.tx + 1 && !ok; c++) for (let r = 0; r <= 2 && !ok; r++) if (inGrid(c, r) && touched[idx(c, r)]) ok = true;
    }
    doorsReached[d.id] = ok;
    if (!ok) errors.push(`door '${d.id}' (${d.side}) is not reachable from spawn 'start'`);
  }
  return { errors, notes, reached, touched, W, H, doorsReached };
}

/**
 * Validate a set of rooms together: every door's `to` names a room in the set and a door (or a
 * spawn: a one-way entry) there; a door that targets a door must be paired (that door leads back).
 * Also runs parse errors and validateRoom on each room.
 * @param {Record<string, import('./room.js').ParsedRoom>} rooms parsed rooms by id
 * @param {Partial<typeof REACH_DEFAULTS>} [opts]
 * @returns {{ errors: string[], byRoom: Record<string, string[]> }}
 */
export function validateWorld(rooms, opts = {}) {
  const errors = [];
  /** @type {Record<string, string[]>} */
  const byRoom = {};
  for (const [id, r] of Object.entries(rooms)) {
    const e = [...r.errors, ...validateRoom(r, opts).errors];
    for (const d of r.doors) {
      const to = d.to;
      if (!to || !to.room) { e.push(`door '${d.id}' has no destination (to.room)`); continue; }
      const t = rooms[to.room];
      if (!t) { e.push(`door '${d.id}' leads to unknown room '${to.room}'`); continue; }
      const td = t.doors.find((x) => x.id === to.door);
      if (td) {
        if (!td.to || td.to.room !== id || td.to.door !== d.id) e.push(`door '${d.id}' -> ${to.room}/${to.door} is not paired (that door leads to ${td.to ? `${td.to.room}/${td.to.door}` : 'nowhere'})`);
        const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' };
        if (td.side !== opposite[d.side]) e.push(`door '${d.id}' (${d.side}) pairs with ${to.room}/${to.door} on side ${td.side}; expected ${opposite[d.side]}`);
      } else if (!t.spawns[to.door ?? 'start']) e.push(`door '${d.id}' -> ${to.room}/${to.door}: no door or spawn with that id`);
    }
    byRoom[id] = e;
    for (const x of e) errors.push(`${id}: ${x}`);
  }
  return { errors, byRoom };
}
