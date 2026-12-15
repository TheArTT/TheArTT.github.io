import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { World } from '../src/physics.js';
import { GUNS, WEAPONS, PLAYER, reloadDuration } from '../src/config.js';
import { tracePlayer, hitDamage } from '../src/combat.js';

// Shoot from the front and from the same angle after a quarter turn.
for (const crouch of [false, true]) {
  const y = crouch ? 0.55 : 0;
  for (const [part, x, height] of [
    ['head', 0, 1.65 - y], ['body', 0, 1.2 - y], ['arm', -0.33, 1.25 - y],
    ['hand', 0.17, 1.23 - y], ['leg', 0.13, 0.3], ['foot', -0.12, 0.08],
  ]) {
    const pos = [2, 1, 3];
    assert.equal(tracePlayer([2+x, 1+height, -5], [0,0,1], pos, 0, crouch)?.part, part);
    assert.equal(tracePlayer([-6, 1+height, 3-x], [1,0,0], pos, Math.PI/2, crouch)?.part, part);
  }
}
assert.equal(tracePlayer([0,1.62,5], [0,0,-1], [0,0,0], 0, true), null);

// Run actual Game combat methods without a renderer or random spread.
function arena(weapon) {
  const player = (id, z) => ({
    id, isBot: true, owner: 'host', alive: true, hp: PLAYER.maxHealth, protectUntil: 0,
    ms: { pos: [0,0,z], vel: [0,0,0], onGround: true }, yaw: 0, bloom: 0,
    weapon, mag: { [weapon]: WEAPONS[weapon].mag }, nextShot: 0, reloadUntil: 0,
  });
  const shooter = player('a', 10), target = player('b', 0);
  const deaths = [];
  const g = Object.assign(Object.create(Game.prototype), {
    mode: 'ffa', selfId: 'host', time: 10, match: { phase: 'play' }, rules: { respawn: 3 },
    world: new World(), local: shooter, view: { shake: 0 }, bots: [],
    players: new Map([[shooter.id, shooter], [target.id, target]]),
    effects: { blood() {}, tracer() {}, explosion() {}, impact() {}, hole() {}, burst() {} },
    brk: { blast() {} }, _jitter: d => d, onDeath: msg => deaths.push(msg),
  });
  g.world.build();
  return { g, shooter, target, deaths };
}

const bodyShots = { rifle: 5, smg: 6, shotgun: 1, sniper: 2, bazooka: 1, atlas: 4, pistol: 4, hcannon: 2, wasp: 7 };
assert.equal(new Set(GUNS.map(id => WEAPONS[id].damage)).size, GUNS.length);
for (const id of GUNS) {
  const w = WEAPONS[id];
  const damage = part => hitDamage(w, part, 1);
  assert.equal(Math.ceil(100 / (damage('body') * (w.pellets || 1))), bodyShots[id], id);
  assert.ok(damage('body') > damage('leg') && damage('leg') > damage('arm'));
  assert.ok(damage('arm') > damage('hand') && damage('hand') > damage('foot'));
  assert.equal(hitDamage(w, 'body', 120, 0.5), (w.minDamage ?? w.damage) * 0.5);

  const { g, shooter, target, deaths } = arena(id);
  g.plant = { frozen: false };
  target.armour = 100;
  if (w.rocket) {
    g._stepRocket({ auth: true, owner: shooter.id, pos: g.eyeOf(shooter), dir: [0,0,-1], fuse: 1 }, 0.3);
  } else {
    shooter.ms.pos[2] = 100;
    g.fire(shooter, 0, 0, 0);
    assert.equal(shooter.nextShot, g.time + w.interval);
  }
  assert.equal(target.hp, 0, id);
  assert.deepEqual(deaths.map(d => d.h), [1], id);

  shooter.mag[id] = 0;
  g.reload(shooter);
  assert.equal(shooter.reloadUntil, g.time + reloadDuration(w));
  g.time = shooter.reloadUntil - 0.01;
  g._advanceReload(shooter);
  if (!w.shells) assert.equal(g.canShoot(shooter), false);
  g.time = shooter.reloadUntil;
  g._advanceReload(shooter);
  assert.equal(shooter.mag[id], w.mag);
  assert.ok(g.canShoot(shooter));
}

{
  const { g, shooter, target } = arena('rifle');
  shooter.ms.pos[2] = 65;
  const wall = g.world.add([-1,0,3], [1,3,3.1]);
  g.world.build();
  assert.equal(g._trace(shooter, g.eyeOf(shooter), [0,0,-1]).target, null);
  wall.mat = 'plywood';
  g.fire(shooter, 0, Math.atan2(1 - PLAYER.eye, 65), 1);
  assert.equal(target.hp, 91); // 16 at long range, times 0.55 through plywood
}

{
  const { g, shooter, target, deaths } = arena('shotgun');
  shooter.mag.shotgun = 0;
  g.reload(shooter);
  g.time += 0.6;
  g._advanceReload(shooter);
  assert.equal(shooter.mag.shotgun, 0);
  g.time += 0.05;
  g._advanceReload(shooter);
  assert.equal(shooter.mag.shotgun, 1);
  assert.ok(g.canShoot(shooter));
  let pellet = 0;
  g._jitter = () => ++pellet === 9 ? [0,0,-1] : g.forward(0, -0.06);
  g.fire(shooter, 0, 0, 0);
  assert.equal(target.hp, 0);
  assert.deepEqual(deaths.map(d => d.h), [1]);
  assert.equal(shooter.reloadStart, g.time);
}

{
  const { g, shooter, target } = arena('bazooka');
  g.plant = { frozen: false };
  target.armour = 100;
  g._stepRocket({ auth: true, owner: shooter.id, pos: [0,1,10], dir: [0,0,-1], fuse: 1 }, 0.3);
  assert.equal(target.hp, 20, 'one armoured direct hit, no double splash');
  assert.equal(target.armour, 20);
}

{
  const { g, shooter, target } = arena('pistol');
  const headshot = () => g.damage(target, 100, shooter.id, 'pistol', true);
  target.protectUntil = g.time + 1;
  headshot();
  target.protectUntil = 0;
  g.plant = { frozen: true };
  headshot();
  g.plant.frozen = false;
  g.mode = 'tdm';
  shooter.team = target.team = 'A';
  headshot();
  target.team = 'B';
  target.afk = true;
  headshot();
  assert.equal(target.hp, 100);
}
console.log('Damage, hit zones, protections and reloads passed for all guns.');
