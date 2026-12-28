import assert from 'node:assert/strict';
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
    if (response.url().includes('/assets/summit/') && !response.ok()) errors.push(response.url());
  });
  const url = new URL(process.env.GAME_URL || 'http://localhost:8123/');
  url.search = '?test&nopreview';
  await page.goto(url.href);
  await page.waitForSelector('#map-sel [data-map="summit"]');
  const result = await page.evaluate(async () => {
    const check = (condition, msg) => { if (!condition) throw Error(msg); };
    document.querySelector('#map-sel [data-map="summit"]').click();
    document.getElementById('bots').value = 0;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav: { nodes }, spawns, pickups, stairs, flags, plant } = g.map;
    const reached = new Set([0]);
    for (const i of reached) for (const j of nodes[i].links) reached.add(j);
    check(reached.size === 122 && reached.size === nodes.length, 'Navigation graph changed');
    check(g.world.boxes.length === 230 && spawns.length === 22 && pickups.length === 8 &&
      stairs.length === 2 && g.world.pads.length === 2, 'Summit gameplay geometry changed');
    const spawnsAndNodes = [...spawns, ...nodes.map(node => node.p)];
    for (const [x, y, z] of spawnsAndNodes) {
      check(!g.world.overlaps([x - .38, y + .05, z - .38], [x + .38, y + 1.7, z + .38]),
        'Blocked spawn or navigation node at ' + [x, y, z]);
    }
    for (const mode of ['tdm', 'ctf', 'plant', 'ffa']) {
      g.applyMatchSettings('summit', mode);
      check(g.map.id === 'summit' && g.mode === mode, 'Summit unavailable in ' + mode);
      if (mode === 'plant') for (const site of plant.sites) check(g.plant.siteAt(site.mark) === site.id, 'Missing plant site');
      if (mode === 'ctf') check(g.flags.A.pos.every((v, i) => v === flags.A[i]), 'Flag base changed');
    }
    const asphalt = g.map.group.getObjectByName('map-asphalt').material;
    const pines = g.map.group.getObjectByName('summit-pines');
    const detailCounts = [];
    for (const [level, size] of [['low', 512], ['medium', 1024], ['high', 2048], ['medium', 1024]]) {
      document.querySelector(`#quality-seg [data-q="${level}"]`).click();
      const until = performance.now() + 10000;
      while (!asphalt.map?.image && performance.now() < until) await new Promise(r => setTimeout(r, 25));
      check(asphalt.map?.image?.width === size, 'Wrong texture resolution for ' + level);
      check(!!asphalt.normalMap === (level !== 'low'), 'Wrong normal mapping for ' + level);
      check(g.renderer.shadowMap.enabled === (level !== 'low'), 'Wrong shadow setting for ' + level);
      detailCounts.push(pines.count);
    }
    check(detailCounts[0] < detailCounts[1] && detailCounts[1] < detailCounts[2] &&
      detailCounts[1] === detailCounts[3], 'Visual detail settings did not apply');
    const road = asphalt.map;
    let disposed = false;
    road.addEventListener('dispose', () => { disposed = true; });
    g.applyMatchSettings('maple', 'ffa');
    check(disposed && !g.sky.visible && g.map.group.getObjectByName('maple-clear-sky'), 'Summit resources or atmosphere leaked');
    g.applyMatchSettings('summit', 'ffa');
    check(!g.sky.visible && g.scene.fog.far === 180, 'Summit atmosphere did not return');
    return detailCounts;
  });
  assert.deepEqual(errors, []);
  console.log('Summit gameplay, map switching, and graphics presets passed', result);
} finally {
  await browser.close();
}
