// Room transitions: door exit -> next room handshake. DOM-free, tick-driven (no timers). Owner: PHYS.
// Timing from ARCHITECTURE §7.1 / Emberwick digest §6: fade out 11 ticks, load behind black
// (synchronous while paused or stepped), hold 2 ticks, fade in 14 ticks.
//
// Game wiring (the scene that owns the room calls this every tick):
//   const tr = createTransition();
//   // in update(), after the player moved:
//   if (!tr.active) { const d = findExit(room, player); if (d) tr.begin(d); }
//   if (tr.update() === 'load') {                    // exactly once, at the end of the fade-out
//     const next = enterRoom(tr.door.to.room);       // parse + bake + renderer.setRoom
//     const e = doorEntry(next, tr.door.to.door, player.w, player.h);
//     player.x = e.x; player.y = e.y; player.facing = e.facing; player.rx = player.ry = 0;
//     camera.setBounds(0, 0, next.pxW, next.pxH); camera.snapTo(player.x + player.w / 2, player.y + player.h - 40);
//     tr.loaded();
//   }
//   renderer.setFade(tr.fade);                       // 1 = black
// While tr.inputLocked the scene should feed the player no new input (it keeps walking through).

/** @typedef {'idle'|'out'|'load'|'hold'|'in'} TransitionPhase */

/**
 * @param {{ fadeOut?: number, fadeIn?: number, hold?: number }} [opts]
 */
export function createTransition(opts = {}) {
  const OUT = opts.fadeOut ?? 11, IN = opts.fadeIn ?? 14, HOLD = opts.hold ?? 2;
  const tr = {
    /** @type {TransitionPhase} */ phase: /** @type {TransitionPhase} */ ('idle'),
    ticks: 0,
    /** 0 = clear, 1 = black */
    fade: 0,
    /** @type {any} the door being taken */ door: null,
    get active() { return tr.phase !== 'idle'; },
    /** no new player input from the start of the fade-out until the fade-in is half done */
    get inputLocked() { return tr.phase === 'out' || tr.phase === 'load' || tr.phase === 'hold' || (tr.phase === 'in' && tr.ticks < IN / 2); },
    /** start leaving through `door` (ignored while a transition runs) */
    begin(door) { if (tr.phase !== 'idle') return false; tr.door = door; tr.phase = 'out'; tr.ticks = 0; return true; },
    /**
     * Advance one tick. Returns 'load' exactly once (the caller loads the next room synchronously
     * and calls loaded()); otherwise the current phase.
     * @returns {TransitionPhase}
     */
    update() {
      switch (tr.phase) {
        case 'out':
          tr.ticks++; tr.fade = Math.min(1, tr.ticks / OUT);
          if (tr.ticks >= OUT) { tr.phase = 'load'; tr.ticks = 0; return 'load'; }
          return 'out';
        case 'load': return 'load'; // waiting for loaded(); report again so a caller that missed it can still load
        case 'hold':
          tr.fade = 1;
          if (++tr.ticks >= HOLD) { tr.phase = 'in'; tr.ticks = 0; }
          return 'hold';
        case 'in':
          tr.ticks++; tr.fade = Math.max(0, 1 - tr.ticks / IN);
          if (tr.ticks >= IN) { tr.phase = 'idle'; tr.ticks = 0; tr.fade = 0; tr.door = null; return 'idle'; }
          return 'in';
        default: return 'idle';
      }
    },
    /** the next room is in place: hold, then fade in */
    loaded() { if (tr.phase === 'load') { tr.phase = 'hold'; tr.ticks = 0; tr.fade = 1; } },
    reset() { tr.phase = 'idle'; tr.ticks = 0; tr.fade = 0; tr.door = null; },
  };
  return tr;
}

/**
 * Has the body left the room through a door? Side doors: the body is fully past the edge within
 * the door's rows. Down doors: fell below the room within ±1 tile of the door. Up doors: the
 * body's top is above the room within ±1 tile of the door.
 * @param {import('./room.js').ParsedRoom} room
 * @param {{ x: number, y: number, w: number, h: number }} b
 * @returns {any | null} the door marker
 */
export function findExit(room, b) {
  for (let i = 0; i < room.doors.length; i++) {
    const d = room.doors[i];
    if (!d.to) continue;
    const top = (d.ty - (d.h ?? 3)) * 16, bot = d.ty * 16;
    const rowsOverlap = b.y < bot && b.y + b.h > top;
    if (d.side === 'right' && b.x >= room.pxW && rowsOverlap) return d;
    if (d.side === 'left' && b.x + b.w <= 0 && rowsOverlap) return d;
    const colsOverlap = b.x + b.w > (d.tx - 1) * 16 && b.x < (d.tx + 2) * 16;
    if (d.side === 'down' && b.y >= room.pxH && colsOverlap) return d;
    if (d.side === 'up' && b.y + b.h <= 0 && colsOverlap) return d;
  }
  return null;
}

/**
 * Where a body enters `room` through door (or spawn) `id`: just inside the opening, feet on the
 * door's bottom, facing into the room.
 * @param {import('./room.js').ParsedRoom} room @param {string} id @param {number} w @param {number} h
 * @returns {{ x: number, y: number, facing: number, door: any }}
 */
export function doorEntry(room, id, w = 12, h = 28) {
  const d = room.doors.find((x) => x.id === id);
  if (d) {
    const feet = d.ty * 16;
    if (d.side === 'right') return { x: room.pxW - w - 4, y: feet - h, facing: -1, door: d };
    if (d.side === 'left') return { x: 4, y: feet - h, facing: 1, door: d };
    if (d.side === 'up') return { x: Math.round(d.x - w / 2), y: 4, facing: 1, door: d };
    return { x: Math.round(d.x - w / 2), y: room.pxH - h - 4, facing: 1, door: d };
  }
  const s = room.spawns[id] ?? room.spawns.start;
  return { x: Math.round(s.x - w / 2), y: Math.round(s.y - h), facing: 1, door: null };
}
