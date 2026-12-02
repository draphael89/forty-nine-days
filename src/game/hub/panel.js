// The station panel: one screen-space panel per station, drawn with the UI kit (S9a frames), driven by menu
// commands. Owner: HUB STATIONS (R5). Browser-side (draws through the ui kit); the logic is stations.js.
//
//   const panel = createStationPanel(ui, { onChange(meta, hub), events });
//   panel.open('wen', meta, hub)          // 'wen' | 'kaal' | 'tsel' | 'bo' | 'yid' | 'rim'
//   panel.command(c)                      // 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' -> true while open
//   panel.draw(tick)                      // HUD space, after the HUD
//   panel.open / panel.isOpen / panel.info()
// The same surface as the boon choice (sh.choice: open, update, command, draw, info), so play.js can host it the
// same way: while it is open the room's sim does not step (contract request R5 HUB -> SHELL / PLAY SCENE).
// Every change calls onChange(meta, hub): the host writes the hub state (state.js writeHub) and persists the save.

import * as ST from './stations.js';
import { LAMPS, LINKS, VOWS, KEEPSAKES, WEAPONS, MASKS, GIFTABLE, VOW_RULES } from './data.js';
import { memoryOf } from './memories.js';
import { linkCut, vowWeight, relationship } from './state.js';

const TITLES = Object.freeze({ wen: 'Wen the Lampwright', kaal: 'Kaal the Smith', tsel: 'Tsel the Ferryman', bo: 'Bo, the Counting Child', yid: 'Yid, the Mirror', rim: 'The Rim Walk' });
const TABS = Object.freeze({
  wen: ['Lamps', 'Gift'], kaal: ['Weapons', 'Aspects', 'Masks', 'Gift'], tsel: ['Vows', 'Gift'], bo: ['Keepsakes', 'Gift'],
  yid: ['Ledger', 'Codex', 'Memories'], rim: ['Links'],
});
const X = 96, Y = 34, W = 448, H = 292, ROW = 15, VISIBLE = 12;

