// HUD art painted in code (reference: refs/locked/S9a, the HUD kit; element map in S9a.crops.txt).
// Every painter returns a PixelBuf of material UI (unlit, drawn after the palette snap), and every
// colour comes from the ui + hero ramps: the only ramps present in EVERY realm's runtime palette,
// so the HUD stays on-palette whatever room is behind it (tools/checks/shell.mjs `hud-on-palette`).
//
// Pieces: the heart-light HP ring (track + cumulative cyan / fading arcs), the heart and its glow,
// Ember pips, mask slots + mask portraits + the swap-cooldown sweep, the Joss coin, the day lamp,
// affliction meter frames, boon card frames + the Five Lights' emblems (abstract radiances, never
// figures: WORLD_BIBLE §13), dialogue portraits.
//
// Sizes are the GAME's (a 40 px ring on a 360 px frame), not the sheet's: S9a draws the kit about
// 1.5x larger than it is used; shape, proportion and value structure are what is copied.
//
// Owner: SHELL (HUD). DOM-free: only writes PixelBufs (Node sheets and checks bake the same pixels).

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { rampAt } from '../../engine/art/palette.js';

const U = MAT.UI;
/** Named HUD colours (ui + hero ramps only). */
export const HC = Object.freeze({
  ink0: rampAt('ui.panel_ink', 0), ink1: rampAt('ui.panel_ink', 1), ink2: rampAt('ui.panel_ink', 2), ink3: rampAt('ui.panel_ink', 3),
  text0: rampAt('ui.panel_text', 0), text1: rampAt('ui.panel_text', 1), text2: rampAt('ui.panel_text', 2),
  // fading_grey[1] #8a8494 shares a LUT cell with panel_text[0] #8a8496 and is merged out of every runtime
  // palette (ARCHITECTURE §4.3), so the HUD's lighter fading grey IS panel_text[0]
  grey0: rampAt('ui.fading_grey', 0), grey1: rampAt('ui.panel_text', 0),
  cy0: rampAt('hero.soul_cyan', 0), cy1: rampAt('hero.soul_cyan', 1), cy2: rampAt('hero.soul_cyan', 2), cy3: rampAt('hero.soul_cyan', 3), cy4: rampAt('hero.soul_cyan', 4),
  bone0: rampAt('hero.hero_bone', 0), bone1: rampAt('hero.hero_bone', 1), bone2: rampAt('hero.hero_bone', 2), bone3: rampAt('hero.hero_bone', 3),
  hink0: rampAt('hero.hero_ink', 0), hink1: rampAt('hero.hero_ink', 1), hink2: rampAt('hero.hero_ink', 2), hink3: rampAt('hero.hero_ink', 3),
  pearl0: rampAt('ui.pickup_pearl', 0), pearl1: rampAt('ui.pickup_pearl', 1),
  wind0: rampAt('ui.light_wind_white', 0), wind1: rampAt('ui.light_wind_white', 1), wind2: rampAt('ui.light_wind_white', 2),
  fire0: rampAt('ui.light_fire_red', 0), fire1: rampAt('ui.light_fire_red', 1), fire2: rampAt('ui.light_fire_red', 2),
  gold0: rampAt('ui.light_earth_yellow', 0), gold1: rampAt('ui.light_earth_yellow', 1), gold2: rampAt('ui.light_earth_yellow', 2),
  red0: rampAt('ui.hp_red', 0), red1: rampAt('ui.hp_red', 1), red2: rampAt('ui.hp_red', 2),
  wood0: rampAt('hero.ferry_wood', 0), wood1: rampAt('hero.ferry_wood', 1), wood2: rampAt('hero.ferry_wood', 2), wood3: rampAt('hero.ferry_wood', 3),
  iron0: rampAt('hero.implement_iron', 0), iron1: rampAt('hero.implement_iron', 1), iron2: rampAt('hero.implement_iron', 2), iron3: rampAt('hero.implement_iron', 3),
});
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
/** @param {PixelBuf} b */
const px = (b, x, y, c) => b.set(x, y, c, U, 0, 0, 0, 0);

/**
 * ASCII art -> PixelBuf. Rows are split by '/', '.' is empty, every other letter is looked up in `key`.
 * @param {string} art @param {Record<string, number>} key @param {{ mirror?: boolean }} [o] mirror: rows hold the LEFT half
 */
export function paintAscii(art, key, o = {}) {
  const rows = art.split('/');
  const hw = Math.max(...rows.map((r) => r.length)), w = o.mirror ? hw * 2 : hw;
  const b = new PixelBuf(w, rows.length, U);
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === '.' || ch === ' ') continue;
    const c = key[ch];
    if (c === undefined) throw new Error(`hud art: no colour for '${ch}'`);
    px(b, x, y, c);
    if (o.mirror) px(b, w - 1 - x, y, c);
  }
  return b;
}

