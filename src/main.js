import * as THREE from 'three';
import { Game } from './game.js';
import { initAudio, setVolume } from './audio.js';
import { LocalNet, RtcNet, ServerNet, normalizeServerAddress, waitForRoom } from './net.js';
import { WEAPONS, PRIMARIES, SECONDARIES, DEFAULT_LOADOUT } from './config.js';
import { ICONS } from './hud.js';
import { ACTIONS, RISKY, loadBinds, buildMap, keyName } from './keybinds.js';
import { setPanelKey, weaponStats } from './panels.js';
import { DIFFICULTIES } from './bots.js';
import { MenuPreview } from './preview.js';
import { loadCharacterModels } from './character-models.js';
import { chooseCharacter } from './character-picker.js';
import { getCharacter } from './characters.js';
import { MAP_LIST, PLANT_MAPS } from './maps/index.js';
import { MODES, RULE_OPTIONS, defaultRules, resolveRules, fmtTime, fmtLimit, timeOptions } from './modes.js';
import { stepMovement, makeMoveState, emptyInput } from './movement.js';

const $ = (id) => document.getElementById(id);
const escHtml = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('hoptown.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hoptown.' + k, JSON.stringify(v)); } catch { } },
};

// Only the loopback test server compiles in automation support.
if (!import.meta.hoptownTest) {
  const blockSyntheticInput = event => {
    if (!event.isTrusted) event.stopImmediatePropagation();
  };
  for (const type of ['keydown', 'keyup', 'mousedown', 'mouseup', 'mousemove', 'wheel', 'click']) {
    window.addEventListener(type, blockSyntheticInput, true);
  }
}

const params = new URLSearchParams(location.search);
const settings = {
  sens: store.get('sens', 1), fov: store.get('fov', 80), volume: store.get('volume', 0.6),
  quality: store.get('quality', 'medium'), invert: store.get('invert', false), showFps: store.get('showFps', false),
};

let game = null;
let renderer;
function createGameRenderer() {
  const view = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: import.meta.hoptownTest && params.has('test') });
  view.outputColorSpace = THREE.SRGBColorSpace;
  view.toneMapping = THREE.ACESFilmicToneMapping;
  view.toneMappingExposure = 1.05;
  return view;
}
function applyQuality() {
  if (!renderer) return;
  const dpr = window.devicePixelRatio || 1;
  const q = settings.quality;
  renderer.setPixelRatio(q === 'low' ? Math.min(dpr, 1) * 0.75 : q === 'high' ? Math.min(dpr, 1.5) : Math.min(dpr, 1));
  renderer.shadowMap.enabled = q !== 'low';
  renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (game) {
    game.map.visual?.setQuality(q);
    game.sun.castShadow = q !== 'low';
    const sm = q === 'high' ? 2048 : 1024;
    if (game.sun.shadow.mapSize.x !== sm) { game.sun.shadow.mapSize.set(sm, sm); if (game.sun.shadow.map) { game.sun.shadow.map.dispose(); game.sun.shadow.map = null; } }
    game.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
    game.onResize();
  }
}
let last = performance.now();