/** @param {any} ui the UI kit @param {{ onChange?: (meta: any, hub: any) => void, events?: any }} [o] */
export function createStationPanel(ui, o = {}) {
  const U = ui.UIC;
  let npc = '', meta = null, hub = null, tab = 0, sel = 0, scroll = 0, toast = '', toastT = 0, mem = -1;
  const say = (r) => { toast = r.msg; toastT = 150; if (o.events) o.events.emit('sfx', r.sfx); if (r.ok && o.onChange) o.onChange(meta, hub); return r; };

  /** the rows of the current tab: { label, right, text, act(dir) } */
  function rows() {
    const t = TABS[npc][tab];
    if (t === 'Gift') {
      return GIFTABLE.includes(npc) ? [{ label: 'Give 1 Incense', right: `${relationship(meta, npc)} / 10`, text: `You carry ${meta.incense} Incense. One gift a visit; a Bead at 5 and at 10. Each gift puts the next keepsake on Bo's shelf.`, act: (d) => (d === 0 ? say(ST.gift(meta, hub, npc)) : null), dim: !ST.canGift(meta, hub, npc) }] : [];
    }
    if (t === 'Lamps') return [...ST.lampRows(meta, hub).map((r) => ({ label: r.name, right: `${'o'.repeat(r.rank)}${'.'.repeat(r.ranks - r.rank)}  ${r.cost ?? '-'}`, text: `${r.text} per rank. Confirm lights the next rank; Left lets the top rank down (Merit back in full).`, act: (d) => (d === 0 ? say(ST.buyLamp(meta, hub, r.id)) : d < 0 ? say(ST.refundLamp(meta, hub, r.id)) : null), dim: !r.can })),
      { label: 'Let every lamp down', right: '', text: 'The first seven stay lit. Every rank comes back as Merit.', act: (d) => (d === 0 ? say(ST.refundAllLamps(meta, hub)) : null) }];
    if (t === 'Weapons') return ST.weaponRows(meta, hub).map((r) => ({ label: `${r.chosen ? '> ' : ''}${r.name}`, right: r.owned ? (r.chosen ? 'carried' : 'on the rack') : `${r.cost.beads} Bead ${r.cost.merit} M`, text: r.owned ? 'Confirm: carry it on the next descent.' : 'Confirm: Kaal takes it down for you.', act: (d) => (d === 0 ? say(r.owned ? ST.chooseWeapon(meta, hub, r.id, -1) : ST.unlockWeapon(meta, hub, r.id)) : null), dim: !r.owned && !r.can }));
    if (t === 'Aspects') {
      const out = [];
      for (const r of ST.weaponRows(meta, hub)) if (r.owned) r.aspectNames.forEach((a, i) => out.push({ label: `${hub.loadout.weapon === r.id && hub.loadout.aspect === i ? '> ' : ''}${r.name} ${a.split(' (')[0]}`, right: i < r.aspects ? 'forged' : i === r.aspects ? `${[60, 120, 180][i]} M` : '', text: a, act: (d) => (d === 0 ? say(i < r.aspects ? ST.chooseWeapon(meta, hub, r.id, i) : ST.forgeAspect(meta, hub, r.id)) : null), dim: i > r.aspects || !linkCut(hub, 1) }));
      return out;
    }
    if (t === 'Masks') return ST.maskRows(meta, hub).map((r) => ({ label: `${r.chosen ? '> ' : ''}${r.name}`, right: r.open ? '' : 'sealed', text: r.open ? 'Kaal fits it to your hood for the first mask of the run.' : `Not yet: ${r.unlock}.`, act: (d) => (d === 0 ? say(ST.fitMask(meta, hub, r.id)) : null), dim: !r.open }));
    if (t === 'Vows') {
      if (!ST.vowsOpen(meta)) return [{ label: 'He will not take your wager yet.', right: '', text: 'Cross once, the whole way. Then Tsel will bet on you.', act: () => null, dim: true }];
      return ST.vowRows(meta, hub).map((r) => ({ label: r.name, right: `${'o'.repeat(r.rank)}${'.'.repeat(r.ranks - r.rank)}  +${r.per}`, text: `${r.text}. Left / Right change the rank. Weight ${vowWeight(hub)} of ${VOW_RULES.max_weight}.`, act: (d) => (d !== 0 ? say(ST.setVow(meta, hub, r.id, r.rank + d)) : null) }));
    }
    if (t === 'Keepsakes') return ST.keepsakeRows(meta, hub).map((r) => ({ label: r.open ? `${r.chosen ? '> ' : ''}${r.name}` : '(high shelf)', right: r.chosen ? 'carried' : '', text: r.open ? r.text : 'A gift to anyone at the Ford puts the next one within reach.', act: (d) => (d === 0 ? say(ST.takeKeepsake(meta, hub, r.id)) : null), dim: !r.open }));
    if (t === 'Ledger') return hub.ledger.length ? [...hub.ledger].reverse().map((r) => ({ label: `Run ${r.run}: day ${r.day}`, right: r.clear ? 'crossed' : r.realm, text: r.clear ? 'You crossed the whole way. Again.' : `Taken by ${r.by}.`, act: () => null })) : [{ label: 'The ledger is empty.', right: '', text: 'It fills itself.', act: () => null, dim: true }];
    if (t === 'Codex') return hub.codex.length ? hub.codex.map((c) => ({ label: c, right: '', text: 'Something that took you. The Mirror keeps its name.', act: () => null })) : [{ label: 'Nothing has taken you yet.', right: '', text: '', act: () => null, dim: true }];
    if (t === 'Memories') return LINKS.map((l, i) => ({ label: linkCut(hub, i) ? memoryOf(i).title : '(still bound)', right: `${i + 1}`, text: linkCut(hub, i) ? 'Confirm to look.' : `Cut ${l.name} at the Rim Walk.`, act: (d) => { if (d === 0 && linkCut(hub, i)) { mem = i; if (o.events) o.events.emit('sfx', 'mirror_hum'); } return null; }, dim: !linkCut(hub, i) }));
    if (t === 'Links') return ST.linkRows(meta, hub).map((r) => ({ label: `${r.i + 1}. ${r.name}`, right: r.cut ? 'cut' : `${r.cost.beads} Bead ${r.cost.merit} M`, text: `${r.image}: ${r.text}`, act: (d) => { if (d !== 0) return null; const res = say(ST.cutLink(meta, hub, r.i)); if (res.ok) mem = r.i; return res; }, dim: r.cut || !r.can }));
    return [];
  }

  const panel = {
    get open() { return npc !== ''; },
    isOpen: () => npc !== '',
    /** @param {string} who @param {any} m save meta @param {any} h hub state */
    open(who, m, h) { if (!TABS[who]) return false; npc = who; meta = m; hub = h; tab = 0; sel = 0; scroll = 0; mem = -1; toast = ''; toastT = 0; if (o.events) o.events.emit('sfx', 'ui_open'); return true; },
    close() { npc = ''; mem = -1; if (o.events) o.events.emit('sfx', 'ui_close'); },
    update() { if (toastT > 0) toastT--; },
    /** @param {'up'|'down'|'left'|'right'|'confirm'|'back'|'tab'} c @returns {boolean} still open */
    command(c) {
      if (!npc) return false;
      if (mem >= 0) { if (c === 'confirm' || c === 'back') mem = -1; return true; }
      const R = rows(), tabs = TABS[npc];
      if (c === 'back') { panel.close(); return false; }
      if (c === 'tab') { tab = (tab + 1) % tabs.length; sel = 0; scroll = 0; if (o.events) o.events.emit('sfx', 'ui_tab'); return true; }
      if (c === 'up') sel = (sel + R.length - 1) % Math.max(1, R.length);
      else if (c === 'down') sel = (sel + 1) % Math.max(1, R.length);
      else if ((c === 'left' || c === 'right') && (TABS[npc][tab] === 'Vows' || TABS[npc][tab] === 'Lamps') && R[sel]) R[sel].act(c === 'left' ? -1 : 1);
      else if (c === 'left' || c === 'right') { tab = (tab + (c === 'left' ? tabs.length - 1 : 1)) % tabs.length; sel = 0; scroll = 0; }
      else if (c === 'confirm' && R[sel]) R[sel].act(0);
      if (c === 'up' || c === 'down') { if (o.events) o.events.emit('sfx', 'ui_move'); }
      if (sel < scroll) scroll = sel; if (sel >= scroll + VISIBLE) scroll = sel - VISIBLE + 1;
      return true;
    },
    /** @param {number} tick */
    draw(tick) {
      if (!npc) return;
      ui.veil(8);
      ui.panel(X, Y, W, H, 'ink');
      // title plate + currencies
      ui.text(TITLES[npc], X + 14, Y + 10, { color: U.gold2 });
      ui.text(`Merit ${meta.merit}   Beads ${meta.beads}   Incense ${meta.incense}`, X + W - 14, Y + 10, { color: U.text, align: 'right', font: 'small' });
      if (npc === 'bo') ui.text(`${meta.deaths} beads moved along the string`, X + 14, Y + 24, { color: U.dim, font: 'small' });
      if (npc === 'tsel' && ST.vowsOpen(meta)) ui.text(`Weight ${vowWeight(hub)} / ${VOW_RULES.max_weight}`, X + 14, Y + 24, { color: U.dim, font: 'small' });
      // tabs
      const tabs = TABS[npc]; let tx = X + 14;
      for (let i = 0; i < tabs.length; i++) { const w = ui.measure(tabs[i]).w + 12; ui.frame(tx - 4, Y + 34, w, 15, i === tab ? U.dim : U.ink3, i === tab ? U.ink2 : U.ink1); ui.text(tabs[i], tx + 2, Y + 38, { color: i === tab ? U.bright : U.dim }); tx += w + 4; }
      ui.rule(X + 12, Y + 54, W - 24);
      // rows
      const R = rows();
      if (sel >= R.length) sel = Math.max(0, R.length - 1);
      for (let k = 0; k < VISIBLE && scroll + k < R.length; k++) {
        const i = scroll + k, r = R[i], y = Y + 62 + k * ROW;
        const col = r.dim ? U.grey : i === sel ? U.bright : U.text;
        if (i === sel) { ui.dither(X + 10, y - 3, W - 20, ROW - 1, 6); ui.icon('cursor_heart', X + 12 - ((tick % 60) < 8 ? 1 : 0), y); }
        ui.text(r.label, X + 28, y, { color: col });
        if (r.right) ui.text(r.right, X + W - 16, y, { color: r.dim ? U.grey : U.gold, align: 'right' });
      }
      // the selected row's text
      ui.rule(X + 12, Y + H - 56, W - 24);
      if (R[sel]?.text) ui.text(R[sel].text, X + 16, Y + H - 48, { color: U.dim, maxW: W - 32 });
      if (toastT > 0 && toast) ui.toast(toast, Y + H + 6);
      // a memory, read in the Mirror
      if (mem >= 0) {
        const m = memoryOf(mem);
        ui.panel(X + 24, Y + 40, W - 48, H - 60, 'bright');
        ui.text(m.title, X + W / 2, Y + 54, { color: U.gold2, align: 'center' });
        ui.text(m.lines.join('\n'), X + 40, Y + 76, { color: U.text, maxW: W - 80 });
      }
      ui.text('Up/Down choose   Confirm   Left/Right tab or rank   Back', X + W / 2, Y + H - 12, { color: U.ink3, font: 'small', align: 'center' });
    },
    info: () => ({ open: npc !== '', npc, tab: npc ? TABS[npc][tab] : null, sel, rows: npc ? rows().length : 0, memory: mem, toast: toastT > 0 ? toast : null }),
  };
  return panel;
}

void LAMPS; void VOWS; void KEEPSAKES; void WEAPONS; void MASKS;