/** 1 px outline around covered pixels (4-neighbour), written into empty pixels only. */
function ring1(b, c, diag = false) {
  const add = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (b.covered(x, y)) continue;
    let n = b.covered(x - 1, y) || b.covered(x + 1, y) || b.covered(x, y - 1) || b.covered(x, y + 1);
    if (!n && diag) n = b.covered(x - 1, y - 1) || b.covered(x + 1, y - 1) || b.covered(x - 1, y + 1) || b.covered(x + 1, y + 1);
    if (n) add.push(x, y);
  }
  for (let i = 0; i < add.length; i += 2) px(b, add[i], add[i + 1], c);
  return b;
}
/** copy `src` into a larger buffer with a margin (room for an outline) */
function pad(src, m) { const b = new PixelBuf(src.w + m * 2, src.h + m * 2, U); b.blit(src, m, m); return b; }

// ---- the heart-light ring ------------------------------------------------------------------------
/** Ring geometry (game px). The sprite is RING_SIZE square; the ring centre is its middle pixel. */
export const RING = Object.freeze({ size: 43, c: 21, rOut: 20.5, rBandOut: 19.4, rBandIn: 14.6, rGap: 13.4, rDisc: 12.4, steps: 64 });

/** angle of a pixel as a 0..1 turn, clockwise from 12 o'clock */
const turn = (dx, dy) => { let a = Math.atan2(dx, -dy) / (Math.PI * 2); if (a < 0) a += 1; return a; };

/**
 * The ring's track: outline, the empty band (lost health), the gap, the inner disc the heart sits in.
 * S9a #1: a dark-rimmed band, a dark gap, then a thin inner circle.
 */
export function paintRingTrack() {
  const { size: S, c, rOut, rBandOut, rBandIn, rGap, rDisc } = RING;
  const b = new PixelBuf(S, S, U);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - c, y - c);
    if (d > rOut + 0.35) continue;
    let col;
    if (d > rBandOut) col = HC.ink3;                                   // outer rim
    else if (d > rBandIn) col = d > rBandOut - 1.1 ? HC.ink3 : d <= rBandIn + 1.1 ? HC.ink3 : HC.grey0;  // lost health: a flat grey band (S9a #1)
    else if (d > rGap) col = HC.ink0;                                  // gap
    else if (d > rDisc) col = HC.ink2;                                 // thin inner circle
    else col = d > rDisc - 4 && bayer(x, y) < (d - (rDisc - 4)) / 6 ? HC.ink1 : HC.ink0;   // the well
    px(b, x, y, col);
  }
  return b;
}

/**
 * Cumulative band arc for `k` of RING.steps: the band pixels still lit, measured from 12 o'clock
 * going counter-clockwise, so health drains clockwise from the top (S9a: the grey gap sits right
 * of 12 o'clock). kind 'hp' = two-tone soul cyan with a bright leading cap; 'fading' = the
 * recently lost health, a dithered grey that reads as "going out".
 * @param {number} k 0..RING.steps @param {'hp'|'fading'} kind
 */
export function paintRingArc(k, kind = 'hp') {
  const { size: S, c, rBandOut, rBandIn, steps } = RING;
  const b = new PixelBuf(S, S, U);
  if (k <= 0) return b;
  const lost = 1 - k / steps;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > rBandOut || d <= rBandIn) continue;
    const t = turn(dx, dy);
    if (k < steps && t < lost) continue;
    const mid = (rBandOut + rBandIn) / 2;
    if (kind === 'fading') { px(b, x, y, ((x + y) & 1) ? HC.text1 : HC.grey1); continue; }      // recently lost: paler, and broken up
    // S9a: the outer half of the band is the deeper teal, the inner half the brighter cyan
    // R4-fix (blind-ab): one soul-cyan step down across the band (cy1/cy2/cy3/cy4 -> cy0/cy1/cy2/cy3): the ring was
    // the most saturated thing on screen and pulled the eye off the scene's emitters; the heart inside keeps its steps
    let col = d > mid + 0.2 ? HC.cy0 : HC.cy1;
    if (d <= rBandIn + 1.1) col = HC.cy2;                              // inner highlight line
    if (k < steps && t - lost < 0.014) col = HC.cy3;                   // leading cap
    px(b, x, y, col);
  }
  return b;
}

