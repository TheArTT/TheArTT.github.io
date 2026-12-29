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
    if (/\/assets\/(sunstone|maple|summit)\//.test(response.url()) && !response.ok()) errors.push(response.url());
  });
  const url = new URL(process.env.GAME_URL || 'http://localhost:8123/');
  url.search = '?test&nopreview';
  await page.goto(url.href);
  await page.waitForSelector('#map-sel [data-map="sunstone"]');
  const snapshot = await page.evaluate(async () => {
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    document.querySelector('#map-sel [data-map="sunstone"]').click();
    document.getElementById('bots').value = 0;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav, stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds, bounds, plant } = g.map;
    const gameplay = JSON.stringify({ boxes: g.world.boxes, pads: g.world.pads,
      nav, stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds, bounds, plant },
    (_, value) => typeof value === 'number' ? Math.round(value * 1e8) / 1e8 : value);
    for (const mode of ['tdm','ctf','plant','ffa']) {
      g.applyMatchSettings('sunstone', mode);
      check(g.map.id === 'sunstone' && g.mode === mode, 'Sunstone unavailable in ' + mode);
      if (mode === 'ctf') check(g.flags.A.pos.every((v, i) => v === flags.A[i]), 'Flag base changed');
      if (mode === 'plant') for (const site of plant.sites) check(g.plant.siteAt(site.mark) === site.id, 'Missing plant site');
    }
    const sand = g.map.group.getObjectByName('map-sand').material;
    const fronds = g.map.group.getObjectByName('sunstone-palm-fronds-extra');
    const grass = g.map.group.getObjectByName('sunstone-dry-grass');
    const textures = new Set();
    for (const [level,size] of [['low',512],['medium',1024],['high',2048],['low',512]]) {
      document.querySelector(`#quality-seg [data-q="${level}"]`).click();
      await g.map.visual.whenReady();
      check(sand.map?.image?.width === size, 'Wrong sand texture size for ' + level);
      check(!!sand.normalMap === (level !== 'low'), 'Wrong normal mapping for ' + level);
      check(!!sand.roughnessMap === (level === 'high'), 'Wrong roughness mapping for ' + level);
      check(g.renderer.shadowMap.enabled === (level !== 'low'), 'Wrong shadows for ' + level);
      check(fronds.visible === (level === 'high') && grass.visible === (level !== 'low'), 'Wrong scenery density');
      for (const map of [sand.map, sand.normalMap, sand.roughnessMap]) if (map) textures.add(map);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    let disposed = 0;
    for (const map of textures) map.addEventListener('dispose', () => disposed++);
    g.applyMatchSettings('drill', 'ffa');
    check(disposed === textures.size && g.sky.visible, 'Sunstone textures or sky leaked');
    g.applyMatchSettings('sunstone', 'ffa');
    await g.map.visual.whenReady();
    check(!g.sky.visible && g.map.group.getObjectByName('sunstone-clear-sky'), 'Sunstone sky did not return');
    return gameplay;
  });
  // Includes the IDs, material tags and coordinates of the original colliders.
  assert.equal(createHash('sha256').update(snapshot).digest('hex'),
    'c2e4822868c33a916b488a1395c70e90a5a800cc162e6cfaf82c0c99da190d0a');
  assert.deepEqual(errors, []);
  console.log('Sunstone gameplay, graphics presets and resource cleanup passed');
} finally {
  await browser.close();
}
