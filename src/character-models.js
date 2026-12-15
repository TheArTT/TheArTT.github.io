import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODEL_FILES = {
  scout: ['Scout-HD.glb', '8df5b4e2'],
  terrorist: ['CinderPro.glb', '02d9a8ae'],
};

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

function skinScout(geometry) {
  const position = geometry.attributes.position;
  const joints = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  const point = new THREE.Vector3();
  const bounds = new THREE.Box3();
  for (const piece of islands(geometry)) {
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

// CinderPro uses one rigid influence per vertex. After turning the model
// toward -Z, its left limbs line up with the negative-X avatar joints.
const CINDER_JOINTS = {
  Hips: 0, Spine: 1, Chest: 1, Neck: 1, Head: 2,
  ThighL: 3, ShinL: 4, FootL: 4, ThighR: 5, ShinR: 6, FootR: 6,
  UpperArmL: 7, ForearmL: 8, HandL: 8, UpperArmR: 9, ForearmR: 10, HandR: 10,
};

function retargetCinder(geometry, skeleton) {
  const { position, normal, skinIndex } = geometry.attributes;
  const joints = skeleton.bones.map(bone => CINDER_JOINTS[bone.name]);
  // Straighten the splayed arms into the avatar's vertical bind pose.
  const v = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < position.count; i++) {
    const joint = joints[skinIndex.getX(i)];
    skinIndex.setXYZW(i, joint, 0, 0, 0);
    if (joint < 7) continue;
    const side = joint < 9 ? -1 : 1;
    const angle = -side * 0.51;
    v.fromBufferAttribute(position, i);
    v.x -= side * 0.22;
    v.y -= 1.41;
    v.applyAxisAngle(axis, angle);
    position.setXYZ(i, v.x + side * 0.29, v.y + 1.4, v.z);
    v.fromBufferAttribute(normal, i).applyAxisAngle(axis, angle);
    normal.setXYZ(i, v.x, v.y, v.z);
  }
}

function prepareModel(gltf, id) {
  const source = gltf.scene;
  source.updateMatrixWorld(true);
  const buckets = new Map();
  const finishes = new Map();
  source.traverse(object => {
    if (!object.isMesh || !object.geometry || !object.material) return;
    let material = Array.isArray(object.material) ? object.material[0] : object.material;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    geometry.rotateY(Math.PI);
    geometry.deleteAttribute('uv');
    if (id === 'terrorist') {
      retargetCinder(geometry, object.skeleton);
      // Batch the 23 solid colors by finish while retaining visor highlights.
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) material.color.toArray(colors, i);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      if (!finishes.has(material.roughness)) {
        const finish = material.clone();
        finish.color.set(0xffffff);
        finish.vertexColors = true;
        finishes.set(material.roughness, finish);
      }
      material = finishes.get(material.roughness);
    } else {
      skinScout(geometry);
    }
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
