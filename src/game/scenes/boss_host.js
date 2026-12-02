// The play scene's boss host (INTEGRATOR R5). Four realm bosses were built by three builders on three different
// seams; this adapter gives play.js ONE surface for whichever boss the room holds:
//
//   mother_of_hunger  (preta, day 16)  the arena's room runtime owns her: rt.combat (update / submit / afterResolve /
//                                      alive / beforePlayerHurt) and rt.bossBar(); her view is drawn by rt.draw
//   divided_coil      (naraka, day 32) a boss inside the naraka enemy system (enemies.boss(), enemies.bossBar());
//                                      it updates, submits, draws and counts in alive() through the enemy calls
//   moha              (deva, day 48)   createMohaFight + createMohaView, hosted here; room.boss = the fight
//   the_knot          (wheel, day 49)  createKnot + createKnotView, hosted here; endings on 'x:knot-ending'
//
//   const host = createBossHost({ renderer, events, kit, ui });
//   host.enter({ room, enemies, rt, seed, tick, links, pull, onDrowsy })    room enter (Moha BEFORE the room runtime is
//                                                                           built: call enter twice, see play.js)
//   per tick (play.js order): kit.update -> enemies.update -> host.update -> kit.submit -> enemies.submit -> host.submit
//                             -> kit.resolve -> enemies.afterResolve -> host.afterResolve
//   host.alive()   bosses this host holds that are not done (the doors and 'room:clear' wait for 0)
//   host.beforePlayerHurt(hit, p) -> { damage, by } | undefined
//   host.lights(r, tick) / host.draw(r, alpha, tick, player, steady) / host.hud(ui, t) / host.frozen() / host.exit()
//   host.hurt(n) / host.skip(phase)   the harness's boss-hurt / boss-phase cheats (the real damage path)
//
// DOM-free apart from the renderer and the ui kit handed in. Deterministic: every boss draws on its own seeded stream.

import { createMohaFight } from '../bosses/moha/fight.js';
import { createMohaView } from '../bosses/moha/view.js';
import '../bosses/moha/dreams.js';                 // registers the dream copies' art (Moha's Dreams spawn realm I copies)
import { createKnot, MODE as KNOT_MODE } from '../bosses/knot/knot.js';
import { createKnotView } from '../bosses/knot/view.js';

/** who the death screen names per boss */
const KILLER = Object.freeze({ mother_of_hunger: 'the Mother of Hunger', divided_coil: 'the Divided Coil', moha: 'Moha, the Sleeping Sovereign', the_knot: 'the Knot' });
/** the realm animal a boss frees on its first defeat (WORLD_BIBLE §7: the Wheel's three poisons) */
export const BOSS_ANIMAL = Object.freeze({ mother_of_hunger: 'rooster', divided_coil: 'snake', moha: 'pig' });
const BAR = Object.freeze({ x: 160, y: 336, w: 320, h: 14 });
const MARK_COLOR = 0xc9c3d4;
const NAME_O = Object.freeze({ align: 'center', font: 'small' });

/**
 * @param {{ renderer: any, events: any, kit: any, ui?: any }} o
 */
