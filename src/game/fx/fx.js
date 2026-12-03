// Combat FX at run time: pooled instances of the painted frames (./paint.js), a small analytic
// particle pool (hit chips, death motes), the hero's afterimages and death dissolve, and the
// short-lived lights that go with them. Everything is drawn through the renderer API as sprite
// instances, 1-2 px rects and point lights. No DOM, no clock, no Math.random; update and draw
// allocate nothing. Owner: COMBAT (R4).
//
//   const fx = createCombatFx({ events, seed });
//   fx.setHero(() => heroView.buf(), ax, ay);       // the hero's CURRENT frame buffer + its feet anchor in it
//   scene.enter:   fx.enter({ dustTint? })           scene.exit: fx.exit()
//   scene.update:  fx.tick(player, loopTick)         // AFTER kit.resolve(); never from frozen()
//   scene.draw:    fx.draw(renderer, loopTick, player)   // after the hero; skip the hero while fx.heroHidden()
//
// Two clocks. IMPACT effects (sparks, chips, rings and their lights) run on the LOOP tick, so they
// keep playing through a hitstop while the actors stand frozen: that is what makes the stop read.
// SWING effects (smears, dust, afterimages, the dissolve) run on SIM ticks and freeze with the sim,
// so a smear holds on the frame that connected.
//
// What listens to what (all gated on enter/exit; two play scenes share one bus):
//   'x:swing' (kind, feetX, feetY, facing)   the attack's smear; it follows the body while that swing lasts
//   'x:hit-fx' (x, y, flags, dir)            light or heavy spark (heavy: finisher / heavy / crit) + chips + light
//   'player:land' / 'player:dash'            painted dust puffs (opts.land / opts.dash; rooms/fx.js has
//                                            particle versions of both: use one or the other)
//   'x:plunge-land' (x, y, tiles)            the edge-on impact ring + dust
//   'player:double-jump' (x, y)              the small ring under the feet
//   'x:vault' (feetX, feetY, facing)         a small ring + dust at the plant
//   'x:dmg' (x, topY, damage, flags)         R4-fix: the damage number (3 x 5, DESIGN_LOCK ui.font): rises 12 px over
//                                            30 loop ticks from the struck body's top; hits on one body within 6 ticks merge
//   'player:hurt' (damage, srcX, srcY)       R4-fix: soul-cyan chips knocked out of the body, away from the blow
//                                            (the 4 f red rim is the hero view's: src/game/hero_view.js HURT_RIM)
//   'kill' (id, x, y, from)                  R10 (docs/reviews/round-10/KILL.md): the KILL BURST. 9 glowing chips (3 x 3
//                                            and 2 x 2, shrinking) in the dead body's own colours (fx.setKillLook: the
//                                            scene hands in a sampler of the enemy's current frame, so no colour is
//                                            written per enemy) thrown along the blow, and one freed light that rises
//                                            from the body: a pearl cross with a short tail (a coin is a bare square) and
//                                            a small light. Pearl (ui.pickup_pearl) is the colour every realm's freed
//                                            bodies already rise in (enemies/fx.js release()). Loop clock: the burst flies
//                                            through the kill's stop. A body the sampler does not know (a boss, a dummy)
//                                            gets no burst.
//   dash / vault afterimages and the death dissolve come from tick(player), not from events.
// I-FRAME DIM (R4-fix, motion #15): while hurt i-frames run (after the knockback lock) a 50 % dithered copy of
// the hero's current frame is drawn BEHIND the hero sprite. On the ticks the scene blinks the sprite off, that
// copy is what shows: the character dims instead of vanishing. On the other ticks the sprite covers it.
// DESIGN_LOCK player.animations: dash "3 cyan afterimages every 3 ticks, fade over 12 f" (R4-fix: two, 4 ticks apart, see tick());
// death "kneel, heart gutters, dissolve to cyan motes".
// R5 (SYSTEMS): every weapon's smears (the 'x:swing' event's 5th argument is the weapon id; a weapon's frames are
// painted the first time it swings, or on 'x:weapon'), and the systems FX (./status.js: status markers, chimes, blasts,
// shards, steam, the fire trail, the Wayside Lamp, the swap sweep, the Lotus shell, the clone, the gaff line). The
// systems runtime is found through 'x:systems' (the kit announces itself on reset) or cfx.setSystems(kit.systems).

import { PixelBuf } from '../../engine/art/pixelbuf.js';
import { MAT } from '../../engine/art/materials.js';
import { LAYER } from '../../engine/render/layers.js';
import { hash3 } from '../../engine/core/rng.js';
import { HITF } from '../../engine/phys/hitbox.js';
import { FERRY_POLE, ATK, HAND, WEAPONS, WEAPON_IDS, ATK_KINDS, extrasOf } from '../combat/weapons.js';
import { createSystemsFx } from './status.js';
import {
  CY, PEARL, paintSlashes, paintSparkLight, paintSparkHeavy, paintRing, paintDust, ghostInto, erodeTop,
  SLASH_LINGER, SPARK_LIGHT_FRAMES, SPARK_HEAVY_FRAMES, DUST_FRAMES, GHOST_STAGES, GHOST_STAGE_F,
  paintDigit, DIGIT_W, DIGIT_H, DIGIT_ADV, dimInto,
} from './paint.js';

