// Integration test room 'test' (INTEGRATOR, R3). Not a game room: one replayable room that runs every
// module together. Format: docs/ARCHITECTURE.md §6. Keep: id 'test', 80 x 23 tiles, the spawn at
// column 5, the wall at columns 34-35 (tools/checks/phys.mjs controller-drop-in jumps it) and the
// east door (tools/checks/world.mjs room-validate, tools/checks/shell.mjs scene-flow walk it).
//
// What it exercises (left to right):
//   - masonry tiles + back wall from ART's painters (main.js installs them), wood one-way decks
//   - a shadow-casting torch at column 29.5 in front of the column-34 wall (polar shadows on the back wall)
//   - a cloth banner (verlet) under the column-22 platform and a hanging chain lamp at column 40.5
//     (verlet chain + a light that follows its end), both pushed by the hero's dash
//   - a cyan rune on the back wall (emissive glyph -> bloom) with motes
//   - two ceiling gaps (columns 46-49, 60-61) under a steep moon (env.sun): sky shadow map + shafts + dust
//   - back-wall holes onto three fogged parallax layers (rooms/dressing.js paints FAR0 / FAR2; bake paints FAR1)
//   - spikes (hazardTouch -> controller.hurt), a second shadowed torch, foreground silhouettes
//   - the east door to 'test2' (a 40 x 23 preta cave); test2's west door leads back here.

export default {
  format: 1,
  id: 'test',
  realm: 'hub',
  kind: 'combat',
  placeholder: true,
  legend: {
    '#': { kind: 'solid', mat: 'stone' },
    '=': { kind: 'oneway', mat: 'wood' },
    '^': { kind: 'hazard', mat: 'spikes' },
    'B': { kind: 'solid', mat: 'backwall' },
    'P': { mark: 'spawn', id: 'start' },
  },
  tiles: [
    '##############################################....##########..##################',
    '##############################################....##########..##################',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##............................................................................##',
    '##....................######..................................................##',
    '##............................................................######..........##',
    '##................................##..........................................##',
    '##................................##..........................................##',
    '##..........======................##..............======......................##',
    '##................................##............................................',
    '##................................##...................................###......',
    '##...P............................##........^^^^.......................###......',
    '################################################################################',
    '################################################################################',
  ],
  back: [
    '................................................................................',
    '................................................................................',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB......BBBBBBBBBBBBBBBBBBBBBB........BBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '................................................................................',
    '................................................................................',
  ],
  markers: [
    { type: 'light', kind: 'torch', x: 9.5, y: 16, z: 18, radius: 140, color: '#f0a93a', intensity: 1.4, flicker: 0.15, castsShadow: true },
    { type: 'light', kind: 'torch', x: 29.5, y: 17, z: 18, radius: 150, color: '#f0a93a', intensity: 1.6, flicker: 0.15, castsShadow: true },
    { type: 'light', kind: 'torch', x: 69.5, y: 16, z: 18, radius: 150, color: '#f0a93a', intensity: 1.5, flicker: 0.15, castsShadow: true },
    { type: 'light', kind: 'glow', x: 16, y: 10, z: 10, radius: 72, color: '#2fd3e0', intensity: 0.8 },
    { type: 'decor', kind: 'rune', x: 16, y: 10, r: 11 },
    { type: 'decor', kind: 'banner', x: 23, y: 14, cols: 6, rows: 11, spacing: 3 },
    { type: 'decor', kind: 'chain', x: 40.5, y: 2, links: 14, length: 5.5, lamp: true },
    { type: 'door', id: 'east', x: 79, y: 21, h: 3, side: 'right', to: { room: 'test2', door: 'west' } },
  ],
  env: {
    palette: 'hub',
    // placeholder ambient (no blind-A/B verdict): the hub recipe (#22284a x 0.14) is near-black on
    // wet stone; raised so captures stay legible while leaving torch shadows and moon shafts readable.
    ambient: [0.3, 0.31, 0.42],
    // a steeper moon than the hub recipe's 200 deg so the shafts fall through the ceiling gaps (y-up deg)
    sun: { angle: 248, color: '#c4cad8', intensity: 0.7 },
  },
  // INTEGRATOR room dressing (src/game/rooms/dressing.js): far layers, front tufts, foreground silhouettes
  dress: { far: true, front: true, fg: true },
};
