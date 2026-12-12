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

// Scout packs separate pieces into material meshes. Weld coincident
// vertices for connectivity only, preserving the original normals and colors.
function islands(geometry) {
  const pos = geometry.attributes.position;
  const parent = new Int32Array(pos.count);
  const points = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].join(',');
    if (!points.has(key)) points.set(key, i);
    parent[i] = points.get(key);
  }
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  const indices = geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const first = root(indices[i]);
    parent[root(indices[i+1])] = first;
    parent[root(indices[i+2])] = first;
  }
  const parts = new Map();
  for (const index of indices) {
    const key = root(index);
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(index);
  }
  return parts.values();
}

// Both uploads are in metres, standing at the origin and facing +Z.
// Keep each piece rigid so seams, buckles and pads move with their limb.
function jointFor({ x, y, z }) {
  const side = x < 0 ? 0 : 2;
  const width = Math.abs(x);
  if (y > 1.5 && z < 0.21) return 2;
  if (width > (y < 0.86 ? 0.28 : 0.235) && y > 0.7 && y < 1.47) {
    return 7 + side + (y < 1.13 ? 1 : 0);
  }
  if (y < 0.84) return 3 + side + (y < 0.55 ? 1 : 0);
  return y < 1.01 ? 0 : 1;
}

function skinGeometry(geometry, id) {
  const position = geometry.attributes.position;
  const joints = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  const point = new THREE.Vector3();
  const bounds = new THREE.Box3();
  const pieces = id === 'scout' ? islands(geometry) : [geometry.index.array];
  for (const piece of pieces) {
    bounds.makeEmpty();
    for (const i of piece) bounds.expandByPoint(point.fromBufferAttribute(position, i));
    const joint = jointFor(bounds.getCenter(point));
    for (const i of piece) {
      joints[i * 4] = joint;
      weights[i * 4] = 1;
    }
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
}

function prepareModel(gltf, id) {
  const source = gltf.scene;
  source.updateMatrixWorld(true);
  const buckets = new Map();
  source.traverse(object => {
    if (!object.isMesh || !object.geometry || !object.material) return;
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.rotateY(Math.PI);
    geometry.deleteAttribute('uv');
    skinGeometry(geometry, id);
    const attributes = Object.keys(geometry.attributes).sort().join(',');
    const key = `${material.uuid}|${attributes}|${geometry.index ? 'indexed' : 'unindexed'}`;
    if (!buckets.has(key)) buckets.set(key, { material, geometries: [] });
    buckets.get(key).geometries.push(geometry);
  });

  const model = new THREE.Group();
  model.name = id;
  for (const { material, geometries } of buckets.values()) {
    const merged = geometries.length > 1 ? mergeGeometries(geometries, false) : geometries[0];
    if (merged) {
      merged.computeBoundingSphere();
      const mesh = new THREE.SkinnedMesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      model.add(mesh);
      for (const geometry of geometries) if (geometry !== merged) geometry.dispose();
    } else {
      // Keep the source parts if a future asset adds incompatible vertex data.
      for (const geometry of geometries) {
        const mesh = new THREE.SkinnedMesh(geometry, material);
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