/** The heart (S9a #2): flat bright cyan, a highlight on its upper left lobe, a shade on its lower right. */
export function paintHeart(alive = true) {
  const key = alive ? { s: HC.cy2, x: HC.cy4, S: HC.cy3, C: HC.cy1 } : { s: HC.ink3, x: HC.grey0, S: HC.ink3, C: HC.ink2 };
  return paintAscii('.SSs...sss./SxxSs.sssss/SxSssssssss/sSssssssssC/.ssssssssC./..ssssssC../...ssssC.../....ssC..../.....s.....', key);
}

/** The heart's own glow inside the ring: a dithered soul-cyan disc of radius r (pillar 2: health is light). */
export function paintHeartGlow(r) {
  const S = r * 2 + 1, b = new PixelBuf(S, S, U);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const t = Math.hypot(x - r, y - r) / (r + 0.5);
    if (t > 1) continue;
    const th = bayer(x, y);
    if (t < 0.45) px(b, x, y, th < 0.85 - t ? HC.cy1 : HC.cy0);
    else if (th < (1 - t) * 1.7) px(b, x, y, HC.cy0);
  }
  return b;
}

// ---- Ember pips (S9a #3) ---------------------------------------------------------------------------
/** A diamond pip, 11x11. level: 0 empty .. 4 full (1..3 = recharging, filling from the bottom). */
export function paintPip(level) {
  const R = 5, S = 11, b = new PixelBuf(S, S, U);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = Math.abs(x - R), dy = Math.abs(y - R), d = dx + dy;
    if (d > R) continue;
    let col;
    if (d === R) col = HC.ink3;
    else if (d === R - 1) col = level >= 4 ? HC.cy0 : HC.ink0;
    else if (level >= 4) col = d <= 1 ? HC.cy4 : d === 2 ? (x + y < 2 * R ? HC.cy3 : HC.cy2) : (x + y < 2 * R ? HC.cy2 : HC.cy1);
    else if (level > 0 && y - R > 2 - level * 2) col = d <= 1 ? HC.cy1 : HC.cy0;   // the ember re-kindling
    else col = HC.ink1;
    px(b, x, y, col);
  }
  return b;
}

// ---- mask slots, portraits, swap cooldown (S9a #4-6) -------------------------------------------------
export const SLOT = Object.freeze({ size: 30, sweepSteps: 32 });

/** A mask slot frame. active: the worn mask (a brighter frame with soul-cyan corner studs). */
export function paintSlot(active) {
  const S = SLOT.size, b = new PixelBuf(S, S, U);
  const fr = active ? HC.text0 : HC.ink3;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ex = Math.min(x, S - 1 - x), ey = Math.min(y, S - 1 - y), e = Math.min(ex, ey);
    if (ex + ey < 1) continue;                                       // clipped corners
    let col;
    if (e === 0 || ex + ey === 1) col = fr;
    else if (e === 1) col = active ? HC.ink3 : HC.ink0;
    else if (e === 2) col = HC.ink0;
    else col = e < 6 && bayer(x, y) < (6 - e) / 8 ? HC.ink0 : HC.ink1;   // a soft recess
    px(b, x, y, col);
  }
  if (active) for (const [x, y] of [[2, 2], [S - 3, 2], [2, S - 3], [S - 3, S - 3]]) px(b, x, y, HC.cy2);
  return b;
}

const BONE = { e: HC.bone0, E: HC.bone1, f: HC.bone2, F: HC.bone3, i: HC.hink1, I: HC.hink2, k: HC.hink0, o: HC.fire2, r: HC.fire1, L: HC.gold2, Y: HC.gold1, P: HC.pearl1, c: HC.cy3, m: HC.red0, M: HC.red1, w: HC.wood1, W: HC.wood2 };

