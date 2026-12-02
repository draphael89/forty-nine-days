// The in-game HUD (reference: refs/locked/S9a): bakes hud_art.js into the atlas once and draws the
// kit from a plain state object every frame, allocation-free.
//
//   top left    the heart-light HP ring with the Fading bar, Ember pips under the bar, the Joss
//               counter and the realm's affliction meter under the ring
//   top centre  the day counter ("DAY 2", the butter lamp) and the realm's name
//   top right   the two mask slots (the worn one first) with the swap-cooldown sweep
//
// All of it is screen-space, unlit, drawn after the palette snap with ui + hero ramp colours only
// (the drowsiness meter uses a deva ramp and is only ever drawn while the deva palette is set).
//
// Owner: SHELL (HUD). Browser module (needs the renderer's atlas and HUD list).

import { RING, SLOT, METER, AFFLICTIONS, MASK_IDS, HC, paintRingTrack, paintRingArc, paintHeart, paintHeartGlow, paintPip, paintSlot,
  paintMask, paintMaskEmpty, paintSweep, paintCoin, paintDayLamp, paintMeterFrame, paintPortrait, PORTRAIT } from './hud_art.js';
import { rampAt, rampColors } from '../../engine/art/palette.js';
import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';

const WHITE = 0xffffff;
/** Layout (640x360 screen px). */
export const HUD_LAYOUT = Object.freeze({
  ring: [6, 6], bar: [46, 23, 104, 9], pips: [53, 35, 13], joss: [9, 53], meter: [9, 72],
  day: [320, 7], slots: [574, 6, 32],
});

/**
 * @typedef {Object} HudState
 * @property {number} hp @property {number} maxHp @property {number} fading  recoverable health above hp
 * @property {number} embers @property {number} emberMax @property {number} emberT  0..1 progress of the next ember
 * @property {(string | null)[]} masks @property {number} activeMask @property {number} swapCd @property {number} swapCdMax
 * @property {number} joss @property {number} day @property {string} place  the realm / place name under the day
 * @property {string | null} affliction  key of AFFLICTIONS or null @property {number} afflictionValue 0..1
 * @property {'room'|'hub'|'dive'} mode @property {number} beads  deaths so far (shown in the hub)
 */

/** A zeroed state object for callers to fill and reuse. @returns {HudState} */
export function hudState() {
  return { hp: 100, maxHp: 100, fading: 0, embers: 3, emberMax: 3, emberT: 0, masks: ['ox', null], activeMask: 0, swapCd: 0, swapCdMax: 300,
    joss: 0, day: 1, place: '', affliction: null, afflictionValue: 0, mode: 'room', beads: 0,
    // R4-fix: labels > 0 = ticks the one-time element labels stay up; emberFlash > 0 = an Ember was just spent;
    // age = ticks in this scene (the gold header dims once the place has been read)
    labels: 0, emberFlash: 0, age: 0 };
}
/** ticks the gold header (DAY n / THE FORD OF LAMPS) stays gold before it dims to stone (blind-ab: the HUD out-shone the scene) */
export const HEADER_GOLD_F = 300;

const DAY_STR = Array.from({ length: 50 }, (_, i) => `DAY ${i}`);
const NUMS = Array.from({ length: 10000 }, (_, i) => String(i));
const BEADS_STR = Array.from({ length: 200 }, (_, i) => `${i} BEAD${i === 1 ? '' : 'S'}`);

/**
 * @param {ReturnType<typeof import('../../engine/render/renderer.js').createRenderer>} renderer
 * @param {ReturnType<typeof import('../../engine/ui/ui.js').createUI>} ui
 */
