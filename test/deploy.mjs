// Run against a deployed game with GAME_URL=https://... and CHROME_BIN=...
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const base = new URL(process.env.GAME_URL);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  acceptInsecureCerts: process.env.TEST_SELF_SIGNED === '1',
});
try {
  const host = await browser.newPage();
  const guest = await browser.newPage();
  for (const page of [host, guest]) {
    page.setDefaultTimeout(60000);
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('hoptown.quality', '"low"');
      localStorage.setItem('hoptown.bots', '0');
    });
    page.on('pageerror', console.error);
  }
  async function enter(page, button) {
    await page.click(button);
    await page.waitForSelector('#character-confirm:enabled', {visible: true});
    await page.click('#character-confirm');
    await page.waitForSelector('#weapon .slot.on', {visible: true});
  }
  await guest.goto(new URL('?room=PUBLIC', base).href);
  await guest.waitForSelector('#public-relay[aria-pressed=true]', {visible: true});
  await host.bringToFront();
  await host.goto(base.href);
  await host.click('button[data-screen="multiplayer"]');
  await host.waitForSelector('#private-relay[aria-pressed=true]', {visible: true});
  const relay = 'wss://' + base.host + '/rooms';
  assert.equal(await host.$eval('#room-server', e => e.value), relay);
  await host.click('#host-map');
  await host.click('#map-next');
  await enter(host, '#create-room');
  const invite = new URL(host.url());
  assert.equal(invite.searchParams.get('server'), relay);
  assert.ok(invite.searchParams.get('room'));
  await guest.bringToFront();
  await guest.goto(invite.href);
  await enter(guest, '#join-room');
  await guest.click('#game');
  await guest.waitForFunction(() => !!document.pointerLockElement);
  await guest.keyboard.press('Escape');
  await guest.waitForFunction(() => document.querySelector('#net-status').textContent.includes('2 players'));
  console.log('Private host, invite, second player and public invite passed');
} finally {
  await browser.close();
}
