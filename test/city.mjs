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
    if (/\/assets\/(maple|summit|sunstone)\//.test(response.url()) && !response.ok()) errors.push(response.url());
  });
  await page.goto((process.env.GAME_URL || 'http://localhost:8123/') + '?test&nopreview');
  await page.waitForSelector('#map-sel [data-map="city"]');
  const result = await page.evaluate(async () => {
    const { makeMoveState, emptyInput, stepMovement } = await import('/src/movement.js');
    const { SIM_DT } = await import('/src/config.js');
    document.querySelector('#map-sel [data-map="city"]').click();
    document.getElementById('bots').value = 3;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav, stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds, bounds, plant, pickups, floorHeight } = g.map;
    const gameplay = JSON.stringify({ boxes: g.world.boxes, pads: g.world.pads,
      nav: { ...nav, nodes: nav.nodes.map(({ id, p, links }) => ({ id, p, links })) },
      stairs, spawns, teamSpawns, flags, afkSpawns, mmBounds, bounds, plant, floorHeight,
      pickups: pickups.map(({ x, y, z, health }) => [x, y, z, health]) },
    (_, value) => typeof value === 'number' ? Math.round(value * 1e8) / 1e8 : value);
    const check = (ok, msg) => { if (!ok) throw Error(msg); };
    const reached = new Set([0]);
    for (const i of reached) for (const j of nav.nodes[i].links) reached.add(j);
    check(reached.size === nav.nodes.length, 'Disconnected nav');
    for (const [x, y, z] of [...spawns, ...nav.nodes.map(n => n.p), ...pickups.map(i => [i.x, i.y, i.z])]) {
      check(!g.world.overlaps([x - .38, y + .05, z - .38], [x + .38, y + 1.8, z + .38]), 'Blocked ' + [x,y,z]);
      check(g.world.overlaps([x - .1, y - .1, z - .1], [x + .1, y + .01, z + .1]), 'Unsupported ' + [x,y,z]);
    }
    // Walk each vertical nav edge in both directions using normal player movement.
    let flights = 0;
    for (const node of nav.nodes) for (const j of node.links) {
      const [x, y, z] = node.p, [tx, ty, tz] = nav.nodes[j].p;
      if (y === ty) continue;
      const state = makeMoveState(node.p);
      const input = { ...emptyInput(), yaw: Math.atan2(x - tx, z - tz), fwd: 1 };
      for (let t = 0; t < 3 && Math.abs(state.pos[2] - tz) > .1; t += SIM_DT) {
        stepMovement(state, input, SIM_DT, g.world);
      }
      check(Math.hypot(state.pos[1] - ty, state.pos[2] - tz) < .2, node.id + ' stopped at ' + state.pos);
      flights++;
    }
    check(flights === 2 * stairs.length && flights === 68, 'Missing stair links');
    for (let level = 0; level < 11; level++) {
      const y = level * floorHeight;
      g.local.ms.pos = [-16, y, 0];
      g.local.ms.onGround = true;
      g.minimap.update(.1);
      const markers = g.minimap._markers().filter(m => m.kind === 'pickup');
      check(g.minimap.level === level && markers.length === pickups.filter(i => i.y === y).length, 'Wrong level ' + level);
    }
    for (const mode of ['tdm', 'ctf', 'plant', 'ffa']) {
      g.applyMatchSettings('city', mode);
      check(g.mapId === 'city' && g.mode === mode, 'Mode ' + mode);
    }
    const { group, visual } = g.map;
    const asphalt = group.getObjectByName('map-asphalt').material;
    const foliage = group.getObjectByName('city-leaf-canopies');
    const highDetails = group.getObjectByName('city-detail-high');
    const resources = new Set();
    let foliageCount = 0;
    for (const [level, size] of [['low', 512], ['medium', 1024], ['high', 2048], ['low', 512]]) {
      document.querySelector(`#quality-seg [data-q="${level}"]`).click();
      await visual.whenReady();
      check(asphalt.map?.image?.width === size, 'Wrong asphalt resolution for ' + level);
      check(Boolean(asphalt.normalMap) === (level !== 'low'), 'Wrong normal mapping for ' + level);
      check(Boolean(asphalt.roughnessMap) === (level === 'high'), 'Wrong roughness mapping for ' + level);
      check(highDetails.visible === (level === 'high'), 'Wrong detail tier for ' + level);
      check(level === 'low' || foliage.count > foliageCount, 'Foliage density did not increase');
      check(g.renderer.shadowMap.enabled === (level !== 'low'), 'Wrong shadows for ' + level);
      foliageCount = foliage.count;
      for (const texture of [asphalt.map, asphalt.normalMap, asphalt.roughnessMap]) if (texture) resources.add(texture);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    let disposed = 0;
    for (const texture of resources) texture.addEventListener('dispose', () => disposed++);
    g.applyMatchSettings('drill', 'ffa');
    check(disposed === resources.size && g.sky.visible, 'City textures or sky leaked');
    g.applyMatchSettings('city', 'ffa');
    await g.map.visual.whenReady();
    check(!g.sky.visible && g.map.group.getObjectByName('city-sky'), 'City sky did not return');
    return { nodes: reached.size, flights, pickups: pickups.length, gameplay };
  });
  if (errors.length) throw Error(errors.join('\n'));
  const { gameplay, ...counts } = result;
  assert.equal(createHash('sha256').update(gameplay).digest('hex'),
    'd213453b1849438d9bace115b024f673d6a20358cfe581d3213eaa3cdfb8a53a');
  console.log('Metro Heights gameplay, graphics presets and resource cleanup passed', counts);
} finally {
  await browser.close();
}
