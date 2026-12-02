// One run day inside the play scene (scenes/play.js calls it only on itinerary days; an explicit `room=` harness
// visit never sees it). It owns what the director decided for the room: the day's reward and when it is given,
// the doors to tomorrow (one free-standing doorway per option, each glowing with ITS reward: WORLD_BIBLE §5), the
// lattice over those doors and the bars over the room's own side exits while the waves live, and the choice
// cards a reward opens (boons, shop, rest, masks) through the HUD's choice component.
//
//   const rr = createRunRoom(sh)
//   rr.enter({ room, baked, op, doors, calm, seed, template })   after the bake, before the first tick
//   rr.update(player, cleared, tick)        phase: fight -> reward (the waves are down) -> open (reward taken)
//   rr.zone(player) -> Zone | null          the reward light or a door the hero stands at (play.js shows its prompt)
//   rr.interact(zone, ctx) -> boolean       E / Up on a zone: take the reward, or walk through door k
//   rr.onPick(result)                       the choice cards closed (index | 'closed')
//   rr.sideExit(door) -> boolean            may the body leave through this side door (run rule)
//   rr.draw(renderer, tick); rr.info()
//
// The reward is granted once per day: run.today.rewarded is saved the moment it flips (a reload never re-grants).
// Numbers: WORLD_BIBLE §9.8 / §9.4 via itinerary.js REWARD_NUMBERS.
//
// Owner: RUN DIRECTOR (R5). Browser-side game module (no DOM use; renderer calls only).

import { createRng, hashString } from '../../engine/core/rng.js';
import { LAYER } from '../../engine/render/layers.js';
import { RAMPS } from '../../engine/art/palette.js';
import { paintDoor, paintLattice, paintBars, paintRewardLight, DOOR, ORB } from './door_art.js';
import { describeReward } from './director.js';
import { REWARD_NUMBERS } from './itinerary.js';
import * as SYS from './systems.js';

/** lattice frames: raised in 4 px steps over LATTICE_F ticks once the doors open (NOT LOCKED) */
const LATTICE_STEPS = 14, LATTICE_F = 42, BARS_F = 30;
/** px the hero must stand within a door's opening to use it */
const DOOR_REACH = 14;
/** door spacing on a fork (px between the two doorways' centres) */
const FORK_GAP = 104;
/** triggers a room may carry that hold the reward instead of the hanging light (contract-requests R5 REALM) */
const REWARD_TRIGGERS = Object.freeze({ rest: 'rest:censer', shop: 'shop', boon: 'shrine', mask: 'mask', offering: 'offering' });

/** @param {any} renderer */
function artCache(renderer) {
  const map = new Map();
  /** @param {string} key @param {() => any} paint */
  return (key, paint) => { let r = map.get(key); if (!r) { r = renderer.atlas.add(`run.${key}`, paint(), 'static'); map.set(key, r); } return r; };
}

/**
 * A standable floor for a body `w` px wide centred at x: the floor row (feet y) nearest `wantY` with `clear` px of
 * open air above it, searching outward from x. Null when there is none within `reach` px.
 * @param {any} room @param {number} x @param {number} wantY @param {number} w @param {number} clear @param {number} [reach]
 */
export function floorNear(room, x, wantY, w, clear, reach = 240) {
  const map = room.map, T = 16;
  for (let off = 0; off <= reach; off += 8) {
    for (const s of off ? [-1, 1] : [1]) {
      const cx = Math.round(x + s * off), x0 = cx - (w >> 1), x1 = cx + (w >> 1) - 1;
      if (x0 < 4 || x1 > room.pxW - 5) continue;
      let best = -1, bd = 1e9;
      for (let ty = 1; ty < room.h; ty++) {
        const feet = ty * T;
        let ok = true;
        for (let px = x0; px <= x1 && ok; px += 4) {
          const tx = (px / T) | 0, k = map.kindAt(tx, ty);
          if (k !== 1 && k !== 2) ok = false;                                 // solid or one-way under every column
        }
        if (!ok || map.rectSolid(x0, feet - clear, x1 - x0 + 1, clear) || map.hazardIn(x0, feet - clear, x1 - x0 + 1, clear + 4)) continue;
        const d = Math.abs(feet - wantY);
        if (d < bd) { bd = d; best = feet; }
      }
      if (best >= 0) return { x: cx, y: best };
    }
  }
  return null;
}

