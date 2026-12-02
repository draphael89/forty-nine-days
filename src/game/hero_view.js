// Hero view: drives the real hero (src/game/player/hero: rig 'hero.v2', clips, puppet) from the
// gameplay body and draws it. Owner: HERO ANIMATOR + RIGGER (R4; R3 INTEGRATOR wrote the first one).
// DOM-free apart from the renderer passed in; update() and draw() allocate nothing.
//
// The API play.js uses is unchanged: createHeroView({ renderer, events, key }) ->
//   reset(body, map)   a new body / room: restart the puppet deterministically
//   update(body, tick) one sim tick, after the controller / combat update
//   draw(feetX, feetY) rasterise (once per sim tick) and submit the sprite
//   info()             { anim, frame, clipTick, steps }
//
// STATE -> CLIP (body.state: controller.js STATES + combat.js COMBAT_STATES). One-shots take their
// tick from GAMEPLAY counters, never from a free-running animator, so a strike's pose always
// matches its hitbox tick and hitstop (no update on frozen ticks) freezes the pose with the sim:
//   atk1/2/3, air_attack   body.atkT - 1 (combat's 1-based attack tick)
//   vault                  body.atkT - 1 while the special runs (body.atk !== 0), then vault_fly
//   dead                   body.deadTicks (falls back to stateTicks)
//   land, land_heavy, walljump, plunge_land, skid, apex, dash   body.stateTicks
//   hurt                   ticks since the hit (body.hurtTick marks each hit, so a second hit restarts the recoil)
//   plunge                 plungePhase 1 = the hover (plunge_hang), 2 = the dive (plunge_fall, loop)
// Priority is the controller's (dead > dash > plunge > hurt > attack > movement): this file only
// reads body.state. Two transitional one-shots play off the previous clip: takeoff (3 ticks, a
// ground jump out of a grounded clip) and dash_out (6 ticks, a dash that ends on the ground).
// States without a clip of their own: doublejump -> apex (the tuck), let_go -> stillness.
//
// EVENTS (allocation-free, positional):
//   'player:step'  feetX, feetY, material id      the run clip's footsteps (ticks 0 and 10)
//   'x:hero-anim'  type, clipName, event, facing  every other clip event, e.g. hitbox_on / hitbox_off
//                  (event.box = [x, y, w, h] feet-relative, facing right; informational: combat owns
//                  the real boxes), cancel_window_open, land, land_heavy, dust, afterimage, wall_kick,
//                  vault_launch, knees_down, dissolve, spawn, sfx (event.id), camera_shake
//   deps.onAnimEvent?.(event, clipName) gets the same calls without the bus.
// The controller already emits 'player:land', so this file does not.
//
// HEART-LIGHT: view.heart = { x, y, radius, intensity, color } is refreshed by every draw(): the
// heart's world position on the rig, radius 72 -> 32 px with HP (DESIGN_LOCK palettes.hero.heart_light:
// full HP 72, 10% HP 32), intensity 0.6, x0.3 in stillness (player.tuning.stillness.heart_light_mult),
// and scaled by the heart's keyed emissive (the death clip gutters it). The scene adds the light
// (one light, not two): renderer.addLight(view.heart).

import { LAYER } from '../engine/render/layers.js';
import { HERO, HERO_CLIPS, HEART_LIGHT, createPuppet } from './player/hero/index.js';

/** controller / combat state -> clip name */
export const CLIP_OF = Object.freeze({
  idle: 'idle', run: 'run', skid: 'skid', rise: 'rise', apex: 'apex', fall: 'fall', land: 'land', land_heavy: 'land_heavy',
  wallslide: 'wall_slide', walljump: 'wall_jump', doublejump: 'apex', dash: 'dash', plunge: 'plunge_fall', plunge_land: 'plunge_land',
  hurt: 'hurt', stillness: 'stillness', let_go: 'stillness',
  atk1: 'atk1', atk2: 'atk2', atk3: 'atk3', air_attack: 'air_atk', vault: 'vault', dead: 'death', skill_cast: 'skill_cast',
});
/** Every clip the state machine can select (the R3 name, kept). */
export const HERO_STATE_CLIPS = HERO_CLIPS;

