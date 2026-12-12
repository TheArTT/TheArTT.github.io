import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODEL_FILES = {
  scout: 'Scout-HD.glb',
  soldier: 'SoldierHD.glb',
};
const TARGET_HEIGHT = 1.9;

let models = null;
let loading = null;

function prepareModel(gltf, id) {
  const source = gltf.scene;
  source.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(source);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw new Error(`Character model ${id} has no height`);

  const scale = TARGET_HEIGHT / size.y;
  const buckets = new Map();
  source.traverse(object => {
    if (!object.isMesh || !object.geometry || !object.material) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.translate(-center.x, -bounds.min.y, -center.z);
    geometry.scale(scale, scale, scale);
    const attributes = Object.keys(geometry.attributes).sort().join(',');
    const key = `${material.uuid}|${attributes}|${geometry.index ? 'indexed' : 'unindexed'}`;
    if (!buckets.has(key)) buckets.set(key, { material, geometries: [] });
    buckets.get(key).geometries.push(geometry);
  });

  const model = new THREE.Group();
  model.name = id;
  model.userData.height = TARGET_HEIGHT;
  model.userData.frontYaw = Math.PI;
  for (const { material, geometries } of buckets.values()) {
    const merged = geometries.length > 1 ? mergeGeometries(geometries, false) : geometries[0];
    if (merged) {
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      model.add(mesh);
      for (const geometry of geometries) if (geometry !== merged) geometry.dispose();
    } else {
      // Keep the source parts if a future asset adds incompatible vertex data.
      for (const geometry of geometries) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        model.add(mesh);
      }
    }
  }

  source.traverse(object => { if (object.isMesh) object.geometry.dispose(); });
  return model;
}

export function loadCharacterModels() {
  if (models) return Promise.resolve(models);
  if (!loading) {
    const loader = new GLTFLoader();
    loading = Promise.all(Object.entries(MODEL_FILES).map(async ([id, file]) => {
      const url = new URL(`assets/characters/${file}`, document.baseURI).href;
      const gltf = await loader.loadAsync(url);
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

export function cloneCharacterModel(id) {
  return models?.[id]?.clone(true) || null;
}
