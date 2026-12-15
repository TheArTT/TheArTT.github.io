import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Scene, Vector3 } from 'three';
import { Avatar } from '../src/avatar.js';
import { loadCharacterModels } from '../src/character-models.js';
import { GUNS } from '../src/config.js';
import { CHARACTERS, getCharacter } from '../src/characters.js';

// Use the shipped GLBs and stub only browser I/O and name tag drawing.
globalThis.document = {
  baseURI: new URL('../', import.meta.url).href,
  createElement: () => ({ getContext: () => ({
    measureText: () => ({ width: 50 }),
    transform() {}, beginPath() {}, rect() {}, fill() {}, fillRect() {}, fillText() {},
  }) }),
};
globalThis.ProgressEvent = class {};
globalThis.fetch = async request => new Response(await readFile(new URL(request.url)));
await loadCharacterModels();

assert.deepEqual(CHARACTERS.map(({ id }) => id), ['scout', 'terrorist']);
assert.equal(getCharacter('soldier').id, 'scout');

const scene = new Scene();
const idle = { pos: [1, 0, 2], yaw: 0, pitch: 0, vel: [0, 0, 0], alive: true, weapon: 'rifle' };
for (const { id } of CHARACTERS) {
  const avatar = new Avatar('#ffffff', id, id);
  scene.add(avatar.root);
  function pose(state, frames = 30) {
    for (let i = 0; i < frames; i++) avatar.update(1 / 60, { ...idle, ...state });
    avatar.root.updateMatrixWorld(true);
  }
  pose({});
  assert.ok(avatar.importedModel, id);
  {
    const samples = new Map();
    avatar.root.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      const { skinIndex, skinWeight } = mesh.geometry.attributes;
      for (let i = 0; i < skinIndex.count; i++) {
        assert.equal(skinWeight.getX(i), 1);
        samples.set(skinIndex.getX(i), () => mesh.getVertexPosition(i, new Vector3()));
      }
    });
    assert.equal(samples.size, 11);
    const rest = new Map([...samples].map(([joint, sample]) => [joint, sample()]));
    pose({ crouched: true, pitch: 0.4 });
    for (const [joint, sample] of samples) assert.ok(sample().distanceTo(rest.get(joint)) > 0.1);
    assert.ok(avatar.legs[0].kn.rotation.x < -1.9);
    const low = avatar.hips.position.y;
    pose({}, 1);
    assert.ok(avatar.hips.position.y > low && avatar.hips.position.y < 0.9);
    pose({});
    pose({ ads: 1 });
    assert.ok(avatar.gunPivot.position.y > 0.39);
    pose({ reload: 0.5 });
    assert.ok(avatar.gunPivot.rotation.z > 0.5);
    pose({ weapon: 'pistol' }, 1);
    assert.ok(avatar.gunPivot.rotation.x < -0.3);
    pose({ weapon: 'pistol' });
    avatar.shoot();
    pose({ weapon: 'pistol' }, 1);
    assert.ok(avatar.gunPivot.rotation.x > 0.1);
    pose({ weapon: 'pistol' });
    assert.ok(Math.abs(avatar.gunPivot.rotation.x) < 0.01);
    pose({});
  }
  for (const vel of [[0,0,-6], [0,0,6], [6,0,0], [-6,0,0], [4,0,-4]]) {
    pose({ vel }, 19);
    const before = avatar.legs[0].th.quaternion.clone();
    pose({ vel }, 7);
    assert.ok(before.angleTo(avatar.legs[0].th.quaternion) > 0.01);
  }
  pose({ airborne: true });
  assert.ok(avatar.legs[0].th.rotation.x > 0.9);
  pose({ sliding: true });
  assert.ok(avatar.legs[1].kn.rotation.x < -1.7);
  for (const weapon of GUNS) {
    pose({ weapon });
    const rest = avatar.arms[0].sh.quaternion.clone();
    pose({ weapon, reload: 0.4, shells: 3 });
    assert.ok(avatar.gunPivot.rotation.z > 0.35, id + ' ' + weapon);
    assert.ok(rest.angleTo(avatar.arms[0].sh.quaternion) > 0.15);
    pose({ weapon });
    assert.ok(Math.abs(avatar.gunPivot.rotation.z) < 0.01);
    assert.ok(rest.angleTo(avatar.arms[0].sh.quaternion) < 0.02);
  }
  for (const weapon of [...GUNS, 'knife']) {
    pose({ weapon, pitch: -0.7 });
    assert.ok(avatar[weapon].visible && avatar.head.rotation.x < 0);
  }
  avatar.shoot();
  pose({}, 1);
  assert.ok(avatar.kick > 0);
  avatar.melee();
  pose({}, 8);
  assert.ok(avatar.knife.visible && !avatar.rifle.visible);
  pose({ alive: false }, 100);
  assert.ok(!avatar.root.visible);
  pose({});
  assert.ok(avatar.root.visible && avatar.tag.visible && avatar.rifle.visible);
  assert.equal(avatar.body.rotation.x, 0);
  avatar.dispose(scene);
  assert.equal(scene.children.length, 0);
  console.log(id, 'passed');
}
