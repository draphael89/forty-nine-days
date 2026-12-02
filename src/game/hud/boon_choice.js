// Boon choice: three cards from one of the Five Lights (WORLD_BIBLE §9.3; reference S9a #11-29).
// A reusable, command-driven component: open(offer), command('left'|'right'|'ok'|'back'), draw(tick).
// It holds NO boon logic: the caller builds the offer and applies the pick.
//
// A card shows the Light's emblem (an abstract radiance, never a figure), the boon's name, its
// slot and its rarity; the selected card lifts, its frame brightens, and one shared strip under
// the row carries its effect text (the cards stay as calm as the kit's).
//
// Owner: SHELL (HUD). Browser module.

import { CARD, LIGHTS, LIGHT_RAMP, paintCardFrame, paintEmblem } from './hud_art.js';
import { rampAt } from '../../engine/art/palette.js';

const WHITE = 0xffffff;
const LIGHT_NAME = { sky: 'THE LIGHT OF SKY', wind: 'THE LIGHT OF WIND', fire: 'THE LIGHT OF FIRE', water: 'THE LIGHT OF WATER', earth: 'THE LIGHT OF EARTH' };
const LIGHT_STYLE = { sky: 'sky', wind: 'stone', fire: 'ember', water: 'water', earth: 'gold' };
const RARITY = { common: 'COMMON', rare: 'RARE', radiant: 'RADIANT' };
const RARITY_PIPS = { common: 1, rare: 2, radiant: 3 };

/**
 * @typedef {{ id?: string, name: string, slot: string, rarity: 'common'|'rare'|'radiant', text: string }} BoonCard
 * @typedef {{ light: string, cards: BoonCard[] }} BoonOffer
 */

/**
 * @param {ReturnType<typeof import('../../engine/render/renderer.js').createRenderer>} renderer
 * @param {ReturnType<typeof import('../../engine/ui/ui.js').createUI>} ui
 * @param {{ sfx?: (name: string) => void }} [o]
 */
export function createBoonChoice(renderer, ui, o = {}) {
  const atlas = renderer.atlas, hud = renderer.hud;
  /** @type {Record<string, { frame: any, sel: any, emblem: any, c0: number, c1: number, c2: number }>} */
  const art = {};
  for (const l of LIGHTS) {
    art[l] = {
      frame: atlas.add(`hud.card.${l}`, paintCardFrame(l, false), 'static'), sel: atlas.add(`hud.card.${l}.sel`, paintCardFrame(l, true), 'static'),
      emblem: atlas.add(`hud.emblem.${l}`, paintEmblem(l), 'static'),
      c0: rampAt(LIGHT_RAMP[l], 0), c1: rampAt(LIGHT_RAMP[l], 1), c2: rampAt(LIGHT_RAMP[l], 2),
    };
  }
  const sfx = o.sfx ?? (() => {});
  /** @type {{ light: string, cards: { name: string, slot: string, rarity: string, pips: number, text: string }[] } | null} */
  let offer = null;
  const c = {
    open: false, sel: 0, t: 0,
    /** @param {BoonOffer} off */
    show(off) {
      const light = art[off.light] ? off.light : 'wind';
      offer = {
        light,
        cards: off.cards.slice(0, 3).map((b) => ({
          name: ui.wrap(b.name, 'body', CARD.w - 14), slot: String(b.slot ?? '').toUpperCase(), rarity: RARITY[b.rarity] ?? 'COMMON', pips: RARITY_PIPS[b.rarity] ?? 1,
          text: ui.wrap(b.text, 'body', 3 * CARD.w + 2 * 14 - 24),
        })),
      };
      c.open = true; c.sel = Math.min(1, offer.cards.length - 1); c.t = 0;
    },
    hide() { c.open = false; },
    /** @param {string} cmd @returns {number | 'closed' | null} the picked index, 'closed', or null */
    command(cmd) {
      if (!c.open || !offer) return null;
      const n = offer.cards.length;
      if (cmd === 'left') { c.sel = (c.sel + n - 1) % n; sfx('ui_move'); }
      else if (cmd === 'right') { c.sel = (c.sel + 1) % n; sfx('ui_move'); }
      else if (cmd === 'ok') { sfx('ui_select'); c.open = false; return c.sel; }
      else if (cmd === 'back') { sfx('ui_back'); c.open = false; return 'closed'; }
      return null;
    },
    update() { if (c.open) c.t++; },
    /** @param {number} tick */
    draw(tick) {
      if (!c.open || !offer) return;
      const U = ui.UIC, A = art[offer.light], n = offer.cards.length, gap = 14;
      const total = n * CARD.w + (n - 1) * gap, x0 = 320 - (total >> 1), y0 = 92;
      ui.veil(12);
      ui.print(LIGHT_NAME[offer.light], 320, 52, 'display', 0, -1, -1, 1, -1, LIGHT_STYLE[offer.light]);
      ui.print('Choose one. It stays until this life ends.', 320, 70, 'body', U.dim, U.ink0, -1, 1, -1, 'stone');
      for (let i = 0; i < n; i++) {
        const k = offer.cards[i], on = i === c.sel;
        // the cards rise in one after another, the chosen one sits 4 px proud
        const rise = Math.max(0, 10 - (c.t - i * 4)) * 2;
        const x = x0 + i * (CARD.w + gap), y = y0 + rise - (on ? 4 : 0);
        hud.rect(x + 3, y + 4 + (on ? 4 : 0), CARD.w - 2, CARD.h - 2, U.ink0);                 // cast shadow
        hud.sprite(on ? A.sel : A.frame, x, y, false, WHITE);
        const bob = on && (tick % 60) < 30 ? 1 : 0;
        hud.sprite(A.emblem, x + ((CARD.w - A.emblem.w) >> 1), y + 16 - bob, false, WHITE);
        ui.print(k.name, x + (CARD.w >> 1), y + 68, 'body', on ? A.c2 : A.c1, U.ink0, -1, 1, -1, 'stone');
        ui.print(k.slot, x + (CARD.w >> 1), y + CARD.h - 34, 'small', U.dim, U.ink0, -1, 1, -1, 'stone');
        ui.print(k.rarity, x + (CARD.w >> 1), y + CARD.h - 24, 'small', on ? A.c2 : A.c1, U.ink0, -1, 1, -1, 'stone');
        for (let p = 0; p < 3; p++) hud.rect(x + (CARD.w >> 1) - 8 + p * 6, y + CARD.h - 15, 4, 2, p < k.pips ? (on ? A.c2 : A.c1) : U.ink3);
      }
      // the chosen card's effect, in one shared strip
      const sy = y0 + CARD.h + 14, k = offer.cards[c.sel];
      ui.frame(x0, sy, total, 44, on2(A, true), U.ink1);
      ui.print(k.text, x0 + 12, sy + 10, 'body', U.text, U.ink0, -1, 0, -1, 'stone');
    },
    info: () => ({ open: c.open, sel: c.sel, light: offer?.light ?? null, cards: offer ? offer.cards.map((k) => k.name) : [] }),
  };
  return c;
}
const on2 = (A, bright) => (bright ? A.c1 : A.c0);
