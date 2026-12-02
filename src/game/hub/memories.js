// The twelve memories (WORLD_BIBLE §3 "What the soul learns"): one per Link cut on the Rim Walk, each a 6-10 line
// vignette shown by Yid and painted as the alcove's diorama. The soul was a river ferryman who hoarded passage
// money (craving), let his rival Tsel drown rather than share the crossing (aversion) and never let himself see
// either act (ignorance). The twelfth memory is the name, recovered only to be put down.
// Owner: HUB STATIONS (R5). DOM-free. The name "Saro" is invented (no real person, figure or term).

import { LINKS } from './data.js';

const M = (link, title, diorama, lines) => Object.freeze({ link, title, diorama, lines: Object.freeze(lines) });

export const MEMORIES = Object.freeze([
  M('link_01_ignorance', 'The Box Under the Seat', 'a blind figure feeling along a rope', [
    'A ferry, flat and tarred. A river the colour of tea.',
    'Under the seat, a box with a lid that sticks.',
    'You lift the lid with your heel so no one sees your hands.',
    'Coins. More than a ferryman needs. You do not count them.',
    'Not counting is a way of not knowing.',
    'You were very good at not knowing.',
  ]),
  M('link_02_formations', 'The Habit of the Hand', 'a potter at a wheel, the pot half-made', [
    'Every fare, the same motion: take, pocket, nod.',
    'Do anything ten thousand times and it shapes the hand.',
    'Your hand was shaped like a closed fist round a coin.',
    'You thought the shape was you.',
    'It was only the last ten thousand times.',
    'Clay can be shaped again. So can a hand.',
  ]),
  M('link_03_consciousness', 'Always the Next Fare', 'a monkey in a tree, reaching past a branch', [
    'You could not sit in your own boat.',
    'Midstream you were already looking at the far bank, and the bank after.',
    'Every passenger was a coin you had not yet taken.',
    'A girl asked the name of a bird. You did not hear her.',
    'You were counting the queue on the jetty.',
    'You never once arrived where you were.',
  ]),
  M('link_04_name_and_form', 'Two Boats', 'two small boats on a dark line of water, one tipping', [
    'Spring flood. The ford gone, the river wide as a field.',
    'Two ferries left the bank. Yours, and Tsel\'s, old and leaking.',
    'His boat went down at the middle. He came up beside yours.',
    'You had room. There was room for him beside the box.',
    'You looked at the box. You looked at the far bank.',
    'You poled on. He watched you go. You did not look back.',
  ]),
  M('link_05_six_senses', 'The House With Six Windows', 'a small house, six lit windows, one shuttered', [
    'You built a house on the bank with the box money.',
    'Six windows. You shuttered the one that faced the river.',
    'The other five looked at the road, the market, the hills.',
    'At night you heard the water anyway.',
    'You blamed the frogs.',
    'You lived there forty years and never opened the sixth.',
  ]),
  M('link_06_contact', 'A Hand Not Taken', 'two figures, one holding out a hand, the other turned away', [
    'Someone loved you, for a while.',
    'She held out her hand on the jetty, in the rain.',
    'You were tying up the boat. You had the box under your arm.',
    'Two hands, one box. You chose.',
    'She did not hold it out again.',
    'You told yourself she would.',
  ]),
  M('link_07_feeling', 'The Splinter', 'a figure with an arrow in the eye, still standing', [
    'Years after, a splinter of the old pole went into your eye.',
    'It was a small wound. It would not close.',
    'Every time you blinked you saw the middle of the river.',
    'You learned to blink slowly.',
    'You learned to look at nothing at all.',
    'It was the one skill you mastered.',
  ]),
  M('link_08_craving', 'The Drinker', 'a figure drinking from a jar, the jar bottomless', [
    'The box went to rice wine. Then to better rice wine.',
    'You drank so the river would be quiet.',
    'It was never quiet. It only went further away.',
    'You bought the jetty, then the next one, then the boats.',
    'Nobody crossed that river without paying you.',
    'You were never once full.',
  ]),
  M('link_09_grasping', 'The Fruit-Picker', 'a figure in a tree, both arms full, reaching for more', [
    'Old now. Hands like roots.',
    'You kept the keys to everything on a string round your neck.',
    'You slept with your hand on the string.',
    'When the fever came you would not let them take it off.',
    'They had to cut it. You fought them for it.',
    'It was only keys.',
  ]),
  M('link_10_becoming', 'What You Were Becoming', 'a heavy figure, carrying something not yet born', [
    'On the last night you dreamed a boat came for you.',
    'The ferryman had a lantern where his face should be.',
    'He held out his hand for the fare.',
    'You reached for the box. There was no box.',
    'You had nothing to give and you were furious about it.',
    'That fury was the last thing you made. It is what you became.',
  ]),
  M('link_11_birth', 'The One Who Waits', 'a small figure being born, a string of beads trailing', [
    'Every life leaves a next one waiting at the edge.',
    'Yours has been sitting on the pool rim the whole time.',
    'It wears a mask too big for it so it will not have your face.',
    'It counts your deaths because it is made of them.',
    'It is hungry because you were.',
    'It does not have to be born. Not if you let go.',
  ]),
  M('link_12_old_age_and_death', 'The Name', 'a body carried on a plank toward the water', [
    'They carried you down to the river on a plank.',
    'Nobody paid the ferryman. The ferryman was you.',
    'Someone said your name over the water. It was Saro.',
    'Saro. A ferryman. Hoarder of fares. Watcher of a drowning.',
    'Hold it once, the way you held the box.',
    'Now set it down. It was never what kept you here.',
    'At the end, when the light comes, be still. Do nothing. Hold still.',
  ]),
]);

/** the memory a Link returns @param {number} i rim index 0..11 */
export const memoryOf = (i) => MEMORIES[i] ?? null;
export const MEMORY_LINKS_MATCH = MEMORIES.every((m, i) => m.link === LINKS[i].id);
