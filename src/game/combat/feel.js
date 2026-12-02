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
// 'kick' (dx, dy)     -> camera.kick(dx, dy)
// The combat kit already folds a tick's hits into ONE 'hitstop' and ONE 'shake' (the largest).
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
    stops: 0, frames: 0, lastStop: 0, lastTrauma: 0,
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
    o.events.on('kick', (dx, dy) => { if (!feel.enabled) return; const c = cam(); if (c && c.kick) c.kick(dx ?? 0, dy ?? 0); }),
  ];
  return feel;
}
