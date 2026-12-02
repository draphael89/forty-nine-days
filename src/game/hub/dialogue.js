// What the five at the Ford say, and how it changes across deaths (WORLD_BIBLE §3 "How dialogue evolves").
// Owner: HUB STATIONS (R5). DOM-free. A drop-in for src/game/scenes/lines.js: same `pickLine(npc, s, seen)`,
// `fillLine(text, s)`, `SPEAKERS`, `killerLine` (contract request R5 HUB -> SHELL: import these from here).
//
// A line is { id, npc, priority, once, requires(s), text }. s is the state vector
//   { deaths, last_killer, last_realm, last_day, relationship, links_cut, flags, rebirth, runs, clears, talks, freed }
// (play.js builds the first eight today; talkState() below builds all of them from the save).
// The highest-priority matching line not yet seen plays; lines that tie (the barks) rotate by `talks`.
// Every NPC has: a line for each boss death, a "you came back faster" line (death before day 8), a ten-step arc
// on its relationship (Yid: on the Links cut, it keeps no relationship), first-meeting, first-clear and after-the-
// ending lines, and a pool of barks. Lines quoted from WORLD_BIBLE carry (bible).
//
// Respect rules (WORLD_BIBLE §13): no real liturgy is quoted, no deity speaks or is named; the "hearing" Wen
// reads is her own invented words. Every name of a boss here is a poison or a suffering being, never a god.

import { NPCS } from './data.js';

/**
 * @typedef {{ deaths: number, last_killer: string|null, last_realm: string|null, last_day: number, relationship: number,
 *   links_cut: number, flags: Record<string, boolean>, rebirth?: boolean, runs?: number, clears?: number, talks?: number, freed?: number }} LineState
 * @typedef {{ id: string, npc: string, priority: number, once: boolean, requires: (s: LineState) => boolean, text: string }} Line
 */

/** portraits are HUD icon ids (ui kit) until the HUD paints NPC faces (hud.portrait(npc) wins when it has one) */
export const SPEAKERS = Object.freeze({
  wen: { name: 'Wen', portrait: 'lamp' },
  kaal: { name: 'Kaal', portrait: 'fire' },
  tsel: { name: 'Tsel', portrait: 'joss' },
  bo: { name: 'Bo', portrait: 'bead' },
  yid: { name: 'Yid, the Mirror', portrait: 'sky' },
});

const K = Object.freeze({
  mother: /mother/i, coil: /coil/i, moha: /moha|sovereign/i, knot: /knot/i,
});
const killedBy = (re) => (s) => !!s.rebirth && typeof s.last_killer === 'string' && re.test(s.last_killer);
const fast = (s) => !!s.rebirth && s.last_day > 0 && s.last_day < 8;
const rel = (n) => (s) => s.relationship >= n;
const after = (s) => !!s.flags?.true_ending;
const cleared = (s) => (s.clears ?? 0) > 0 || !!s.flags?.first_clear;

/** @param {string} npc @param {[string, number, boolean, (s: LineState) => boolean, string][]} rows */
const lines = (npc, rows) => rows.map(([id, priority, once, requires, text]) => Object.freeze({ id: `${npc}_${id}`, npc, priority, once, requires, text }));
const any = () => true;