/** Left halves (mirrored) of the mask faces: bone on ink, read as a silhouette first. */
const MASK_ART = {
  // Mask of the Ox: horns sweeping up and out, a broad brow, a long muzzle with nostrils
  ox: 'F........../Ff........./EFf......../eEFf......./.eEFf...EEf/.eEEFfEEfff/..eEEEEffff/...eeeEffff/..eE..Effff/..eEe.EfiIf/...ee.EfiIf/......eEfff/.......eEff/.......eEff/........eEf/........eEf/........eEf/........eEE/........eEi/........eeE/.........ee',
  // Mask of the Lamp-Bearer: a calm oval face, closed eyes, a flame carried on the brow
  lamp: '.........../.........../.........../.........../.........../.........../...kkkkkkkk/..kiEEfffff/.kiEfffffff/.kEffffffff/.kEffffffff/kiEfkkkkfff/kiEffffffff/kiEfffffffE/.kEfffffffE/.kEffffffeE/.kiEfffffff/..kEfffkkkk/..kiEffffff/...kiEEffff/....kkiEEEf/......kkkkk',
  // the others are placeholders in the same language until the mask builder paints them
  monkey: '....eEEEff./...eEfffff./..eEfffffff/.eEffEEEEff/.eEfEiiiEff/eEffEiIiEff/eEfffEEEfff/eEfffffffff/.eEffffffEE/.eEEfffEEee/..eEEEEeiii/..eEEEEEeee/...eEEEEEEE/....eeEEEEE/......eeeee',
  hawk: '.....EEfff./...eEffffff/..eEfffffff/.eEfiifffff/.eEffiiifff/.eEffffiiff/..eEfffffff/..eEffffffe/...eEfffffe/...eEEfffee/....eEEffee/.....eEEfee/......eEEee/.......eEee/........eee/.........ee',
  lotus: '.........ff/.....f..fff/....ff.ffff/...Ef.fffff/..eEffEffff/..eEfEfffff/.eEEfEfffff/.eEfEEfffff/.eEfEffffff/..eEEffffff/..eEEEfffff/...eEEEffff/....eeEEEff/......eeeEE',
  fisher: '.......WWWW/....WWWWWWW/..WWWWwwwww/.wwwwwwwwww/wwwwwkkkkkk/...kEEfffff/..kEfffffff/..kEfiiifff/..kEfffffff/..kEffffffE/...kEfffffe/...kEffiiii/....kEEffff/.....kkEEEf/.......kkkk',
};
export const MASK_IDS = Object.freeze(Object.keys(MASK_ART));

/** A mask portrait (22 px wide). The mirrored half is shaded one step down: light from the upper left. */
export function paintMask(id) {
  const art = MASK_ART[id] ?? MASK_ART.lamp;
  const b = paintAscii(art, BONE, { mirror: true });
  const down = new Map([[HC.bone3, HC.bone2], [HC.bone2, HC.bone1], [HC.bone1, HC.bone0]]);
  const half = b.w >> 1;
  for (let y = 0; y < b.h; y++) for (let x = half + 2; x < b.w; x++) {
    const c = b.colorAt(x, y);
    const d = down.get(c);
    // keep the centre ridge bright; shade the far side, more toward the edge
    if (d !== undefined && (x > half + 4 || c === HC.bone3)) px(b, x, y, d);
  }
  if (id === 'lamp') {
    // the flame it carries on its brow (painted once, after the mirror), leaning a little
    const fl = ['....o....', '...oo....', '...oLo...', '..oLLo...', '..oLPLo..', '..oLPLo..', '...oLo...', '....r....'];
    for (let y = 0; y < fl.length; y++) for (let x = 0; x < 9; x++) { const ch = fl[y][x]; if (ch !== '.') px(b, half - 5 + x, y, BONE[ch]); }
  }
  return ring1(pad(b, 1), HC.hink0);
}

/** The mark of an empty slot: a faint dotted mask outline. */
export function paintMaskEmpty() {
  const b = new PixelBuf(16, 18, U);
  for (let a = 0; a < 48; a++) {
    if (a % 3 === 2) continue;
    const t = (a / 48) * Math.PI * 2;
    px(b, Math.round(7.5 + Math.cos(t) * 6.5), Math.round(8.5 + Math.sin(t) * 8), HC.ink3);
  }
  return b;
}

/**
 * Swap-cooldown sweep (S9a #6): the part of the slot still cooling is veiled, clockwise from
 * 12 o'clock; the leading edge is a soul-cyan hand with tick marks on the rim.
 * @param {number} k 1..SLOT.sweepSteps remaining (sweepSteps = just swapped)
 */
export function paintSweep(k) {
  const S = SLOT.size - 4, c = (S - 1) / 2, b = new PixelBuf(S, S, U);
  const rem = k / SLOT.sweepSteps;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c;
    const t = turn(dx, dy);
    if (t > rem) continue;
    if (((x + y) & 1) === 0 || Math.hypot(dx, dy) > c - 1) px(b, x, y, HC.ink0);
  }
  // the hand
  const a = rem * Math.PI * 2;
  for (let r = 2; r <= c; r += 0.5) px(b, Math.round(c + Math.sin(a) * r), Math.round(c - Math.cos(a) * r), r > c - 3 ? HC.cy3 : HC.cy1);
  for (let i = 1; i <= 2; i++) {
    const at = (rem - i * 0.07) * Math.PI * 2;
    if (rem - i * 0.07 <= 0) break;
    for (let r = c - 2; r <= c; r += 0.5) px(b, Math.round(c + Math.sin(at) * r), Math.round(c - Math.cos(at) * r), HC.cy1);
  }
  return b;
}

