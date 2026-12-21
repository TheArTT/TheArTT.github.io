import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_FILES = {
  scout: ['SWAT_Operator.glb', '2af548bd'],
  terrorist: ['Strike.glb', 'a6978ecf'],
};

let models = null;
let loading = null;

// Both GLBs are batched by material and weighted in the joint order used
// by bindCharacterModel. Turn their +Z bind poses toward the game's -Z.
function prepareModel(gltf, id) {
  const model = new THREE.Group();
  model.name = id;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(object => {
    if (!object.isSkinnedMesh) return;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.rotateY(Math.PI);
    const mesh = new THREE.SkinnedMesh(geometry, object.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
  });
  if (!model.children.length) throw new Error(`Missing skinned mesh for ${id}`);
  return model;
}

const MODEL_CACHE = 'hoptown-character-models';

async function parsePackedModel(loader, buffer, assetPath) {
  // Some hosts apply HTTP content encoding to .gz files automatically.
  const signature = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  if (signature[0] === 0x1f && signature[1] === 0x8b) {
    const decoded = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(decoded).arrayBuffer();
  }
  return loader.parseAsync(buffer, assetPath);
}

async function loadModel(loader, file, revision) {
  const url = new URL(`assets/characters/${file}`, document.baseURI);
  if (typeof DecompressionStream !== 'function') return loader.loadAsync(url.href);

  const packed = `${url.href}.gz?v=${revision}`;
  const assetPath = new URL('.', url).href;
  const cache = await globalThis.caches?.open(MODEL_CACHE).catch(() => undefined);
  const cached = await cache?.match(packed).catch(() => undefined);
  if (cached) {
    try {
      return await parsePackedModel(loader, await cached.arrayBuffer(), assetPath);
    } catch {
      await cache.delete(packed).catch(() => {});
    }
  }

  try {
    const response = await fetch(packed);
    if (!response.ok) throw new Error(`Model download returned ${response.status}`);
    const buffer = await response.arrayBuffer();
    const model = await parsePackedModel(loader, buffer, assetPath);
    if (cache) {
      // Save only successfully parsed files. Cache failures never block play.
      cache.put(packed, new Response(buffer)).catch(() => {});
    }
    return model;
  } catch {
    return loader.loadAsync(url.href);
  }
}

export function loadCharacterModels() {
  if (models) return Promise.resolve(models);
  if (!loading) {
    const loader = new GLTFLoader();
    loading = Promise.all(Object.entries(MODEL_FILES).map(async ([id, [file, revision]]) => {
      const gltf = await loadModel(loader, file, revision);
      return [id, prepareModel(gltf, id)];
    })).then(entries => {
      models = Object.fromEntries(entries);
      return models;
    }).catch(error => {
      loading = null;
      throw error;
    });
  }
  return loading;
}

export function bindCharacterModel(avatar) {
  const template = models?.[avatar.character];
  if (!template) return;
  const joints = [
    avatar.hips, avatar.torso, avatar.head,
    ...avatar.legs.flatMap(({ th, kn }) => [th, kn]),
    ...avatar.arms.flatMap(({ sh, el }) => [sh, el]),
  ];
  avatar.root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(joints);
  const model = template.clone();
  for (const mesh of model.children) {
    mesh.bind(skeleton, new THREE.Matrix4());
    // Bound every pose without scanning the skinned vertices each frame.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7);
  }
  avatar.body.add(model);
  return skeleton;
}

export function hasCharacterModel(id) {
  return !!models?.[id];
}
