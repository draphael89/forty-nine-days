// Feel bridge: turns the bus's feel events into the loop's hitstop and the camera's shake and kick.
// Owner: COMBAT (R4). Technique: Emberwick engine digest §6 ("events, not direct calls"; only the
// largest trauma and the longest hitstop of a tick apply).
//
//   const feel = attachFeel({ events, loop, camera: () => camera, shakeScale: () => settings.screenShake });
//   ... feel.detach() when the owner goes away
//
// 'hitstop' (frames)  -> loop.hitstop(n): the NEXT n ticks call frozen() instead of update(). The
//                        loop keeps the longer of a running and a new stop, so two events in a tick
//                        never add up.
// 'shake' (trauma)    -> camera.shake(t * shakeScale): the camera keeps the larger trauma.
// 'kick' (dx, dy)     -> camera.kick(dx * shakeScale, dy * shakeScale): a whole-pixel push that decays
// The combat kit already folds a tick's hits into ONE 'hitstop', ONE 'shake' and ONE 'kick' (the largest).
//
// feel.frozen() (R4-fix, combat-feel F6). The camera's shake clock (camera.tick), its trauma decay and its
// kick decay all live in camera.follow(), which a play scene does not call on frozen ticks: the shake
// offset stood still for the whole stop and only began when the sim resumed, 50-130 ms after the blow.
// A scene calls feel.frozen() ONCE per frozen tick (from its frozen() hook); it steps those three things
// for the active camera with the camera's own numbers. Presentation only: nothing in the sim reads them,
// and the count of calls is a function of the loop's ticks, so step(n) stays deterministic.
// `enabled = false` turns the bridge off (the checks' negative control: no freeze happens).

/**
 * @param {{ events: any, loop: { hitstop: (n: number) => void } | null,
 *           camera?: (() => any) | any, shakeScale?: () => number, enabled?: boolean }} o
 */
export function attachFeel(o) {
  const cam = () => (typeof o.camera === 'function' ? o.camera() : o.camera ?? null);
  const feel = {
    enabled: o.enabled ?? true,
    /** totals since attach (checks, info) */
    stops: 0, frames: 0, lastStop: 0, lastTrauma: 0, kicks: 0, frozenSteps: 0,
    /** one frozen (hitstop) tick: the active camera's shake re-rolls, its trauma and kick decay (see the header) */
    frozen() {
      const c = cam();
      if (!feel.enabled || !c || !c.T) return;
      feel.frozenSteps++;
      c.tick++;
      if (c.trauma > 0) c.trauma = Math.max(0, c.trauma - c.T.shakeDecay / 60);
      if (c.kickX !== 0 || c.kickY !== 0) {
        const kd = Math.exp(-c.T.kickDecay / 60);
        c.kickX *= kd; c.kickY *= kd;
        if (Math.abs(c.kickX) < 0.05) c.kickX = 0;
        if (Math.abs(c.kickY) < 0.05) c.kickY = 0;
      }
    },
    detach() { for (const off of offs) off(); offs.length = 0; },
  };
  const offs = [
    o.events.on('hitstop', (n) => {
      if (!feel.enabled || !(n > 0)) return;
      feel.stops++; feel.frames += n; feel.lastStop = n;
      if (o.loop) o.loop.hitstop(n);
    }),
    o.events.on('shake', (t) => {
      if (!feel.enabled || !(t > 0)) return;
      const k = o.shakeScale ? o.shakeScale() : 1;
      feel.lastTrauma = t;
      const c = cam(); if (c && k > 0) c.shake(t * k);
    }),
    o.events.on('kick', (dx, dy) => {
      if (!feel.enabled) return;
      const k = o.shakeScale ? o.shakeScale() : 1;
      const c = cam(); if (c && c.kick && k > 0) { feel.kicks++; c.kick((dx ?? 0) * k, (dy ?? 0) * k); }
    }),
  ];
  return feel;
}