// ---------------------------------------------------------------- menu
function randName() { return ['Hopper', 'Strafe', 'Glide', 'Swift', 'Flick', 'Dash', 'Zip', 'Vault'][Math.floor(Math.random() * 8)] + Math.floor(Math.random() * 90 + 10); }
$('name').value = store.get('name', randName());
$('bots').value = store.get('bots', 5); $('bots-val').textContent = $('bots').value;
$('bots').oninput = () => { $('bots-val').textContent = $('bots').value; };
let diffIdx = DIFFICULTIES.indexOf(store.get('difficulty', 'medium'));
if (diffIdx < 0) diffIdx = 1;
function paintSeg() {
  for (const seg of [$('diff-seg'), $('pause-seg')]) seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.d === diffIdx));
}
for (const seg of [$('diff-seg'), $('pause-seg')]) seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  diffIdx = +b.dataset.d; store.set('difficulty', DIFFICULTIES[diffIdx]); paintSeg();
  if (game && game.isHost) game.setDifficulty(DIFFICULTIES[diffIdx]);
});
paintSeg();
let rebinding = null;   // { id, slot } while waiting for a key
function selectTab(tab) {
  if (rebinding) { rebinding = null; paintBinds(); }
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
  document.querySelectorAll('.tab-body').forEach(x => x.classList.toggle('on', x.id === 'tab-' + tab));
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => showScreen(t.dataset.tab === 'settings' ? 'options' : 'controls')));
// ---- map + mode selection
let selMap = store.get('map', 'maple'); if (!MAP_LIST.find(m => m.id === selMap)) selMap = 'maple';
let selMode = store.get('mode', 'ffa'); if (!MODES[selMode]) selMode = 'ffa';
const mapOk = (map, mode) => mode !== 'plant' || PLANT_MAPS.includes(map);
if (!mapOk(selMap, selMode)) selMap = PLANT_MAPS[0];
$('map-sel').innerHTML = MAP_LIST.map(m => `<button type="button" class="mapbtn" data-map="${m.id}"><img src="assets/maps/${m.id}.webp" alt="" loading="lazy"><b>${m.name.toLowerCase()}</b><small>${m.size}</small></button>`).join('');
$('pause-map-seg').innerHTML = MAP_LIST.map(m => `<button type="button" data-map="${m.id}">${m.name}</button>`).join('');
let simpleJump = store.get('simpleJump', false) === true;
let blinkEnabled = store.get('blinkEnabled', true) !== false;
let pMap = selMap, pMode = selMode;
// ---- match rules (time / score / respawn), remembered per mode
const savedRules = store.get('rules', {});
const rulesFor = (mode) => resolveRules(mode, savedRules[mode]);
let pRules = rulesFor(selMode);
const RULE_ROWS = [
  { k: 'time', label: (m) => m === 'plant' ? 'ROUND TIME' : 'TIME LIMIT', list: (mode) => timeOptions(mode), fmt: (v) => fmtTime(v) },
  { k: 'limit', label: (m) => m === 'plant' ? 'ROUNDS TO WIN' : 'SCORE LIMIT', list: (mode) => RULE_OPTIONS.limit[mode], fmt: (v, mode) => fmtLimit(mode, v) },
  { k: 'respawn', label: () => 'RESPAWN', list: () => RULE_OPTIONS.respawn, fmt: (v) => `${v} SEC`, skip: (m) => m === 'plant' },
];
function paintRules(el, mode, rules) {
  const def = defaultRules(mode);
  el.style.gridTemplateColumns = mode === 'plant' ? 'repeat(2, 1fr)' : '';
  el.innerHTML = RULE_ROWS.filter(r => !(r.skip && r.skip(mode))).map(r => {
    const list = r.list(mode), i = list.indexOf(rules[r.k]);
    const label = r.label(mode);
    return `<div class="step${rules[r.k] !== def[r.k] ? ' custom' : ''}"><small>${label}</small><button type="button" aria-label="Decrease ${label.toLowerCase()}" data-k="${r.k}" data-d="-1"${i <= 0 ? ' disabled' : ''}>−</button><b>${escHtml(r.fmt(rules[r.k], mode))}</b><button type="button" aria-label="Increase ${label.toLowerCase()}" data-k="${r.k}" data-d="1"${i >= list.length - 1 ? ' disabled' : ''}>+</button></div>`;
  }).join('');
}
function stepRule(rules, mode, k, d) {
  const list = RULE_ROWS.find(r => r.k === k).list(mode);
  const i = Math.max(0, Math.min(list.length - 1, list.indexOf(rules[k]) + d));
  rules[k] = list[i];
}
$('rules').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const r = rulesFor(selMode); stepRule(r, selMode, b.dataset.k, +b.dataset.d);
  savedRules[selMode] = r; store.set('rules', savedRules);
  const hadFocus = document.activeElement === b;
  paintSel();
  if (hadFocus) {
    const buttons = $('rules').querySelectorAll(`button[data-k="${b.dataset.k}"]:enabled`);
    const next = [...buttons].find(button => button.dataset.d === b.dataset.d) || buttons[0];
    next?.focus({ preventScroll: true });
  }
});
$('pause-rules').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  stepRule(pRules, pMode, b.dataset.k, +b.dataset.d); paintSel();
});
function paintSel() {
  document.querySelectorAll('#map-sel .mapbtn').forEach(b => {
    const active = b.dataset.map === selMap;
    const available = mapOk(b.dataset.map, selMode);
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
    b.classList.toggle('na', !available);
    b.title = available ? '' : 'Choose a map with plant sites for this mode';
  });
  document.querySelectorAll('#pause-map-seg button').forEach(b => { b.classList.toggle('na', !mapOk(b.dataset.map, pMode)); });
  document.querySelectorAll('#mode-seg button').forEach(b => {
    const active = b.dataset.m === selMode;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#jump-seg button').forEach(b => {
    const active = (b.dataset.jump === 'simple') === simpleJump;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('#blink-seg button').forEach(b => {
    const active = (b.dataset.blink === 'on') === blinkEnabled;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
  });
  const arena = MAP_LIST.find(m => m.id === selMap);
  if ($('map-still').dataset.map !== selMap) {
    $('map-still').dataset.map = selMap;
    $('map-still').src = `assets/maps/${selMap}.webp`;
    $('win-title').textContent = arena.name;
    $('arena-size').textContent = arena.size + ' ARENA';
    $('arena-description').textContent = arena.blurb;
  }
  $('mode-blurb').textContent = `${MODES[selMode].name} · ${rulesSummary(selMode, rulesFor(selMode))}`;
  $('mode-description').textContent = MODES[selMode].blurb;
  document.querySelectorAll('#pause-map-seg button').forEach(b => b.classList.toggle('on', b.dataset.map === pMap));
  document.querySelectorAll('#pause-mode-seg button').forEach(b => b.classList.toggle('on', b.dataset.m === pMode));
  paintRules($('rules'), selMode, rulesFor(selMode));
  paintRules($('pause-rules'), pMode, pRules);
  $('pause-rules-sum').textContent = rulesSummary(pMode, pRules);
}
function rulesSummary(mode, r) {
  return mode === 'plant'
    ? `FIRST TO ${r.limit} ROUNDS · ${fmtTime(r.time)} A ROUND`
    : `${fmtTime(r.time)} · ${fmtLimit(mode, r.limit)} · RESPAWN ${r.respawn}s`;
}
// small gear buttons open the rules popovers
function wirePop(btnId, popId) {
  const btn = $(btnId), pop = $(popId);
  const set = (open) => { pop.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(pop.hidden); });
  pop.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-close]')) set(false); });
  document.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || pop.hidden) return;
    e.preventDefault();
    if (pop.contains(document.activeElement)) btn.focus({ preventScroll: true });
    set(false);
  });
}
wirePop('rules-btn', 'rules-pop');
wirePop('lo-btn', 'lo-pop');
wirePop('pause-rules-btn', 'pause-rules-pop');
$('map-sel').addEventListener('click', (e) => { const b = e.target.closest('.mapbtn'); if (!b) return; if (!mapOk(b.dataset.map, selMode)) { selMode = 'ffa'; store.set('mode', selMode); } selMap = b.dataset.map; store.set('map', selMap); paintSel(); preview.setMap(selMap); });
$('mode-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; selMode = b.dataset.m; store.set('mode', selMode); if (!mapOk(selMap, selMode)) { selMap = PLANT_MAPS[0]; store.set('map', selMap); preview.setMap(selMap); } paintSel(); });
$('jump-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  simpleJump = b.dataset.jump === 'simple';
  store.set('simpleJump', simpleJump);
  paintSel();
});
$('blink-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  blinkEnabled = b.dataset.blink === 'on';
  store.set('blinkEnabled', blinkEnabled);
  paintSel();
});
$('pause-map-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; pMap = b.dataset.map; if (!mapOk(pMap, pMode)) { pMode = 'ffa'; pRules = rulesFor(pMode); } paintSel(); });
$('pause-mode-seg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (pMode !== b.dataset.m) { pMode = b.dataset.m; pRules = rulesFor(pMode); } if (!mapOk(pMap, pMode)) pMap = PLANT_MAPS[0]; paintSel(); });
$('apply-match').onclick = () => {
  if (!game || !game.isHost) return;
  game.applyMatchSettings(pMap, pMode, true, { ...pRules });
  selMap = pMap; selMode = pMode; store.set('map', selMap); store.set('mode', selMode);
  savedRules[pMode] = { ...pRules }; store.set('rules', savedRules); paintSel();
  $('pause').style.display = 'none'; lock();
};

const preview = new MenuPreview($('preview'), $('menu-backdrop'), $('preview-status'));
preview.mapId = selMap;
paintSel();
function startPreview() {
  if (['maps', 'setup'].includes($('menu').dataset.screen) && !params.has('nopreview')) preview.start(settings.quality);
}
const menu = $('menu');
const menuTitles = { maps: 'Choose map', setup: 'Game setup', multiplayer: 'Multiplayer', options: 'Options', controls: 'Controls' };
let mapOrigin = 'home';
function showScreen(screen) {
  menu.dataset.screen = screen;
  menu.dataset.session = mapOrigin === 'multiplayer' ? 'host' : 'solo';
  menu.scrollTop = 0;
  if (screen === 'multiplayer') $('room-hint').textContent = 'Enter a code to join or host a named room. Leave it blank to host with a random code.';
  if (screen === 'maps' || screen === 'setup') startPreview();
  else preview.stop();
  if (screen === 'home') {
    $('title-screen').focus({ preventScroll: true });
    return;
  }
  if (screen === 'options' || screen === 'controls') {
    const tab = screen === 'options' ? 'settings' : 'controls';
    selectTab(tab);
  }
  const heading = menu.querySelector('.logo');
  const [first, second] = menuTitles[screen].split(' ');
  const accent = document.createElement('span');
  accent.textContent = second ? ' ' + second : '';
  heading.replaceChildren(first, accent);
  heading.focus({ preventScroll: true });
}
$('title-screen').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  mapOrigin = 'home';
  $('status').textContent = '';
  showScreen(button.dataset.screen);
});
$('map-next').onclick = () => showScreen('setup');
$('host-map').onclick = () => {
  if (readRelayAddress() === null) return;
  mapOrigin = 'multiplayer';
  $('status').textContent = '';
  showScreen('maps');
};
function menuBack() {
  if ($('join-room').disabled) return;
  if (rebinding) { rebinding = null; paintBinds(); }
  const screen = menu.dataset.screen;
  showScreen(screen === 'setup' ? 'maps' : screen === 'maps' ? mapOrigin : 'home');
}
$('menu-back').onclick = menuBack;
document.addEventListener('keydown', e => {
  if (game || $('character-picker').open || e.defaultPrevented || menu.dataset.screen === 'home') return;
  if (e.key === 'Escape' && !e.repeat) menuBack();
});
$('title-screen').addEventListener('keydown', e => {
  if (e.target === $('title-screen') && e.key === 'Enter') {
    e.preventDefault();
    mapOrigin = 'home';
    $('status').textContent = '';
    showScreen('maps');
    return;
  }
  if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const buttons = [...$('title-screen').querySelectorAll('button')];
  const next = Math.max(0, buttons.indexOf(document.activeElement)) + (e.key === 'ArrowDown' ? 1 : -1);
  buttons[(next + buttons.length) % buttons.length].focus();
});
showScreen(params.has('room') || params.has('server') ? 'multiplayer' : 'home');
const connection = navigator.connection;
if (!connection?.saveData && !['slow-2g', '2g'].includes(connection?.effectiveType)) {
  window.addEventListener('load', () => {
    const warmModels = () => loadCharacterModels().catch(() => {});
    if (window.requestIdleCallback) window.requestIdleCallback(warmModels, { timeout: 2000 });
    else setTimeout(warmModels, 1000);
  }, { once: true });
}
// room codes are case-insensitive: everything is upper-cased and stripped to A–Z / 0–9
const normRoom = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
$('room').value = normRoom(params.get('room'));
const serverInput = $('room-server');
// A room-only invite always points to Public Relay, even on a private host.
const ownRelay = document.documentElement.hasAttribute('data-hoptown-relay')
  && !params.has('room') && !params.has('local');
