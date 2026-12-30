import assert from 'node:assert/strict';
import { DynamicDrawUsage, Vector3 } from 'three';
import { GUNS, WEAPONS, reloadDuration } from '../src/config.js';
import { Game } from '../src/game.js';
import { PlantMode } from '../src/plant.js';
import { ViewModel } from '../src/viewmodel.js';

const noop = () => {};
const context = {
  transform: noop,
  fillRect: noop,
  fillText: noop,
  createRadialGradient: () => ({ addColorStop: noop }),
};
globalThis.document = { createElement: () => ({ getContext: () => context }) };

const vm = new ViewModel('#3ec1ff', null, 'scout');
const idle = { ads: false, speed: 0, onGround: true, mouseDX: 0, mouseDY: 0, sliding: false };
const tick = (frames, state = {}) => {
  for (let frame = 0; frame < frames; frame++) vm.update(1 / 60, { ...idle, ...state });
};
const fingers = hand => hand.hand.children.find(mesh => mesh.geometry.attributes.position.usage === DynamicDrawUsage);
const sample = (hand, attribute) => Array.from(fingers(hand).geometry.attributes[attribute].array);
// Warm skin is exposed only on the fingerless variant.
const hasSkin = colors => colors.some((value, i) => i % 3 === 0 && value > colors[i + 2] * 2);

// Each digit occupies one fifth of the mesh, regardless of glove detail.
function fingerMotion(hand, rest) {
  const positions = fingers(hand).geometry.attributes.position.array;
  assert.equal(positions.length, rest.length);
  const stride = positions.length / 5;
  return Array.from({ length: 5 }, (_, digit) => {
    let distance = 0;
    for (let i = digit * stride; i < (digit + 1) * stride; i++) {
      distance = Math.max(distance, Math.abs(positions[i] - rest[i]));
    }
    return distance;
  });
}

const allHands = [...Object.values(vm.models).flatMap(model => model.hands), vm.rig.hand];
assert.ok(allHands.every(hand => fingers(hand)?.parent === hand.hand), 'Finger meshes remain attached after weapon batching');
const scoutColors = allHands.map(hand => sample(hand, 'color'));

// Local players have no third-person Avatar on their own client.
const game = Object.create(Game.prototype);
const local = { id: 'local', isLocal: true, team: 'B', character: 'scout', avatar: null };
Object.assign(game, { vm, local, players: new Map([[local.id, local]]) });
const plant = Object.assign(Object.create(PlantMode.prototype), { g: game, atk: 'A' });
game.plant = plant;
plant._setAttackingTeam('B');
assert.equal(vm.character, 'terrorist');
for (const [index, hand] of allHands.entries()) {
  const fingerless = sample(hand, 'color');
  assert.notDeepEqual(fingerless, scoutColors[index]);
  assert.ok(hasSkin(fingerless) && !hasSkin(scoutColors[index]));
  assert.ok(sample(hand, 'position').every(Number.isFinite));
}
plant._setAttackingTeam('A');
assert.equal(vm.character, 'scout');
for (const [index, hand] of allHands.entries()) assert.deepEqual(sample(hand, 'color'), scoutColors[index]);

for (const id of GUNS) {
  vm.setWeapon(id, true);
  const model = vm.models[id];
  tick(1);
  const triggerGrip = sample(model.right, 'position');
  vm.fire(id);
  tick(1);
  const [index, ...others] = fingerMotion(model.right, triggerGrip);
  assert.ok(index > .002 && others.every(d => d === 0), id + ' curls only its trigger finger');
  tick(15);
  assert.deepEqual(sample(model.right, 'position'), triggerGrip);

  const supportGrip = sample(model.support, 'position');
  const duration = reloadDuration(WEAPONS[id], 2);
  vm.startReload(duration, 2);
  let opened = false;
  for (let frame = 0; frame < Math.ceil(duration * 60); frame++) {
    tick(1);
    if (!opened) opened = fingerMotion(model.support, supportGrip).every(d => d > .002);
  }
  assert.ok(opened, id + ' moves all five support fingers during reload');
  assert.deepEqual(sample(model.support, 'position'), supportGrip);
  tick(90, { ads: true });
  assert.ok(vm.holder.position.distanceTo(new Vector3().copy(model.ads)) < .001, id + ' returns to its ADS anchor');
  tick(90);
}

vm.setWeapon('knife', true);
const knifeGrip = sample(vm.models.knife.right, 'position');
vm.inspect();
tick(45);
assert.notDeepEqual(sample(vm.models.knife.right, 'position'), knifeGrip);
assert.ok(vm.models.knife.knife.position.length() > .1, 'Knife clears the fingers during the flip');
tick(70);
assert.deepEqual(sample(vm.models.knife.right, 'position'), knifeGrip);
assert.equal(vm.models.knife.knife.position.length(), 0);

vm.inspect();
tick(45);
vm.slash();
tick(1);
assert.equal(vm.models.knife.knife.position.length(), 0, 'Slashing interrupts the flip and restores the knife');
assert.deepEqual(sample(vm.models.knife.right, 'position'), knifeGrip);

vm.setWeapon('rifle', true);
for (const kind of ['nade', 'blink']) {
  vm.throwItem(kind);
  const hold = sample(vm.rig.hand, 'position');
  tick(8);
  assert.equal(vm.rig.g.visible, true);
  assert.equal(vm.rig[kind === 'nade' ? 'nade' : 'disc'].visible, false);
  assert.ok(fingerMotion(vm.rig.hand, hold).every(d => d > .002));
  tick(2);
  const positions = fingers(vm.rig.hand).geometry.attributes.position;
  const stride = positions.count / 5;
  const reaches = Array.from({ length: 5 }, (_, digit) => {
    let reach = 0;
    for (let i = digit * stride; i < (digit + 1) * stride; i++) reach = Math.max(reach, positions.getY(i));
    return reach;
  });
  const [index, middle, ring, little, thumb] = reaches;
  assert.ok(middle > index && middle > ring && ring > little && little > thumb, 'Open fingers have staggered lengths');
  const open = sample(vm.rig.hand, 'position');
  vm.setCharacter('terrorist');
  assert.ok(sample(vm.rig.hand, 'position').every(Number.isFinite));
  vm.setCharacter('scout');
  assert.deepEqual(sample(vm.rig.hand, 'position'), open, 'Changing gloves preserves the release pose');
  tick(30);
  assert.equal(vm.rig.g.visible, false);
  assert.equal(vm.models.rifle.left.visible, true);
}
console.log('First-person hand appearance, grip animation, ADS and Plant halftime passed.');