// ---- Joss coin and the day lamp (S9a #7-10) ------------------------------------------------------------
/** A round offering coin with a square hole, 13x13: cream body, a paler rim, shaded lower right. */
export function paintCoin() {
  const S = 13, c = 6, b = new PixelBuf(S, S, U);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > 6.3) continue;
    let col;
    if (d > 5.3) col = HC.hink0;
    else if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) col = HC.ink0;                 // the hole
    else if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) col = dx + dy > 0 ? HC.pearl1 : HC.wind0;  // its raised rim
    else if (d > 4.2) col = dx + dy < -1 ? HC.pearl1 : dx + dy > 3 ? HC.wind0 : HC.pearl0;       // the coin's rim
    else col = HC.pearl0;
    px(b, x, y, col);
  }
  return b;
}

const LAMP_KEY = { o: HC.fire2, r: HC.fire1, L: HC.gold2, P: HC.pearl1, y: HC.gold0, Y: HC.gold1, R: HC.fire1, d: HC.fire0, k: HC.hink0, w: HC.wood0 };
const LAMP_BOWL = '.kkkkkkkkkkkk./kYYYLLYYYYYYYk/kyRRRRRRRRRRdk/.kyRRRRRRRRdk./..kydRRRRddk../...kkyddykk.../....kyYYyk..../...kyYYYYyk.../...kkkkkkkk...';
const LAMP_FLAMES = [
  '......ko....../.....koo....../.....koLo...../....koLLo...../....koLPLok.../....koLPLok.../.....koLok..../......kwk.....',
  '.......ok...../.......ook..../......oLok..../.....oLLok..../....koLPLok.../....koLPLok.../.....koLok..../......kwk.....',
  '.....ko......./.....kook...../.....koLok..../.....koLLo..../....koLPLok.../....koPLLok.../.....koLok..../......kwk.....',
];
/** The day counter's butter lamp, 14x17 (S9a #8). frame 0..2: the flame's flicker. */
export function paintDayLamp(frame = 0) {
  return paintAscii(`${LAMP_FLAMES[frame % LAMP_FLAMES.length]}/${LAMP_BOWL}`, LAMP_KEY);
}

// ---- affliction meter (S9a #30-32) --------------------------------------------------------------------
export const METER = Object.freeze({ w: 86, h: 9 });
/** Fill ramps per affliction; `realm` ramps exist only in that realm's palette (the meter only shows there). */
export const AFFLICTIONS = Object.freeze({
  craving: { label: 'CRAVING', ramp: 'ui.light_earth_yellow', frame: HC.ink3 },
  ire: { label: 'IRE', ramp: 'ui.light_fire_red', frame: HC.ink3 },
  frost: { label: 'FROST', ramp: 'ui.panel_text', frame: HC.grey0 },
  drowsiness: { label: 'DROWSE', ramp: 'deva.wilt_lilac', steps: [2, 3, 4], frame: HC.ink3, realm: 'deva' },
});
/** Which affliction a realm's rooms show (WORLD_BIBLE §5.2); the hub and the dive show none. */
export const REALM_AFFLICTION = Object.freeze({ preta: 'craving', naraka: 'ire', deva: 'drowsiness' });

/** The meter's empty frame: a 1 px rim with clipped corners around a dark trough. */
export function paintMeterFrame(frameCol = HC.ink3) {
  const { w: W, h: H } = METER, b = new PixelBuf(W, H, U);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y);
    if (ex + ey < 1) continue;
    px(b, x, y, ex === 0 || ey === 0 || ex + ey === 1 ? frameCol : HC.ink0);
  }
  return b;
}

// ---- boon cards (S9a #11-29) ------------------------------------------------------------------------------
export const CARD = Object.freeze({ w: 92, h: 132 });
export const LIGHTS = Object.freeze(['sky', 'wind', 'fire', 'water', 'earth']);
export const LIGHT_RAMP = Object.freeze({ sky: 'ui.light_sky_blue', wind: 'ui.light_wind_white', fire: 'ui.light_fire_red', water: 'ui.light_water_green', earth: 'ui.light_earth_yellow' });

/**
 * A card frame in a Light's colour: a solid 3 px frame, clipped outer corners, an ink panel, and
 * the kit's corner ornaments (an inward step with a stud, two ticks along the top and bottom).
 * @param {string} light @param {boolean} [selected] the brighter frame of the card under the cursor
 */