serverInput.value = params.get('server') ?? (ownRelay ? `wss://${location.host}/rooms` : '');
function selectRelay(usePrivate) {
  $('private-settings').hidden = !usePrivate;
  for (const button of [$('public-relay'), $('private-relay')]) {
    const active = (button.id === 'private-relay') === usePrivate;
    button.classList.toggle('on', active);
    button.setAttribute('aria-pressed', String(active));
  }
  $('status').textContent = '';
}
$('public-relay').onclick = () => selectRelay(false);
$('private-relay').onclick = () => selectRelay(true);
selectRelay(params.has('server') || ownRelay);
function readRelayAddress() {
  if ($('private-settings').hidden) return '';
  try {
    return normalizeServerAddress(serverInput.value);
  } catch (error) {
    if (menu.dataset.screen !== 'multiplayer') showScreen('multiplayer');
    $('status').textContent = error.message;
    serverInput.focus();
    return null;
  }
}

$('room').addEventListener('input', () => { const el = $('room'), at = el.selectionStart, v = normRoom(el.value); if (v !== el.value) { el.value = v; try { el.setSelectionRange(at, at); } catch { } } });

function bindRange(id, key, fmt = (v) => v) {
  const el = $(id), out = $(id + '-val');
  el.value = settings[key]; out.textContent = fmt(settings[key]);
  el.oninput = () => { settings[key] = parseFloat(el.value); out.textContent = fmt(settings[key]); store.set(key, settings[key]); if (key === 'volume') setVolume(settings.volume); };
}
bindRange('sens', 'sens', v => (+v).toFixed(2));
bindRange('fov', 'fov', v => Math.round(v));
bindRange('volume', 'volume', v => Math.round(v * 100) + '%');
const qSeg = $('quality-seg');
const paintQ = () => qSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
qSeg.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.dataset.q === settings.quality) return;
  settings.quality = button.dataset.q;
  store.set('quality', settings.quality);
  paintQ();
  applyQuality();
  if (preview.running && ['summit', 'maple'].includes(preview.mapId)) {
    preview.stop();
    preview.start(settings.quality);
  }
});
paintQ();
$('kblock').checked = !!store.get('kblock', true); $('kblock').onchange = () => store.set('kblock', $('kblock').checked);
async function enterLockedFullscreen() {
  if (!$('kblock').checked) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock();
  } catch { }
}
$('showfps').checked = settings.showFps; $('showfps').onchange = () => { settings.showFps = $('showfps').checked; store.set('showFps', settings.showFps); $('fps').style.display = settings.showFps ? '' : 'none'; };
$('fps').style.display = settings.showFps ? '' : 'none';
$('invert').checked = settings.invert; $('invert').onchange = () => { settings.invert = $('invert').checked; store.set('invert', settings.invert); };

