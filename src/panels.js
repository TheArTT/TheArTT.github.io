// HTML for the in-game panels: loadout picker (FFA/TDM/CTF) and buy menu (plant mode).
import { WEAPONS, PRIMARIES, SECONDARIES, reloadDuration } from './config.js';
import { ICONS } from './hud.js';
import { KILL_POINTS, POINTS_PER_KILL } from './point-shop.js';

const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ARMOUR = '<svg viewBox="0 0 32 32"><path d="M16 2l12 5v8c0 8-5 13-12 15C9 28 4 23 4 15V7z"/></svg>';
const KIT = '<svg viewBox="0 0 32 32"><path d="M4 9h24v17H4zM11 5h10v4h-3V7h-4v2h-3zM14 12h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/></svg>';
export const ITEM_ICONS = { armour: ARMOUR, kit: KIT, nade: ICONS.grenade };

export const LOADOUT_KEYS = [...PRIMARIES, ...SECONDARIES];

export function weaponStats(id) {
  const w = WEAPONS[id];
  const damage = w.pellets ? `${w.damage}×${w.pellets}` : w.damage;
  return `${damage} DMG · ${+reloadDuration(w).toFixed(2)}s`;
}

let closeKey = 'B';
export function setPanelKey(k) { closeKey = k; }
export function loadoutHtml(lo, pending, immediate) {
  const cur = pending || lo;
  const item = (w, i) => {
    const slot = PRIMARIES.includes(w) ? 'primary' : 'secondary';
    return `<div class="gp-item${cur[slot] === w ? ' gp-on' : ''}" data-i="${i}">${ICONS[w]}<b>${esc(WEAPONS[w].name)}</b><span>${weaponStats(w)}</span></div>`;
  };
  return `<div class="gp-head"><h3>LOADOUT</h3><span class="mono">${pending && !immediate ? 'APPLIES ON NEXT SPAWN' : 'CLICK TO EQUIP'}</span></div>
    <div class="gp-sec">PRIMARY</div><div class="gp-grid">${PRIMARIES.map((w, i) => item(w, i)).join('')}</div>
    <div class="gp-sec">SIDEARM</div><div class="gp-grid">${SECONDARIES.map((w, i) => item(w, i + PRIMARIES.length)).join('')}</div>
    <div class="gp-foot"><span>Click outside or press <kbd>${esc(closeKey)}</kbd> to close</span><button type="button" class="gp-close">DONE</button></div>`;
}

// items: [{ id, name, icon, price, owned, off, sub }]
export function buyHtml({ money, items, timeLeft, role }) {
  const card = (it, i) => `<div class="gp-item${it.owned ? ' gp-owned' : ''}${it.off ? ' gp-off' : ''}" data-i="${i}">${it.icon}<b>${esc(it.name)}</b><span>${it.price ? '$' + it.price : 'FREE'}${it.sub ? ' · ' + esc(it.sub) : ''}</span></div>`;
  return `<div class="gp-head"><h3>BUY · ${esc(role)}</h3><span class="mono">BUY TIME ${Math.max(0, Math.ceil(timeLeft))}s</span><span class="money">$${esc(money)}</span></div>
    <div class="gp-grid">${items.map(card).join('')}</div>
    <div class="gp-foot"><span>Click to buy · one primary at a time</span><button type="button" class="gp-close">DONE</button></div>`;
}

export function pointsShopHtml(points, items, closeKey) {
  const cards = items.map((item, index) => {
    const status = item.full ? ' · Full HP' : item.ready ? ' · Ready' : item.available ? ` · Press ${index + 1} to buy` : '';
    return `<button type="button" class="gp-item${item.available ? '' : ' gp-off'}" data-i="${index}"${item.available ? '' : ' disabled'}>
      <b>${esc(item.name)}</b><span>${item.cost} points${item.detail ? ` · ${esc(item.detail)}` : ''}${status}</span><small>${esc(item.description)}</small>
    </button>`;
  }).join('');
  return `<div class="gp-head"><h3>POINTS SHOP</h3><span class="mono">${points} PT</span></div>
    <div class="gp-grid gp-points-grid">${cards}</div>
    <div class="gp-foot"><span>Points per kill · Standard ${POINTS_PER_KILL} · Knife ${KILL_POINTS.knife} · Headshot ${KILL_POINTS.headshot} · Explosive ${KILL_POINTS.explosive}</span><button type="button" class="gp-close" aria-label="Close points shop">${closeKey === '—' ? 'DONE' : `DONE · ${esc(closeKey)}`}</button></div>`;
}