export function paintCardFrame(light, selected = false) {
  const { w: W, h: H } = CARD, b = new PixelBuf(W, H, U);
  const rn = LIGHT_RAMP[light] ?? LIGHT_RAMP.wind;
  const c0 = rampAt(rn, 0), c1 = rampAt(rn, 1), c2 = rampAt(rn, 2);
  const body = selected ? c2 : c1, hi = selected ? c2 : c1, lo = selected ? c1 : c0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y), e = Math.min(ex, ey);
    if (ex + ey < 2) continue;                                            // clipped corners
    let col;
    if (e < 4) col = (e === 3 && (x > W - 5 || y > H - 5)) ? lo : (e === 0 && (x < 4 || y < 4) ? hi : body);
    else if (e === 4) col = HC.ink0;
    else col = HC.ink1;
    px(b, x, y, col);
  }
  // corner ornaments, mirrored into the four corners
  // (S9a: a stepped block in each inner corner, a stud beyond it, ticks along the edges)
  const orn = [[5, 5], [6, 5], [7, 5], [8, 5], [5, 6], [5, 7], [5, 8], [6, 6], [7, 6], [6, 7], [10, 10], [11, 5], [12, 5], [5, 11], [5, 12], [16, 6], [6, 16]];
  for (const [ox, oy] of orn) for (const fx of [0, 1]) for (const fy of [0, 1]) px(b, fx ? W - 1 - ox : ox, fy ? H - 1 - oy : oy, body);
  // a rule under the emblem well
  for (let x = 14; x < W - 14; x++) if (((x >> 1) & 1) === 0 || (x > 30 && x < W - 30)) px(b, x, 58, lo);
  return b;
}

/**
 * A Light's emblem, 31x31: an abstract radiance in three flat steps with ordered dither only where
 * the form turns (S9a: orb and sparks, wind streams, flame, a curling drop, a faceted seed).
 * @param {string} light
 */
export function paintEmblem(light) {
  const S = 31, c = 15, b = new PixelBuf(S, S, U);
  const rn = LIGHT_RAMP[light] ?? LIGHT_RAMP.wind;
  const c0 = rampAt(rn, 0), c1 = rampAt(rn, 1), c2 = rampAt(rn, 2);
  const dth = (x, y, t, a, d) => (bayer(x, y) < t ? a : d);
  if (light === 'sky') {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c - 1, d = Math.hypot(dx, dy);
      if (d < 8.3) px(b, x, y, d < 3.2 && dx + dy < 1 ? c2 : dth(x, y, 0.95 - (d + (dx + dy) * 0.35) / 9, c2, d > 6.6 && dx + dy > 0 ? c0 : c1));
    }
    for (const [sx, sy, big] of [[5, 6, 1], [25, 8, 1], [22, 24, 0], [4, 20, 0], [14, 2, 0], [27, 17, 0], [9, 27, 0]]) {
      px(b, sx, sy, c2);
      if (big) { px(b, sx - 1, sy, c1); px(b, sx + 1, sy, c1); px(b, sx, sy - 1, c1); px(b, sx, sy + 1, c1); }
    }
  } else if (light === 'wind') {
    // three streams that curl at their ends
    for (let s = 0; s < 3; s++) {
      const y0 = 8 + s * 7, len = 20 - s * 2, x0 = 3 + s * 2;
      for (let i = 0; i <= len; i++) {
        const x = x0 + i, y = Math.round(y0 + Math.sin(i * 0.5 + s * 1.3) * 2.2);
        px(b, x, y, c2); px(b, x, y + 1, i > len * 0.55 ? c1 : c2); if (i > 3 && i < len - 2) px(b, x, y + 2, c0);
      }
      const ex = x0 + len, ey = Math.round(y0 + Math.sin(len * 0.5 + s * 1.3) * 2.2);
      // the stream's tip curls back over itself
      for (const [cx2, cy2, cc] of [[1, -1, c2], [2, -2, c2], [2, -3, c2], [1, -4, c2], [0, -4, c1], [-1, -3, c1]]) px(b, ex + cx2, ey + cy2, cc);
    }
  } else if (light === 'fire') {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (y - 3) / 24;                                             // 0 tip .. 1 base
      if (u < 0 || u > 1) continue;
      const lean = Math.sin(u * 3.2) * 2.5 * (1 - u), half = (u < 0.7 ? u / 0.7 : 1 - (u - 0.7) * 0.9) * 8.5 + 0.4;
      const dx = x - c - lean, lick = Math.abs(dx) > half * 0.55 && ((y + (dx > 0 ? 2 : 0)) % 6) < 2 && u < 0.75 ? 2 : 0;
      if (Math.abs(dx) > half - lick) continue;
      const k = Math.abs(dx) / half;
      px(b, x, y, u > 0.45 && k < 0.42 ? dth(x, y, (u - 0.45) * 2.4, c2, c1) : u > 0.86 ? dth(x, y, 0.5, c0, c1) : k > 0.72 ? c0 : c1);
    }
  } else if (light === 'water') {
    // a falling drop: a curled tip, a round belly, a pale crescent on its lit side, two beads beside it
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (y - 2) / 25;
      if (u < 0 || u > 1) continue;
      const half = u < 0.62 ? 0.6 + Math.pow(u / 0.62, 1.7) * 8 : Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.38) ** 2)) * 8.6;
      const dx = x - c - (u < 0.5 ? (0.5 - u) * (0.5 - u) * 22 : 0);
      if (Math.abs(dx) > half) continue;
      const k = dx / (half || 1), belly = Math.hypot(dx + 2.5, (u - 0.66) * 25);
      px(b, x, y, k < -0.35 && k > -0.8 && u > 0.5 && u < 0.84 ? c2 : k > 0.5 || u > 0.9 ? dth(x, y, 0.5, c0, c1) : c1);
      void belly;
    }
    for (const [sx, sy] of [[5, 12], [26, 15], [24, 6]]) { px(b, sx, sy, c2); px(b, sx, sy + 1, c1); px(b, sx + 1, sy + 1, c1); }
  } else {
    // earth: a faceted seed-stone and four small stones settling around it
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c, d = Math.abs(dx) + Math.abs(dy);
      if (d > 9) continue;
      px(b, x, y, dx + dy < -3 ? c2 : dx - dy > 4 ? c0 : dx + dy > 4 ? dth(x, y, 0.5, c0, c1) : dx < 0 && dy > 0 ? dth(x, y, 0.4, c2, c1) : c1);
    }
    for (const [sx, sy, r] of [[4, 6, 2], [26, 7, 1], [25, 24, 2], [5, 25, 1]]) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(y) <= r) px(b, sx + x, sy + y, x + y < 0 ? c2 : c1);
  }
  return b;
}