// ---- loadout (non-economy modes)
let loadout = { ...DEFAULT_LOADOUT, ...store.get('loadout', {}) };
if (!PRIMARIES.includes(loadout.primary)) loadout.primary = DEFAULT_LOADOUT.primary;
if (!SECONDARIES.includes(loadout.secondary)) loadout.secondary = DEFAULT_LOADOUT.secondary;
function paintLoadout() {
  const tile = (w, slot) => `<button type="button" class="lo-tile${loadout[slot] === w ? ' on' : ''}" data-w="${w}" data-slot="${slot}">${ICONS[w]}<span>${WEAPONS[w].name.toUpperCase()}</span><small>${weaponStats(w)}</small></button>`;
  $('lo-primary').innerHTML = PRIMARIES.map(w => tile(w, 'primary')).join('');
  $('lo-secondary').innerHTML = SECONDARIES.map(w => tile(w, 'secondary')).join('');
  $('lo-sum').textContent = `${WEAPONS[loadout.primary].name.toUpperCase()} + ${WEAPONS[loadout.secondary].name.toUpperCase()}`;
}
function setMenuLoadout(lo) { loadout = { ...loadout, ...lo }; store.set('loadout', loadout); paintLoadout(); }
$('lo-pop').addEventListener('click', (e) => { const b = e.target.closest('.lo-tile'); if (!b) return; setMenuLoadout({ [b.dataset.slot]: b.dataset.w }); });
paintLoadout();

function commonOpts() {
  const name = ($('name').value || 'Player').trim().slice(0, 16) || 'Player';
  store.set('name', name);
  store.set('bots', +$('bots').value);
  store.set('difficulty', DIFFICULTIES[diffIdx]);
  return { name, settings, bots: +$('bots').value, difficulty: DIFFICULTIES[diffIdx], map: selMap, mode: selMode, simpleJump, blinkEnabled, rules: rulesFor(selMode), loadout: { ...loadout }, onLoadout: (lo) => setMenuLoadout(lo),
    panelCursor: (open) => { if (!game || (import.meta.hoptownTest && game.forceInput)) return; game.cursorFree = open; if (open) { if (document.pointerLockElement) document.exitPointerLock(); } else lock(); } };
}

function randRoom() { return Math.random().toString(36).slice(2, 7).toUpperCase(); }

