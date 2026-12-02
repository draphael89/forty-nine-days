// Module worker that builds OKLab snap LUTs off the main thread (rendering.md §6.1, §9.4 item 4).
// Owner: RENDER (R3). The renderer posts { id, palette, opts } and gets { id, lut } back with the
// table's buffer transferred. buildLut is a pure function, so a LUT built here is byte-identical to
// one built on the main thread (tools/checks/render.mjs checks handleLutMessage against buildLut).
import { handleLutMessage } from './lut.js';

/** @type {any} */ (self).onmessage = (/** @type {MessageEvent} */ e) => {
  const res = handleLutMessage(e.data);
  /** @type {any} */ (self).postMessage(res, res.lut ? [res.lut.buffer] : []);
};
