import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { MOVE, PLAYER, SIM_DT } from '../src/config.js';
import { World } from '../src/physics.js';
import { createKit } from '../src/mapkit.js';
import { emptyInput, fallDamage, makeMoveState, stepMovement } from '../src/movement.js';
import { buildMap, loadBinds } from '../src/keybinds.js';
import { EXTRA_SPEED } from '../src/point-shop.js';

const world = new World();
world.add([-30, -1, -30], [30, 0, 30]);
world.build();
function runSpeed(moveBoost, ads) {
  const state = makeMoveState();
  state.onGround = true;
  for (let frame = 0; frame < 110; frame++) {
    stepMovement(state, { ...emptyInput(), fwd: 1, moveBoost, ads }, SIM_DT, world);
  }
  return Math.hypot(state.vel[0], state.vel[2]);
}
for (const ads of [false, true]) {
  assert(Math.abs(runSpeed(EXTRA_SPEED.multiplier, ads) / runSpeed(1, ads) - 1.6) < 0.0001);
}

for (const simple of [false, true]) {
  const state = makeMoveState();
  state.onGround = true;
  stepMovement(state, { ...emptyInput(), jump: true, bigJump: true }, SIM_DT, world, simple);
  assert(state.events.includes('bigJump'));
  assert(state.vel[1] > 6 * MOVE.jumpVel);
  let peak = 0;
  let peakTime = 0;
  for (let frame = 2; !state.onGround && frame < 300; frame++) {
    const vy = state.vel[1];
    stepMovement(state, emptyInput(), SIM_DT, world, simple);
    if (state.pos[1] > peak) {
      peak = state.pos[1];
      peakTime = frame * SIM_DT;
    }
    if (vy < 0 && !state.onGround) assert(Math.abs(state.vel[1] - vy + MOVE.gravity * SIM_DT) < 1e-8);
  }
  assert(Math.abs(peak - 30) < 0.05);
  assert(Math.abs(peakTime - 0.5) < 0.02);
  assert(state.onGround && fallDamage(state) >= PLAYER.maxHealth);
  for (let i = 0; i < 50; i++) stepMovement(state, emptyInput(), SIM_DT, world, simple);
  stepMovement(state, { ...emptyInput(), jump: true }, SIM_DT, world, simple);
  assert(state.events.includes('jump') && state.vel[1] < MOVE.jumpVel);
}

const falling = makeMoveState([0, 4, 0]);
stepMovement(falling, { ...emptyInput(), jump: true, bigJump: true }, SIM_DT, world);
assert.deepEqual(falling.events, ['djump']);
const ceiling = world.add([-2, 2.8, -2], [2, 3.2, 2]);
world.build();
const blocked = makeMoveState();
blocked.onGround = true;
stepMovement(blocked, { ...emptyInput(), jump: true, bigJump: true }, SIM_DT, world);
while (blocked.bigJumpRising) stepMovement(blocked, emptyInput(), SIM_DT, world);
assert(blocked.pos[1] <= 1 && blocked.vel[1] === 0);
ceiling.off = true;
const chute = makeMoveState();
chute.onGround = true;
stepMovement(chute, { ...emptyInput(), jump: true, bigJump: true }, SIM_DT, world);
for (let i = 0; !chute.onGround && i < 1500; i++) {
  stepMovement(chute, { ...emptyInput(), parachute: true }, SIM_DT, world);
}
assert(chute.onGround && fallDamage(chute) === 0);