async function start(mode, pickCharacter = chooseCharacter) {
  const message = $('setup-status');
  message.textContent = '';
  const status = $('status');
  status.textContent = '';
  const joining = mode === 'join';
  const code = normRoom($('room').value);
  if (joining && !code) {
    status.textContent = 'Enter a room code to join.';
    $('room').focus();
    return;
  }
  const server = mode === 'offline' ? '' : readRelayAddress();
  if (server === null) return;
  if (!renderer) {
    preview.stop();
    try {
      renderer = createGameRenderer();
      applyQuality();
    } catch (error) {
      console.error(error);
      message.textContent = 'Could not start the game. Enable WebGL 2 or open Hoptown in a browser with hardware acceleration.';
      startPreview();
      return;
    }
  }
  const opts = commonOpts();
  if (mode !== 'offline') {
    const room = code || randRoom();
    status.textContent = joining ? `Looking for room ${room}…` : `Creating room ${room}…`;
    const local = !server && params.has('local');
    const net = server ? new ServerNet(server) : local ? new LocalNet() : new RtcNet();
    const testNet = import.meta.hoptownTest ? {
      deafMs: Number(params.get('deaf')) || 0,
      idPrefix: params.get('idp') || undefined,
      relays: params.get('relay') ? [params.get('relay')] : undefined,
      noP2P: params.has('nop2p'),
    } : {};
    const buttons = ['host-map', 'create-room', 'join-room', 'play-bots', 'public-relay', 'private-relay', 'room-server', 'room'].map($);
    buttons.forEach(button => { button.disabled = true; });
    try {
      await net.connect(room, testNet);
      if (joining && !await waitForRoom(net, local ? 2000 : 10000)) {
        if (net.error) throw new Error(net.error);
        net.leave();
        status.textContent = `Room ${room} couldn’t be found. Check the code and make sure your friend has the room open.`;
        startPreview();
        return;
      }
    } catch (error) {
      console.error(error);
      net.leave();
      status.textContent = server ? error.message : 'Could not connect. Check your connection and try again.';
      startPreview();
      return;
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
    opts.net = net; opts.roomCode = room;
    $('status').textContent = '';
  }
  const character = await pickCharacter(store.get('character', null));
  if (!character || opts.net?.error) {
    if (opts.net?.error) status.textContent = opts.net.error;
    opts.net?.leave();
    startPreview();
    return;
  }
  opts.character = character;
  store.set('character', character);
  if (opts.roomCode) {
    $('room').value = opts.roomCode;
    const url = new URL(location.href);
    url.searchParams.set('room', opts.roomCode);
    if (server) url.searchParams.set('server', server);
    else url.searchParams.delete('server');
    history.replaceState(null, '', url);
  } else {
    enterLockedFullscreen();
  }
  initAudio(); setVolume(settings.volume);
  if (game) game.dispose();
  preview.stop();
  game = new Game(renderer, opts);
  resetChat();
  if (game.net) {
    const roomGame = game;
    if (server) game.net.onDisconnect = message => {
      if (game === roomGame) leaveToMenu(message);
    };
    game.net.on('chat', (text, from) => {
      if (game !== roomGame || roomGame.kicked.has(from) || from === roomGame.selfId) return;
      const peer = roomGame.players.get(from);
      if (!peer || peer.isBot || typeof text !== 'string' || text.length > chatInput.maxLength) return;
      text = text.trim();
      if (text) appendChat(peer.name, text);
    });
  }
  $('menu').style.display = 'none';
  game.hud.show(true);
  if (opts.roomCode) game.hud.feedText(`Online room ${opts.roomCode}. Press Esc to copy the invite link`, '#ffd60a');
  applyKeyLabels();
  game.onKicked = () => { leaveToMenu('You were removed from the room by the host.'); };
  game.input.lastInput = performance.now();
  if (opts.roomCode && $('kblock').checked && document.fullscreenEnabled) {
    const roomGame = game;
    await enterLockedFullscreen();
    if (game !== roomGame) return;
    if (!document.fullscreenElement) {
      $('room-fullscreen').hidden = false;
      $('room-fullscreen').focus();
      return;
    }
  }
  lock();
}

function leaveToMenu(msg = '') {
  closeChat();
  $('room-fullscreen').hidden = true;
  if (game) { game.dispose(); game = null; }
  resetChat();
  try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch { }
  clearInterval(pauseTimer);
  if (document.pointerLockElement) document.exitPointerLock();
  $('pause').style.display = 'none'; $('hud').style.display = 'none'; $('menu').style.display = 'block';
  preview.setMap(selMap);
  showScreen(msg ? 'multiplayer' : 'home');
  const url = new URL(location.href); url.searchParams.delete('room'); url.searchParams.delete('server'); history.replaceState(null, '', url);
  $('status').textContent = msg;
}

$('play-bots').onclick = () => start('offline');
$('create-room').onclick = () => start('create');
$('join-room').onclick = () => start('join');
$('room-fullscreen').onclick = () => {
  $('room-fullscreen').hidden = true;
  lock();
  enterLockedFullscreen();
};
$('resume').onclick = () => { $('pause').style.display = 'none'; lock(); };
$('copy-code').onclick = async () => {
  const code = game && game.roomCode; if (!code) return;
  const b = $('copy-code'); try { await navigator.clipboard.writeText(code); b.innerHTML = 'COPIED ✓'; } catch { b.innerHTML = `ROOM CODE · <b>${code}</b>`; }
  setTimeout(() => { b.innerHTML = `COPY ROOM CODE · <b id="code-val">${code}</b>`; }, 1500);
};
$('copy-link').onclick = async () => {
  if (!game?.roomCode) return;
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', game.roomCode);
  if (game.net.address) url.searchParams.set('server', game.net.address);
  try { await navigator.clipboard.writeText(url.href); $('copy-link').textContent = 'COPIED ✓'; }
  catch { $('copy-link').textContent = url.href; }
  setTimeout(() => $('copy-link').textContent = 'COPY INVITE LINK', 1500);
};
$('quit').onclick = () => leaveToMenu();
$('pause-bots').oninput = () => { $('pause-bots-val').textContent = $('pause-bots').value; if (game && game.isHost) game.setBotCount(+$('pause-bots').value); store.set('bots', +$('pause-bots').value); $('bots').value = $('pause-bots').value; $('bots-val').textContent = $('bots').value; renderPause(); };
if (params.get('room')) $('room-hint').textContent = 'You were invited to room ' + normRoom(params.get('room')) + '. Hit JOIN.';

// ---------------------------------------------------------------- input
const canvas = $('game');
const chat = $('room-chat');
const chatInput = $('chat-input');
const chatMessages = $('chat-messages');
let chatTimer;

function resetChat() {
  clearTimeout(chatTimer);
  chat.classList.remove('recent');
  chatMessages.replaceChildren();
  chat.hidden = !game?.net;
}

function appendChat(name, text) {
  const row = document.createElement('div');
  const author = document.createElement('b');
  author.textContent = name;
  row.append(author, ': ' + text);
  chatMessages.append(row);
  if (chatMessages.childElementCount > 40) chatMessages.firstElementChild.remove();
  chat.classList.add('recent');
  chatMessages.scrollTop = chatMessages.scrollHeight;
  clearTimeout(chatTimer);
  chatTimer = setTimeout(() => chat.classList.remove('recent'), 10000);
}

function openChat() {
  game.chatOpen = true;
  const input = game.input;
  input.keys.clear();
  input.pressed.clear();
  input.mouseL = input.mouseR = input.clickL = false;
  input.dx = input.dy = 0;
  chat.classList.add('typing');
  chatInput.hidden = false;
  $('chat-hint').textContent = 'Enter to send · Esc to cancel';
  chatInput.focus({ preventScroll: true });
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function closeChat() {
  if (!game?.chatOpen) return;
  game.chatOpen = false;
  game.input.lastInput = performance.now();
  chatInput.blur();
  chatInput.value = '';
  chatInput.hidden = true;
  chat.classList.remove('typing');
  $('chat-hint').textContent = chatKeyHint;
}

chatInput.addEventListener('input', () => {
  if (game?.chatOpen) game.input.lastInput = performance.now();
});
chatInput.addEventListener('keydown', (e) => {
  if (!game?.chatOpen || e.isComposing || e.keyCode === 229) return;
  if (!['Enter', 'Escape', 'Tab'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'Tab' || e.repeat) return;
  const text = chatInput.value.trim();
  if (e.key === 'Enter' && text) {
    game.net.send('chat', text);
    appendChat(game.local.name, text);
  }
  closeChat();
});

function lock() {
  const fallback = () => { try { const r2 = canvas.requestPointerLock(); if (r2 && r2.catch) r2.catch(() => { }); } catch { } };
  try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(fallback); } catch { fallback(); }
}
canvas.addEventListener('click', () => {
  if (!game || game.chatOpen || !$('room-fullscreen').hidden || document.pointerLockElement === canvas || $('pause').style.display === 'flex') return;
  if (game.panelOpen) { game.setPanel(null); return; }   // click outside the buy/loadout panel closes it
  lock();
});
// mouse-driven buy / loadout panel
$('panel').addEventListener('click', (e) => {
  if (!game || game.chatOpen) return;
  if (e.target.closest('.gp-close')) { game.setPanel(null); return; }
  const it = e.target.closest('.gp-item[data-i]');
  if (it && !it.classList.contains('gp-off')) game._panelPick(+it.dataset.i);
});
document.addEventListener('pointerlockchange', () => {
  if (!game) return;
  if (document.pointerLockElement === canvas) { $('pause').style.display = 'none'; game.paused = false; }
  else if (game.chatOpen) { closeChat(); }
  else if (!(import.meta.hoptownTest && game.forceInput) && !game.cursorFree) {
    game.input.keys.clear(); game.input.mouseL = false; game.input.mouseR = false;
    $('pause').style.display = 'flex';
    $('pause-bots').value = game.botCount; $('pause-bots-val').textContent = game.botCount;
    diffIdx = Math.max(0, DIFFICULTIES.indexOf(game.difficulty)); paintSeg();
    $('pause')._painted = false;
    renderPause();
    $('pause').scrollTop = 0;
    $('resume').focus({ preventScroll: true });
    clearInterval(pauseTimer); pauseTimer = setInterval(renderPause, 1000);
  } 
  if (document.pointerLockElement === canvas) clearInterval(pauseTimer);
});

// ---------------------------------------------------------------- pause menu (mode-aware)
let pauseTimer = 0;
const DIFF_NAMES = ['EASY', 'MEDIUM', 'HARD', 'LEGENDARY'];
function renderPause() {
  if (!game || $('pause').style.display !== 'flex') return;
  const online = !!game.net, host = game.isHost;
  $('pause-mode').textContent = online ? `ROOM ${game.roomCode} · ${host ? 'HOST' : 'GUEST'}` : 'SOLO MATCH';
  $('pause-mode').classList.toggle('on', online);
  $('pause-map-name').textContent = game.map.info.name;
  $('pause-game-mode').textContent = MODES[game.mode].name;
  const map = $('pause-map');
  if (map.dataset.map !== game.mapId) {
    map.dataset.map = game.mapId;
    map.src = `assets/maps/${game.mapId}.webp`;
  }
  $('pause-online').style.display = online ? '' : 'none';
  $('pause-bots-row').style.display = host ? '' : 'none';
  $('pause-match').style.display = host ? '' : 'none';
  $('pause-host-col').style.display = host ? '' : 'none';
  document.querySelector('.pause-card').classList.toggle('single', !host);
  if (online) {
    if ($('code-val')) $('code-val').textContent = game.roomCode;
    const ns = game.netStatus();
    const sig = Object.entries(ns.sig || {}).map(([k, v]) => `${k} ${v}`).join(' · ');
    $('net-status').textContent = ns.server
      ? (ns.error || `● Private relay · ${ns.peers + 1} players · ${new URL(ns.server).host}`)
      : ns.peers
      ? `● Public relay · ${ns.peers + 1} players · host: ${ns.hostName}${ns.relayed ? ` · ${ns.relayed} via relay (your network blocks direct links)` : ''}`
      : `● Searching for other players… Friends join with the same code. Networks: ${sig || '…'} · relay ${ns.brokers}${ns.error ? ' · ' + String(ns.error).slice(0, 80) : ''}`;
  }
  if (!$('pause')._painted) { pMap = game.mapId; pMode = game.mode; pRules = { ...game.rules }; paintSel(); $('pause')._painted = true; }
  $('bots-readonly').style.display = host ? 'none' : '';
  $('bots-readonly').textContent = host ? '' : `${game.map.info.name} · ${MODES[game.mode].short} · BOTS ${game.botCount} · ${DIFF_NAMES[Math.max(0, DIFFICULTIES.indexOf(game.difficulty))]} · ${fmtTime(game.rules.time)} · ${fmtLimit(game.mode, game.rules.limit)} · RESPAWN ${game.rules.respawn}s (set by host)`;
  $('quit').textContent = online ? 'LEAVE ROOM' : 'QUIT TO MENU';
  if (online) {
    const rows = game.playerList();
    $('plist').innerHTML = rows.map(r => `<div class="prow">
      <span class="dot" style="background:${r.color}"></span><b>${escHtml(r.name)}</b>
      ${r.me ? '<i class="tag">YOU</i>' : ''}${r.host ? '<i class="tag host">HOST</i>' : ''}${r.afk ? '<i class="tag afk">AFK</i>' : ''}
      <span class="ping">${r.me ? '' : (r.ping ? r.ping + 'ms' : '…')}${r.relay ? ' · relay' : ''}</span>
      ${host && !r.me ? `<button class="mini" data-act="${r.afk ? 'return' : 'afk'}" data-id="${escHtml(r.id)}">${r.afk ? 'RETURN' : 'AFK BOX'}</button><button class="mini red" data-act="kick" data-id="${escHtml(r.id)}">KICK</button>` : ''}
    </div>`).join('');
    $('plist-hint').textContent = host && rows.length > 1
      ? 'Players in the AFK box can press Enter to return.'
      : (rows.length < 2 ? 'Nobody else here yet. Copy the invite link above.' : '');
  }
}
$('plist').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !game || !game.isHost) return;
  const id = b.dataset.id;
  if (b.dataset.act === 'kick') game.kickPlayer(id);
  else game.requestAfk(id, b.dataset.act === 'afk');
  renderPause();
});
document.addEventListener('mousemove', (e) => {
  if (!game || game.chatOpen || document.pointerLockElement !== canvas) return;
  game.input.lastInput = performance.now();
  // ignore occasional giant spikes some browsers produce
  if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
  game.input.dx += e.movementX; game.input.dy += e.movementY;
});
document.addEventListener('mousedown', (e) => {
  if (!game) return;
  if (game.chatOpen) {
    if (e.target !== chatInput) e.preventDefault();
    return;
  }
  if (document.pointerLockElement !== canvas) return;
  game.input.lastInput = performance.now();
  if (e.button === 0) { game.input.mouseL = true; game.input.clickL = true; }
  if (e.button === 2) game.input.mouseR = true;
});
document.addEventListener('mouseup', (e) => {
  if (!game) return;
  if (e.button === 0) game.input.mouseL = false;
  if (e.button === 2) game.input.mouseR = false;
});
document.addEventListener('contextmenu', (e) => { if (game) e.preventDefault(); });
document.addEventListener('wheel', (e) => { if (game && !game.chatOpen && document.pointerLockElement === canvas) { game.input.wheelDir = Math.sign(e.deltaY); game.input.pressed.add('wheel'); } }, { passive: true });
// ---- rebindable keys: physical key -> the logical code the game reads
let binds = loadBinds(store.get('binds', null));
let keyMap = buildMap(binds);
let chatKeyHint = '';
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
function paintBinds() {
  $('binds').innerHTML = ACTIONS.map(a => `<div class="bind"><span>${a.label}</span>${[0, 1].map(i => {
    const c = binds[a.id][i], wait = rebinding && rebinding.id === a.id && rebinding.slot === i;
    return `<button type="button" class="kb${wait ? ' wait' : ''}${c && RISKY.has(c) ? ' risky' : ''}${c ? '' : ' empty'}" data-id="${a.id}" data-slot="${i}">${wait ? 'PRESS A KEY…' : c ? escHtml(keyName(c)) : '+'}</button>`;
  }).join('')}</div>`).join('') + '<div class="bind fixed"><span>Fire · aim / scope</span><button type="button" class="kb" disabled>LMB</button><button type="button" class="kb" disabled>RMB</button></div>';
  const risky = ACTIONS.some(a => binds[a.id].some(c => RISKY.has(c)));
  $('binds-warn').textContent = risky ? 'Ctrl / Alt / Meta keys clash with browser shortcuts (Ctrl+W closes the tab). Turn on FULLSCREEN · LOCK BROWSER SHORTCUTS in Settings to use them safely.' : '';
}
function setBind(id, slot, code) {
  if (code) for (const a of ACTIONS) binds[a.id] = binds[a.id].map(c => (c === code ? null : c));   // a key does one thing
  const cur = [...binds[id]]; cur[slot] = code; binds[id] = cur;
  for (const a of ACTIONS) { binds[a.id] = binds[a.id].filter(Boolean); }
  store.set('binds', binds); keyMap = buildMap(binds); paintBinds(); applyKeyLabels();
}
$('binds').addEventListener('click', (e) => {
  const b = e.target.closest('.kb'); if (!b || b.disabled) return;
  rebinding = { id: b.dataset.id, slot: Math.min(+b.dataset.slot, binds[b.dataset.id].length) }; paintBinds();
});
$('binds-reset').onclick = () => { binds = loadBinds(null); store.set('binds', binds); keyMap = buildMap(binds); rebinding = null; paintBinds(); applyKeyLabels(); };
document.addEventListener('keydown', (e) => {
  if (!rebinding) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code === 'Escape') { rebinding = null; paintBinds(); return; }
  if (e.code === 'Backspace' || e.code === 'Delete') { const r = rebinding; rebinding = null; setBind(r.id, r.slot, null); return; }
  const r = rebinding; rebinding = null; setBind(r.id, r.slot, e.code);
}, true);
paintBinds();
function applyKeyLabels() {
  const labels = {};
  for (const a of ACTIONS) labels[a.id] = binds[a.id] && binds[a.id][0] ? keyName(binds[a.id][0]) : '—';
  setPanelKey(labels.buy);
  chatKeyHint = labels.chat === '—' ? '' : `${labels.chat} · ROOM CHAT`;
  if (!game?.chatOpen) $('chat-hint').textContent = chatKeyHint;
  if (game) game.hud.setKeys(labels);
}

