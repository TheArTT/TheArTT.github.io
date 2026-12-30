import * as THREE from 'three';

const sources = {
  road: 'maple/asphalt', brick: 'maple/brick', concrete: 'summit/concrete',
  plaster: 'sunstone/plaster', stone: 'sunstone/paving', timber: 'maple/timber',
  siding: 'maple/siding', steel: 'summit/steel', panel: 'maple/metal-panel',
  linen: 'sunstone/canvas-plain',
};
const large = new Set(['road', 'brick', 'plaster', 'steel']);
const surfaces = {
  asphalt: ['road', '#c4c6c5', 1], roofsheet: ['road', '#858e94', .95],
  slab: ['concrete', '#b9b8b2', .96], concrete: ['concrete', '#d2cec4', .94],
  shellconc: ['concrete', '#cecdc4', .95], whitewash: ['plaster', '#e3e1d8', .93],
  brick: ['brick', '#d7c6ba', .94], sandstone: ['stone', '#cdc1ae', .94],
  drywall: ['concrete', '#ebe6da', .98], sidingA: ['siding', '#93acb0', .88],
  sidingB: ['siding', '#c2b19d', .88], interior: ['concrete', '#b6b0a7', .93],
  pallet: ['timber', '#ccad8e', .84], wood: ['timber', '#bd9e81', .83],
  crate: ['timber', '#b49874', .93], metal: ['steel', '#a8afb1', .75, .3],
  steel: ['steel', '#aeb7bc', .7, .3], corrugated: ['panel', '#9ea8ab', .81, .22],
  contA: ['panel', '#976253', .83], contB: ['panel', '#597983', .83],
  canvasBlue: ['linen', '#667b82', .97], canvasRed: ['linen', '#8e6158', .97],
  sandbag: ['linen', '#8e836e', .98], cloth: ['linen', '#a4a9a2', .96],
  terracotta: ['plaster', '#9f6b55', .94],
  cityFarBrick: ['brick', '#b8afaa', .96], cityFarConcrete: ['concrete', '#b8bebf', .97],
  cityFarPlaster: ['plaster', '#c4c6c1', .97], cityFarSiding: ['siding', '#9caeb3', .95],
};
const finishes = {
  glass: { color: '#4e6067', roughness: .27, metalness: .35, transparent: true, opacity: .73, depthWrite: false },
  cityWindow: { color: '#3e515d', roughness: .3, metalness: .22 },
  cityBlind: { color: '#a29b84', roughness: .86 },
  lamp: { color: '#ded4be', emissive: '#e8c999', emissiveIntensity: .33 },
  cream: { color: '#c4b8a4', roughness: .85 },
  white: { color: '#dddcd3', roughness: .9 },
  trim: { color: '#9e9c92', roughness: .88 },
  dark: { color: '#303431', roughness: .88 },
  truss: { color: '#464f52', roughness: .8 },
  truckRed: { color: '#9a4e42', roughness: .43, metalness: .15 },
  carBlue: { color: '#496e83', roughness: .42, metalness: .15 },
  carYellow: { color: '#aa9255', roughness: .46, metalness: .12 },
  paintA: { color: '#aa664d', roughness: .85 },
  paintB: { color: '#53838e', roughness: .85 },
  hazard: { color: '#c2a151', roughness: .91 },
  orange: { color: '#906c53', roughness: .91 },
  blueTrim: { color: '#57757d', roughness: .86 },
  targetRed: { color: '#a64941', emissive: '#bf4636', emissiveIntensity: .42 },
  soil: { color: '#594e40', roughness: 1 },
  citySeal: { color: '#424641', roughness: .97 },
  cityPatch: { color: '#656966', roughness: .98 },
  cityCeiling: { color: '#bab9ad', roughness: .97 },
  cityPaper: { color: '#aba494', roughness: 1 },
  cityRib: { color: '#6f7776', roughness: .78 },
  cityCushion: { color: '#aaa496', roughness: .96 },
};

export function cityMaterials() {
  const loader = new THREE.TextureLoader();
  const cache = new Map(), bindings = new Map();
  let activeQuality, ready = Promise.resolve(), disposed = false, reflection;

  function texture(path, srgb) {
    if (!cache.has(path)) {
      let image;
      const promise = new Promise(resolve => {
        image = loader.load(new URL('assets/' + path + '.webp', document.baseURI).href,
          resolve, undefined, () => resolve(null));
        image.wrapS = image.wrapT = THREE.RepeatWrapping;
        image.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        image.anisotropy = 4;
      });
      cache.set(path, { image, promise });
    }
    return cache.get(path).promise;
  }

  function skylineReflection() {
    if (reflection) return reflection;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const horizon = ctx.createLinearGradient(0, 0, 0, 128);
    horizon.addColorStop(0, '#7496b1');
    horizon.addColorStop(.49, '#d9e3e4');
    horizon.addColorStop(.52, '#8b9090');
    horizon.addColorStop(1, '#4d5353');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, 256, 128);
    for (let x = 9; x < 245; x += 13) {
      const height = 4 + x * 7 % 14;
      ctx.fillStyle = x % 3 ? '#7a868a' : '#69777c';
      ctx.fillRect(x, 66 - height, 7 + x % 5, height);
    }
    reflection = new THREE.CanvasTexture(canvas);
    reflection.colorSpace = THREE.SRGBColorSpace;
    reflection.mapping = THREE.EquirectangularReflectionMapping;
    return reflection;
  }

  function material(name) {
    const source = surfaces[name];
    if (!source) return finishes[name];
    const [, color, roughness, metalness = 0] = source;
    return { color, roughness, metalness };
  }

  function bind(mat, name) {
    if (surfaces[name] || ['glass', 'cityWindow', 'paint'].includes(name)) bindings.set(mat, name);
  }

  function setQuality(level = 'medium') {
    if (disposed || level === activeQuality) return;
    activeQuality = level;
    const pending = [];
    for (const [mat, name] of bindings) {
      const family = surfaces[name]?.[0];
      if (!family) {
        const reflective = level === 'high' || (level === 'medium' && name === 'glass');
        mat.envMap = reflective ? skylineReflection() : null;
        mat.envMapIntensity = name === 'paint' ? .4 : .62;
        mat.needsUpdate = true;
        continue;
      }

      const path = sources[family];
      const detail = family === 'linen' ? 'sunstone/linen' : path;
      const size = level === 'low' ? 512 : level === 'high' && large.has(family) ? 2048 : 1024;
      if (level === 'low') mat.normalMap = null;
      if (level !== 'high') mat.roughnessMap = null;
      mat.needsUpdate = true;
      pending.push(Promise.all([
        texture(path + '-' + size, true),
        level === 'low' ? null : texture(detail + '-nor_gl', false),
        level === 'high' ? texture(detail + '-rough', false) : null,
      ]).then(([map, normalMap, roughnessMap]) => {
        if (disposed || activeQuality !== level) return;
        mat.map = map || mat.map;
        mat.normalMap = normalMap;
        mat.normalScale.setScalar(family === 'linen' ? .24 : family === 'plaster' ? .38 : .55);
        mat.roughnessMap = roughnessMap;
        mat.needsUpdate = true;
      }));
    }
    ready = Promise.all(pending);
  }

  return { material, bind, setQuality, whenReady: () => ready, dispose() {
    disposed = true;
    for (const mat of bindings.keys()) mat.map = mat.normalMap = mat.roughnessMap = mat.envMap = null;
    for (const { image } of cache.values()) image.dispose();
    reflection?.dispose();
    bindings.clear();
    cache.clear();
  } };
}
