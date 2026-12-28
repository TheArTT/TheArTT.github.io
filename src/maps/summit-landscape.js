import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, pow } = Math;

export function summitRandom(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function terrain(group, materials) {
  const rand = summitRandom(5194);
  const peaks = Array.from({ length: 10 }, (_, i) => ({
    bearing: (i + .7 * rand()) / 10 * TAU,
    radius: 105 + rand() * 43, height: 39 + rand() * 48,
    angularWidth: .17 + rand() * .22, breadth: 32 + rand() * 25,
  }));
  function height(a, r, inner) {
    const t = r - inner;
    const foothill = min(1, t / 9) * (4 + 3 * sin(a * 7 + r * .19) * cos(a * 11 - r * .13)) * max(0, 1 - t / 76);
    let ridge = 0, shoulder = 0;
    for (const p of peaks) {
      const angular = abs(Math.atan2(sin(a - p.bearing), cos(a - p.bearing))) / p.angularWidth;
      const radial = abs(r - p.radius) / p.breadth;
      const spur = abs(angular + .28 * sin(r * .13 + p.bearing * 7) - .22);
      ridge = max(ridge, p.height * pow(max(0, 1 - pow(spur, 1.35) - pow(radial, 1.65)), 1.15));
      shoulder = max(shoulder, p.height * .39 * max(0, 1 - angular * .39 - radial * .63));
    }
    const rib = sin(a * 54 + r * .12) + .36 * cos(a * 93 - r * .3) + .23 * cos(a * 120 + r * .63);
    return -.53 - t * .045 + foothill + min(1, t / 20) * (ridge * .72 + shoulder) + rib * min(3.9, ridge * .16);
  }
  const boundary = a => min(38.31 / abs(cos(a)), 44.31 / abs(sin(a)));
  const positions = [], uv = [], indices = [];
  const columns = 180, rows = 26;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
    const a = i / columns * TAU, inner = boundary(a), r = THREE.MathUtils.lerp(inner, 190, j / rows);
    const x = r * cos(a), z = r * sin(a), y = height(a, r, inner);
    positions.push(x, y, z);
    uv.push(x / 8 + y / 12, z / 8 - y / 8);
    if (i < columns && j < rows) {
      const k = j * (columns + 1) + i, l = k + columns + 1;
      indices.push(k, k + 1, l, l, k + 1, l + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices); geo.computeVertexNormals();
  const colors = [], normal = geo.attributes.normal, color = new THREE.Color();
  const rock = new THREE.Color('#8a9297'), snow = new THREE.Color('#f2f7fc'), soil = new THREE.Color('#a5a5a0');
  for (let i = 0; i < normal.count; i++) {
    const [x, y, z] = positions.slice(i * 3, i * 3 + 3);
    const streak = sin(x * .33 + y * .21 + z * .23) * .17 + cos(z * .23 - x * .25) * .15;
    const cover = THREE.MathUtils.smoothstep(normal.getY(i) + y * .0035 + streak, .39, .87);
    color.copy(y < 6 ? soil : rock).lerp(snow, cover).multiplyScalar(.92 + rand() * .14);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'summit-ridges';
  group.add(mesh);
  // Add real surface variation without splitting snow from rock at a hard contour.
  materials.bind(mesh, 'ridge');
  return { boundary, height };
}

function pineGeometry() {
  const rand = summitRandom(731);
  const pieces = [];
  const trunk = new THREE.CylinderGeometry(.015, .13, 1, 6);
  trunk.translate(0, .5, 0);
  trunk.scale(1, 8, 1);
  const bark = new THREE.Color('#483a33');
  const trunkColors = new Float32Array(trunk.attributes.position.count * 3);
  for (let i = 0; i < trunkColors.length; i += 3) bark.toArray(trunkColors, i);
  trunk.setAttribute('color', new THREE.BufferAttribute(trunkColors, 3));
  pieces.push(trunk.toNonIndexed());
  trunk.dispose();
  const branches = [], colors = [], g = new THREE.BufferGeometry();
  const greens = ['#24372f', '#30453c', '#384b42', '#506257', '#475b52'].map(c => new THREE.Color(c));
  const snow = new THREE.Color('#c4ced0');
  function tri(a, b, c, color) {
    branches.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  for (let row = 0; row < 10; row++) {
    const y = 1.25 + .71 * row;
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + row * .95 + rand() * .48;
      const reach = (1 - row / 10) * (1.42 + rand() * .66);
      const p = (t, w, h) => [cos(a) * reach * t - sin(a) * w, y + h, sin(a) * reach * t + cos(a) * w];
      const root = p(0, 0, .23), ridge = p(.58, 0, .16), tip = p(1, 0, -.26 + rand() * .25);
      const left = p(.49, reach * .29, -.17), right = p(.59, -reach * .32, -.18);
      const c = greens[Math.floor(rand() * greens.length)];
      tri(root, left, ridge, c); tri(ridge, left, tip, c);
      tri(root, ridge, right, c); tri(ridge, tip, right, c);
      if (rand() > .36) {
        tri(p(.15, 0, .235), p(.51, reach * .21, -.047), p(.61, 0, .15), snow);
        tri(p(.15, 0, .235), p(.61, 0, .15), p(.56, -reach * .18, .018), snow);
      }
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(branches, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(branches.length / 3 * 2), 2));
  g.computeVertexNormals();
  const geometry = mergeGeometries([...pieces, g]);
  g.dispose(); pieces.forEach(p => p.dispose());
  return geometry;
}

export function summitLandscape(group, materials) {
  const { boundary, height } = terrain(group, materials);
  const rand = summitRandom(3234);
  const trees = new THREE.InstancedMesh(pineGeometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide,
  }), 116);
  trees.name = 'summit-pines';
  const pivot = new THREE.Object3D();
  for (let i = 0; i < trees.count; i++) {
    const a = i * 2.39996323 + rand() * .22, edge = boundary(a);
    const r = edge + (i % 3 < 2 ? 3.2 + rand() * 14 : 16 + rand() * 29);
    const scale = .54 + rand() * .82;
    pivot.position.set(cos(a) * r, height(a, r, edge) - .22, sin(a) * r);
    pivot.rotation.set((rand() - .5) * .095, rand() * TAU, (rand() - .5) * .075);
    pivot.scale.set(scale * (.77 + rand() * .24), scale, scale);
    pivot.updateMatrix(); trees.setMatrixAt(i, pivot.matrix);
    const tint = .65 + rand() * .35;
    trees.setColorAt(i, new THREE.Color().setRGB(tint, tint, tint));
  }
  trees.computeBoundingSphere();
  group.add(trees);
  return level => { trees.count = level === 'low' ? 34 : level === 'high' ? 116 : 68; };
}

export function summitGround(group) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1536;
  const g = canvas.getContext('2d'), rand = summitRandom(98732);
  g.scale(1536 / 76, 1536 / 88);
  g.translate(38, 44);
  function stain(x, z, width, length, color) {
    g.save();
    g.translate(x, z); g.scale(width, length);
    const gradient = g.createRadialGradient(0, 0, .1, 0, 0, 1);
    gradient.addColorStop(0, color); gradient.addColorStop(1, color.slice(0, 7) + '00');
    g.fillStyle = gradient; g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 135; i++) {
      const z = -29 + rand() * 58;
      const x = side * (5.8 + (rand() - .4) * .92);
      stain(x, z, .28 + rand() * .7, .23 + rand() * 1.4, i % 2 ? '#a4a8a677' : '#63584e80');
    }
    for (const lane of [2.28, 4.12]) {
      for (let z = -28; z < 28; z += .31) {
        stain(side * lane + sin(z * .17) * .11, z, .16 + rand() * .15, .55, '#20252835');
      }
    }
    for (let i = 0; i < 29; i++) {
      const z = side * (-3 - i * .69), x = side * (-23.8 + sin(i * .68) * .14);
      g.save(); g.translate(x, z); g.rotate((i % 2 ? 1 : -1) * .13);
      g.fillStyle = '#49443b42';
      for (let row = 0; row < 4; row++) g.fillRect(-.061, -.14 + row * .07, .122, .041);
      g.restore();
    }
    for (const [x, z, w, l] of [[-24,-19,7.8,8.2], [0,-31,2.4,1.8], [-9.2,0,1.2,2.8],
      [-3.8,-13.7,1.4,2.7], [29.5,-39.8,1.4,2.5], [11,-15.5,2.1,4.1], [29.5,-28.5,2.1,4.2]]) {
      stain(x * side, z * side, w, l, '#25262262');
    }
    for (let i = 0; i < 120; i++) {
      stain(side * (9 + rand() * 28), -43 + rand() * 86, .5 + rand() * 3.2, .4 + rand() * 2.9,
        i % 3 ? '#55524945' : '#cdd5d477');
    }
  }
  const decal = new THREE.CanvasTexture(canvas);
  decal.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(76, 88),
    new THREE.MeshBasicMaterial({ map: decal, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .0125;
  mesh.renderOrder = 1;
  mesh.name = 'summit-slush-and-tracks';
  group.add(mesh);
}