export function createBossHost(o) {
  const { renderer, events, kit } = o;
  /** @type {'mother_of_hunger'|'divided_coil'|'moha'|'the_knot'|null} */ let kind = null;
  /** @type {any} */ let moha = null, mohaView = null, knot = null, knotView = null, enemies = null, rt = null;
  /** the defeat is reported once ('x:boss-down' kind) */
  let downSent = false, started = false;
  /** the Knot's ending, once it is known ('ordinary' | 'true' | 'rebirth') */
  /** @type {string | null} */ let ending = null;
  const offEnding = events.on('x:knot-ending', (k) => { if (kind === 'the_knot') ending = String(k); });
  void offEnding;
  const barRow = { name: '', hp: 0, maxHp: 1, phase: 1, marks: /** @type {readonly number[]} */ ([0.66, 0.33]), visible: false };

  /** the live boss bar of whichever boss is here, normalised (null: none) */
  function bar() {
    if (kind === 'divided_coil') { const b = enemies?.bossBar?.(); if (!b) return null; barRow.name = b.name ?? 'The Divided Coil'; barRow.hp = b.hp; barRow.maxHp = b.maxHp; barRow.phase = b.phase; barRow.visible = !!b.visible; return barRow; }
    if (kind === 'mother_of_hunger') { const b = rt?.bossBar?.(); if (!b) return null; barRow.name = b.name; barRow.hp = b.hp; barRow.maxHp = b.max; barRow.phase = b.phase; barRow.visible = !!b.alive && b.mode !== 'intro'; return barRow; }
    if (kind === 'moha' && moha) { const b = moha.bar(); barRow.name = b.name; barRow.hp = b.hp; barRow.maxHp = b.maxHp; barRow.phase = b.phase; barRow.visible = !!b.show && moha.state !== 'intro'; return barRow; }
    if (kind === 'the_knot' && knot) { const b = knot.bar(); barRow.name = 'The Knot'; barRow.hp = b.hp; barRow.maxHp = b.maxHp; barRow.phase = b.phase; barRow.visible = !!b.visible && knot.mode !== KNOT_MODE.INTRO; return barRow; }
    return null;
  }

  const host = {
    get kind() { return kind; },
    get active() { return kind !== null; },
    get ending() { return ending; },
    get moha() { return moha; },
    get knot() { return knot; },
    /**
     * Which boss does this room hold? Call BEFORE the room runtime is built (Moha must exist then: its arena runtime
     * reads room.boss), then again with `rt` once the runtime exists (the Mother lives in it).
     * @param {{ room: any, enemies: any, rt?: any, seed: number, tick: number, links?: number, pull?: number, onDrowsy?: (n: number) => void }} e
     */
    enter(e) {
      enemies = e.enemies;
      if (e.rt !== undefined) { rt = e.rt; if (kind === null && rt?.combat) kind = 'mother_of_hunger'; return host; }
      host.exit();
      rt = null; ending = null; downSent = false; started = false;
      const b = e.room.def.boss ?? null;
      if (b === 'moha') {
        kind = 'moha';
        moha = createMohaFight({ events, hits: kit.hits, enemies, seed: e.seed, room: e.room, onDrowsy: e.onDrowsy });
        moha.reset(e.room.map, { seed: e.seed, tick: e.tick });
        mohaView = mohaView ?? createMohaView(renderer); mohaView.prewarm();
      } else if (b === 'the_knot') {
        kind = 'the_knot';
        knot = knot ?? createKnot({ events, hits: kit.hits });
        knot.reset(e.room.map, { seed: e.seed, tick: e.tick, links: e.links ?? 0, pull: e.pull ?? 0 });
        knotView = knotView ?? createKnotView(renderer); knotView.prewarm();
      } else if (e.room.enemies?.some((m) => m.enemy === 'divided_coil')) kind = 'divided_coil';
      else if (b === 'mother_of_hunger') kind = 'mother_of_hunger';     // confirmed when the runtime arrives
      else kind = null;
      return host;
    },
    /** @param {number} dt @param {number} tick @param {{ map: any, player: any, input?: any }} w */
    update(dt, tick, w) {
      if (kind === 'moha') moha.update(dt, tick, w);
      else if (kind === 'the_knot') knot.update(dt, tick, w);
      else if (kind === 'mother_of_hunger') rt?.combat?.update(dt, tick, { map: w.map, player: w.player, wallet: w.player });
      if (!started && kind) { started = true; events.emit('x:boss-host', 'start', kind); }
      // the Coil is counted by enemies.alive(); here it is "down" once the enemy system no longer holds a live boss
      const left = kind === 'divided_coil' ? (enemies?.boss?.() ? 1 : 0) : host.alive();
      if (kind && !downSent && kind !== 'the_knot' && left === 0 && started) {
        downSent = true; events.emit('x:boss-down', kind, BOSS_ANIMAL[kind] ?? null);
      }
    },
    /** @param {any} hits */
    submit(hits) {
      if (kind === 'moha') moha.submit(hits);
      else if (kind === 'the_knot') knot.submit(hits);
      else if (kind === 'mother_of_hunger') rt?.combat?.submit(hits);
    },
    /** @param {any} hits */
    afterResolve(hits) {
      if (kind === 'moha') moha.afterResolve(hits);
      else if (kind === 'the_knot') knot.afterResolve(hits);
      else if (kind === 'mother_of_hunger') rt?.combat?.afterResolve(hits);
    },
    /** bosses held HERE that are not over (the Coil is counted by enemies.alive()). The Knot holds the room until its
     *  ending is chosen (its own alive() drops to 0 at the release; the room must not hang a reward light then). */
    alive() {
      if (kind === 'moha') return moha.done ? 0 : 1;
      if (kind === 'the_knot') return ending ? 0 : 1;
      if (kind === 'mother_of_hunger') return rt?.combat ? rt.combat.alive() : 0;
      return 0;
    },
    /** @param {any} hit @param {any} p @returns {{ damage: number, by: string } | undefined} */
    beforePlayerHurt(hit, p) {
      let d;
      if (kind === 'moha') d = moha.beforePlayerHurt(hit, p);
      else if (kind === 'the_knot') { d = knot.beforePlayerHurt(hit, p); if (d !== undefined) return { damage: d, by: knot.killerOf(hit.attackId) ?? KILLER.the_knot }; }
      else if (kind === 'mother_of_hunger') d = rt?.combat?.beforePlayerHurt(hit, p);
      return d === undefined ? undefined : { damage: d, by: KILLER[kind] };
    },
    /** @param {any} r @param {number} tick */
    lights(r, tick) {
      if (kind === 'moha') mohaView.lights(moha);
      else if (kind === 'the_knot') knotView.lights(knot, r, tick);
    },
    /** @param {any} r @param {number} alpha @param {number} tick @param {any} player @param {boolean} steady */
    draw(r, alpha, tick, player, steady) {
      if (kind === 'moha') mohaView.draw(moha, alpha, tick, steady);
      else if (kind === 'the_knot') knotView.draw(knot, r, tick, player);
    },
    /** HUD space, after the HUD: the boss bar (one look for all four) and the Knot's own overlays */
    hud(ui, t) {
      if (kind === 'the_knot') knotView.hud(knot, ui, t, { bar: false });
      const b = bar();
      if (!b || !b.visible) return;
      ui.panel(BAR.x, BAR.y, BAR.w, BAR.h, 'ink');
      ui.bar(BAR.x + 8, BAR.y + 5, BAR.w - 16, 4, b.hp, b.maxHp, { fill: 'ui.hp_red' });
      for (const m of b.marks) renderer.hud.rect(BAR.x + 8 + Math.round((BAR.w - 16) * m), BAR.y + 4, 1, 6, MARK_COLOR);
      ui.text(b.name, 320, BAR.y - 10, NAME_O);
    },
    /** hitstop ticks: flashes count down on the loop clock (as the enemies' do) */
    frozen() {
      if (kind === 'moha' && moha.flashT > 0) moha.flashT--;
    },
    bar,
    /** the harness: damage through the boss's own damage path @param {number} n */
    hurt(n) {
      n = Math.max(0, Number(n) | 0);
      if (kind === 'moha') { moha.hurt(n); return moha.hp; }
      if (kind === 'the_knot') return knot.damage(n);
      if (kind === 'mother_of_hunger' && rt?.combat?.boss) { const B = rt.combat.boss; B.partHit(B.head, { damage: n, flags: 0, blocked: false, hitstop: 0, x: B.head.x + 20, y: B.head.y + 20, knockX: 0 }); return B.hp; }
      if (kind === 'divided_coil') { const B = enemies?.boss?.(); if (B) { B.onHit({ damage: n, flags: 0, blocked: false, hitstop: 0, x: 320, y: 200 }); return B.hp; } }
      return null;
    },
    /** the Knot only: every segment let go (finale.mjs 'endings' uses the same seam) -> the release, the clear light, the Reflection */
    release() { if (kind === 'the_knot' && knot.phase === 3) { for (let i = 0; i < 3; i++) knot.segDone[i] = 1; return true; } return false; },
    /** the Knot only: jump to phase 2 or 3 (finale.mjs uses the same seam) @param {number} ph */
    skip(ph) { if (kind === 'the_knot') { knot.skipTo(ph); return knot.phase; } return null; },
    /**
     * A boss day resumed after the win (Continue): the boss is over before the room starts. Moha stays as a done fight (the
     * arena reads room.boss for its dusk light); the Mother's runtime-owned body is set 'gone' (hidden, alive 0). Then the
     * host lets go of the boss. Call after the runtime exists.
     */
    won() {
      if (kind === 'moha' && moha) { moha.dispose?.(); Object.assign(moha, { hp: 0, phase: 3, defeated: true, done: true, state: 'done' }); moha = null; }
      if (kind === 'mother_of_hunger' && rt?.combat?.boss) rt.combat.boss.mode = 'gone';
      kind = null; rt = null;
    },
    exit() {
      if (moha) { moha.dispose?.(); moha = null; }
      kind = null; rt = null;
    },
    info() {
      if (!kind) return null;
      const b = bar();
      return { kind, alive: host.alive(), ending, bar: b ? { hp: b.hp, maxHp: b.maxHp, phase: b.phase, visible: b.visible } : null, mode: kind === 'the_knot' ? knot.mode : kind === 'moha' ? moha.state : null };
    },
  };
  return host;
}
