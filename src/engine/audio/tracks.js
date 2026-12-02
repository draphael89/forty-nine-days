// Music manifest: which optional streamed tracks exist under assets/audio/music/. The scenes
// always ask for a track by id (audio.music('hub')); the player streams it only when the id is
// listed here, so a build without generated music is silent and makes no failing requests (a 404
// shows as a red console line in real browsers). Add a line per generated track, e.g.
//   hub: ['hub.ogg', 'hub.mp3'],     // first playable format wins
// D9: music beds may be generated and shipped as compressed audio played by our own engine.
//
// Owner: SHELL. DOM-free (data only).

/** @type {Record<string, string[]>} */
export const TRACKS = {};

/** Scene / realm -> track id. */
export const MUSIC_FOR = Object.freeze({ title: 'title', hub: 'hub', preta: 'preta', naraka: 'naraka_hot', deva: 'deva', wheel: 'wheel', death: null });
