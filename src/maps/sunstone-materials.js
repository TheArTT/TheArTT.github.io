import * as THREE from 'three';

const surfaces = {
  sand: ['sand', '#e7dac1', .96],
  sandstone: ['stone', '#e7cfaf', .91],
  sandstoneDark: ['stone', '#dfccb3', .94],
  plaster: ['plaster', '#fff0d6', .91],
  ochre: ['plaster', '#e7c29e', .93],
  terracotta: ['plaster', '#bd7956', .88],
  tile: ['paving', '#e8ddc8', .94],
  wood: ['maple/timber', '#c3a88a', .9],
  crate: ['maple/timber', '#ab8969', .92],
  blueTrim: ['maple/timber', '#779298', .88],
  steel: ['summit/steel', '#99998f', .78, .28],
  metal: ['maple/metal-panel', '#b6ab8e', .75, .24],
  concrete: ['summit/concrete', '#dbd1bd', .92],
  canvasRed: ['canvas-red', '#fff0d8', .97],
  canvasBlue: ['canvas-blue', '#fff5e3', .97],
  cloth: ['canvas-plain', '#f4e3c7', .97],
  cream: ['canvas-plain', '#efdbb9', .97],
  stripeA: ['canvas-plain', '#cf8962', .97],
  stripeB: ['canvas-plain', '#67949e', .97],
};
const finishes = {
  trim: { color: '#c7b497', roughness: .94 },
  archStone: { color: '#c8b394', roughness: .93 },
  orange: { color: '#bc7240', roughness: .84 },
  dark: { color: '#37352e', roughness: .9 },
  rope: { color: '#8f7959', roughness: 1 },
  veg: { color: '#687044', roughness: .93 },
  lamp: { color: '#d3b88a', emissive: '#e6ab55', emissiveIntensity: .28 },
  water: { color: '#617f72', roughness: .22, metalness: .1, emissive: '#142622', emissiveIntensity: .2 },
};

export function sunstoneMaterials() {
  const loader = new THREE.TextureLoader();
  const cache = new Map(), bindings = new Map();
  let activeQuality, ready = Promise.resolve(), disposed = false;

  function texture(path, srgb = false) {
    if (!cache.has(path)) {
      const promise = new Promise(resolve => {
        const image = loader.load(new URL('assets/' + path + '.webp', document.baseURI).href,
          resolve, undefined, () => resolve(null));
        image.wrapS = image.wrapT = THREE.RepeatWrapping;
        image.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        image.anisotropy = 4;
        cache.set(path, { image });
      });
      cache.get(path).promise = promise;
    }
    return cache.get(path).promise;
  }

  function material(name) {
    const source = surfaces[name];
    if (!source) return finishes[name];
    const [, color, roughness, metalness = 0] = source;
    return { color, roughness, metalness };
  }

  function bind(mat, name) {
    if (!surfaces[name]) return;
    bindings.set(mat, name);
  }

  function setQuality(level = 'medium') {
    if (disposed || level === activeQuality) return;
    activeQuality = level;
    const pending = [];
    for (const [mat, name] of bindings) {
      const [source] = surfaces[name];
      const cloth = source.startsWith('canvas-');
      const path = source.includes('/') ? source : 'sunstone/' + source;
      const detailPath = cloth ? 'sunstone/linen' : path;
      const limited = cloth || name === 'concrete';
      const size = level === 'low' ? 512 : level === 'high' && !limited ? 2048 : 1024;
      const useNormal = level === 'high' || (level === 'medium' && !['concrete', 'metal', 'steel'].includes(name));
      if (!useNormal) mat.normalMap = null;
      if (level !== 'high') mat.roughnessMap = null;
      mat.needsUpdate = true;

      pending.push(Promise.all([
        texture(path + '-' + size, true),
        useNormal ? texture(detailPath + '-nor_gl') : null,
        level === 'high' ? texture(detailPath + '-rough') : null,
      ]).then(([map, normalMap, roughnessMap]) => {
        if (disposed || activeQuality !== level) return;
        mat.map = map || mat.map;
        mat.normalMap = normalMap;
        mat.normalScale.setScalar(cloth ? .28 : name === 'sand' ? .43 : .65);
        mat.roughnessMap = roughnessMap;
        mat.needsUpdate = true;
      }));
    }
    ready = Promise.all(pending);
  }

  return { material, bind, setQuality, whenReady: () => ready, dispose() {
    disposed = true;
    for (const mat of bindings.keys()) mat.map = mat.normalMap = mat.roughnessMap = null;
    for (const { image } of cache.values()) image.dispose();
    bindings.clear();
    cache.clear();
  } };
}
