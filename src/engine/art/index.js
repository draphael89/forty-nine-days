// ART entry point: importing this registers every ART piece and material painter (DOM-free).
// tools/sheets.mjs, tools/checks/art.mjs and the gallery import it; game code imports what it
// needs (the INTEGRATOR wires installTilePainters into world/bake.js). Owner: ART (R3).

export * from './pixelbuf.js';
export * from './kit.js';
export * from './registry.js';
export * from './materials.js';
export * from './palette.js';
export { renderPreview, PREVIEW_MODES, PREVIEW_LIGHT, litAmount, previewLut } from './preview.js';
export { registerMaterialPainter, materialPainter, paintedMaterials, paintSurface, installTilePainters } from './painters/index.js';
export { paintMasonry, masonryCell } from './painters/masonry.js';
export { paintEarth } from './painters/earth.js';
export { paintWood } from './painters/wood.js';
export { paintMossCap, capThickness } from './painters/moss.js';
import './pieces.js';