/**
 * @param {any} sh the shell context (play.js ShellCtx + run seams from game.js)
 */
export function createRunRoom(sh) {
  const { renderer, events } = sh;
  const art = artCache(renderer);
  /** @type {any} */ let room = null, op = null, run = null;
  /** @type {{ x: number, y: number, op: any, desc: any, k: number, look: string, ramp: string }[]} */ let doors = [];
  /** @type {{ x: number, y: number } | null} */ let orb = null;
  /** @type {string | null} */ let orbTrigger = null;
  /** @type {any[]} */ let bars = [];
  let desc = /** @type {any} */ (null), set = 'preta', openT = 0, barsT = 0, seed = 0, calm = false;
  /** what the open choice cards are for: 'boon' | 'shop' | 'rest' | 'mask' | null */
  let picking = /** @type {any} */ (null);
  /** @type {any[]} */ let shopItems = [];
  const lights = /** @type {any[]} */ ([]);
  let ctxRef = /** @type {any} */ (null);
  /** the reward light's zone (built at enter; zone() returns it, never a new object) */
  const rewardZone = { kind: 'reward', label: '', sub: '', light: '' };
  /** prewarmed regions: lattice rise steps, the orb's four frames */
  let latticeRegs = /** @type {any[]} */ ([]), orbRegs = /** @type {any[]} */ ([]), orbLight = 0;

  const persist = () => { if (sh.saveRun) sh.saveRun(); };
  const phase = () => run?.today?.phase ?? 'open';
  const setPhase = (p) => { if (run.today.phase !== p) { run.today.phase = p; if (p === 'open') { openT = 0; events.emit('sfx', 'door_open'); } persist(); } };

  function placeDoors(tpl) {
    doors = [];
    const opts = sh.director.doors(run);
    if (!opts.length) return;
    const exits = room.doors.filter((d) => d.to && (d.side === 'left' || d.side === 'right'));
    const exit = exits.find((d) => d.side === (room.def.mirrored ? 'left' : 'right')) ?? exits[0] ?? null;
    const spots = tpl?.doorSpots ?? null;
    const dir = exit ? (exit.side === 'right' ? -1 : 1) : -1;
    const baseX = exit ? (exit.side === 'right' ? room.pxW - 72 : 72) : room.pxW * 0.75;
    const feetY = exit ? exit.ty * 16 : room.spawns.start.y;
    for (let k = 0; k < opts.length; k++) {
      let at = null;
      if (spots && spots[k]) at = { x: Math.round((spots[k][0] + 0.5) * 16), y: Math.round(spots[k][1] * 16) };
      if (!at) at = floorNear(room, baseX + dir * k * FORK_GAP, feetY, DOOR.w - 8, DOOR.h - 6, 260);
      if (!at) at = { x: Math.round(baseX + dir * k * FORK_GAP), y: feetY };
      const d = describeReward(opts[k].reward, opts[k]);
      doors.push({ x: at.x, y: at.y, op: opts[k], desc: d, k, look: d.look, ramp: d.ramp });
    }
    // keep two doorways apart even when the floor search pulled them together
    if (doors.length === 2 && Math.abs(doors[0].x - doors[1].x) < DOOR.w + 6) doors[1].x = doors[0].x + dir * (DOOR.w + 10);
  }

  function placeOrb(tpl) {
    orb = null; orbTrigger = null;
    const t = REWARD_TRIGGERS[op.reward.type] ?? (op.reward.type === 'antechamber' ? null : null);
    if (t && room.markers.some((m) => m.type === 'trigger' && m.id === t)) { orbTrigger = t; return; }
    const spot = tpl?.rewardSpot;
    if (spot) { orb = { x: Math.round((spot[0] + 0.5) * 16), y: Math.round(spot[1] * 16) }; return; }
    const s = room.spawns.start;
    orb = floorNear(room, room.pxW / 2, s.y, 24, 48, room.pxW / 2) ?? { x: Math.round(room.pxW / 2), y: s.y };
  }

  function sideBars() {
    bars = [];
    for (const d of room.doors) {
      if (d.side !== 'left' && d.side !== 'right') continue;
      const hPx = (d.h ?? 3) * 16;
      bars.push({ d, x: d.side === 'right' ? room.pxW - 12 : 0, y: d.ty * 16 - hPx, hPx, entry: !d.to || !isExit(d) });
    }
  }
  /** a side door is an exit when it leads somewhere and is not the door the hero came in by */
  function isExit(d) {
    if (!d.to) return false;
    const tpl = sh.director.registry.byKey[run.room];
    if (tpl?.exits) return tpl.exits.includes(d.id);
    const entryId = tpl?.entry ?? null;
    if (entryId) return d.id !== entryId;
    return d.side === (room.def.mirrored ? 'left' : 'right');
  }

  // ---- granting ------------------------------------------------------------------------------------------------
  const rng = () => createRng((seed ^ hashString(`reward:${run.day}:${run.picks}:${run.today.shop.length}`)) >>> 0);
  function finish(msg) {
    run.today.rewarded = true;
    if (msg) events.emit('ui:toast', msg);
    setPhase('open');
    persist();
  }
  /** @param {any} offer @param {string} kind */
  function openCards(offer, kind) {
    if (!offer || !offer.cards?.length) return false;
    picking = { kind, offer };
    sh.choice.show({ light: offer.light, cards: offer.cards });
    events.emit('sfx', kind === 'shop' ? 'ui_open' : 'boon_offer');
    return true;
  }
  function payElite() {
    run.merit += REWARD_NUMBERS.eliteMerit;
    if (rng().float() * 100 < REWARD_NUMBERS.eliteBeadPct) { run.beads++; events.emit('pickup', 'beads', 1); }
  }
  function grant(ctx) {
    ctxRef = ctx;
    const r = op.reward, p = ctx.player;
    switch (r.type) {
      case 'boon': return openCards(SYS.offerBoons(run, { light: r.light, rng: rng() }), 'boon') || finish('The light gutters out.');
      case 'elite': {
        // the Merit and the Bead roll are paid with the pick (onPick), so backing out of the cards cannot farm them
        if (openCards(SYS.offerBoons(run, { light: r.light, minRarity: 'rare', rng: rng() }), 'boon')) { picking.elite = true; return true; }
        payElite();
        return finish(`${REWARD_NUMBERS.eliteMerit} Merit.`);
      }
      case 'union': {
        const off = SYS.offerBoons(run, { union: true, rng: rng(), links: sh.save?.meta?.flags?.link6 ? 6 : 0 });
        if (off && openCards(off, 'boon')) return true;
        run.merit += REWARD_NUMBERS.unionMerit; events.emit('pickup', 'merit', REWARD_NUMBERS.unionMerit);
        return finish(`The lights would not join. ${REWARD_NUMBERS.unionMerit} Merit.`);
      }
      case 'joss': p.joss = (p.joss ?? 0) + (r.amount ?? 60); run.joss = p.joss; events.emit('pickup', 'joss', r.amount ?? 60); return finish(`${r.amount ?? 60} Joss.`);
      case 'heal': { const n = SYS.heal(run, ctx, { hp: r.amount ?? REWARD_NUMBERS.healHp }); events.emit('player:heal', n); return finish(n ? `${n} health.` : 'You were already whole.'); }
      case 'heal_shrine': { const n = SYS.heal(run, ctx, { pct: r.pct ?? REWARD_NUMBERS.restPct }); events.emit('player:heal', n); return finish(n ? `${n} health.` : 'You were already whole.'); }
      case 'offering': run.incense += r.amount ?? 1; events.emit('pickup', 'incense', r.amount ?? 1); return finish('The smoke rises. 1 Incense.');
      case 'antechamber': {
        const n = SYS.heal(run, ctx, { pct: r.pct ?? REWARD_NUMBERS.antechamberPct });
        p.joss = (p.joss ?? 0) + (r.amount ?? 30); run.joss = p.joss;
        events.emit('player:heal', n); events.emit('pickup', 'joss', r.amount ?? 30);
        return finish(`${n} health and ${r.amount ?? 30} Joss. Something waits beyond.`);
      }
      case 'rest': {
        if (run.restDay === run.day) return finish('You have rested today.');
        const cards = [{ id: 'rest:heal', name: 'Sleep', slot: 'Rest', rarity: 'common', text: `Restore ${REWARD_NUMBERS.restPct}% of your health.` }];
        const up = SYS.raiseOffer(run, { rng: rng() });
        if (up) for (const c of up.cards.slice(0, 2)) cards.push({ ...c, name: `Tend: ${c.name}`, text: `Raise to ${c.rarity}. ${c.text}` });
        return openCards({ light: up?.light ?? 'water', cards }, 'rest');
      }
      case 'shop': {
        if (!shopItems.length) shopItems = SYS.shopStock(run, { rng: createRng((seed ^ 0x5409) >>> 0) });
        const left = shopItems.filter((it) => !run.today.shop.includes(it.id));
        if (!left.length) { events.emit('ui:toast', 'The stall is bare.'); return false; }
        return openCards({ light: 'earth', cards: left.map((it) => ({ id: it.id, name: it.name, slot: `${it.price} Joss`, rarity: it.card?.rarity ?? 'common', text: it.text })) }, 'shop');
      }
      case 'mask': {
        const ms = SYS.offerMasks(run, { rng: rng() });
        if (!ms.length) { run.merit += 10; return finish('No mask answers. 10 Merit.'); }
        return openCards({ light: 'wind', cards: ms.slice(0, 3).map((m) => ({ id: m.id, name: m.name.replace(/^Mask of the /, ''), slot: 'Mask', rarity: 'rare', text: m.text })) }, 'mask');
      }
      case 'boss': case 'knot': {
        const realm = op.realm === 'wheel' || r.type === 'knot' ? 'wheel' : run.realm;
        run.merit += REWARD_NUMBERS.bossMerit[realm] ?? 40;
        run.beads += REWARD_NUMBERS.bossBeads[realm] ?? 1;
        run.incense += REWARD_NUMBERS.bossIncense[realm] ?? 1;
        const flag = `boss_${realm}`;
        if (!run.flags.includes(flag)) run.flags.push(flag);
        events.emit('pickup', 'beads', REWARD_NUMBERS.bossBeads[realm] ?? 1);
        finish(`${REWARD_NUMBERS.bossMerit[realm] ?? 40} Merit, a Bead, Incense.`);
        if (r.type === 'knot' && sh.onVictory) sh.onVictory();
        return true;
      }
      default: return finish(null);
    }
  }

  const rr = {
    /**
     * @param {{ room: any, op: any, calm: boolean, seed: number, template?: any }} o
     */
    enter(o) {
      room = o.room; op = o.op; run = sh.run; calm = o.calm; seed = o.seed >>> 0;
      set = room.env?.palette ?? 'preta';
      desc = describeReward(op.reward, op);
      picking = null; shopItems = []; openT = phase() === 'open' ? LATTICE_F : 0; barsT = openT ? BARS_F : 0;
      placeDoors(o.template); placeOrb(o.template); sideBars();
      // the shop is never used up: its doors are open from the start (the stall stays to trade at)
      if (op.reward.type === 'shop' && !run.today.rewarded) { run.today.rewarded = true; run.today.phase = 'open'; openT = LATTICE_F; }
      // prewarm every sprite of this room now (bake time), never on a frame
      // everything draw() needs is made here (bake time): regions, light records, zone records; draw() allocates nothing
      for (const d of doors) {
        d.regs = [doorRegion(d, 0), doorRegion(d, 1)];
        const L = RAMPS[d.ramp] ?? RAMPS['ui.pickup_pearl'], bright = d.look === 'bright';
        // (NOT LOCKED) kept tight so a Bright door does not wash the Dull one beside it to white
        // the doorway's light sits low and in front of it: it lights the floor and the hero, not its own field (LOCK 3.5)
        d.light = { x: d.x, y: d.y - 10, z: 40, radius: bright ? 96 : d.look === 'fixed' ? 80 : 40, color: bright || d.look === 'fixed' ? L[L.length - 1] : L[Math.min(1, L.length - 1)], intensity: 0, flicker: 0.04 };
        d.base = bright ? 1.2 : d.look === 'fixed' ? 0.7 : 0.3;
        d.zone = { kind: 'door', k: d.k, label: 'Enter', sub: `${d.desc.label}${d.op.light === 'dull' ? '   +1 Pull' : ''}`, light: d.op.light };
      }
      latticeRegs = [];
      for (let s = 0; s <= LATTICE_STEPS; s++) latticeRegs.push(art(`lattice.${set}.${s}`, () => paintLattice(set, Math.round((s * 52) / LATTICE_STEPS))));
      for (const b of bars) { b.regs = []; for (let s = 0; s <= 6; s++) b.regs.push(art(`bars.${set}.${b.hPx}.${s}`, () => paintBars(set, b.hPx, Math.round((s * (b.hPx - 4)) / 6)))); }
      orbRegs = [];
      if (orb) { for (let f = 0; f < 4; f++) orbRegs.push(art(`orb.${desc.ramp}.${desc.icon}.${f}`, () => paintRewardLight(desc.ramp, desc.icon, f))); const L = RAMPS[desc.ramp] ?? RAMPS['ui.pickup_pearl']; orbLight = L[L.length - 1]; }
      rewardZone.label = op.reward.type === 'shop' ? 'Trade' : desc.verb; rewardZone.sub = desc.label;
    },
    /** @param {any} player @param {boolean} cleared @param {number} tick */
    update(player, cleared, tick) {
      void tick; void player;
      if (!run) return;
      if (phase() === 'fight' && cleared) {
        // WORLD_BIBLE §9.4: 3 Merit for every room cleared
        run.cleared++; run.merit += REWARD_NUMBERS.roomMerit;
        setPhase(op.reward.type === 'none' ? 'open' : 'reward');
        if (op.reward.type === 'none') run.today.rewarded = true;
        if (phase() === 'reward') events.emit('sfx', 'door_bright');
      }
      if (phase() === 'open') { if (openT < LATTICE_F) openT++; if (barsT < BARS_F) barsT++; }
    },
    /** the zone the hero stands in (reward light or a door), for the prompt and interact @param {any} p */
    zone(p) {
      if (!run || (sh.choice && sh.choice.open)) return null;
      const cx = p.x + 6, feet = p.y + 28;
      if ((phase() === 'reward' || op.reward.type === 'shop') && orb && Math.abs(cx - orb.x) < 18 && Math.abs(feet - orb.y) < 34) return rewardZone;
      if (phase() === 'open' && openT >= LATTICE_F >> 1) for (let i = 0; i < doors.length; i++) { const d = doors[i]; if (Math.abs(cx - d.x) < DOOR_REACH && Math.abs(feet - d.y) < 10) return d.zone; }
      return null;
    },
    /** a trigger id the room's own zone system found (rest:censer, shop, shrine, mask, offering) @param {string} id */
    ownsTrigger: (id) => !!orbTrigger && id === orbTrigger && (phase() === 'reward' || op.reward.type === 'shop'),
    /** @param {any} z @param {{ player: any, kit: any }} ctx */
    interact(z, ctx) {
      if (!z) return false;
      if (z.kind === 'reward' || z.kind === 'trigger') return grant(ctx);
      if (z.kind === 'door') { if (sh.onRunDoor) sh.onRunDoor(z.k); return true; }
      return false;
    },
    /** the choice cards closed: an index or 'closed' @param {number | 'closed'} r */
    onPick(r) {
      const pk = picking; picking = null;
      if (!pk) return;
      const ctx = ctxRef ?? {};
      if (r === 'closed') { if (pk.kind !== 'shop') events.emit('ui:toast', 'The light waits.'); return; }
      const card = pk.offer.cards[r];
      if (!card) return;
      if (pk.kind === 'boon') { if (pk.elite) payElite(); SYS.applyBoon(run, card, ctx); events.emit('pickup', 'boon', r); events.emit('sfx', 'boon_pick'); finish(`${card.name}. It stays until this life ends.`); }
      else if (pk.kind === 'mask') { SYS.applyMask(run, { id: card.id }, ctx); events.emit('pickup', 'mask', 1); finish(`You carry the ${card.name} mask.`); }
      else if (pk.kind === 'rest') {
        run.restDay = run.day;
        if (card.id === 'rest:heal') { const n = SYS.heal(run, ctx, { pct: REWARD_NUMBERS.restPct }); events.emit('player:heal', n); finish(`You sleep. ${n} health.`); }
        else { SYS.applyBoon(run, card, ctx); finish(`${card.name.replace(/^Tend: /, '')} burns brighter.`); }
      } else if (pk.kind === 'shop') {
        const it = shopItems.find((x) => x.id === card.id);
        if (!it) return;
        if (SYS.buy(run, it, ctx)) { run.today.shop.push(it.id); events.emit('sfx', 'shop_buy'); events.emit('ui:toast', `${it.name}. ${it.price} Joss.`); persist(); }
        else { events.emit('sfx', 'shop_denied'); events.emit('ui:toast', 'Not enough Joss.'); }
      }
    },
    /** may the body leave through side door d? @param {any} d */
    sideExit(d) {
      if (!run || phase() !== 'open' || !isExit(d)) return false;
      return doors.length === 1;                                     // a fork is chosen at its doorways
    },
    /** @param {any} r @param {number} tick */
    draw(r, tick) {
      if (!run) return;
      const open = phase() === 'open';
      const k = open ? 0.55 + 0.45 * Math.min(1, openT / LATTICE_F) : 0.45;   // the doorway brightens as the lattice lifts
      const ls = open ? Math.min(LATTICE_STEPS, Math.floor((openT / LATTICE_F) * (LATTICE_STEPS + 1))) : 0;
      for (let i = 0; i < doors.length; i++) {
        const d = doors[i];
        r.sprite(d.regs[(tick >> 4) & 1], d.x - DOOR.ax, d.y - DOOR.ay, LAYER.ACTORS, 40);
        if (ls < LATTICE_STEPS) r.sprite(latticeRegs[ls], d.x - DOOR.ax, d.y - DOOR.ay, LAYER.ACTORS, 41);
        d.light.intensity = d.base * k;
        r.addLight(d.light);
      }
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const s = !b.entry && open && doors.length <= 1 ? Math.min(6, Math.floor((barsT / BARS_F) * 7)) : 0;
        if (s < 6) r.sprite(b.regs[s], b.x, b.y, LAYER.ACTORS, 42);
      }
      if (orb && orbRegs.length && (phase() === 'reward' || op.reward.type === 'shop')) {
        const f = (tick >> 3) & 3, bob = (tick >> 4) % 4 === 1 ? -1 : 0;
        r.sprite(orbRegs[f], orb.x - ORB.ax, orb.y - ORB.ay - 6 + bob, LAYER.ACTORS, 60);
        const li = lights[2] ??= { x: 0, y: 0, z: 20, radius: 90, color: 0, intensity: 0.9, flicker: 0.06 };
        li.x = orb.x; li.y = orb.y - 34; li.color = orbLight;
        r.addLight(li);
      }
    },
    info() {
      return run ? {
        phase: phase(), reward: op.reward.type, light: op.light, calm, rewarded: run.today.rewarded, picking: picking?.kind ?? null,
        orb: orb ? [orb.x, orb.y] : orbTrigger, doors: doors.map((d) => ({ k: d.k, x: d.x, y: d.y, light: d.op.light, reward: d.op.reward.type, room: d.op.room })),
        bars: bars.map((b) => ({ side: b.d.side, entry: b.entry })), opened: Math.min(1, openT / LATTICE_F),
      } : null;
    },
    get active() { return !!run; },
    exit() { room = null; run = null; picking = null; doors = []; orb = null; bars = []; },
  };
  /** @param {any} d @param {number} f */
  function doorRegion(d, f) { return art(`door.${set}.${d.look}.${d.ramp}.${d.desc.icon}.${f}`, () => paintDoor(set, d.look, d.ramp, d.desc.icon, f)); }
  return rr;
}