// ---- dialogue portraits (36x36 busts; S9a #33: a framed square beside the text) ------------------------------
export const PORTRAIT = 36;
/** flat-stepped ellipse helper: light from the upper left */
function blob(b, cx, cy, rx, ry, cHi, cMid, cLo) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const ux = (x - cx) / rx, uy = (y - cy) / ry, d = ux * ux + uy * uy;
    if (d > 1) continue;
    const l = -(ux * 0.6 + uy * 0.7);
    px(b, x, y, l > 0.3 && d > 0.42 ? cHi : l < -0.3 && d > 0.3 ? cLo : cMid);
  }
}
/**
 * NPC busts painted from a few flat shapes. Unknown ids get a plain mask.
 * @param {string} id 'bo' | 'wen' | 'tsel' | 'kaal' | 'yid'
 */
export function paintPortrait(id) {
  const S = PORTRAIT, b = new PixelBuf(S, S, U);
  if (id === 'wen') {
    // hunched old woman in faded maroon, a crown of seven lit lamps
    blob(b, 18, 38, 17, 15, HC.red1, HC.red0, HC.hink1);                       // shoulders
    blob(b, 17, 21, 9, 10, HC.red0, HC.hink2, HC.hink1);                       // hood
    blob(b, 16, 22, 6, 7.5, HC.bone2, HC.bone1, HC.bone0);                     // face
    for (let x = 11; x <= 15; x++) px(b, x, 21, HC.hink1);                     // closed eyes: two short arcs
    for (let x = 18; x <= 21; x++) px(b, x, 21, HC.hink1);
    px(b, 16, 24, HC.bone0); px(b, 16, 25, HC.bone0);
    for (let x = 14; x <= 18; x++) px(b, x, 27, HC.bone0);
    for (let i = 0; i < 7; i++) {
      const x = 6 + i * 4, y = 12 - Math.round(Math.sin((i / 6) * Math.PI) * 4);
      px(b, x, y + 1, HC.gold0); px(b, x + 1, y + 1, HC.gold0); px(b, x, y, HC.gold1); px(b, x + 1, y, HC.gold1);
      px(b, x, y - 1, HC.fire2); px(b, x + 1, y - 1, HC.gold2); px(b, x, y - 2, HC.gold2); px(b, x + (i & 1), y - 3, HC.fire2);
    }
  } else if (id === 'bo') {
    // a child-sized soul: a too-big round bone mask, two dot eyes, the counting beads
    blob(b, 18, 39, 12, 11, HC.hink3, HC.hink2, HC.hink1);
    blob(b, 18, 17, 12.5, 12, HC.bone3, HC.bone2, HC.bone1);
    for (const ex of [13, 22]) { px(b, ex, 17, HC.hink0); px(b, ex + 1, 17, HC.hink0); px(b, ex, 18, HC.hink0); px(b, ex + 1, 18, HC.hink0); px(b, ex, 19, HC.hink1); px(b, ex + 1, 19, HC.hink1); }
    for (let x = 16; x <= 20; x++) px(b, x, 24, HC.bone0);
    px(b, 9, 9, HC.bone1); px(b, 10, 8, HC.bone1);                             // a chip in the mask
    for (let i = 0; i < 9; i++) { const x = 9 + i * 2 + (i > 4 ? 1 : 0), y = 31 + Math.round(Math.sin((i / 8) * Math.PI) * 3); px(b, x, y, i === 4 ? HC.gold2 : HC.pearl0); px(b, x, y + 1, i === 4 ? HC.gold1 : HC.wind0); }
  } else if (id === 'tsel') {
    // the ferryman: a wide straw hat, a small lantern where his face should be
    blob(b, 18, 40, 14, 14, HC.iron2, HC.iron1, HC.iron0);
    blob(b, 18, 22, 6, 6, HC.hink2, HC.hink1, HC.hink0);
    blob(b, 18, 22, 2.6, 3, HC.gold2, HC.fire2, HC.fire1);
    for (let y = 0; y < 7; y++) for (let x = 18 - 4 - y * 2; x <= 18 + 4 + y * 2; x++) px(b, x, 8 + y, y === 6 ? HC.wood0 : (x + y) % 5 === 0 ? HC.wood1 : x < 18 - y ? HC.wood3 : HC.wood2);
  } else if (id === 'kaal') {
    // the smith: a heavy brow, lit from below by the forge
    blob(b, 18, 41, 17, 15, HC.wood1, HC.wood0, HC.hink0);
    blob(b, 18, 19, 10, 11, HC.iron1, HC.iron0, HC.hink0);
    for (let y = 25; y < 31; y++) for (let x = 9; x <= 27; x++) if (b.covered(x, y) && Math.abs(x - 18) < 30 - y + 3) px(b, x, y, y > 27 ? HC.fire1 : HC.fire0);
    for (let x = 11; x <= 16; x++) px(b, x, 16, HC.hink0); for (let x = 20; x <= 25; x++) px(b, x, 16, HC.hink0);
    px(b, 13, 18, HC.fire2); px(b, 14, 18, HC.fire2); px(b, 22, 18, HC.fire2); px(b, 23, 18, HC.fire2);
  } else {
    // Yid the Mirror and unknown speakers: a plain mask in a round dark glass
    blob(b, 18, 18, 14, 15, HC.ink3, HC.ink2, HC.ink1);
    blob(b, 18, 19, 7, 9, HC.bone2, HC.bone1, HC.bone0);
    for (const ex of [14, 20]) for (let x = ex; x < ex + 3; x++) px(b, x, 18, HC.hink0);
    if (id === 'yid') { px(b, 15, 18, HC.cy3); px(b, 21, 18, HC.cy3); }
  }
  return b;
}

