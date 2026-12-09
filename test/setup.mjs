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
  await page.goto(url + '?test&local');
  await page.waitForSelector('#map-sel .mapbtn.on');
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
  await desktop.click('#map-sel [data-map="sunstone"]');
  await desktop.waitForSelector('#map-sel [data-map="sunstone"][aria-pressed="true"]');
  assert.equal(await desktop.$eval('#win-title', element => element.textContent), 'SUNSTONE');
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
  await desktop.click('[data-tab="settings"]');
  assert(await desktop.$eval('#kblock', input => input.checked), 'Fullscreen and shortcut locking default to enabled');
  await desktop.click('#kblock');
  await desktop.click('#quality-seg [data-q="low"]');
  await desktop.waitForSelector('#quality-seg [data-q="low"].on');
  await desktop.click('#play-bots');
  await desktop.waitForFunction(() => window.__hoptown.game?.mapId === 'sunstone' && window.__hoptown.game.mode === 'ctf');
  await desktop.waitForSelector('#menu', { hidden: true });
  assert.equal(await desktop.evaluate(() => window.__hoptown.game.rules.time), 300);
  await desktop.close();
  console.log('Desktop: map and mode selection, rules, loadout, settings, solo launch');

  const mobile = await openSetup({ width: 360, height: 800, isMobile: true, hasTouch: true });
  await mobile.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await checkBackdrop(mobile);
  assert.equal(await mobile.$eval('#kblock', input => input.checked), false, 'An explicit opt-out persists');
  await mobile.tap('#lo-btn');
  await mobile.waitForSelector('#lo-pop', { visible: true });
  await checkFit(mobile, '#lo-pop');
  await mobile.tap('#lo-pop .btn');
  await checkFit(mobile, '.nb');
  await mobile.tap('#mode-seg [data-m="plant"]');
  await mobile.waitForSelector('#map-sel [data-map="saltworks"][aria-pressed="true"], #map-sel [data-map="sunstone"][aria-pressed="true"]');
  assert.equal(await mobile.$eval('.win', element => getComputedStyle(element).animationName), 'none');
  await mobile.type('#room', 'myarena42');
  await mobile.tap('#create-room');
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
  await guest.waitForFunction(() => window.__hoptown.game?.net.peerIds().length === 1);
  assert.equal(await guest.evaluate(() => window.__hoptown.game.roomCode), room);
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
  await fallback.waitForSelector('#preview-status', { visible: true });
  await fallback.click('#map-sel [data-map="sunstone"]');
  await fallback.waitForSelector('#map-sel [data-map="sunstone"][aria-pressed="true"]');
  await fallback.click('[data-tab="settings"]');
  await fallback.click('#quality-seg [data-q="low"]');
  assert(await fallback.$eval('#menu', menu => menu.scrollTop > 100), 'Settings stays in view after selecting graphics quality');
  assert.equal(await fallback.$eval('#menu', menu => getComputedStyle(menu).backgroundColor), 'rgb(16, 22, 28)');
  await fallback.click('#play-bots');
  await fallback.waitForFunction(() => window.__hoptown.game?.mapId === 'sunstone');
  console.log('Standard URL: setup stays usable and scrollable with the live preview unavailable');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
