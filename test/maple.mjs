import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => {
    if (/\/assets\/(maple|summit)\//.test(response.url()) && !response.ok()) errors.push(response.url());
  });
  const url = new URL(process.env.GAME_URL || 'http://localhost:8123/');
  url.search = '?test&nopreview';
  await page.goto(url.href);
  await page.waitForSelector('#map-sel [data-map="maple"]');
  const gameplay = await page.evaluate(async () => {
    const check = (condition, msg) => { if (!condition) throw Error(msg); };
    document.querySelector('#map-sel [data-map="maple"]').click();
    document.getElementById('bots').value = 0;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav, stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds } = g.map;
    const snapshot = JSON.stringify({ boxes: g.world.boxes, pads: g.world.pads,
      nav, stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds },
    (_, value) => typeof value === 'number' ? Math.round(value * 1e8) / 1e8 : value);
    for (const mode of ['tdm','ctf','ffa']) {
      g.applyMatchSettings('maple', mode);
      check(g.map.id === 'maple' && g.mode === mode, 'Maple Court unavailable in ' + mode);
      if (mode === 'ctf') check(g.flags.A.pos.every((v, i) => v === flags.A[i]), 'Flag base changed');
    }
    const asphalt = g.map.group.getObjectByName('map-asphalt').material;
    const foliage = g.map.group.getObjectByName('maple-leaf-canopies');
    let count = 0;
    for (const [level,size] of [['low',512],['medium',1024],['high',2048]]) {
      document.querySelector(`#quality-seg [data-q="${level}"]`).click();
      await g.map.visual.whenReady();
      check(asphalt.map?.image?.width === size, 'Wrong asphalt resolution for ' + level);
      check(!!asphalt.normalMap === (level !== 'low'), 'Wrong normal mapping for ' + level);
      check(!!asphalt.roughnessMap === (level === 'high'), 'Wrong roughness mapping for ' + level);
      check(g.renderer.shadowMap.enabled === (level !== 'low'), 'Wrong shadow setting for ' + level);
      check(foliage.count > count, 'Foliage density did not increase');
      count = foliage.count;
    }
    const maps = [asphalt.map, asphalt.normalMap, asphalt.roughnessMap];
    let disposed = 0;
    for (const map of maps) map.addEventListener('dispose', () => disposed++);
    g.applyMatchSettings('sunstone', 'ffa');
    check(disposed === maps.length && g.sky.visible, 'Maple resources or sky leaked');
    g.applyMatchSettings('maple', 'ffa');
    await g.map.visual.whenReady();
    check(!g.sky.visible && g.map.group.getObjectByName('maple-clear-sky'), 'Maple sky did not return');
    return snapshot;
  });
  // Snapshot of the collider coordinates and tags, pad velocities, navigation links and spawns
  // from the original Maple Court. This guards geometry used by existing clients and bots.
  assert.equal(createHash('sha256').update(gameplay).digest('hex'),
    'b3997e285c6a1370d9c57dd60f4900d3c631794d7bbb853fad7e289842f2ee87');
  assert.deepEqual(errors, []);
  console.log('Maple Court geometry, modes, graphics presets and resource cleanup passed');
} finally {
  await browser.close();
}