const gameKeys = new Set(['Space', 'Tab', ...DIGITS, 'Enter']);
document.addEventListener('keydown', (e) => {
  if (!game || game.chatOpen || rebinding || $('pause').style.display === 'flex') return;
  if (e.code === 'Escape' && game.panelOpen) { e.preventDefault(); game.setPanel(null); return; }
  if (e.code === 'Escape' && document.pointerLockElement) document.exitPointerLock();
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  const code = keyMap.get(e.code) || (game.panelOpen && DIGITS.includes(e.code) ? e.code : null);
  if (code === 'KeyY') {
    if (game.net && !game.panelOpen && $('pause').style.display !== 'flex' && $('room-fullscreen').hidden && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) openChat();
    }
    return;
  }
  if (code || gameKeys.has(e.code) || e.ctrlKey || e.metaKey) e.preventDefault();
  if (!code) return;
  game.input.lastInput = performance.now();
  if (!e.repeat) game.input.pressed.add(code);
  game.input.keys.add(code);
});
document.addEventListener('keyup', (e) => { if (!game) return; const code = keyMap.get(e.code); if (code) game.input.keys.delete(code); });
// safety net: Ctrl+W etc. during a match asks before leaving
window.addEventListener('beforeunload', (e) => { if (game && !(import.meta.hoptownTest && game.forceInput)) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('blur', () => { if (game) { game.input.keys.clear(); game.input.mouseL = false; } });
window.addEventListener('resize', () => { if (game) game.onResize(); });

// ---------------------------------------------------------------- loop
let lastRaf = performance.now();
let fpsFrames = 0, fpsT = performance.now(), worst = 0;
function frame(t) {
  requestAnimationFrame(frame);
  lastRaf = performance.now();
  fpsFrames++; worst = Math.max(worst, t - last);
  if (t - fpsT > 500) { if (settings.showFps && game) $('fps').textContent = `${Math.round(fpsFrames * 1000 / (t - fpsT))} FPS · ${worst.toFixed(0)}ms`; fpsFrames = 0; fpsT = t; worst = 0; }
  // rAF timestamps can trail performance.now() used by the fallback timer, so clamp at 0
  const now = performance.now();
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
  if (!game) return;
  const reps = import.meta.hoptownTest ? window.__speed || 1 : 1;   // tests only: run the sim faster than it renders
  for (let i = 0; i < reps; i++) game.update(dt);
  game.render();
}
requestAnimationFrame(frame);
// Browsers pause requestAnimationFrame in background tabs. Keep the simulation and
// networking alive (important when the host alt-tabs) with a slower timer loop.
setInterval(() => {
  const n = performance.now();
  if (!game || n - lastRaf < 150) return;
  const dt = Math.max(0, Math.min(0.1, (n - last) / 1000)); last = n;
  game.update(dt);
}, 50);

// auto-start hooks for automated testing
if (import.meta.hoptownTest) {
  window.__hoptown = { get game() { return game; } };
}
if (import.meta.hoptownTest && params.has('test')) {
  window.__start = (mode) => start(mode, async previous => { await loadCharacterModels(); return getCharacter(previous).id; });
  window.__mods = { stepMovement, makeMoveState, emptyInput };
}