export const FXK = Object.freeze({ SLASH: 1, SPARK_L: 2, SPARK_H: 3, DUST_LAND: 4, DUST_DASH: 5, RING: 6, RING_S: 7 });
const RING_FRAMES = 6, RING_S_FRAMES = 5;
/** ticks per frame */
const SLASH_LINGER_F = 2, SPARK_F = 2, RING_F = 2, DUST_F = 3;
const CAP = 48, PCAP = 320, GHOSTS = 4;
/** R10 kill burst: chips per kill, colour samples asked of the body, freed lights alive at once, a freed light's life and rise */
const KILL_CHIPS = 9, KILL_BIG = 3, KILL_COLOURS = 8, KLIGHTS = 4, KLIGHT_LIFE = 54, KLIGHT_RISE = 34;
/** damage numbers: pool size, life and rise (gameplay-feel §7: "rise 12 px over 30 f; merge numbers within 6 f") */
const NUMS = 8, NUM_LIFE = 34, NUM_RISE = 12, NUM_RISE_F = 30, NUM_MERGE_F = 6, NUM_MERGE_PX = 14;

// FX lights stay faint: a strong cyan light snaps grey stone to flat soul-cyan slabs (seen under the first plunge ring)
const CYAN_LIGHT = CY[2];

/**
 * @param {{ events: any, seed?: number, weapon?: typeof FERRY_POLE, land?: boolean, dash?: boolean,
 *           kneelF?: number, deathF?: number }} o
 */
