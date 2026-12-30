import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

// Run against the shipped files, including when a link requests test mode.
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('hoptown.quality', '"low"');
    localStorage.setItem('hoptown.kblock', 'false');
    localStorage.setItem('hoptown.bots', '0');
    localStorage.setItem('hoptown.binds', JSON.stringify({ use: ['<b>marker</b>'] }));
  });
  const url = new URL(process.env.GAME_URL || 'http://localhost:8123/');
  url.search = '?test&nopreview';
  const bundle = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/dist/game.js'));
  await page.goto(url.href);
  assert.doesNotMatch(await (await bundle).text(), /__hoptown|__speed|__mods|__start|forceInput/);
  await page.click('button[data-screen="maps"]');
  await page.waitForSelector('#map-sel .mapbtn.on', { visible: true });
  await page.click('#map-next');
  assert.equal(await page.$('.kb[data-id="use"] b'), null);
  const blocked = await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.inlineMarker = true';
    document.head.append(script);
    document.querySelector('#play-bots').click();
    return !window.inlineMarker && !document.querySelector('#character-picker').open;
  });
  assert.ok(blocked, 'Inline script and synthetic click blocked');
  await page.click('#play-bots');
  await page.waitForSelector('#character-picker[open]');
  await page.waitForSelector('#character-confirm:enabled');
  await page.click('#character-confirm');
  await page.waitForSelector('#weapon .slot.on', { visible: true });
  await page.click('#game');
  await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#game'));
  await page.keyboard.press('n');
  await page.waitForSelector('#panel .gp-points-grid', { visible: true });
  assert.equal(await page.$eval('#points-balance', element => element.textContent), '0');
  await page.waitForFunction(() => document.pointerLockElement === null);
  await page.click('#panel .gp-close');
  await page.waitForSelector('#panel', { hidden: true });
  await page.waitForFunction(() => document.pointerLockElement === document.querySelector('#game'));
  await page.evaluate(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', bubbles: true }));
  });
  // Give the game a full frame to process any queued commands.
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  assert.equal(await page.$('#bigmap.on'), null);
  await page.keyboard.press('m');
  await page.waitForSelector('#bigmap.on');
  assert.deepEqual(errors, []);
  console.log('Production bundle, CSP, saved labels, input filtering and normal controls passed');
} finally {
  await browser.close();
}