const arena = new World();
arena.add([-10, 7, -10], [10, 8, 10]);
createKit(arena).perimeter(10, 10, 30, 'brick');
arena.build();
const runner = makeMoveState([4, 8, 0]);
runner.onGround = true;
runner.vel[0] = 13;
stepMovement(runner, { ...emptyInput(), jump: true, bigJump: true }, SIM_DT, arena);
for (let i = 0; !runner.onGround && i < 300; i++) {
  stepMovement(runner, { ...emptyInput(), right: 1 }, SIM_DT, arena);
}
assert(runner.onGround && runner.pos[0] < 10, 'An elevated Big Jump stays inside the arena');
assert.equal(buildMap(loadBinds({ map: ['KeyN'] })).get('KeyN'), 'KeyM');
assert.equal(buildMap(loadBinds({ points: ['KeyZ'] })).get('KeyZ'), 'KeyN');
console.log('Big Jump movement, collision, fall damage, parachute and bindings passed');

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const room = 'PT' + Math.random().toString(36).slice(2, 7).toUpperCase();
async function checkPointsLayout(page) {
  assert(await page.evaluate(() => {
    const points = document.getElementById('points-hud').getBoundingClientRect();
    const slots = document.getElementById('slots').getBoundingClientRect();
    const weapon = document.getElementById('weapon').getBoundingClientRect();
    const round = document.getElementById('plantbar').getBoundingClientRect();
    return points.height >= 55 && points.bottom < slots.top &&
      points.left === weapon.left && points.right === weapon.right && points.right <= innerWidth &&
      (!round.height || round.bottom < points.top);
  }));
}

async function open(name) {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 900, height: 600 });
  await page.evaluateOnNewDocument(() => {
    HTMLCanvasElement.prototype.requestPointerLock = () => Promise.resolve();
  });
  await page.goto((process.env.HOPTOWN_TEST_URL || 'http://127.0.0.1:8123/') + '?test&local&nopreview');
  await page.evaluate(async (name, room) => {
    document.getElementById('name').value = name;
    document.getElementById('room').value = room;
    document.getElementById('bots').value = 1;
    document.getElementById('kblock').checked = false;
    document.querySelector('#mode-seg [data-m="ffa"]').click();
    document.querySelector('#quality-seg [data-q="low"]').click();
    await window.__start('online');
    const g = window.__hoptown.game;
    g.forceInput = true;
    g.render = () => {};
    g.local.protectUntil = Infinity;
  }, name, room);
  return page;
}

