import * as THREE from 'three';

const surfaces = {
  grass: ['lawn', '#b3dfa4'], farGrass: ['lawn', '#9cbd8e'], asphalt: ['asphalt', '#c4c0b9'],
  concrete: ['concrete', '#dbd6ca'], brick: ['brick', '#d2bcaa'],
  sidingA: ['siding', '#9cbbc1'], sidingB: ['siding', '#d6be9c'], farHouse: ['siding', '#bab7a6'],
  wood: ['timber', '#dbc8b2'], crate: ['timber', '#c4ab90'], fence: ['fence', '#b2a08a'],
  picket: ['fence', '#eae2d4'], roof: ['asphalt', '#9f9e99'], farRoof: ['asphalt', '#969087'],
  interior: ['concrete', '#e6ded0'], metal: ['steel', '#acb1af'], truckShell: ['metal-panel', '#e8e4d7'],
  steel: ['steel', '#919b9d'], trunk: ['timber', '#78624d'],
  soil: ['asphalt', '#77624e'], sandbox: ['concrete', '#d0b98e'], hedge: ['lawn', '#5b7644'],
  veg: ['lawn', '#6e8b47'], flowers: ['asphalt', '#84694e'],
};
const finishes = {
  trim: '#ddd7c8', white: '#e5e0d2', cream: '#d5cbb4', dark: '#383b39',
  shutterA: '#506873', shutterB: '#72574c', blueTrim: '#597781',
  carBlue: '#536f80', carYellow: '#aba06c', truckRed: '#9e5241',
  stripeA: '#a76b43', stripeB: '#557d87', cloth: '#dbd7c8', rope: '#8f856e', orange: '#b57b50',
};

export function mapleMaterials() {
  const textures = new Map(), bindings = new Map(), pending = new Set();
  let activeQuality;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 64);
  gradient.addColorStop(0, '#809bb3');
  gradient.addColorStop(.49, '#e1e6e5');
  gradient.addColorStop(.52, '#777c70');
  gradient.addColorStop(1, '#383e34');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 64);
  const reflection = new THREE.CanvasTexture(canvas);
  reflection.colorSpace = THREE.SRGBColorSpace;
  reflection.mapping = THREE.EquirectangularReflectionMapping;

  function texture(path, color = false) {
    if (textures.has(path)) return textures.get(path);
    let resolve;
    const ready = new Promise(done => { resolve = done; });
    pending.add(ready);
    const tex = new THREE.TextureLoader().load(new URL('assets/' + path + '.webp', document.baseURI).href,
      resolve, undefined, resolve);
    ready.then(() => pending.delete(ready));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 4;
    textures.set(path, tex);
    return tex;
  }

  function material(name) {
    if (name === 'glass') return { color: '#52646b', roughness: .34, metalness: .25,
      emissive: 0, emissiveIntensity: 0 };
    if (name === 'lamp') return { color: '#eadcc0', emissive: '#d6ad75', emissiveIntensity: .28 };
    if (name === 'interior') return { color: surfaces.interior[1], roughness: .93, emissive: '#d6cab7', emissiveIntensity: .12 };
    if (surfaces[name]) return { color: surfaces[name][1], roughness: .87, metalness: name === 'steel' ? .26 : 0,
      ...(name === 'wood' ? { emissive: '#5c4d3e', emissiveIntensity: .16 } : {}) };
    if (finishes[name]) return { color: finishes[name], roughness: .8 };
  }

  function bind(mat, name) {
    if (surfaces[name] || name === 'glass' || name === 'paint') bindings.set(mat, name);
  }

  function setQuality(level = 'medium') {
    if (level === activeQuality) return;
    activeQuality = level;
    for (const [mat, name] of bindings) {
      const set = surfaces[name]?.[0];
      if (set) {
        const shared = set === 'concrete' || set === 'steel';
        const folder = shared ? 'summit/' : 'maple/';
        const highResolution = ['asphalt', 'siding', 'lawn', 'brick', 'timber', 'fence', 'metal-panel', 'steel'].includes(set);
        const size = level === 'low' ? 512 : level === 'high' && highResolution ? 2048 : 1024;
        mat.map = texture(folder + set + '-' + size, true);
        mat.normalMap = level === 'low' ? null : texture(folder + set + '-nor_gl');
        mat.normalScale.setScalar(['grass', 'farGrass', 'hedge', 'interior'].includes(name) ? .26 : .56);
        mat.roughnessMap = level === 'high' ? texture(folder + set + '-rough') : null;
      }
      if (['glass', 'steel', 'paint'].includes(name)) {
        mat.envMap = level === 'high' || (level === 'medium' && name === 'glass') ? reflection : null;
        mat.envMapIntensity = name === 'glass' ? .7 : .35;
      }
      mat.needsUpdate = true;
    }
  }

  return { material, bind, setQuality, whenReady: () => Promise.all(pending), dispose() {
    for (const mat of bindings.keys()) mat.map = mat.normalMap = mat.roughnessMap = mat.envMap = null;
    for (const tex of textures.values()) tex.dispose();
    reflection.dispose();
    bindings.clear();
    textures.clear();
    pending.clear();
  } };
}
