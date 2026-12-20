import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const url = process.env.HOPTOWN_TEST_URL || 'http://localhost:8123/index.html';
const errors = [];

async function openSetup(viewport) {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(url + '?test&local');
  await page.click('button[data-screen="maps"]');
  await page.waitForSelector('#map-sel .mapbtn.on', { visible: true });
  return page;
}

async function checkBackdrop(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('#menu-backdrop');
    const pixel = canvas.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1);
    return pixel.data[3] === 255;
  });
}

async function checkFit(page, selector) {
  assert(await page.$eval(selector, element => {
    const rect = element.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= document.documentElement.clientWidth;
  }), selector + ' fits the viewport');
}

try {
  const desktop = await openSetup({ width: 1366, height: 900 });
  await checkBackdrop(desktop);
  await desktop.click('#map-sel [data-map="sunstone"]');
  await desktop.waitForSelector('#map-sel [data-map="sunstone"][aria-pressed="true"]');
  assert.equal(await desktop.$eval('#win-title', element => element.textContent), 'SUNSTONE');
  await desktop.click('#map-next');
  await desktop.waitForSelector('#create-room', { hidden: true });
  assert.equal(await desktop.$('#session-type'), null);
  await desktop.click('#menu-back');
  await desktop.click('#menu-back');
  await desktop.click('button[data-screen="multiplayer"]');
  for (const [selector, value] of [['#name', 'Scout'], ['#room', 'ROOM42']]) {
    await desktop.click(selector);
    await desktop.keyboard.down('Control');
    await desktop.keyboard.press('a');
    await desktop.keyboard.up('Control');
    await desktop.keyboard.type(value);
    const field = await desktop.$eval(selector, input => {
      const { color, backgroundColor, caretColor } = getComputedStyle(input);
      return { value: input.value, color, backgroundColor, caretColor };
    });
    assert.deepEqual(field, {
      value, color: 'rgb(237, 242, 244)', backgroundColor: 'rgb(16, 22, 28)', caretColor: 'rgb(237, 242, 244)',
    });
  }
  await desktop.click('#menu-back');
  await desktop.click('button[data-screen="maps"]');
  await desktop.click('#map-next');
  await desktop.click('#mode-seg [data-m="ctf"]');
  await desktop.click('#rules-btn');
  await desktop.waitForSelector('#rules-pop', { visible: true });
  const oldTime = await desktop.$eval('#rules .step b', element => element.textContent);
  const decreaseTime = '#rules button[aria-label="Decrease time limit"]:enabled';
  await desktop.focus(decreaseTime);
  await desktop.keyboard.press('Enter');
  assert(await desktop.$eval(decreaseTime, button => button === document.activeElement));
  assert.notEqual(await desktop.$eval('#rules .step b', element => element.textContent), oldTime);
  await desktop.keyboard.press('Escape');
  await desktop.waitForSelector('#rules-pop', { hidden: true });
  assert(await desktop.$eval('#rules-btn', button => button === document.activeElement));
  await desktop.click('#lo-btn');
  await desktop.waitForSelector('#lo-pop', { visible: true });
  await checkFit(desktop, '#lo-pop');
  await desktop.click('#lo-pop .btn');
  await desktop.click('#menu-back');
  await desktop.click('#menu-back');
  await desktop.click('button[data-screen="options"]');
  assert(await desktop.$eval('#kblock', input => input.checked), 'Fullscreen and shortcut locking default to enabled');
  await desktop.click('#kblock');
  await desktop.click('#quality-seg [data-q="low"]');
  await desktop.waitForSelector('#quality-seg [data-q="low"].on');
  await desktop.click('#menu-back');
  await desktop.click('button[data-screen="maps"]');
  await desktop.click('#map-next');
  await desktop.click('#play-bots');
  await desktop.waitForSelector('#character-picker[open].portraits-ready');
  const portraits = await desktop.$$eval('#character-options canvas', canvases => canvases.map(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 255) opaque++;
    return opaque;
  }));
  assert.equal(portraits.length, 2);
  assert(portraits.every(opaque => opaque > 1000), 'Each character has a rendered preview');
  assert.equal(new Set(portraits).size, 2, 'The two previews have distinct silhouettes');
  await desktop.click('#character-back');
  assert.equal(await desktop.evaluate(() => window.__hoptown.game), null);
  await desktop.click('#play-bots');
  await desktop.click('.character-option:has(input[value="scout"]) .character-card');
  await desktop.click('#character-confirm');
  await desktop.waitForFunction(() => window.__hoptown.game?.mapId === 'sunstone' && window.__hoptown.game.mode === 'ctf');
  await desktop.waitForSelector('#menu', { hidden: true });
  assert.equal(await desktop.evaluate(() => window.__hoptown.game.rules.time), 300);
  assert.equal(await desktop.evaluate(() => window.__hoptown.game.local.character), 'scout');
  assert.equal(await desktop.evaluate(() => window.__hoptown.game.local.team), 'B');
  await desktop.close();
  console.log('Desktop: map and mode selection, rules, loadout, settings, solo launch');

  const mobile = await openSetup({ width: 360, height: 800, isMobile: true, hasTouch: true });
  await checkBackdrop(mobile);
  await mobile.tap('#map-next');
  assert.equal(await mobile.$eval('#kblock', input => input.checked), false, 'An explicit opt-out persists');
  await mobile.tap('#lo-btn');
  await mobile.waitForSelector('#lo-pop', { visible: true });
  await checkFit(mobile, '#lo-pop');
  await mobile.tap('#lo-pop .btn');
  await checkFit(mobile, '.nb');
  await mobile.tap('#mode-seg [data-m="plant"]');
  await mobile.waitForSelector('#map-sel [data-map="saltworks"][aria-pressed="true"], #map-sel [data-map="sunstone"][aria-pressed="true"]');
  assert.equal(await mobile.$eval('.win-foot', element => getComputedStyle(element).animationName), 'none');
  await mobile.tap('#menu-back');
  await mobile.tap('#menu-back');
  await mobile.tap('button[data-screen="multiplayer"]');
  await mobile.type('#room', 'myarena42');
  await mobile.tap('#host-map');
  await mobile.tap('#map-next');
  await mobile.waitForSelector('#play-bots', { hidden: true });
  await mobile.waitForSelector('#room', { hidden: true });
  await mobile.waitForSelector('#public-relay', { hidden: true });
  await mobile.waitForSelector('#private-relay', { hidden: true });
  await mobile.waitForSelector('#room-server', { hidden: true });
  await mobile.tap('#create-room');
  await mobile.waitForSelector('#character-picker[open]');
  assert.equal(await mobile.$eval('input[name="character"]:checked', input => input.value), 'scout');
  await checkFit(mobile, '#character-picker');
  await mobile.tap('.character-option:has(input[value="terrorist"]) .character-card');
  await mobile.waitForSelector('#character-confirm:enabled');
  await mobile.tap('#character-confirm');
  await mobile.waitForFunction(() => Boolean(window.__hoptown.game?.roomCode));
  const room = await mobile.evaluate(() => window.__hoptown.game.roomCode);
  assert.equal(room, 'MYARENA42');
  assert.equal(await mobile.evaluate(() => new URL(location.href).searchParams.get('room')), room);

  const guest = await browser.newPage();
  guest.on('pageerror', error => errors.push(error.message));
  await guest.goto(url + '?test&local&nopreview&room=' + encodeURIComponent(room));
  assert.equal(await guest.$eval('#room', input => input.value), room);
  await guest.$eval('#room', input => { input.value = 'MISSINGROOM'; });
  await guest.click('#join-room');
  await guest.waitForFunction(() => document.querySelector('#status').textContent.includes('Room MISSINGROOM couldn’t be found'));
  assert.equal(await guest.evaluate(() => Boolean(window.__hoptown.game)), false);
  await guest.$eval('#room', (input, code) => { input.value = code; }, room);
  await guest.click('#join-room');
  await guest.waitForSelector('#character-picker[open]');
  await guest.click('.character-option:has(input[value="scout"]) .character-card');
  await guest.waitForSelector('#character-confirm:enabled');
  await guest.click('#character-confirm');
  await guest.waitForFunction(() => window.__hoptown.game?.net.peerIds().length === 1);
  assert.equal(await guest.evaluate(() => window.__hoptown.game.roomCode), room);
  await guest.waitForFunction(() => [...window.__hoptown.game.players.values()].some(p => p.avatar?.character === 'terrorist'));
  await mobile.waitForFunction(() => [...window.__hoptown.game.players.values()].some(p => p.avatar?.character === 'scout'));
  for (const page of [mobile, guest]) {
    await page.waitForFunction(() => {
      const game = window.__hoptown.game;
      const humans = [...game.players.values()].filter(p => !p.isBot);
      return game.mode === 'plant' && humans.length === 2 &&
        humans.some(p => p.character === 'scout' && p.team === 'B') &&
        humans.some(p => p.character === 'terrorist' && p.team === 'A');
    });
  }
  console.log('Mobile: layout, reduced motion, Plant map compatibility, custom room creation and invite join');
  await guest.close();
  await mobile.close();

  const fallback = await browser.newPage();
  fallback.on('pageerror', error => errors.push(error.message));
  await fallback.setViewport({ width: 390, height: 700 });
  await fallback.evaluateOnNewDocument(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...options) {
      if (this.id === 'preview' && type.startsWith('webgl')) return null;
      return getContext.call(this, type, ...options);
    };
  });
  await fallback.goto(url);
  await fallback.click('button[data-screen="maps"]');
  await fallback.waitForSelector('#preview-status', { visible: true });
  await fallback.click('#map-sel [data-map="sunstone"]');
  await fallback.waitForSelector('#map-sel [data-map="sunstone"][aria-pressed="true"]');
  await fallback.waitForFunction(() => document.getElementById('map-still').naturalWidth > 0);
  assert.match(await fallback.$eval('#map-still', image => image.src), /sunstone.webp$/);
  await fallback.click('#map-next');
  await fallback.click('#play-bots');
  await fallback.waitForSelector('#character-picker[open]');
  await fallback.waitForSelector('#character-confirm:enabled');
  await fallback.click('#character-confirm');
  await fallback.waitForFunction(() => window.__hoptown.game?.mapId === 'sunstone');
  console.log('Standard URL: setup stays usable and scrollable with the live preview unavailable');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
