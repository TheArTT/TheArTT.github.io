import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto((process.env.GAME_URL || 'http://localhost:8123/') + '?test&nopreview');
  await page.waitForSelector('#map-sel [data-map="jungle"]');
  const result = await page.evaluate(async () => {
    const { makeMoveState, emptyInput, stepMovement } = await import('/src/movement.js');
    const { SIM_DT, PLAYER } = await import('/src/config.js');
    const check = (ok, msg) => { if (!ok) throw Error(msg); };
    document.querySelector('#map-sel [data-map="jungle"]').click();
    document.getElementById('bots').value = 3;
    await window.__start('offline');
    const g = window.__hoptown.game;
    const { nav: { nodes }, spawns, pickups, stairs, flags, plant, afkSpawns } = g.map;
    const reached = new Set([0]);
    for (const i of reached) for (const j of nodes[i].links) reached.add(j);
    check(reached.size === nodes.length, 'Disconnected navigation graph');
    const points = [...spawns, ...afkSpawns, ...Object.values(flags), ...plant.sites.map(s => s.mark),
      ...nodes.map(n => n.p), ...pickups.map(i => [i.x, i.y, i.z])];
    for (const [x, y, z] of points) {
      const r = PLAYER.radius;
      check(!g.world.overlaps([x - r, y + .05, z - r], [x + r, y + PLAYER.height, z + r]), 'Blocked ' + [x, y, z]);
      check(g.world.overlaps([x - .1, y - .1, z - .1], [x + .1, y + .01, z + .1]), 'No floor ' + [x, y, z]);
    }
    // A sight line can graze a tree or a dock post even when a player cannot fit.
    let routes = 0, flights = 0;
    for (const node of nodes) {
      check(node.links.length > 1, 'Dead end at ' + node.id);
      for (const j of node.links) {
        const [x, y, z] = node.p, [tx, ty, tz] = nodes[j].p;
        const state = makeMoveState(node.p);
        const input = { ...emptyInput(), yaw: Math.atan2(x - tx, z - tz), fwd: 1 };
        const distance = () => Math.hypot(state.pos[0] - tx, state.pos[1] - ty, state.pos[2] - tz);
        for (let t = 0; t < 3 && distance() > .18; t += SIM_DT) stepMovement(state, input, SIM_DT, g.world);
        check(distance() <= .18, node.id + ' cannot reach ' + nodes[j].id);
        routes++;
        if (Math.abs(y - ty) > PLAYER.stepHeight) flights++;
      }
    }
    check(flights === 2 * stairs.length && stairs.length === 7, 'Missing stair routes');
    for (const pad of g.world.pads) {
      const start = pad.min.map((v, i) => i === 1 ? pad.max[1] : (v + pad.max[i]) / 2);
      const state = makeMoveState(start);
      for (let t = 0; t < 3 && !state.onGround; t += SIM_DT) stepMovement(state, emptyInput(), SIM_DT, g.world);
      check(state.onGround && Math.abs(state.pos[1] - 5) < .01, 'Missed landing from ' + start);
    }
    for (const mode of ['tdm', 'ctf', 'plant', 'ffa']) {
      g.applyMatchSettings('jungle', mode);
      check(g.map.id === 'jungle' && g.mode === mode, 'Wrong map in ' + mode);
      if (mode === 'plant') for (const site of plant.sites) check(g.plant.siteAt(site.mark) === site.id, 'Site ' + site.id);
    }
    return { nodes: reached.size, routes, flights, pads: g.world.pads.length, spawns: spawns.length, pickups: pickups.length };
  });
  if (errors.length) throw Error(errors.join('\n'));
  console.log(result);
} finally {
  await browser.close();
}