export function createHud(renderer, ui) {
  const atlas = renderer.atlas, hud = renderer.hud;
  const add = (key, buf) => atlas.add(`hud.${key}`, buf, 'static');
  const track = add('ring.track', paintRingTrack());
  /** @type {any[]} */ const arcHp = [], arcFade = [];
  for (let k = 0; k <= RING.steps; k++) { arcHp[k] = k ? add(`ring.hp.${k}`, paintRingArc(k, 'hp')) : null; arcFade[k] = k ? add(`ring.fd.${k}`, paintRingArc(k, 'fading')) : null; }
  const heart = add('heart', paintHeart(true)), heartOut = add('heart.out', paintHeart(false));
  /** @type {any[]} */ const glows = [];
  for (let r = 3; r <= 11; r++) glows[r] = add(`glow.${r}`, paintHeartGlow(r));
  const pips = [0, 1, 2, 3, 4].map((l) => add(`pip.${l}`, paintPip(l)));
  const slot = add('slot', paintSlot(false)), slotOn = add('slot.on', paintSlot(true)), maskEmpty = add('mask.empty', paintMaskEmpty());
  /** @type {Record<string, any>} */ const masks = {};
  for (const id of MASK_IDS) masks[id] = add(`mask.${id}`, paintMask(id));
  /** @type {any[]} */ const sweeps = [];
  for (let k = 1; k <= SLOT.sweepSteps; k++) sweeps[k] = add(`sweep.${k}`, paintSweep(k));
  const coin = add('coin', paintCoin());
  const lamps = [0, 1, 2].map((f) => add(`daylamp.${f}`, paintDayLamp(f)));
  /** @type {Record<string, any>} */ const meterFrames = {};
  for (const [k, a] of Object.entries(AFFLICTIONS)) meterFrames[k] = add(`meter.${k}`, paintMeterFrame(a.frame));
  /** @type {Record<string, any>} */ const portraits = {};
  for (const id of ['bo', 'wen', 'tsel', 'kaal', 'yid', 'soul']) portraits[id] = add(`portrait.${id}`, paintPortrait(id));
  // the Fading bar's "going out" texture: a checker of the two fading greys, cut to any width
  const FADE_W = HUD_LAYOUT.bar[2];
  const fadeStrip = (() => { const b = new PixelBuf(FADE_W, 5, MAT.UI); for (let y = 0; y < 5; y++) for (let x = 0; x < FADE_W; x++) b.set(x, y, ((x + y) & 1) ? HC.grey1 : HC.grey0, MAT.UI, 0, 0, 0, 0); return add('bar.fading', b); })();
  /** sub-regions of the strip per width (no per-frame allocation) */
  const fadeCut = Array.from({ length: FADE_W + 1 }, (_, w) => ({ page: fadeStrip.page, x: fadeStrip.x, y: fadeStrip.y, w: Math.max(1, w), h: 5 }));

  const meterCols = /** @type {Record<string, number[]>} */ ({});
  for (const [k, a] of Object.entries(AFFLICTIONS)) {
    const n = rampColors(a.ramp).length, st = a.steps ?? (n >= 4 ? [1, 2, 3] : [0, 1, 2]);
    meterCols[k] = [rampAt(a.ramp, st[0]), rampAt(a.ramp, st[1]), rampAt(a.ramp, st[2])];
  }

  let OX = 0, OY = 0;   // draw offset (fixture sheets only; the game draws at 0, 0)
  function drawVitals(s, tick) {
    const rx = HUD_LAYOUT.ring[0] + OX, ry = HUD_LAYOUT.ring[1] + OY, bx = HUD_LAYOUT.bar[0] + OX, by = HUD_LAYOUT.bar[1] + OY, bw = HUD_LAYOUT.bar[2], bh = HUD_LAYOUT.bar[3];
    const max = s.maxHp > 0 ? s.maxHp : 1;
    const f = Math.max(0, Math.min(1, s.hp / max)), fl = Math.max(f, Math.min(1, (s.hp + s.fading) / max));
    const low = s.hp > 0 && f < 0.3;
    // the Fading bar (S9a #1): a rimmed trough leaving the ring's right side
    hud.rect(bx, by + 1, bw, bh - 2, HC.ink3); hud.rect(bx + 1, by, bw - 2, bh, HC.ink3);
    hud.rect(bx + 1, by + 1, bw - 2, bh - 2, HC.ink0);
    hud.rect(bx + 2, by + 2, bw - 4, bh - 4, HC.ink1);
    const iw = bw - 4, fw = Math.round(iw * f), lw = Math.round(iw * fl);
    if (lw > fw) hud.sprite(fadeCut[lw - fw], bx + 2 + fw, by + 2, false, WHITE);
    if (fw > 0) {
      hud.rect(bx + 2, by + 2, fw, bh - 4, low && ((tick >> 3) & 1) ? HC.cy0 : HC.cy1);
      hud.rect(bx + 2, by + 2, fw, 1, HC.cy2);
      hud.rect(bx + 1 + fw, by + 2, 1, bh - 4, HC.cy3);
    }
    // the ring
    hud.sprite(track, rx, ry, false, WHITE);
    const kF = Math.round(fl * RING.steps), kH = s.hp > 0 ? Math.max(1, Math.round(f * RING.steps)) : 0;
    if (kF > kH && arcFade[kF]) hud.sprite(arcFade[kF], rx, ry, false, WHITE);
    if (kH > 0) hud.sprite(arcHp[kH], rx, ry, false, WHITE);
    // the heart and its light: the glow's radius is the health (pillar 2); it gutters when low
    let gr = s.hp > 0 ? Math.round(3 + 8 * f) : 0;
    if (low && ((tick >> 3) & 1)) gr = Math.max(3, gr - 1);
    const cx = rx + RING.c, cy = ry + RING.c;
    if (gr >= 3) hud.sprite(glows[gr], cx - gr, cy - gr, false, WHITE);
    const h = s.hp > 0 ? heart : heartOut;
    hud.sprite(h, cx - 5, cy - 4, false, WHITE);
    // Ember pips (S9a #3): full, re-kindling, empty
    const px = HUD_LAYOUT.pips[0] + OX, py = HUD_LAYOUT.pips[1] + OY, pitch = HUD_LAYOUT.pips[2];
    for (let i = 0; i < s.emberMax; i++) {
      let lvl = i < s.embers ? 4 : i === s.embers ? Math.min(3, Math.floor(s.emberT * 4)) : 0;
      // R4-fix (fresh-observer): the Ember just spent blinks out (it used to vanish silently)
      if (s.emberFlash > 0 && i === s.embers && ((s.emberFlash >> 2) & 1)) lvl = 4;
      hud.sprite(pips[lvl], px + i * pitch, py, false, WHITE);
    }
    // R4-fix (fresh-observer): one-time labels on a save's first run: what the pips are and which key spends them
    if (s.labels > 0 && s.mode === 'room') {
      const lx = px + s.emberMax * pitch + 4;
      const w = ui.keycap('C', lx, py + 1);
      ui.print('EMBERS: VAULT', lx + w + 3, py + 2, 'small', ui.UIC.text, ui.UIC.ink0, -1, 0, -1, 'stone');
    }
  }

  function drawMasks(s) {
    const sx = HUD_LAYOUT.slots[0] + OX, sy = HUD_LAYOUT.slots[1] + OY, pitch = HUD_LAYOUT.slots[2];
    for (let i = 0; i < 2; i++) {
      // the worn mask is always the left slot
      const idx = i === 0 ? s.activeMask : 1 - s.activeMask, id = s.masks[idx], x = sx + i * pitch;
      hud.sprite(i === 0 && id ? slotOn : slot, x, sy, false, WHITE);
      const m = id ? masks[id] ?? masks.lamp : maskEmpty;
      hud.sprite(m, x + ((SLOT.size - m.w) >> 1), sy + ((SLOT.size - m.h) >> 1), false, WHITE);
      if (i === 1 && id && s.swapCd > 0 && s.swapCdMax > 0) {
        const k = Math.max(1, Math.min(SLOT.sweepSteps, Math.ceil((s.swapCd / s.swapCdMax) * SLOT.sweepSteps)));
        hud.sprite(sweeps[k], x + 2, sy + 2, false, WHITE);
      }
    }
    if (s.labels > 0 && s.mode === 'room') {
      ui.print('MASK WORN', sx + (SLOT.size >> 1), sy + SLOT.size + 3, 'small', ui.UIC.text, ui.UIC.ink0, -1, 1, -1, 'stone');
      ui.print('EMPTY', sx + pitch + (SLOT.size >> 1), sy + SLOT.size + 3, 'small', ui.UIC.dim, ui.UIC.ink0, -1, 1, -1, 'stone');
    }
  }

  function drawCounters(s, tick) {
    const U = ui.UIC;
    const dx = HUD_LAYOUT.day[0] + OX, dy = HUD_LAYOUT.day[1] + OY;
    if (s.mode === 'hub') {
      const w = ui.layout('THE FORD OF LAMPS', 'display', 'gold').w;
      hud.sprite(lamps[(tick >> 3) % 3], dx - (w >> 1) - 19, dy - 5, false, WHITE);
      // R4-fix (blind-ab): the gold header was the brightest, most saturated thing on screen; it dims once read
      ui.print('THE FORD OF LAMPS', dx + 8, dy, 'display', 0, -1, -1, 1, -1, s.age > HEADER_GOLD_F ? 'dim' : 'gold');
      ui.print(BEADS_STR[Math.min(199, s.beads)] ?? '', dx + 8, dy + 15, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
    } else {
      const str = DAY_STR[Math.max(0, Math.min(49, s.day))];
      const w = ui.layout(str, 'display', 'gold').w;
      hud.sprite(lamps[(tick >> 3) % 3], dx - (w >> 1) - 19, dy - 5, false, WHITE);
      ui.print(str, dx + 8, dy, 'display', 0, -1, -1, 1, -1, s.age > HEADER_GOLD_F ? 'dim' : 'gold');
      if (s.place) ui.print(s.place, dx + 8, dy + 15, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
    }
    // Joss (run currency; lost on death, so the hub shows none)
    if (s.mode !== 'hub') {
      const jx = HUD_LAYOUT.joss[0] + OX, jy = HUD_LAYOUT.joss[1] + OY;
      hud.sprite(coin, jx, jy, false, WHITE);
      const jw = ui.print(NUMS[Math.max(0, Math.min(9999, s.joss | 0))], jx + 17, jy + 1, 'display', 0, -1, -1, 0, -1, 'pearl');
      if (s.labels > 0 && s.mode === 'room') ui.print('JOSS', jx + 17 + (jw || 10) + 6, jy + 4, 'small', U.text, U.ink0, -1, 0, -1, 'stone');
    }
    // the realm's affliction
    const a = s.affliction ? AFFLICTIONS[s.affliction] : null;
    if (a) {
      const mx = HUD_LAYOUT.meter[0] + OX, my = HUD_LAYOUT.meter[1] + OY, cols = meterCols[s.affliction];
      hud.sprite(meterFrames[s.affliction], mx, my, false, WHITE);
      const iw = METER.w - 4, fw = Math.round(iw * Math.max(0, Math.min(1, s.afflictionValue)));
      if (fw > 0) {
        hud.rect(mx + 2, my + 2, fw, METER.h - 4, cols[1]);
        hud.rect(mx + 2, my + 2, fw, 1, cols[2]);
        hud.rect(mx + 2, my + METER.h - 3, fw, 1, cols[0]);
      }
      ui.print(a.label, mx + METER.w + 5, my + 2, 'small', U.dim, U.ink0, -1, 0, -1, 'stone');
    }
  }

  return {
    /** Draw the whole HUD. @param {HudState} s @param {number} tick */
    draw(s, tick) {
      drawVitals(s, tick);
      if (s.mode !== 'dive') drawMasks(s);
      drawCounters(s, tick);
    },
    /** Only the vitals (ring, bar, pips), for cut-scenes that keep the heart-light on screen. */
    drawVitals, drawMasks, drawCounters,
    /** Offset every later draw (kit sheets in the fixture); the game leaves it at 0, 0. */
    origin(ox = 0, oy = 0) { OX = ox; OY = oy; },
    /** A dialogue portrait region (36x36), or the plain mask for unknown speakers. @param {string} id */
    portrait: (id) => portraits[id] ?? portraits.soul,
    /** regions other screens reuse (title cursor, cards) */
    regions: { heart, coin, lamps, masks, slot, slotOn, pips },
    PORTRAIT,
  };
}
