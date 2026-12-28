import * as THREE from 'three';

const surfaces = {
  saltcrust: ['snow', '#f0f3f5', 0.96],
  asphalt: ['road', '#767c82', 0.46],
  shellconc: ['concrete', '#8e9599', 0.86],
  summitRoofSnow: ['snow', '#d2d7d8', .97],
  slab: ['concrete', '#a6aeb1', 0.74],
  concrete: ['concrete', '#c4c8ca', 0.84],
  wood: ['wood', '#f3e0c9', 0.84],
  pallet: ['wood', '#dcc5ab', 0.83],
  crate: ['wood', '#ead0b5', 0.83],
  corrugated: ['steel', '#c2c9cd', 0.68, 0.26],
  roofsheet: ['steel', '#626e77', 0.65, 0.3],
  contA: ['steel', '#d08060', 0.69, 0.15],
  contB: ['steel', '#7facbf', 0.69, 0.15],
  metal: ['steel', '#829099', 0.65, 0.36],
};
const finishes = {
  glass: { color: '#394951', roughness: 0.27, metalness: 0.38, transparent: false, emissive: '#000000' },
  steel: { color: '#79888d', roughness: 0.62, metalness: 0.45 },
  truss: { color: '#3e474c', roughness: 0.73, metalness: 0.24 },
  paintA: { color: '#bf694b' }, paintB: { color: '#4e819e' },
  hazard: { color: '#ceb562' }, white: { color: '#cad0cd' },
  lamp: { color: '#ffe2ad', emissive: '#eeba76', emissiveIntensity: 0.55 },
  brick: { color: '#b59e92' },
};

export function summitMaterials() {
  const textures = new Map(), pending = new Map(), bindings = [];
  let quality;
  function texture(file) {
    if (!textures.has(file)) {
      let complete;
      const ready = new Promise(resolve => { complete = resolve; });
      const url = new URL('assets/summit/' + file + '.webp', document.baseURI);
      const t = new THREE.TextureLoader().load(url.href, complete, undefined, complete);
      pending.set(file, ready);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = /-(nor_gl|rough)$/.test(file) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      t.anisotropy = 4;
      textures.set(file, t);
    }
    return textures.get(file);
  }

  // A low-resolution reflection environment approximates the light from the cloud bank.
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 64);
  for (const [stop, color] of [[0, '#9ca7b0'], [.23, '#d6dbdd'], [.49, '#c2ced1'], [.52, '#5e6668'], [1, '#434b50']]) {
    sky.addColorStop(stop, color);
  }
  g.fillStyle = sky; g.fillRect(0, 0, 128, 64);
  const reflection = new THREE.CanvasTexture(canvas);
  reflection.colorSpace = THREE.SRGBColorSpace;
  reflection.mapping = THREE.EquirectangularReflectionMapping;

  function material(name) {
    const [set, color, roughness, metalness = 0] = surfaces[name] ?? [];
    if (!set) return finishes[name];
    return { color, roughness, metalness };
  }

  function bind(mesh, name) {
    const set = name === 'ridge' ? 'concrete' : surfaces[name]?.[0];
    const reflective = name === 'glass' || name === 'steel' || name === 'asphalt' || name === 'puddle';
    if (set || reflective) bindings.push({ material: mesh.material, set, reflective, name });
  }

  function setQuality(level = 'medium') {
    if (quality === level) return;
    quality = level;
    for (const { material: mat, set, reflective, name } of bindings) {
      if (set) {
        const size = level === 'low' ? 512 : level === 'high' && ['road', 'wood', 'steel'].includes(set) ? 2048 : 1024;
        mat.map = texture(set + '-' + size);
        if (name !== 'ridge') {
          const useNormal = level === 'high' || (level === 'medium' && (set === 'road' || set === 'wood'));
          mat.normalMap = useNormal ? texture(set + '-nor_gl') : null;
          mat.normalScale.setScalar(set === 'wood' ? .48 : .7);
          mat.roughnessMap = level === 'high' ? texture(set + '-rough') : null;
        }
      }
      if (['wood', 'pallet', 'crate'].includes(name)) {
        mat.emissiveMap = mat.map;
        mat.emissive.set('#edd4bd');
        mat.emissiveIntensity = name === 'wood' ? .34 : .20;
      }
      if (reflective) {
        mat.envMap = level === 'high' || (level === 'medium' && name === 'puddle') ? reflection : null;
        mat.envMapIntensity = (level === 'high' ? 1 : .65) * (name === 'asphalt' ? .37 : 1);
      }
      mat.needsUpdate = true;
    }
  }

  return { material, bind, setQuality, whenReady: () => Promise.all(pending.values()), dispose() {
    for (const { material } of bindings) {
      material.map = material.normalMap = material.roughnessMap = material.emissiveMap = material.envMap = null;
    }
    for (const tex of textures.values()) tex.dispose();
    textures.clear();
    pending.clear();
    reflection.dispose();
  } };
}

export function summitSky() {
  const width = 512, height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d'), pixels = context.createImageData(width, height);
  const primary = new THREE.Color('#aab7bf'), dark = new THREE.Color('#717e89');
  const light = new THREE.Color('#c6cfd3'), color = new THREE.Color();
  const { sin, cos, floor } = Math, { lerp, smoothstep } = THREE.MathUtils;
  function hash(x, y) {
    const n = sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - floor(n);
  }
  function noise(x, y) {
    const i = floor(x), j = floor(y), dx = x - i, dy = y - j;
    const u = dx * dx * (3 - 2 * dx), v = dy * dy * (3 - 2 * dy);
    return lerp(lerp(hash(i,j), hash(i+1,j), u), lerp(hash(i,j+1), hash(i+1,j+1), u), v);
  }
  for (let y = 0; y < height; y++) {
    const latitude = (y + .5) / height * Math.PI, elevation = cos(latitude);
    const radius = sin(latitude) * 2.9 / (.25 + Math.max(0, elevation));
    const falloff = smoothstep(elevation, -.02, .56);
    for (let x = 0; x < width; x++) {
      const longitude = (x + .5) / width * Math.PI * 2;
      const sx = radius * cos(longitude), sy = radius * sin(longitude);
      const clouds = noise(sx,sy) * .58 + noise(sx*2.3,sy*2.3) * .28 + noise(sx*5.2,sy*5.2) * .14;
      color.copy(dark).lerp(light, smoothstep(clouds,.16,.88)).lerp(primary, 1 - falloff).convertLinearToSRGB();
      const p = (y * width + x) * 4;
      pixels.data[p] = color.r * 255; pixels.data[p+1] = color.g * 255;
      pixels.data[p+2] = color.b * 255; pixels.data[p+3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(290, 32, 18),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  sky.name = 'summit-overcast';
  sky.renderOrder = 20;
  return sky;
}