/** where a state's clip tick comes from: 0 free-running, 1 stateTicks, 2 atkT - 1, 3 deadTicks */
const TICK_SRC = Object.freeze({
  skid: 1, apex: 1, land: 1, land_heavy: 1, walljump: 1, doublejump: 1, dash: 1, plunge_land: 1, hurt: 1, skill_cast: 1,
  atk1: 2, atk2: 2, atk3: 2, air_attack: 2, dead: 3,
});
const GROUNDED_CLIPS = new Set(['idle', 'run', 'skid', 'land', 'land_heavy', 'stillness', 'dash_out', 'plunge_land', 'atk1', 'atk2', 'atk3']);

/**
 * @param {{ renderer: any, events: { emit: (t: string, ...a: any[]) => void }, key?: string, onAnimEvent?: (e: any, clip: string) => void }} deps
 */
export function createHeroView(deps) {
  const { renderer, events } = deps;
  const key = deps.key ?? 'hero.rig';
  const pup = createPuppet(), buf = pup.buffer();
  const ctx = { vx: 0, vy: 0, facing: 1, worldX: 0, worldY: 0, landTicks: 99, tick: 0, grounded: true };
  const heart = { x: 0, y: 0, z: 14, radius: HEART_LIGHT.radiusFull, color: HEART_LIGHT.color, intensity: HEART_LIGHT.intensity, flicker: 0, castsShadow: false, kind: 'heart', id: 'hero.heart' };
  const heartPart = pup.rig.partIndex.heart, chest = pup.rig.jointIndex.chest;
  let region = renderer.atlas.add(key, buf);
  /** @type {any} */ let snap = null;
  let sinceLand = 99, dirty = true, flash = 0, steps = 0, over = '', overLeft = 0, hpFrac = 1, still = false, lastState = 'idle', hurtSeen = -1, hurtAge = 99;
  /** @type {any} */ let body = null;
  /** @type {any} */ let map = null;

  function onEvent(e, clipName) {
    if (e.type === 'footstep') {
      // a clip restart fires its tick-0 footstep: pushing into a wall flickers run/idle, so require real speed
      if (!body || !body.grounded || Math.abs(body.vx) < 40) return;
      const fx = body.x + 6, fy = body.y + 28;
      steps++;
      events.emit('player:step', fx, fy, map ? map.matAt((fx / 16) | 0, (fy / 16) | 0) : 0);
      return;
    }
    events.emit('x:hero-anim', e.type, clipName, e, pup.facing);
    if (deps.onAnimEvent) deps.onAnimEvent(e, clipName);
  }

  const view = {
    /** a new body / room: restart the puppet and its cloth deterministically */
    reset(b, m) { body = b; map = m; pup.reset(); sinceLand = 99; dirty = true; steps = 0; over = ''; overLeft = 0; lastState = 'idle'; flash = 0; hurtSeen = b.hurtTick ?? -1; hurtAge = 99; },
    /** one sim tick (after the controller). @param {any} b body @param {number} tick */
    update(b, tick) {
      body = b;
      const st = b.state, prevClip = pup.name;
      let want = CLIP_OF[st] ?? 'idle', src = TICK_SRC[st] ?? 0;
      if (st === 'plunge' && b.plungePhase === 1) want = 'plunge_hang';
      else if (st === 'vault') { if (b.atk) src = 2; else want = 'vault_fly'; }
      // a hit: count its own ticks (a second hit while still in 'hurt' restarts the recoil; combat's hurtTick marks
      // each hit, the controller alone only has the state change) and kick the recoil spring away from the blow
      const newHit = b.hurtTick !== undefined ? b.hurtTick !== hurtSeen : (st === 'hurt' && lastState !== 'hurt');
      if (newHit) { hurtSeen = b.hurtTick ?? -1; if (st === 'hurt') { hurtAge = 0; pup.rig.hurt.v += (b.vx * b.facing < 0 ? 1 : -1) * 640; } }   // knocked backward = torso thrown back, then it overshoots once
      else if (hurtAge < 99) hurtAge++;
      // transitional one-shots, off the clip that was playing
      if (st !== lastState) {
        if (st === 'rise' && b.lastJump === 'ground' && GROUNDED_CLIPS.has(prevClip)) { over = 'takeoff'; overLeft = 3; }
        else if (lastState === 'dash' && b.grounded && (st === 'idle' || st === 'run' || st === 'skid')) { over = 'dash_out'; overLeft = 6; }
        else { over = ''; overLeft = 0; }
        lastState = st;
      }
      if (overLeft > 0) {
        if (pup.name !== over) pup.play(over);
        overLeft--;
      } else {
        over = '';
        if (want !== pup.name) pup.play(want);
        if (st === 'hurt') pup.setTick(hurtAge);
        else if (src === 1) pup.setTick(b.stateTicks | 0);
        else if (src === 2) pup.setTick((b.atkT | 0) - 1);
        else if (src === 3) pup.setTick((b.deadTicks ?? b.stateTicks) | 0);
      }
      sinceLand = b.landed ? 0 : Math.min(99, sinceLand + 1);
      ctx.vx = b.vx; ctx.vy = b.vy; ctx.facing = b.facing < 0 ? -1 : 1; ctx.worldX = b.x + 6; ctx.worldY = b.y + 28; ctx.landTicks = sinceLand; ctx.tick = tick; ctx.grounded = !!b.grounded;
      pup.update(ctx, onEvent);
      flash = st === 'hurt' && hurtAge < 2 ? 1 : 0;          // LOCK 3.5: pure white only for the 2-tick hit flash
      hpFrac = b.maxHp > 0 ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 0;
      still = pup.name === 'stillness';
      dirty = true;
    },
    /**
     * @param {number} feetX @param {number} feetY interpolated, whole px
     * @param {number} [loopTick] INTEGRATOR R4 (contract request COMBAT -> HERO, seam 1): with the loop tick the 2-tick
     *   white hit flash is timed from body.hurtTick, so it ends on time inside the 8 f hurt hitstop (update() does
     *   not run on frozen ticks, and the hero stayed white for the whole stop). Without it: the R4 behaviour.
     */
    draw(feetX, feetY, loopTick) {
      if (loopTick !== undefined && body && body.hurtTick !== undefined) {
        const f = loopTick >= body.hurtTick && loopTick - body.hurtTick < 2 ? 1 : 0;
        if (f !== flash) { flash = f; dirty = true; }
      }
      if (dirty) { pup.raster(buf, flash); region = renderer.atlas.add(key, buf); dirty = false; }
      renderer.sprite(region, feetX - HERO.buf.ax, feetY - HERO.buf.ay, LAYER.ACTORS, 128, false);
      // the heart-light follows the painted heart (a little in front of the chest joint)
      heart.x = feetX + pup.facing * (pup.rig.jx[chest] + 2.5); heart.y = feetY + pup.rig.jy[chest] + 0.5;
      const k = Math.max(0, Math.min(1, (hpFrac - 0.1) / 0.9));
      heart.radius = HEART_LIGHT.radiusLow + (HEART_LIGHT.radiusFull - HEART_LIGHT.radiusLow) * k;
      heart.intensity = HEART_LIGHT.intensity * (still ? HEART_LIGHT.stillnessMult : 1) * pup.pose.emis[heartPart];
    },
    info: () => ({ anim: pup.name, frame: pup.frame(), clipTick: Math.max(0, pup.tick - 1), steps }),
    /**
     * INTEGRATOR R4 (contract request COMBAT -> HERO, seam 2): the CURRENT pose rasterised on demand into a
     * snapshot buffer of the rig's size (never flashed), for fx.setHero: afterimages and the death dissolve
     * copy it. Reused buffer; valid until the next call.
     */
    buf() { if (!snap) snap = pup.buffer(); pup.raster(snap, 0); return snap; },
    /** the hero's own light, refreshed by draw(): pass it to renderer.addLight */
    heart,
    puppet: pup, rig: pup.rig,
    /** R3 name: the thing that holds `pose` and `tick` */
    anim: pup,
  };
  return view;
}
