import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Scene, Vector3 } from 'three';
import { Avatar } from '../src/avatar.js';
import { loadCharacterModels } from '../src/character-models.js';
import { GUNS } from '../src/config.js';
import { CHARACTERS, getCharacter } from '../src/characters.js';

// Use the shipped GLBs and stub browser I/O.
globalThis.document = {
  baseURI: new URL('../', import.meta.url).href,
  createElement: () => ({ getContext: () => ({ transform() {}, fillRect() {}, fillText() {} }) }),
};
globalThis.ProgressEvent = class {};
globalThis.self = globalThis;
globalThis.createImageBitmap = async blob => {
  assert.equal(blob.type, 'image/png');
  const png = Buffer.from(await blob.arrayBuffer());
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};
const fetchBlob = globalThis.fetch;
globalThis.fetch = async request => {
  const url = new URL(request.url ?? request);
  if (url.protocol === 'blob:') return fetchBlob(url);
  return new Response(await readFile(url));
};
await loadCharacterModels();

assert.deepEqual(CHARACTERS.map(({ id }) => id), ['scout', 'terrorist']);
assert.equal(getCharacter('soldier').id, 'scout');

const scene = new Scene();
const idle = { pos: [1, 0, 2], yaw: 0, pitch: 0, vel: [0, 0, 0], alive: true, weapon: 'rifle' };
for (const { id } of CHARACTERS) {
  const avatar = new Avatar('#ffffff', id);
  scene.add(avatar.root);
  assert.equal(avatar.root.children.some(child => child.isSprite), false);
  function pose(state, frames = 30) {
    for (let i = 0; i < frames; i++) avatar.update(1 / 60, { ...idle, ...state });
    avatar.root.updateMatrixWorld(true);
  }
  pose({});
  assert.ok(avatar.importedModel, id);
  {
    const samples = new Map();
    let blended = false, textured = false;
    avatar.root.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      const { skinIndex, skinWeight } = mesh.geometry.attributes;
      if (mesh.material.map && mesh.geometry.attributes.uv) textured = true;
      for (let i = 0; i < skinIndex.count; i++) {
        let total = 0;
        for (let k = 0; k < 4; k++) {
          const weight = skinWeight.getComponent(i, k);
          if (!weight) continue;
          assert.ok(weight > 0 && skinIndex.getComponent(i, k) < avatar.skeleton.bones.length);
          total += weight;
        }
        assert.ok(Math.abs(total - 1) < 1e-5);
        if (skinWeight.getX(i) < 1) blended = true;
        samples.set(skinIndex.getX(i), () => mesh.getVertexPosition(i, new Vector3()));
      }
    });
    assert.equal(blended, id === 'scout');
    if (id === 'scout') assert.ok(textured, 'SWAT retains the face and sleeve details');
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
    if (id === 'scout') {
      for (const pitch of [-0.5, 0, 0.5]) {
        pose({ pitch, ads: 1 });
        const hand = avatar.arms[1].el.localToWorld(new Vector3(0, -0.325, -0.055));
        const grip = avatar.rifle.localToWorld(new Vector3(0, -0.09, 0.06));
        assert.ok(hand.distanceTo(grip) < 0.05, 'SWAT keeps the rifle grip in hand while aiming');
      }
    }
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
  assert.ok(avatar.root.visible && avatar.rifle.visible);
  assert.equal(avatar.body.rotation.x, 0);
  avatar.dispose(scene);
  assert.equal(scene.children.length, 0);
  console.log(id, 'passed');
}