/** Everything this module can bake, for palette checks and contact sheets: [name, PixelBuf][]. */
export function allHudArt() {
  /** @type {[string, PixelBuf][]} */
  const out = [['ring.track', paintRingTrack()], ['ring.hp.40', paintRingArc(40, 'hp')], ['ring.hp.64', paintRingArc(64, 'hp')], ['ring.fading.52', paintRingArc(52, 'fading')],
    ['heart', paintHeart(true)], ['heart.out', paintHeart(false)], ['glow.9', paintHeartGlow(9)]];
  for (let l = 0; l <= 4; l++) out.push([`pip.${l}`, paintPip(l)]);
  out.push(['slot', paintSlot(false)], ['slot.active', paintSlot(true)], ['mask.empty', paintMaskEmpty()], ['sweep.20', paintSweep(20)]);
  for (const id of MASK_IDS) out.push([`mask.${id}`, paintMask(id)]);
  out.push(['coin', paintCoin()]);
  for (let f = 0; f < 3; f++) out.push([`daylamp.${f}`, paintDayLamp(f)]);
  out.push(['meter', paintMeterFrame()]);
  for (const l of LIGHTS) out.push([`card.${l}`, paintCardFrame(l)], [`card.${l}.sel`, paintCardFrame(l, true)], [`emblem.${l}`, paintEmblem(l)]);
  for (const id of ['bo', 'wen', 'tsel', 'kaal', 'yid']) out.push([`portrait.${id}`, paintPortrait(id)]);
  return out;
}