/** @type {readonly Line[]} */
export const LINES = Object.freeze([
  // ---------------------------------------------------------------- Wen the Lampwright: dry, kind, counts everything
  ...lines('wen', [
    ['first', 50, true, (s) => s.deaths === 0, 'Seven lamps burn for you. Forty-two niches wait. I read the hearing to everyone who arrives. You were not listening.'],
    ['death1', 60, true, (s) => s.deaths >= 1, "Again. No, you don't remember. Sit; the lamp is still lit."], // (bible)
    ['fast', 40, false, fast, 'Day {last_day}. I have trimmed wicks that lasted longer. Sit down before you go back.'],
    ['mother', 70, true, killedBy(K.mother), 'The Mother. She was fed once and has been hungry ever since. You fill her and she empties. Leave her a little, not everything.'],
    ['coil', 70, true, killedBy(K.coil), 'The Coil bit its own tail and called it a quarrel. Hot half, cold half. You keep swinging at both.'],
    ['moha', 70, true, killedBy(K.moha), 'He was asleep when you came and asleep when you fell. That is the trouble with him. Nobody wakes him by hitting harder.'],
    ['knot', 75, true, killedBy(K.knot), 'Forty-nine days, and the Wheel put you back on the first. I counted every one. Shall I count them again?'],
    ['arc1', 31, true, rel(1), 'You brought incense. Nobody brings the lampwright anything. They want the light; they never ask who keeps it.'],
    ['arc2', 32, true, rel(2), "I have been here four hundred and eleven deaths of other people's. I stopped counting my own. That is a lie. Three."],
    ['arc3', 33, true, rel(3), 'The hearing is just words. I made them up so the new ones would have something to hold. It helps. I think it helps.'],
    ['arc4', 34, true, rel(4), 'Every lamp here is somebody who went on. I light one, I say the name, I forget the name. That is the job.'],
    ['arc5', 35, true, rel(5), 'Here. A bead, for the string. Do not tell Bo I gave it you; it counts them twice.'],
    ['arc6', 36, true, rel(6), 'There is a door out of here that is not the Descent. I have stood at it. I stood at it a long while.'],
    ['arc7', 37, true, rel(7), 'You want to know why I stay. Because the light out there has no niche to put it in. I would not know how to hold it.'],
    ['arc8', 38, true, rel(8), 'I was a blind woman, I think. Not in the eyes. I would not look at anything that might ask me to leave.'],
    ['arc9', 39, true, rel(9), 'If you go, the right way, the whole way, I will be the first lamp to go out. I would like that. I am afraid of it.'],
    ['arc10', 45, true, (s) => s.relationship >= 10 && s.links_cut >= 1, 'The blind one on the rim is lit now. I looked at it for a full day. I think I can go when you do. Not before.'],
    ['clear', 80, true, cleared, 'You crossed. You came back. They always come back the first time. The light was too big to put anywhere.'],
    ['after', 90, false, after, 'The niches are empty and I keep trimming them. Habit. Sit. Nobody is waiting on you now.'],
    ['bark1', 0, false, any, 'Mind the water. It remembers your face better than you do.'],
    ['bark2', 0, false, any, 'Forty-nine niches. {lamps} burn. I count them before I sleep. I do not sleep.'],
    ['bark3', 0, false, any, 'Merit buys oil. Oil buys light. Light buys you a little longer down there. That is all the arithmetic I know.'],
    ['bark4', 0, false, any, "Take your time. Time is the one thing nobody here is short of."],
  ]),
  // ---------------------------------------------------------------- Kaal the Smith: laconic, ashamed of the spokes
  ...lines('kaal', [
    ['first', 50, true, (s) => s.deaths === 0, 'Pole. Iron foot. It will hold. Go.'],
    ['death1', 60, true, (s) => s.deaths >= 1, 'Broke? No. You broke. The pole is fine.'],
    ['fast', 40, false, fast, 'Day {last_day}. Hit later. Look first.'],
    ['mother', 70, true, killedBy(K.mother), 'The Mother eats the coins you drop. Drop fewer. Or drop them where she is not.'],
    ['coil', 70, true, killedBy(K.coil), 'Two halves, one grudge. Hit the cold side hot. The pole does not care which.'],
    ['moha', 70, true, killedBy(K.moha), "The sleeper's mask cracks along the seam. I made masks once. They always crack on the seam."],
    ['knot', 75, true, killedBy(K.knot), 'Spokes. I know those spokes. I struck them. Do not stand under the sixth.'],
    ['arc1', 31, true, rel(1), 'Incense. Hm. The forge smells of it now. Thank you.'],
    ['arc2', 32, true, rel(2), 'Four arms. One is stone. It went stone the day I finished the last spoke. Only that one.'],
    ['arc3', 33, true, rel(3), 'I was good. Too good. They wanted a wheel that would never stop. I gave them one.'],
    ['arc4', 34, true, rel(4), 'I can mend a blade. I have never unmade anything. The hammer does not know how to go backwards.'],
    ['arc5', 35, true, rel(5), 'Bead. For you. Do not thank me.'],
    ['arc6', 36, true, rel(6), 'The stone arm is warm today. It has not been warm in a long time.'],
    ['arc7', 37, true, rel(7), 'Every Aspect I forge is a spoke turned the other way. That is what I tell myself.'],
    ['arc8', 38, true, rel(8), 'I watched you leave the Knot standing. I struck that iron. You walked away from it. Good.'],
    ['arc9', 39, true, rel(9), 'Potter on the rim. Clay. It takes the shape and it gives it back. I want to be clay.'],
    ['arc10', 45, true, (s) => s.relationship >= 10 && s.links_cut >= 2, 'I took a spoke apart last night. Took the whole night. The stone arm moved. Go on. I will be busy.'],
    ['clear', 80, true, cleared, 'You came back with the pole in one piece. That is a good crossing.'],
    ['after', 90, false, after, 'Nothing to forge. I am learning to sit. It is harder.'],
    ['bark1', 0, false, any, 'Hm.'],
    ['bark2', 0, false, any, 'Weight in the back foot. Then swing.'],
    ['bark3', 0, false, any, 'The forge does not go out. I tried.'],
    ['bark4', 0, false, any, 'Take what you can carry. Leave the rest on the rack.'],
  ]),
  // ---------------------------------------------------------------- Tsel the Ferryman: sly, bets on everything
  ...lines('tsel', [
    ['first', 50, true, (s) => s.deaths === 0, 'New one. I give you three days. Want in on it? No? You never did like a wager.'],
    ['death1', 60, true, (s) => s.deaths >= 1, 'Day {last_day}. I had you at day three. Pay up. Oh, you have nothing. Familiar.'],
    ['fast', 40, false, fast, 'Back already? I had a coin on day {last_day}. You never disappoint me twice in a different way.'],
    ['linewright3', 72, true, (s) => !!s.rebirth && typeof s.last_killer === 'string' && /linewright/i.test(s.last_killer) && s.deaths >= 3, "He measures. You flail. I'd bet on him."], // (bible)
    ['mother', 70, true, killedBy(K.mother), 'Fed to the Mother. Some of us were fed to the river. Everyone pays a fare.'],
    ['coil', 70, true, killedBy(K.coil), "The Coil holds a grudge from both ends. I know how it feels. Do you? You don't remember. Convenient."],
    ['moha', 70, true, killedBy(K.moha), 'Killed by a man asleep. I would laugh, but I have seen you awake.'],
    ['knot', 75, true, killedBy(K.knot), 'Day forty-nine and a door took you. I bet on the door. I always bet on the door.'],
    ['arc1', 31, true, rel(1), 'Incense? For me? What is the angle. There is always an angle.'],
    ['arc2', 32, true, rel(2), 'I used to pole a better boat than this. Real wood. People paid in coin. Some people kept their coin.'],
    ['arc3', 33, true, rel(3), 'There was a flood. Two boats. One crossing. Guess which boat sank.'],
    ['arc4', 34, true, rel(4), "The other ferryman watched me go under. He had room. I could see the room in his boat."],
    ['arc5', 35, true, rel(5), 'A bead. And this mask, if you want it. A fisher wore it. He could hold his breath a long time.'],
    ['arc6', 36, true, rel(6), "You look at me like you're trying to place me. Don't strain. It isn't good for you."],
    ['arc7', 37, true, rel(7), 'I bet on everything because the one time I did not, the river took the bet for me.'],
    ['arc8', 38, true, rel(8), "He had a face like yours. No. Exactly like yours. I've been waiting for you to notice."],
    ['arc9', 39, true, rel(9), 'Cut the boat from the rim. The people in the boat. Then come and tell me whose boat it was.'],
    ['arc10', 45, true, (s) => s.relationship >= 10 && s.links_cut >= 4, 'So. You remember. Then that is all I wanted, and I did not even know it. No bet on this one. Go.'],
    ['clear', 80, true, cleared, 'You crossed the whole way. I lost a lot of money on you. Now I will take your wagers. Make them heavy.'],
    ['after', 90, false, after, 'Still water. No fares. I keep the pole anyway; my hands do not know what else to hold.'],
    ['bark1', 0, false, any, 'A coin says you fall before day ten. Take the bet? No? Wise.'],
    ['bark2', 0, false, any, 'Heavy vows, heavy pay. Light vows, light pay. Same as the river.'],
    ['bark3', 0, false, any, "The lantern? It's where my face was. Fair trade, considering."],
    ['bark4', 0, false, any, 'Everyone here owes somebody. Some of us remember who.'],
  ]),
  // ---------------------------------------------------------------- Bo, the Counting Child: hungry, polite, questions
  ...lines('bo', [
    ['first', 50, true, (s) => s.deaths === 0, "You are new. Or you forgot. Everyone forgets the first time. I count, so you don't have to."],
    ['death1', 60, true, (s) => s.deaths === 1 && !!s.rebirth, 'One bead. You came up out of the pool coughing. Was it cold, down there?'],
    ['spikes', 55, false, (s) => !!s.rebirth && s.last_killer === 'the spikes', 'Spikes again. The floor keeps teeth where you keep your feet. Bead number {deaths}.'],
    ['fast', 40, false, fast, "You came back faster. Day {last_day}. That's not the same as getting further."],
    ['mother', 70, true, killedBy(K.mother), 'Was the Mother very hungry? I am hungry. Is that the same hungry?'],
    ['coil', 70, true, killedBy(K.coil), 'The snake one. Did it bite you from the hot end or the cold end? I want to know which bead to move.'],
    ['moha', 70, true, killedBy(K.moha), 'He was asleep? Can you die of someone else sleeping? I am writing that down. I cannot write.'],
    ['knot', 75, true, killedBy(K.knot), 'Forty-nine! You got to forty-nine and then you came back to one. That is the same bead, I think.'],
    ['rebirth', 20, false, (s) => !!s.rebirth, "Another bead. {deaths} now. I'm hungry. Are you hungry? You don't eat, here."],
    ['arc1', 31, true, rel(1), 'Incense is for the ones who went. Are you giving it to me because I went? I have not gone anywhere.'],
    ['arc2', 32, true, rel(2), 'A hundred and eight beads. You only need forty-nine. I keep the rest for later. Whose later? I do not know.'],
    ['arc3', 33, true, rel(3), 'I put the bowl on the shelf. It is cracked. You can carry it if you want. It holds nothing very well.'],
    ['arc4', 34, true, rel(4), 'When you go down I wait by the pool. When you come up I am here. I have never been anywhere you were not.'],
    ['arc5', 35, true, rel(5), 'Here! A bead that is not for counting. Just for you. Hold it with the others.'],
    ['arc6', 36, true, rel(6), 'Wen says I look like somebody. She will not say who. Do I look like you? I have the mask on, so how would she know.'],
    ['arc7', 37, true, rel(7), 'Every time you die I get a little bit more. A finger. An ear. Is that strange? It does not hurt.'],
    ['arc8', 38, true, rel(8), "If you stop dying, what happens to the beads? Do I stop? I don't mind. I only want to know."],
    ['arc9', 39, true, rel(9), 'On the rim there is a picture of somebody being born. I sat under it all day. It felt like waiting.'],
    ['arc10', 45, true, (s) => s.relationship >= 10 && s.links_cut >= 11, "I know who I am now. I'm the one you would be next. You don't have to be me. I'm not hungry any more."],
    ['clear', 90, true, cleared, 'You won. They gave you a heaven. You came back here anyway. Why?'], // (bible)
    ['after', 95, false, after, 'Nobody to count. I put the beads down. My hands feel very light.'],
    ['bark1', 0, false, any, 'One hundred and eight beads. I only need to count to forty-nine.'],
    ['bark2', 0, false, any, 'Do you want to know the number? It is {deaths}. You did not want to know. Sorry.'],
    ['bark3', 0, false, any, 'What does a heaven smell like? Like incense? Like bread? I would like bread.'],
    ['bark4', 0, false, any, 'The mask is too big because I will grow into it. Wen says. I think Wen guesses.'],
  ]),
  // ---------------------------------------------------------------- Yid, the Mirror: calm, second person, quotes the ledger
  ...lines('yid', [
    ['first', 50, true, (s) => s.deaths === 0, 'You are looking for a face. You left it somewhere below. I kept the ledger.'],
    ['ledger', 30, false, (s) => s.deaths > 0, '{deaths} entries. The last one reads: day {last_day}, {last_killer}. I do not judge. I only keep.'],
    ['fast', 40, false, fast, 'Day {last_day}, {last_killer}. You wrote that entry quickly. The ink is still wet.'],
    ['mother', 70, true, killedBy(K.mother), 'You fed her. Look at your hands in me: they are still holding out coins.'],
    ['coil', 70, true, killedBy(K.coil), 'You struck the hot half and the cold half and called it a fight. Look. You are the third half.'],
    ['moha', 70, true, killedBy(K.moha), 'You fell asleep standing up, a long time before he did. I have the entry. It is older than this one.'],
    ['knot', 75, true, killedBy(K.knot), 'Day forty-nine. A door. You chose it, though you will say it pulled. Both are in the ledger.'],
    ['mem1', 31, true, (s) => s.links_cut >= 1, 'One link cut. You see a little: a ferry, a river, a coin box under the seat. Yours.'],
    ['mem2', 32, true, (s) => s.links_cut >= 2, 'Two. The box was heavy. You never counted it in front of anyone.'],
    ['mem3', 33, true, (s) => s.links_cut >= 3, 'Three. You could not sit still in a boat. You were always reaching for the next fare.'],
    ['mem4', 34, true, (s) => s.links_cut >= 4, 'Four. A flood. Two boats. One crossing. You had room. You see the room now.'],
    ['mem5', 35, true, (s) => s.links_cut >= 5, 'Five. A house with six windows, and the one that faced the river shuttered. You kept it shut forty years.'],
    ['mem6', 36, true, (s) => s.links_cut >= 6, 'Six. You touched nothing you could not sell. You see it in your hands in me.'],
    ['mem7', 37, true, (s) => s.links_cut >= 7, 'Seven. A splinter in the eye, and every blink the middle of the river. You learned not to look.'],
    ['mem8', 38, true, (s) => s.links_cut >= 8, 'Eight. You drank the river money. You told yourself you were thirsty.'],
    ['mem9', 39, true, (s) => s.links_cut >= 9, 'Nine. Keys on a string round your neck. They had to cut it off you. You fought them for keys.'],
    ['mem10', 40, true, (s) => s.links_cut >= 10, 'Ten. You are almost a person in me. Almost a face. Do not hurry the last two.'],
    ['mem11', 41, true, (s) => s.links_cut >= 11, 'Eleven. Something waits to be born the moment you let it. It sits on the pool rim and counts.'],
    ['mem12', 50, true, (s) => s.links_cut >= 12, 'Twelve. Here is your name. Look at it once. Now you may put it down. At the end, be still, and hold.'],
    ['clear', 80, true, cleared, 'You crossed. You came back. The ledger has a line for that. It says: again.'],
    ['after', 90, false, after, 'The ledger is blank. I am only glass now. You can look; there is nobody in it.'],
    ['bark1', 0, false, any, 'Stand closer. A mirror in this place shows what is missing.'],
    ['bark2', 0, false, any, 'You move. I move after. Two frames, always two. That is how you know which of us is real.'],
    ['bark3', 0, false, any, 'You have died {deaths} times. You have looked at me {talks} times. Neither number is large.'],
  ]),
]);