export function createCombatFx(o) {
  const events = o.events, weapon = o.weapon ?? FERRY_POLE;
  // kneelF: the tick the FX take the dead body over (TUNING.combat.deathKneelF, 58 = the death clip's 'dissolve' event);
  // the erosion then runs to 6 ticks before the scene hands over (at least 16 ticks, whatever the caller passes)
  const kneelF = o.kneelF ?? 58, dissolveF = Math.max(16, (o.deathF ?? 88) - kneelF - 6);
  // ---- painted frames (regions filled by upload) -----------------------------------------------
  /** per weapon: smear frames and defs by ATK kind (painted on first use) */
  const WT = new Map();
  function tablesOf(id) {
    let t = WT.get(id);
    if (!t) {
      const w = WEAPONS[id] ?? weapon, SL = paintSlashes(w);
      t = { slash: new Array(ATK_KINDS).fill(null), defOf: new Array(ATK_KINDS).fill(null), uploadedTo: /** @type {any} */ (null), id: w.id };
      for (const d of [...w.combo, w.air, ...extrasOf(w).all]) { t.slash[d.kind] = SL[d.id]; t.defOf[d.kind] = d; }
      WT.set(id, t);
    }
    return t;
  }
  const T0 = tablesOf(weapon.id);
  const wIndex = (id) => Math.max(0, WEAPON_IDS.indexOf(id));
  const wTables = (i) => tablesOf(WEAPON_IDS[i] ?? weapon.id);
  const defOf = T0.defOf;
  const F = {
    slash: T0.slash,
    sparkL: [0, 1, 2, 3].map(paintSparkLight), sparkH: [0, 1, 2, 3, 4].map(paintSparkHeavy),
    ring: [0, 1, 2, 3, 4, 5].map((f) => paintRing(24, f, RING_FRAMES)),
    ringS: [0, 1, 2, 3, 4].map((f) => paintRing(12, f, RING_S_FRAMES, false)),       // in the air: teeth both ways
    ringG: [0, 1, 2, 3, 4].map((f) => paintRing(12, f, RING_S_FRAMES, true)),        // on the floor (vault plant): teeth up only
    dustLand: [0, 1, 2, 3, 4].map((f) => paintDust('land', f, DUST_FRAMES)),
    dustDash: [0, 1, 2, 3, 4].map((f) => paintDust('dash', f, DUST_FRAMES)),
    num: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => paintDigit(d, false)),
    numCrit: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => paintDigit(d, true)),
  };
  /** @type {any} */ let uploadedTo = null;
  function uploadTables(r, t) {
    if (t.uploadedTo === r) return;
    t.slash.forEach((list, k) => { if (list) list.forEach((fr, i) => { if (fr) fr.region = r.atlas.add(`fx.${t.id}.slash${k}.${i}`, fr.buf, 'static'); }); });
    t.uploadedTo = r;
  }
  function upload(r) {
    const add = (name, list) => list.forEach((fr, i) => { if (fr) fr.region = r.atlas.add(`fx.${name}.${i}`, fr.buf, 'static'); });
    for (const t of WT.values()) uploadTables(r, t);
    add('sparkL', F.sparkL); add('sparkH', F.sparkH); add('ring', F.ring); add('ringS', F.ringS); add('ringG', F.ringG); add('dustLand', F.dustLand); add('dustDash', F.dustDash);
    add('num', F.num); add('numCrit', F.numCrit);
    uploadedTo = r;
  }

  // ---- instances ---------------------------------------------------------------------------------
  const iKind = new Uint8Array(CAP), iX = new Int32Array(CAP), iY = new Int32Array(CAP), iDir = new Int8Array(CAP);
  const iBorn = new Int32Array(CAP), iAge = new Int32Array(CAP), iA = new Int32Array(CAP), iB = new Int32Array(CAP), iW = new Uint8Array(CAP);
  let nInst = 0;
  // ---- particles: p(t) = p0 + v * tau(t) + g t^2 / 2, tau = (1 - e^(-k t)) / k (drag), by age only ----
  const pX = new Float32Array(PCAP), pY = new Float32Array(PCAP), pVx = new Float32Array(PCAP), pVy = new Float32Array(PCAP), pG = new Float32Array(PCAP);
  const pBorn = new Int32Array(PCAP), pAge = new Int32Array(PCAP), pLife = new Int16Array(PCAP), pFlag = new Uint8Array(PCAP); // bit0 sim clock, bit1 pearl, bit2 2x2, bit3 a big (3x3) kill chip
  const pCol = new Int32Array(PCAP);                                    // -1: the flag's own colour (cyan / pearl); else 0xRRGGBB (a kill chip)
  let nPart = 0;
  // ---- R10 kill burst: the body's colours, and the freed lights (a fixed pool; the oldest is replaced) ----
  /** @type {((id: number, out: Int32Array) => number) | null} */ let killLook = null;
  const kCol = new Int32Array(KILL_COLOURS);
  const klX = new Int32Array(KLIGHTS), klY = new Int32Array(KLIGHTS), klBorn = new Int32Array(KLIGHTS), klLive = new Uint8Array(KLIGHTS);
  // ---- afterimages and the corpse ----------------------------------------------------------------------
  /** @type {(() => PixelBuf | null) | null} */ let heroBuf = null;
  let heroAx = 32, heroAy = 44;
  const ghosts = [];
  for (let g = 0; g < GHOSTS; g++) ghosts.push({ live: false, raw: /** @type {PixelBuf | null} */ (null), dst: /** @type {PixelBuf | null} */ (null), x: 0, y: 0, age: 0, stage: -1, facing: 1, region: /** @type {any} */ (null) });
  const corpse = { live: false, buf: /** @type {PixelBuf | null} */ (null), x: 0, y: 0, age: 0, top: 0, bot: 0, dirty: false, region: /** @type {any} */ (null), left: 0 };
  // ---- damage numbers, the i-frame dim (R4-fix) ---------------------------------------------------------------
  const nX = new Int32Array(NUMS), nY = new Int32Array(NUMS), nVal = new Int32Array(NUMS), nBorn = new Int32Array(NUMS), nCrit = new Uint8Array(NUMS), nLive = new Uint8Array(NUMS);
  const dim = { live: false, buf: /** @type {PixelBuf | null} */ (null), x: 0, y: 0, dirty: false, region: /** @type {any} */ (null) };
  let hurtPending = false, hurtSrcX = 0, dustPending = 0;

  let active = false, sim = 0, now = 0, seed = (o.seed ?? 1) >>> 0, serial = 0, dustTint = 0xffffff;
  const opt = { land: o.land ?? true, dash: o.dash ?? true };
  const stats = { spawned: 0, sparks: 0, slashes: 0, ghosts: 0, motes: 0, numbers: 0, merged: 0, hurts: 0, dims: 0, dusts: 0, kills: 0, killChips: 0 };

  function spawn(kind, x, y, dir = 1, a = 0, b = 0) {
    if (!active) return -1;
    let i = nInst;
    if (i >= CAP) { i = 0; for (let k = 1; k < CAP; k++) if (iAge[k] > iAge[i]) i = k; } else nInst++;   // full: replace the oldest
    iKind[i] = kind; iX[i] = Math.round(x); iY[i] = Math.round(y); iDir[i] = dir < 0 ? -1 : 1; iBorn[i] = -1; iAge[i] = 0; iA[i] = a; iB[i] = b;
    stats.spawned++;
    return i;
  }
  function part(x, y, vx, vy, g, life, flag, col = -1) {
    if (!active || nPart >= PCAP) return false;
    const i = nPart++;
    pX[i] = x; pY[i] = y; pVx[i] = vx; pVy[i] = vy; pG[i] = g; pBorn[i] = -1; pAge[i] = 0; pLife[i] = life; pFlag[i] = flag; pCol[i] = col;
    return true;
  }
  const rnd = (salt) => (hash3(seed, serial++, salt) & 0xffff) / 65536;

  function chips(x, y, dir, n, speed) {
    for (let k = 0; k < n; k++) {
      const a = (rnd(1) - 0.5) * 2.4 - 0.25, s = speed * (0.45 + rnd(2) * 0.75);
      part(x, y, Math.cos(a) * s * dir, Math.sin(a) * s, 420, 7 + ((rnd(3) * 9) | 0), 0);
    }
  }

  const offs = [
    events.on('x:swing', (kind, x, y, facing, wid) => {
      if (!active) return;
      const w = wIndex(wid ?? weapon.id), t = wTables(w);
      if (!t.slash[kind]) return;
      const i = spawn(FXK.SLASH, x, y, facing, kind, -1); if (i >= 0) iW[i] = w; stats.slashes++;
    }),
    events.on('x:weapon', (id) => { tablesOf(id); }),
    events.on('x:hit-fx', (x, y, flags, dir) => {
      if (!active) return;
      const heavy = (flags & (HITF.HEAVY | HITF.FINISHER | HITF.CRIT)) !== 0;
      // the star sits on the attacker's side of the contact point, clear of the target's white flash
      spawn(heavy ? FXK.SPARK_H : FXK.SPARK_L, x - (dir || 1) * 6, y - 2, dir); stats.sparks++;
      chips(x, y, dir || 1, heavy ? 9 : 4, heavy ? 170 : 110);
    }),
    events.on('player:land', (x, y, vy) => { if (active && opt.land && (vy ?? 0) > 150) spawn(FXK.DUST_LAND, x + 6, y + 28, 1, (vy ?? 0) > 380 ? 1 : 0); }),
    events.on('player:dash', (x, y, dir) => { if (active && opt.dash) spawn(FXK.DUST_DASH, x + 6, y + 28, dir, 0, -2); }),
    events.on('x:plunge-land', (x, y) => { if (!active) return; spawn(FXK.RING, x + 6, y + 28); spawn(FXK.DUST_LAND, x + 6, y + 28, 1, 1); }),
    events.on('player:double-jump', (x, y) => { if (active) spawn(FXK.RING_S, x + 6, y + 30); }),
    events.on('x:vault', (x, y, facing) => { if (!active) return; spawn(FXK.RING_S, x + facing * 10, y, 1, 1); spawn(FXK.DUST_DASH, x + facing * 6, y, facing); }),
    events.on('x:dmg', (x, y, dmg, flags) => {
      if (!active || !(dmg > 0)) return;
      const v = Math.round(dmg), crit = (flags & HITF.CRIT) !== 0 ? 1 : 0;
      // another hit on the same body inside the merge window adds to the number already rising (nBorn -1 = this tick)
      for (let i = 0; i < NUMS; i++) {
        if (!nLive[i] || Math.abs(nX[i] - x) > NUM_MERGE_PX || Math.abs(nY[i] - y) > NUM_MERGE_PX) continue;
        if (nBorn[i] >= 0 && now + 1 - nBorn[i] > NUM_MERGE_F) continue;
        nVal[i] = Math.min(999, nVal[i] + v); nCrit[i] |= crit; stats.merged++;
        return;
      }
      let k = 0;
      for (let i = 0; i < NUMS; i++) { if (!nLive[i]) { k = i; break; } if (nBorn[i] < nBorn[k]) k = i; }   // full: the oldest goes
      nLive[k] = 1; nX[k] = x; nY[k] = y; nVal[k] = Math.min(999, v); nCrit[k] = crit; nBorn[k] = -1; stats.numbers++;
    }),
    events.on('player:hurt', (dmg, srcX) => { if (active) { hurtPending = true; hurtSrcX = srcX ?? 0; } }),
    // R10 the kill burst (see the header). `from`: the side the blow came from (0 / missing: nobody struck it, the chips go up)
    events.on('kill', (id, x, y, from) => {
      if (!active || !killLook) return;
      const n = killLook(id, kCol);
      if (!(n > 0)) return;
      const dir = from ? (from > 0 ? -1 : 1) : 0;
      stats.kills++;
      for (let k = 0; k < KILL_CHIPS; k++) {
        // a fan along the blow, tilted up, fast enough to get ahead of the thrown body; the first few are the big pieces
        const a = dir ? (rnd(7) - 0.5) * 1.5 - 0.72 : -Math.PI / 2 + (rnd(7) - 0.5) * 2.2, s = 180 + rnd(8) * 220;
        if (part(x + (rnd(9) - 0.5) * 6, y - 4 + (rnd(10) - 0.5) * 14, Math.cos(a) * s * (dir || 1), Math.sin(a) * s, 520, 20 + ((rnd(11) * 14) | 0), k < KILL_BIG ? 12 : 4, kCol[k % n])) stats.killChips++;
      }
      // the freed light: the oldest slot goes when all are alight
      let j = 0;
      for (let i = 0; i < KLIGHTS; i++) { if (!klLive[i]) { j = i; break; } if (klBorn[i] < klBorn[j]) j = i; }
      klLive[j] = 1; klX[j] = x; klY[j] = y - 8; klBorn[j] = -1;
    }),
    // the hero view's clip events (hero_view.js 'x:hero-anim'): the skid and the turn kick a low dust puff at the feet
    events.on('x:hero-anim', (type, clip, e, facing) => { if (active && type === 'dust' && (clip === 'skid' || clip === 'turn')) dustPending = facing < 0 ? -1 : 1; }),
  ];

  function lifeOf(i) {
    switch (iKind[i]) {
      case FXK.SLASH: { const d = wTables(iW[i]).defOf[iA[i]]; return d ? d.active + SLASH_LINGER * SLASH_LINGER_F : 0; }
      case FXK.SPARK_L: return SPARK_LIGHT_FRAMES * SPARK_F;
      case FXK.SPARK_H: return SPARK_HEAVY_FRAMES * SPARK_F;
      case FXK.RING: return RING_FRAMES * RING_F;
      case FXK.RING_S: return RING_S_FRAMES * RING_F;
      default: return DUST_FRAMES * DUST_F;
    }
  }
  const loopClock = (k) => k === FXK.SPARK_L || k === FXK.SPARK_H || k === FXK.RING || k === FXK.RING_S;
  function killInst(i) {
    const l = --nInst;
    iKind[i] = iKind[l]; iX[i] = iX[l]; iY[i] = iY[l]; iDir[i] = iDir[l]; iBorn[i] = iBorn[l]; iAge[i] = iAge[l]; iA[i] = iA[l]; iB[i] = iB[l]; iW[i] = iW[l];
  }
  function killPart(i) {
    const l = --nPart;
    pX[i] = pX[l]; pY[i] = pY[l]; pVx[i] = pVx[l]; pVy[i] = pVy[l]; pG[i] = pG[l]; pBorn[i] = pBorn[l]; pAge[i] = pAge[l]; pLife[i] = pLife[l]; pFlag[i] = pFlag[l]; pCol[i] = pCol[l];
  }

  function ghost(p) {
    const src = heroBuf ? heroBuf() : null;
    if (!src) return;
    let g = ghosts[0];
    for (let k = 0; k < GHOSTS; k++) { if (!ghosts[k].live) { g = ghosts[k]; break; } if (ghosts[k].age > g.age) g = ghosts[k]; }
    if (!g.raw || g.raw.w !== src.w || g.raw.h !== src.h) { g.raw = new PixelBuf(src.w, src.h, MAT.FX); g.dst = new PixelBuf(src.w, src.h, MAT.FX); }  // first use / a new rig size only
    g.raw.reset(); g.raw.blit(src, 0, 0);
    g.live = true; g.age = 0; g.stage = -1; g.facing = p.facing; g.x = p.x + 6 - heroAx; g.y = p.y + 28 - heroAy;
    stats.ghosts++;
  }
  function mote(x, y, glow) {
    if ((hash3(seed, x, y) & 7) > (glow ? 7 : 2)) return;                // about 3 in 8 of the body's pixels become a mote
    const h = hash3(seed ^ 0x51ed, x, y);
    part(corpse.x + x, corpse.y + y, ((h & 255) / 255 - 0.5) * 26, -14 - ((h >>> 8) & 255) / 255 * 44, -22, 26 + ((h >>> 16) & 63), 1 | (((h >>> 22) & 3) < 2 ? 4 : 0));
    stats.motes++;
  }

  // R5: the systems FX (status markers, procs, skills); its events gate on this runtime's enter/exit
  const sysfx = createSystemsFx({ events, active: () => active, ring: (x, y) => spawn(FXK.RING, x, y), dust: (x, y, big) => spawn(FXK.DUST_LAND, x, y, 1, big ? 1 : 0) });

  const fx = {
    frames: F, stats, systemsFx: sysfx,
    /** the hero's current frame buffer (rasterised for this tick) and its feet anchor inside it */
    setHero(getBuf, ax = 32, ay = 44) { heroBuf = getBuf; heroAx = ax; heroAy = ay; sysfx.setHero(getBuf, ax, ay); },
    /** the kit's systems runtime (status markers read its registry). The kit also announces it on 'x:systems'. @param {any} s */
    setSystems(s) { sysfx.setSystems(s); },
    /**
     * R10: who a dead body was. `look(id, out)` fills `out` with 0xRRGGBB samples of the body's current sprite and returns
     * the count (0: unknown, no burst). play.js passes enemies/look.js bodyColours over the room's enemy list.
     * @param {((id: number, out: Int32Array) => number) | null} look
     */
    setKillLook(look) { killLook = look; },
    /** @param {{ dustTint?: number, seed?: number }} [e] */
    enter(e = {}) {
      active = true; nInst = 0; nPart = 0; sim = 0; serial = 0; dustTint = e.dustTint ?? 0xffffff; if (e.seed !== undefined) seed = e.seed >>> 0;
      for (let g = 0; g < GHOSTS; g++) ghosts[g].live = false;
      corpse.live = false; nLive.fill(0); dim.live = false; hurtPending = false; dustPending = 0; klLive.fill(0); sysfx.reset();
    },
    exit() { active = false; nInst = 0; nPart = 0; sysfx.reset(); },
    detach() { for (const off of offs) off(); offs.length = 0; sysfx.detach(); },

    /** One SIM tick (after kit.resolve). @param {any} p player body or null @param {number} loopTick */
    tick(p, loopTick) {
      if (!active) return;
      sim++; now = loopTick;
      sysfx.tick(p);
      for (let i = 0; i < nInst;) {
        if (iBorn[i] < 0) iBorn[i] = loopTick; else iAge[i]++;
        const k = iKind[i];
        if (k === FXK.SLASH && p) {
          if (iB[i] < 0) iB[i] = p.swings;                                // bind to the swing that raised it
          if (p.swings === iB[i] && p.atk === iA[i]) { iX[i] = p.x + 6; iY[i] = p.y + 28; }
        }
        if (k === FXK.DUST_DASH && iB[i] < 0) iB[i] = 0;
        if (!loopClock(k) && iAge[i] >= lifeOf(i)) { killInst(i); continue; }
        if (loopClock(k) && loopTick - iBorn[i] >= lifeOf(i)) { killInst(i); continue; }
        i++;
      }
      for (let i = 0; i < nPart;) {
        if (pBorn[i] < 0) pBorn[i] = loopTick; else pAge[i]++;
        const age = (pFlag[i] & 1) ? pAge[i] : loopTick - pBorn[i];
        if (age >= pLife[i]) { killPart(i); continue; }
        i++;
      }
      for (let g = 0; g < GHOSTS; g++) { const G = ghosts[g]; if (G.live && ++G.age >= GHOST_STAGES * GHOST_STAGE_F) G.live = false; }
      for (let i = 0; i < NUMS; i++) if (nLive[i]) { if (nBorn[i] < 0) nBorn[i] = loopTick; else if (loopTick - nBorn[i] >= NUM_LIFE) nLive[i] = 0; }
      for (let i = 0; i < KLIGHTS; i++) if (klLive[i]) { if (klBorn[i] < 0) klBorn[i] = loopTick; else if (loopTick - klBorn[i] >= KLIGHT_LIFE) klLive[i] = 0; }
      if (!p) { hurtPending = false; dustPending = 0; dim.live = false; return; }
      if (dustPending !== 0) { if (p.grounded && !p.dead) { spawn(FXK.DUST_DASH, p.x + 6, p.y + 28, dustPending, 0, 0); stats.dusts++; } dustPending = 0; }
      const hx = p.x + 6 - heroAx, hy = p.y + 28 - heroAy;
      // the hero was hit this tick: a spray of the hero's own light knocked out of the body, away from the blow
      // (loop clock: it flies through the 8 f stop while the body stands in the hurt pose)
      if (hurtPending) { hurtPending = false; stats.hurts++; chips(p.x + 6, p.y + 12, p.x + 6 >= hurtSrcX ? 1 : -1, 10, 150); }
      // i-frames after the knockback lock: the dimmed copy behind the sprite (see the header)
      if (!p.dead && p.iframes > 0 && !(p.hurtLock > 0)) {
        const src = heroBuf ? heroBuf() : null;
        if (src) {
          if (!dim.buf || dim.buf.w !== src.w || dim.buf.h !== src.h) dim.buf = new PixelBuf(src.w, src.h, MAT.ACTOR);
          dimInto(dim.buf, src);
          dim.live = true; dim.dirty = true; dim.x = hx; dim.y = hy; stats.dims++;
        }
      } else dim.live = false;
      // afterimages: dash frames 2 and 6 (29 px apart: two separate hero shapes, LOCK 6.5 "1-2 dithered frames";
      // R4-fix, motion #11: three ghosts 22 px apart overlapped into one mass); the first ticks of a vault
      if (p.dashTicks > 0 && (p.dashFrame === 2 || p.dashFrame === 6)) ghost(p);
      else if (p.vaultLock > 0 && !p.grounded && p.dashTicks === 0 && (p.vaultLock % 5) === 2 && p.vy < -120) ghost(p);
      // death: the heart gutters while kneeling, then the body lets go from the top down
      if (p.dead) {
        const fxX = p.x + 6, fyY = p.y + 28;
        if (p.deadTicks < kneelF && p.deadTicks % 5 === 2) part(fxX + p.facing * 2, fyY - 17, (rnd(5) - 0.5) * 14, -20 - rnd(6) * 20, -20, 30, 1);
        if (p.deadTicks === kneelF && !corpse.live) {
          const src = heroBuf ? heroBuf() : null;
          if (src) {
            if (!corpse.buf || corpse.buf.w !== src.w || corpse.buf.h !== src.h) corpse.buf = new PixelBuf(src.w, src.h, MAT.ACTOR);
            corpse.buf.reset(); corpse.buf.blit(src, 0, 0);
            const r = corpse.buf.bounds();
            corpse.live = true; corpse.age = 0; corpse.x = fxX - heroAx; corpse.y = fyY - heroAy; corpse.dirty = true;
            corpse.top = r ? r.y : 0; corpse.bot = r ? r.y + r.h : src.h; corpse.left = 1;
          }
        }
        if (corpse.live && corpse.left > 0 && corpse.buf) {
          corpse.age++;
          const line = corpse.top - 4 + (corpse.bot - corpse.top + 8) * Math.min(1, corpse.age / dissolveF);
          if (erodeTop(corpse.buf, line, mote) > 0) corpse.dirty = true;
          if (corpse.age > dissolveF) corpse.left = 0;
        }
      } else if (corpse.live) corpse.live = false;
    },

    /** true while the dissolve owns the body: the scene must not draw the hero */
    heroHidden: () => corpse.live,

    /** @param {any} r renderer @param {number} loopTick @param {any} [p] player body (plunge streaks) */
    draw(r, loopTick, p = null) {
      if (!active) return;
      if (uploadedTo !== r) upload(r);
      for (let i = 0; i < nInst; i++) {
        const k = iKind[i], born = iBorn[i] < 0 ? loopTick : iBorn[i], age = loopClock(k) ? loopTick - born : iAge[i];
        let fr = null, layer = LAYER.FRONT, z = 150, tint = 0xffffff;
        let lr = 0, li = 0, lx = iX[i], ly = iY[i];
        if (k === FXK.SLASH) {
          const tb = wTables(iW[i]); uploadTables(r, tb);
          const d = tb.defOf[iA[i]], list = tb.slash[iA[i]];
          const f = age < d.active ? age : d.active + (((age - d.active) / SLASH_LINGER_F) | 0);
          fr = list[Math.min(list.length - 1, f)];
          const prog = Math.min(1, (age + 1) / d.active), ang = ((d.arc.a0 + (d.arc.a1 - d.arc.a0) * prog) * Math.PI) / 180;
          lx = iX[i] + iDir[i] * (HAND[0] + Math.cos(ang) * 30); ly = iY[i] + HAND[1] + Math.sin(ang) * 30;
          lr = d.kind === ATK.C3 ? 72 : 56; li = Math.max(0, 0.35 * (1 - age / (d.active + 4)));
        } else if (k === FXK.SPARK_L) { fr = F.sparkL[Math.min(SPARK_LIGHT_FRAMES - 1, (age / SPARK_F) | 0)]; z = 180; lr = 40; li = Math.max(0, 0.35 * (1 - age / 5)); }
        else if (k === FXK.SPARK_H) { fr = F.sparkH[Math.min(SPARK_HEAVY_FRAMES - 1, (age / SPARK_F) | 0)]; z = 180; lr = 72; li = Math.max(0, 0.5 * (1 - age / 8)); }
        else if (k === FXK.RING) { fr = F.ring[Math.min(RING_FRAMES - 1, (age / RING_F) | 0)]; lr = 64; li = Math.max(0, 0.4 * (1 - age / 9)); ly -= 10; }
        else if (k === FXK.RING_S) { fr = (iA[i] ? F.ringG : F.ringS)[Math.min(RING_S_FRAMES - 1, (age / RING_F) | 0)]; lr = 40; li = Math.max(0, 0.3 * (1 - age / 7)); }
        else if (k === FXK.DUST_LAND) { fr = F.dustLand[Math.min(DUST_FRAMES - 1, (age / DUST_F) | 0)]; z = 100; tint = dustTint; }
        else if (k === FXK.DUST_DASH) { fr = F.dustDash[Math.min(DUST_FRAMES - 1, (age / DUST_F) | 0)]; z = 100; tint = dustTint; }
        if (fr && fr.region && !fr.empty) {
          const flip = iDir[i] < 0;
          r.sprite(fr.region, flip ? iX[i] - fr.ox - fr.buf.w : iX[i] + fr.ox, iY[i] + fr.oy, layer, z, flip, 0xffffff, 0, tint, 0);
        }
        if (li > 0.05) r.light(Math.round(lx), Math.round(ly), 20, lr, CYAN_LIGHT, li, 0, false);
      }
      // the i-frame dim (behind the hero sprite)
      if (dim.live && dim.buf) {
        if (dim.dirty || !dim.region) { dim.region = r.atlas.add('fx.dim', dim.buf, 'static'); dim.dirty = false; }
        r.sprite(dim.region, dim.x, dim.y, LAYER.ACTORS, 126, false);
      }
      // afterimages (behind the hero)
      for (let g = 0; g < GHOSTS; g++) {
        const G = ghosts[g];
        if (!G.live || !G.raw || !G.dst) continue;
        const stage = Math.min(GHOST_STAGES - 1, (G.age / GHOST_STAGE_F) | 0);
        if (stage !== G.stage) { ghostInto(G.dst, G.raw, stage, G.facing); G.region = r.atlas.add(`fx.ghost.${g}`, G.dst, 'static'); G.stage = stage; }
        if (G.region) r.sprite(G.region, G.x, G.y, LAYER.ACTORS, 110 + g, false);
      }
      // the dissolving body
      if (corpse.live && corpse.buf) {
        if (corpse.dirty || !corpse.region) { corpse.region = r.atlas.add('fx.corpse', corpse.buf, 'static'); corpse.dirty = false; }
        r.sprite(corpse.region, corpse.x, corpse.y, LAYER.ACTORS, 128, false);
        const k = Math.max(0, 1 - corpse.age / (dissolveF + 20));
        if (k > 0.05) r.light(corpse.x + heroAx, corpse.y + heroAy - 20, 18, 30 + 40 * k, CYAN_LIGHT, 0.5 * k, 0, false);
      }
      // particles
      for (let i = 0; i < nPart; i++) {
        const simClock = (pFlag[i] & 1) !== 0, born = pBorn[i] < 0 ? loopTick : pBorn[i];
        const age = simClock ? pAge[i] : loopTick - born, t = age / 60, u = age / pLife[i];
        if (u >= 1) continue;
        const tau = simClock ? t : (1 - Math.exp(-5 * t)) / 5;
        const x = Math.round(pX[i] + pVx[i] * tau + (simClock ? Math.sin(age * 0.21 + i) * 1.5 : 0)), y = Math.round(pY[i] + pVy[i] * tau + 0.5 * pG[i] * t * t);
        // hit chips start at the white-cyan step; the death motes are the S8 #24 squares: cyan, never white
        const step = simClock ? (u < 0.3 ? 3 : u < 0.65 ? 2 : u < 0.88 ? 1 : 0) : (u < 0.2 ? 4 : u < 0.45 ? 3 : u < 0.7 ? 2 : u < 0.88 ? 1 : 0);
        if (pCol[i] >= 0) {                                             // a kill chip: it glows in its paint and shrinks
          const s = (pFlag[i] & 8) && u < 0.45 ? 3 : u < 0.8 ? 2 : 1;
          r.rect(x, y, s, s, LAYER.FRONT, 185, pCol[i], MAT.FX_SPARK, 0.15 + 0.45 * (1 - u), 0);
          continue;
        }
        const c = (pFlag[i] & 2) ? PEARL[u < 0.5 ? 1 : 0] : CY[step];
        const s = (pFlag[i] & 4) && u < 0.6 ? 2 : 1;
        r.rect(x, y, s, s, LAYER.FRONT, 185, c, MAT.FX_SPARK, simClock ? 0.04 : 0.2 * (1 - u), 0);
      }
      // R10: the freed lights (loop clock: they leave the body during the kill's stop)
      for (let i = 0; i < KLIGHTS; i++) {
        if (!klLive[i]) continue;
        const age = klBorn[i] < 0 ? 0 : loopTick - klBorn[i], u = age / KLIGHT_LIFE;
        if (u >= 1) continue;
        const y = klY[i] - Math.round(KLIGHT_RISE * (1 - (1 - u) * (1 - u))), x = klX[i];
        r.rect(x, y, 1, 1, LAYER.FRONT, 187, PEARL[1], MAT.FX_SPARK, 0.9 * (1 - u) + 0.1, 0);
        if (u < 0.75) {                                                 // the cross's arms, then the short tail under it
          r.rect(x - 1, y, 3, 1, LAYER.FRONT, 186, PEARL[1], MAT.FX_SPARK, 0.6 * (1 - u), 0);
          r.rect(x, y - 1, 1, 3, LAYER.FRONT, 186, PEARL[1], MAT.FX_SPARK, 0.6 * (1 - u), 0);
          for (let k = 1; k <= 3; k++) r.rect(x, y + 1 + 2 * k, 1, 1, LAYER.FRONT, 186, PEARL[0], MAT.FX_SPARK, 0.4 * (1 - u) * (1 - k / 4), 0);
        }
        r.light(x, y, 14, 34, PEARL[1], 0.65 * (1 - u), 0, false);
      }
      // R5: status markers, procs, skills (./status.js)
      sysfx.draw(r, loopTick, p);
      // damage numbers: loop clock (they rise through the hitstop), ease-out, whole pixels
      for (let i = 0; i < NUMS; i++) {
        if (!nLive[i]) continue;
        const age = nBorn[i] < 0 ? 0 : loopTick - nBorn[i];
        if (age >= NUM_LIFE) continue;
        const u = Math.min(1, age / NUM_RISE_F), rise = Math.round(NUM_RISE * (1 - (1 - u) * (1 - u)));
        const v = nVal[i], nd = v >= 100 ? 3 : v >= 10 ? 2 : 1, list = nCrit[i] ? F.numCrit : F.num;
        let x = nX[i] - (((nd - 1) * DIGIT_ADV + DIGIT_W) >> 1);
        const y = nY[i] - DIGIT_H - 2 - rise;
        for (let k = nd - 1, div = nd === 3 ? 100 : nd === 2 ? 10 : 1; k >= 0; k--, div = (div / 10) | 0) {
          const fr = list[((v / div) | 0) % 10];
          if (fr.region) r.sprite(fr.region, x, y, LAYER.FRONT, 190, false);
          x += DIGIT_ADV;
        }
      }
      // plunge: three broken speed lines above the diving body
      if (p && p.plungePhase === 2) {
        const cx = p.x + 6, top = p.y - 2;
        for (let k = -1; k <= 1; k++) {
          const x = cx + k * 4, len = k === 0 ? 20 : 12, y0 = top - (k === 0 ? 0 : 3) - len;
          r.rect(x, y0 + len - 5, 1, 5, LAYER.FRONT, 140, CY[3], MAT.FX, 0.2, 0);
          r.rect(x, y0 + len - 11, 1, 5, LAYER.FRONT, 140, CY[2], MAT.FX, 0.1, 0);
          for (let y = y0; y < y0 + len - 12; y += 2) r.rect(x, y + ((loopTick + k) & 1), 1, 1, LAYER.FRONT, 140, CY[1], MAT.FX, 0, 0);
        }
      }
    },

    info: () => ({ active, instances: nInst, particles: nPart, ghosts: ghosts.filter((g) => g.live).length, dissolving: corpse.live, dim: dim.live, freedLights: klLive[0] + klLive[1] + klLive[2] + klLive[3], ...stats, systems: sysfx.info() }),
    /** live particles [{ x0, y0, vx, vy, colour (-1: the flag's own), flag }] (checks) */
    parts() { const out = []; for (let i = 0; i < nPart; i++) out.push({ x0: pX[i], y0: pY[i], vx: pVx[i], vy: pVy[i], colour: pCol[i], flag: pFlag[i] }); return out; },
    /** live damage numbers [{ x, y, value, crit, born }] (checks) */
    numbers() { const out = []; for (let i = 0; i < NUMS; i++) if (nLive[i]) out.push({ x: nX[i], y: nY[i], value: nVal[i], crit: !!nCrit[i], born: nBorn[i] }); return out; },
    /** live instance kinds (checks) */
    kinds() { const out = []; for (let i = 0; i < nInst; i++) out.push(iKind[i]); return out; },
  };
  return fx;
}
