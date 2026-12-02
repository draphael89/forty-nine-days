// Layer model for the side view. DOM-free (bake, game and checks import it).
// Layer ids are written per draw (instance), not per pixel; the depth key is
// layer * 256 + z, so draws are ordered exactly with no CPU sort (rendering.md §1.3-1.4).
//
// Parallax k is a per-layer scroll factor: a layer's integer camera is floor(cam * k).
// Defaults: far planes 0.25 / 0.5 / 0.75 (R3 brief), play group 1.0, foreground 1.3
// (WORLD_BIBLE §10). A room may override them in its env (room format v1 `env.parallax`).

/** Layer ids, back (0) to front (7). */
export const LAYER = Object.freeze({
  FAR0: 0,    // far backdrop (sky / distant silhouettes)
  FAR1: 1,    // far silhouettes
  FAR2: 2,    // mid architecture
  BACK: 3,    // back wall behind the play plane (parallax 1)
  PLAY: 4,    // terrain, props
  ACTORS: 5,  // player, enemies, pickups, projectiles
  FRONT: 6,   // play-front: grass tufts, vines, fx in front of actors (parallax 1)
  FG: 7,      // foreground silhouettes (unlit, fogged toward near-black)
});

export const LAYER_COUNT = 8;
export const LAYER_NAMES = Object.freeze(['far0', 'far1', 'far2', 'back', 'play', 'actors', 'front', 'fg']);

/** Default parallax [kx, ky] per layer. */
export const DEFAULT_PARALLAX = Object.freeze([
  [0.25, 0.25], [0.5, 0.5], [0.75, 0.75], [1, 1], [1, 1], [1, 1], [1, 1], [1.3, 1.3],
]);

/** Render target size: the 640x360 view plus a 1 px margin on every side (rendering.md §7). */
export const VIEW_W = 640, VIEW_H = 360, MARGIN = 1;
export const TARGET_W = VIEW_W + 2 * MARGIN, TARGET_H = VIEW_H + 2 * MARGIN;
export const TILE = 16;

/**
 * Integer camera of a layer: the world (layer-space) pixel shown at target pixel (0, 0).
 * @param {number} cam float camera (view top-left in world px) @param {number} k parallax
 */
export const layerCamInt = (cam, k) => Math.floor(cam * k) - MARGIN;

/**
 * Size a parallax layer's buffer must have to cover a room: ceil((room - view) * k) + view.
 * @param {number} roomPx @param {number} viewPx @param {number} k
 */
export const layerExtent = (roomPx, viewPx, k) => Math.ceil(Math.max(0, roomPx - viewPx) * k) + viewPx;