try {
  const host = await open('Host');
  const guest = await open('Guest');
  await host.waitForFunction(() => {
    const g = window.__hoptown.game;
    return g.isHost && [...g.players.values()].some(p => p.name === 'Guest' && p.alive);
  }, { polling: 100 });
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    if (g.match.phase === 'warmup') {
      g.match.t = 0;
      g._hostMatch(0);
    }
  });
  await guest.bringToFront();
  await guest.waitForFunction(() => !window.__hoptown.game.isHost && window.__hoptown.game.match.phase === 'play');
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel .gp-item:disabled');
  assert.match(await guest.$eval('#panel', el => el.textContent), /Standard 100 · Knife 250 · Headshot 200 · Explosive 150/);
  assert.match(await guest.$eval('#panel .gp-item', el => el.textContent), /500 points/);
  assert.match(await guest.$eval('#panel [data-i="1"]', el => el.textContent), /Extra HP\s*750 points/);
  assert.match(await guest.$eval('#panel [data-i="2"]', el => el.textContent), /Extra Blink\s*200 points · 0\/10 stored/);
  assert.match(await guest.$eval('#panel [data-i="3"]', el => el.textContent), /Extra Frag\s*250 points · 0\/10 stored/);
  assert.match(await guest.$eval('#panel [data-i="4"]', el => el.textContent), /Extra Speed\s*565 points/);
  assert.match(await guest.$eval('#panel [data-i="5"]', el => el.textContent), /Deadpool\s*650 points/);
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    const bot = g.bots[0].p;
    const oldPoints = player.points;
    g.onDeath({ v: bot.id, k: player.id, seq: 100 }, player.id);
    if (player.points !== oldPoints) throw Error('A peer cannot report a death for another owner');
    for (let i = 0; i < 5; i++) {
      g.spawn(bot);
      g.kill(bot, player.id, 'rifle', false);
      if (player.points !== (i + 1) * 100) throw Error('Each enemy kill should award 100 points');
      if (i === 3) {
        g._buyPointItem(player, { id: 'bigJump', previous: null });
        if (player.points !== 400 || player.pointItems.bigJump) throw Error('400 points should not buy Big Jump');
      }
    }
    g.onDeath({ v: bot.id, k: player.id, seq: bot.lastDeathSerial });
    if (player.points !== 500) throw Error('Each enemy death should count once');
  });
  await guest.waitForFunction(() => document.getElementById('points-balance').textContent === '500');
  assert.equal(await guest.$eval('#points-progress', el => el.textContent), 'BIG JUMP · 500/500');
  assert.equal(await guest.$eval('#points-hud', el => el.style.getPropertyValue('--point-step')), '20%');
  await guest.click('#panel .gp-item:enabled');
  await guest.waitForFunction(() => document.getElementById('points-ready').textContent === 'BIG JUMP READY');
  assert.equal(await guest.$eval('#points-balance', element => element.textContent), '0');
  await checkPointsLayout(guest);
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    g.local.ms.onGround = true;
    g.input.keys.add('Space');
    g.update(1 / 120);
    g.input.keys.delete('Space');
  });
  await host.waitForFunction(() => {
    const g = window.__hoptown.game;
    return [...g.players.values()].find(p => p.name === 'Guest')?.pointItems.bigJump?.used;
  }, { polling: 100 });
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    g.spawn(g.local);
    g.local.protectUntil = Infinity;
  });
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    const bot = g.bots[0].p;
    for (let i = 0; i < 2; i++) {
      g.spawn(bot);
      g.kill(bot, player.id, 'knife', false);
      if (player.points !== (i + 1) * 250) throw Error('Each knife kill should award 250 points');
    }
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel .gp-item:enabled');
  await guest.keyboard.press('1');
  await guest.waitForFunction(() => document.getElementById('points-ready').textContent === 'BIG JUMP READY');
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });

  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    const bot = g.bots[0].p;
    for (let i = 0; i < 3; i++) {
      g.spawn(bot);
      g.kill(bot, player.id, 'knife', false);
    }
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel [data-i="1"]:enabled');
  await guest.click('#panel [data-i="1"]');
  await guest.waitForFunction(() => {
    return document.getElementById('hp-num').textContent === '250' &&
      document.getElementById('points-balance').textContent === '0';
  });
  await guest.waitForSelector('#extra-hp-bar', { visible: true });
  assert(await guest.$eval('#panel [data-i="1"]', el => el.disabled && el.textContent.includes('Full HP')));
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const p = g.local;
    g.damage(p, 40, p.id, 'grenade', false);
    g._applyExtraHp(p.pointItems.extraHp);
    p.lastHurt = -100;
    g.update(0.1);
    if (p.hp !== 210) throw Error('A repeated grant or regeneration restored lost bonus HP');
    g.damage(p, 130, p.id, 'grenade', false);
    p.lastHurt = -100;
    for (let i = 0; i < 12; i++) g.update(0.1);
    if (p.hp !== 100) throw Error('Ordinary regeneration must stop at 100 HP');
  });
  await guest.waitForSelector('#extra-hp-bar', { hidden: true });

  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    player.points = 2200;
    g._sendRoster();
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel [data-i="2"]:enabled');
  for (let count = 1; count <= 10; count++) {
    await guest.keyboard.press('3');
    await guest.waitForFunction(count => document.getElementById('ab-blink-pips').textContent === `${count} extra`, {}, count);
  }
  await guest.waitForSelector('#panel [data-i="2"]:disabled');
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    const grant = player.pointItems.extraBlink;
    g._buyPointItem(player, { id: 'extraBlink', previous: grant.token });
    if (player.points !== 200 || g._reserveCount(player, 'extraBlink') !== 10) throw Error('The host must enforce the 10-charge cap');
  });
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const p = g.local;
    g.blinkAction(p, 0, 0);
    if (!p.blink || g._reserveCount(p, 'extraBlink') !== 10) throw Error('A ready Blink should not use an extra charge');
    g._finishBlink(p, 6);
    g.blinkAction(p, 0, 0);
    if (!p.blink || g._reserveCount(p, 'extraBlink') !== 9) throw Error('A throw during cooldown should use one extra charge');
    g.blinkAction(p, 0, 0);
    if (p.blink || g._reserveCount(p, 'extraBlink') !== 9) throw Error('Warping should not spend a second charge');
  });
  await host.waitForFunction(() => {
    const g = window.__hoptown.game;
    const p = [...g.players.values()].find(player => player.name === 'Guest');
    return g._reserveCount(p, 'extraBlink') === 9;
  }, { polling: 100 });

  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    player.points = 2700;
    g._sendRoster();
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel [data-i="3"]:enabled');
  for (let count = 1; count <= 10; count++) {
    await guest.keyboard.press('4');
    await guest.waitForFunction(count =>
      document.querySelector('#panel [data-i="3"]').textContent.includes(`${count}/10 stored`), {}, count);
  }
  await guest.waitForSelector('#panel [data-i="3"]:disabled');
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    g._buyPointItem(player, { id: 'extraFrag', previous: player.pointItems.extraFrag.token });
    if (player.points !== 200 || g._reserveCount(player, 'extraFrag') !== 10) throw Error('The host must enforce the 10-frag cap');
  });
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const p = g.local;
    const start = g.projectiles.length;
    p.nades = 1;
    g.throwGrenade(p, 0, 0);
    if (p.nades !== 0 || g._reserveCount(p, 'extraFrag') !== 10) throw Error('A regular frag should be used first');
    g.throwGrenade(p, 0, 0);
    if (p.nades !== 0 || g._reserveCount(p, 'extraFrag') !== 9 || g.projectiles.length !== start + 2) {
      throw Error('Throwing an extra frag should spend one charge and spawn a grenade');
    }
    if (g._reserveCount(p, 'extraBlink') !== 9) throw Error('Extra Frag and Extra Blink reserves should be independent');
    for (const projectile of g.projectiles.slice(start)) projectile.dead = true;
  });
  await guest.waitForFunction(() => document.getElementById('ab-nade-sub').textContent === '9 extra ready');
  await host.waitForFunction(() => {
    const g = window.__hoptown.game;
    const p = [...g.players.values()].find(player => player.name === 'Guest');
    return g._reserveCount(p, 'extraFrag') === 9;
  }, { polling: 100 });
  await guest.setViewport({ width: 360, height: 640 });
  await checkPointsLayout(guest);

  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    player.points = 1330;
    g._sendRoster();
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel [data-i="4"]:enabled');
  await guest.keyboard.press('5');
  await guest.waitForFunction(() => document.getElementById('points-balance').textContent === '765');
  assert(await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const left = g._speedBoostLeft(g.local);
    return left > 10 && left <= 12;
  }));
  await guest.waitForSelector('#panel [data-i="4"]:disabled');
  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    g._buyPointItem(player, { id: 'extraSpeed', previous: player.pointItems.extraSpeed.token, life: player.life });
    if (player.points !== 765) throw Error('A running Extra Speed boost should block a second purchase');
  });
  await guest.waitForSelector('#speed-boost', { hidden: true, timeout: 15000 });
  await guest.waitForSelector('#panel [data-i="4"]:enabled');
  await guest.keyboard.press('5');
  await guest.waitForFunction(() => document.getElementById('points-balance').textContent === '200');
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });

  await host.evaluate(() => {
    const g = window.__hoptown.game;
    const player = [...g.players.values()].find(p => p.name === 'Guest');
    player.points = 850;
    g._sendRoster();
  });
  await guest.keyboard.press('n');
  await guest.waitForSelector('#panel [data-i="5"]:enabled');
  await guest.keyboard.press('6');
  await guest.waitForFunction(() => {
    const card = document.querySelector('#panel [data-i="5"]');
    return card?.disabled && card.textContent.includes('Active') &&
      document.getElementById('points-balance').textContent === '200';
  });
  assert.match(await guest.$eval('#deadpool-boost', el => el.textContent), /^DEADPOOL · (?:1[012]|[1-9])s$/);
  await guest.waitForSelector('#speed-boost', { visible: true });
  await guest.waitForSelector('#deadpool-boost', { visible: true });
  assert(await guest.evaluate(() => {
    const badge = document.getElementById('deadpool-boost').getBoundingClientRect();
    const vitals = document.getElementById('vitals').getBoundingClientRect();
    return badge.left >= vitals.left && badge.right <= vitals.right && badge.bottom <= vitals.top;
  }));
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const p = g.local;
    const grant = p.pointItems.deadpool;
    const remaining = grant.until - performance.now() / 1000;
    if (remaining <= 10 || remaining > 12) throw Error('Deadpool should grant 12 seconds of regeneration');
    p.hp = 100;
    g.damage(p, 20, p.id, 'grenade', false);
    for (let i = 0; i < 10; i++) g.update(0.1);
    if (Math.abs(p.hp - 92) > 1e-8) throw Error('Deadpool should heal 12 HP in one second immediately after damage');
    for (let i = 0; i < 10; i++) g.update(0.1);
    if (p.hp !== 100) throw Error('Deadpool must cap healing at 100 HP');
    g.damage(p, 6, p.id, 'grenade', false);
    g.update(0.1);
    if (Math.abs(p.hp - 95.2) > 1e-8) throw Error('Deadpool should resume healing after reaching 100 HP');
    grant.until = performance.now() / 1000 + 4.5;
    g.update(0);
    if (document.getElementById('deadpool-boost').textContent !== 'DEADPOOL · 5s') throw Error('The Deadpool badge should show the remaining seconds');
    grant.until = performance.now() / 1000 - 1;
    g.update(0.1);
    if (Math.abs(p.hp - 95.2) > 1e-8) throw Error('Deadpool should stop healing after expiry');
  });
  await guest.waitForSelector('#deadpool-boost', { hidden: true });
  await guest.keyboard.press('Escape');
  await guest.waitForSelector('#panel', { hidden: true });

  await host.close();
  await guest.waitForFunction(() => window.__hoptown.game.isHost, { timeout: 15000 });
  assert.equal(await guest.$eval('#points-ready', element => element.textContent), 'BIG JUMP READY');
  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const local = g.local;
    if (g._speedBoostLeft(local) <= 0) throw Error('A running boost should survive host migration');
    g.kill(local, local.id, 'fall', false);
    if (local.points !== 200 || !g._pointItemReady('bigJump')) throw Error('Self-kills must preserve the purchase and award no point');
    g.spawn(local);
    if (g._speedBoostLeft(local) !== 0) throw Error('Extra Speed should end on death');
    if (g._reserveCount(local, 'extraBlink') !== 9) throw Error('Extra Blink charges should survive host migration and respawn');
    if (g._reserveCount(local, 'extraFrag') !== 9) throw Error('Extra Frag charges should survive host migration and respawn');
    g._applyExtraHp({ ...local.pointItems.extraHp, token: 'delayed-extra-hp' });
    if (local.hp !== 100) throw Error('A previous life cannot restore Extra HP after respawn');
    local.ms.onGround = true;
    g.input.keys.add('Space');
    g.update(1 / 120);
    g.input.keys.delete('Space');
    if (g._pointItemReady('bigJump') || !local.pointItems.bigJump.used) throw Error('The next ground jump must consume the purchase');
  });
  await guest.waitForFunction(() => !document.getElementById('points-ready').textContent);

  await guest.evaluate(() => {
    const g = window.__hoptown.game;
    const check = (condition, message) => { if (!condition) throw Error(message); };
    g.applyMatchSettings('saltworks', 'plant');
    const local = g.local;
    check(local.points === 0 && !local.pointItems.bigJump, 'New match resets points and purchases');
    check(g._reserveCount(local, 'extraBlink') === 0, 'New match resets Extra Blink charges');
    check(g._reserveCount(local, 'extraFrag') === 0, 'New match resets Extra Frag charges');
    g.match.phase = 'play';
    g.plant.startMatch();
    const bot = g.bots[0].p;
    g.plant.ph = 'live';
    bot.team = local.team;
    g.kill(bot, local.id, 'rifle', false);
    check(local.points === 0, 'No points for friendly kills');
    bot.team = local.team === 'A' ? 'B' : 'A';
    for (let i = 0; i < 5; i++) {
      g.spawn(bot);
      g.kill(bot, local.id, 'rifle', false);
    }
    const money = local.money;
    const score = local.score;
    const request = { id: 'bigJump', previous: null };
    g._buyPointItem(local, request);
    check(local.points === 0 && local.money === money && local.score === score, 'Points purchases preserve cash and score');
    g.plant._startRound();
    check(g._pointItemReady('bigJump'), 'The purchase survives a Plant round');
    local.points = 500;
    g._buyPointItem(local, request);
    check(local.points === 500, 'Only one charge can be stored');
    g._confirmPointUse(local, { id: 'bigJump', token: local.pointItems.bigJump.token });
    g._buyPointItem(local, request);
    check(local.points === 500 && !g._pointItemReady('bigJump'), 'A stale purchase request cannot buy a second charge');

    g.plant.ph = 'live';
    local.team = g.plant.atk;
    bot.team = g.plant.def;
    const killWith = (weapon, headshot) => {
      g.spawn(bot);
      g.kill(bot, local.id, weapon, headshot);
    };
    killWith('rifle', true);
    check(local.points === 700, 'A headshot should award 200 points');
    killWith('grenade', false);
    check(local.points === 850, 'A grenade kill should award 150 points');
    killWith('bazooka', false);
    check(local.points === 1000, 'A rocket kill should award 150 points');
    killWith('bazooka', true);
    check(local.points === 1200, 'A direct rocket headshot should award only the headshot rate');

    const site = g.plant.cfg.sites[0].mark;
    g.plant.ch = { s: 'carried', c: local.id };
    g.plant.hostAction(local.id, 'plant', site);
    check(g.plant.ch.planter === local.id, 'The charge remembers who planted it');
    g.spawn(bot);
    bot.ms.pos = [...site];
    g.plant.ch.s = 'blown';
    g.plant.ph = 'post';
    const chargeMoney = local.money;
    const chargeScore = local.score;
    g.plant._blast();
    check(!bot.alive && local.points === 1350, 'A detonation should award the planter 150 points per enemy killed');
    check(local.money === chargeMoney && local.score === chargeScore, 'Charge points stay separate from cash and score');
    g.plant._startRound();
    local.nades = local.inv.nades = 0;
    g._buyPointItem(local, { id: 'extraFrag', previous: null });
    check(g._reserveCount(local, 'extraFrag') === 1, 'Extra Frag can be purchased with points in Plant');
    g.throwGrenade(local, 0, 0);
    check(g._reserveCount(local, 'extraFrag') === 1, 'Plant buy time prevents throwing a frag');
    const speedPurchase = { id: 'extraSpeed', previous: null, life: local.life };
    g._buyPointItem(local, speedPurchase);
    check(!local.pointItems.extraSpeed, 'Plant buy time should not start a speed boost');
    g.plant.ph = 'live';
    const plantMoney = local.money;
    g.throwGrenade(local, 0, 0);
    check(g._reserveCount(local, 'extraFrag') === 0 && local.inv.nades === 0 && local.money === plantMoney,
      'Extra Frag is usable in Plant without consuming the cash inventory');
    const priorPoints = local.points;
    g._buyPointItem(local, speedPurchase);
    check(local.points === priorPoints - 565 && g._speedBoostLeft(local) > 11 && local.money === plantMoney,
      'Extra Speed is usable during a live Plant round without spending cash');
  });
  await guest.waitForSelector('#plantbar', { visible: true });
  await checkPointsLayout(guest);
  assert.deepEqual(errors, []);
  console.log('Online scoring and shop, host migration, match reset and Plant economy passed');
} finally {
  await browser.close();
}