/** how many lines each NPC has (the check wants >= 12) */
export const LINE_COUNTS = Object.freeze(Object.fromEntries(NPCS.map((n) => [n.id, LINES.filter((l) => l.npc === n.id).length])));

/**
 * Pick the line an NPC says now: the highest priority among matching lines, once-lines already seen skipped. Lines
 * that tie at the top rotate by s.talks (then s.deaths), so the barks vary and stay deterministic.
 * @param {string} npc @param {LineState} s @param {Set<string> | string[]} seen @returns {Line | null}
 */
export function pickLine(npc, s, seen) {
  const has = Array.isArray(seen) ? (id) => seen.includes(id) : (id) => seen.has(id);
  let best = -1; const top = [];
  for (const L of LINES) {
    if (L.npc !== npc || (L.once && has(L.id))) continue;
    let ok = false;
    try { ok = !!L.requires(s); } catch { ok = false; }
    if (!ok) continue;
    if (L.priority > best) { best = L.priority; top.length = 0; }
    if (L.priority === best) top.push(L);
  }
  if (!top.length) return null;
  const k = (s.talks ?? 0) + (s.deaths ?? 0);
  return top[((k % top.length) + top.length) % top.length];
}

/** Fill {deaths} {last_day} {last_killer} {talks} {lamps} placeholders (unknown keys are left as written). */
export function fillLine(text, s) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (s[k] === undefined || s[k] === null ? m : String(s[k])));
}

/** The death screen's line (WORLD_BIBLE §3: "Taken by the Linewright."). @param {string|null} killer */
export const killerLine = (killer) => `Taken by ${killer ?? 'the dark'}.`;

/**
 * The full state vector for an NPC from a save's meta and the hub state (play.js today builds a smaller one with
 * links_cut: 0). @param {any} meta @param {import('./state.js').HubState} h @param {string} npc @param {boolean} [rebirth]
 */
export function talkState(meta, h, npc, rebirth = false, extra = {}) {
  let links = 0; for (let i = 0; i < 12; i++) links += (h.links >> i) & 1;
  let ranks = 0; for (const k of Object.keys(h.lamps)) ranks += h.lamps[k];
  return {
    deaths: meta.deaths ?? 0, last_killer: meta.lastKiller ?? null, last_realm: meta.lastRealm ?? null, last_day: meta.lastDay ?? 0,
    relationship: meta.relationships?.[npc] ?? 0, links_cut: links, flags: meta.flags ?? {}, rebirth,
    runs: meta.runs ?? 0, clears: meta.clears ?? 0, talks: h.talks?.[npc] ?? 0, freed: h.freed ?? 0, lamps: Math.min(49, 7 + ranks), ...extra,
  };
}
