import * as THREE from 'three';
import { createKit, buildNav, mirrorList } from '../mapkit.js';
import { mergeByMaterial } from '../merge.js';
import { supplies } from './supplies.js';

export const info = {
  id: 'pier', name: 'SUNSET PIER', size: 'LARGE',
  blurb: 'Race along the waterfront, climb the café terraces or cut through the striped pavilion.',
  tags: ['BOARDWALK', 'ROOFTOPS', 'PICKUPS'],
};

// Bake the distant rides and striped roofs into one mesh per colour.
function landmarks(group) {
  const scenery = new THREE.Group();
  const [red, gold, white, teal, ink] = ['#ea4248', '#ffbc35', '#fff4da', '#008b96', '#253756']
    .map(color => new THREE.MeshStandardMaterial({ color, flatShading: true }));
  const light = new THREE.MeshBasicMaterial({ color: '#fff3a0' });
  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scenery.add(mesh);
    return mesh;
  }
  function cylinder(x, y, z, r, h, mat) {
    return add(new THREE.CylinderGeometry(r, r, h, 24), mat, x, y, z);
  }
  function canopy(x, y, z, r, h, mat) {
    for (let i = 0; i < 16; i++) {
      add(new THREE.ConeGeometry(r, h, 2, 1, true, i * Math.PI / 8, Math.PI / 8),
        i % 2 ? white : mat, x, y + h / 2, z);
    }
    cylinder(x, y, z, r, 0.25, mat);
    add(new THREE.SphereGeometry(r * 0.055, 10, 6), gold, x, y + h, z);
  }
  canopy(0, 5.2, 0, 10, 4, red);
  for (const sign of [-1, 1]) {
    canopy(sign * 23, 7, sign * 17, 3.2, 1.4, teal);
    canopy(sign * 35, 3.7, sign * 24, 3, 1.3, gold);
  }
  // Twin rims, spokes, hanging cabins and A-frame supports on the west pier.
  for (const x of [-55, -51]) {
    add(new THREE.TorusGeometry(16, 0.35, 8, 64), white, x, 20, 0).rotation.y = Math.PI / 2;
    for (const sign of [-1, 1]) {
      add(new THREE.BoxGeometry(1, 25, 1), teal, x, 9, sign * 5).rotation.x = -sign * 0.43;
    }
    for (let i = 0; i < 8; i++) {
      add(new THREE.BoxGeometry(0.18, 32, 0.18), gold, x, 20, 0).rotation.x = i * Math.PI / 8;
    }
  }
  cylinder(-53, 20, 0, 2.4, 6, red).rotation.z = Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, y = 20 + 16 * Math.cos(angle), z = 16 * Math.sin(angle);
    const color = [red, gold, teal, ink][i % 4];
    add(new THREE.BoxGeometry(4, 0.3, 2.6), color, -53, y, z);
    add(new THREE.BoxGeometry(3.6, 1.6, 2.2), white, -53, y - 0.9, z);
    add(new THREE.BoxGeometry(3.8, 1.3, 2.4), color, -53, y - 2, z);
    add(new THREE.SphereGeometry(0.48, 8, 6), light, -50.7, y, z);
  }
  for (let i = 0; i < 6; i++) {
    add(new THREE.CylinderGeometry(5.5 - i * 0.5, 6 - i * 0.5, 5, 16),
      i % 2 ? white : red, 56, i * 5, 0);
  }
  cylinder(56, 27.5, 0, 4, 1, ink);
  cylinder(56, 30, 0, 2.6, 4, light);
  canopy(56, 32, 0, 4, 3, red);
  // Moored sailboats beyond the railings.
  for (const [x, z] of [[-32, -53], [14, -61], [36, 54], [-20, 57], [55, -29], [-56, 31]]) {
    add(new THREE.BoxGeometry(10, 1.7, 3.2), ink, x, -1.6, z);
    add(new THREE.BoxGeometry(10.3, 0.45, 3.4), white, x, -0.65, z);
    cylinder(x, 5, z, 0.11, 11, ink);
    const sail = new THREE.BufferGeometry();
    sail.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 10, 0, 0, 0, 0, 4, 0, 0, 0, 10, 0, 4, 0, 0, 0, 0, 0,
    ], 3));
    sail.computeVertexNormals();
    add(sail, white, x, 0, z);
    add(sail.clone(), x > 0 ? teal : red, x, 0, z).scale.set(-0.9, 0.7, 1);
  }
  mergeByMaterial(scenery);
  group.add(scenery);
}

export function build(world, scene) {
  const K = createKit(world), { B } = K;
  const X = 42, Z = 40;
  B.collider([-X, -0.5, -Z], [X, 0, Z], undefined, 'pallet');
  B.visual([-6, -0.5, -Z], [6, 0, Z], 'tile');
  K.perimeter(X, Z, 30, 'tarwood', 1.15);
  B.visual([-170, -2.5, -170], [170, -2, 170], 'water');
  B.visual([-61, -2, -19], [-46, -0.1, 19], 'wood');

  B.box([-1.8, 0, -1.8], [1.8, 5.2, 1.8], 'blueTrim');
  for (let y = 0.5; y < 5; y++) B.visual([-1.84, y, -1.84], [1.84, y + 0.22, 1.84], 'lamp');
  // Thin chords follow the circular pavilion rim for players landing from a jump.
  for (let z = -10; z < 10; z++) {
    const w = Math.sqrt(100 - (z + 0.5) ** 2);
    B.collider([-w, 5.07, z], [w, 5.33, z + 1], undefined, 'metal');
  }

  for (const rot of [0, 2]) {
    B.rot = rot;
    const accent = rot ? 'canvasBlue' : 'canvasRed';
    const stripe = rot ? 'paintB' : 'paintA';
    B.visual([6, -0.5, -6], [X, 0, 6], 'tile');
    for (const z of [-Z, 6]) B.visual([6, -0.5, z], [X, 0, z + Z - 6], 'pallet');
    for (const x of [-6, 6]) {
      B.visual([x - 0.1, 0, -Z], [x + 0.1, 0.02, -6], 'white');
      B.visual([6, 0, x - 0.1], [X, 0.02, x + 0.1], 'white');
    }
    // Festoon lights between the entrance posts.
    for (const x of [-9, 9]) B.box([x - 0.15, 0, -27.15], [x + 0.15, 6, -26.85], 'truss');
    B.visual([-9, 5.82, -27.04], [9, 5.9, -26.96], 'dark');
    for (let x = -8; x <= 8; x++) {
      const y = 5.1 + (x % 2 ? 0 : 0.35);
      B.visual([x - 0.03, y, -27.03], [x + 0.03, 5.85, -26.97], 'dark');
      B.visual([x - 0.13, y - 0.25, -27.13], [x + 0.13, y, -26.87], x % 2 ? 'lamp' : stripe);
    }
    for (let x = -40; x <= 40; x += 5) {
      B.visual([x - 0.15, 0, -40.4], [x + 0.15, 1.55, -40], 'white');
      B.visual([x - 0.13, 1.55, -40.35], [x + 0.13, 1.78, -40], 'lamp');
    }
    for (let z = -38; z <= 38; z += 8) {
      B.visual([-42.3, 1.15, z], [-42, 4.7, z + 0.24], 'truss');
      B.visual([-42.7, 4.7, z - 0.25], [-41.6, 5.3, z + 0.5], 'lamp');
    }
    for (const x of [-6, 6]) {
      B.box([x - 0.3, 0, -6.3], [x + 0.3, 5.2, -5.7], 'white');
      B.visual([x - 0.33, 1, -6.33], [x + 0.33, 3, -5.67], accent);
    }

    // Striped market stalls with counters, produce trays and marquee bulbs.
    function stall(x, z, cloth) {
      B.box([x - 3, 0, z - 1.5], [x + 3, 3.5, z + 0.3], 'sidingA');
      B.box([x - 3, 0, z + 0.3], [x + 3, 1.15, z + 1.5], cloth);
      B.visual([x - 2.8, 1.25, z + 0.3], [x + 2.8, 2.8, z + 0.34], 'dark');
      for (let i = -3; i < 3; i++) {
        B.visual([x + i, 3.15, z - 1.6], [x + i + 1, 3.65, z + 2], i % 2 ? cloth : 'white');
        B.visual([x + i + 0.38, 2.94, z + 1.67], [x + i + 0.62, 3.16, z + 1.9], 'lamp');
        B.visual([x + i + 0.05, 1.15, z + 0.6], [x + i + 0.95, 1.43, z + 1.35], ['veg', 'orange', 'targetRed'][Math.abs(i) % 3]);
      }
    }
    stall(0, -30, accent);
    stall(-14, -25, 'carYellow');
    stall(13, -13, accent);
    stall(26, -27, 'blueTrim');
    stall(-35, -10, accent);

    // Open café with a through-route below its raised terrace.
    B.box([-30, 3.55, -23], [-17, 4, -11], 'whitewash');
    for (const z of [-23, -11.5]) K.wall('x', z, z + 0.5, -30, -17, 0, 3.55,
      [[-26, -21, 0, 3.2], [-20, -18, 1.1, 2.8]], 'plaster');
    for (const x of [-30, -17.5]) K.wall('z', x, x + 0.5, -22.5, -11.5, 0, 3.55,
      [[-19, -15, 0, 3.3]], 'plaster');
    B.visual([-30, 3.6, -11], [-17, 4, -10.86], stripe);
    B.box([-30, 4, -23], [-29.6, 5, -11], 'blueTrim');
    B.box([-30, 4, -11.4], [-17, 5, -11], 'blueTrim');
    B.box([-23.13, 4, -17.13], [-22.87, 7, -16.87], 'wood');
    B.box([-24, 4, -18], [-22, 4.95, -16], 'wood');
    K.stairs(-27, -31, 4, '+z', 16, 0.25, 0.5, 0, 'sandstone');
    K.pad([-15, 0, -18], [-13, 0.25, -16], [-5, 16, 0]);
    B.box([-35.15, 0, -24.15], [-34.85, 3.7, -23.85], 'wood');
    B.box([-36, 0, -25], [-34, 1, -23], 'wood');

    // Palm planters, benches and stacks of dock cargo break up the promenades.
    for (const [x, z] of [[-12, -33], [12, -29], [5, -17], [-11, -8], [22, -9], [36, -17], [-31, -3]]) {
      B.box([x - 1.6, 0, z - 1.6], [x + 1.6, 1.1, z + 1.6], 'sandstone');
      B.visual([x - 1.5, 1.1, z - 1.5], [x + 1.5, 1.3, z + 1.5], 'hedge');
      K.palm([x, 1.1, z], 4.5 + Math.abs(x) % 3);
      B.box([x - 1.6, 0, z + 1.6], [x + 1.6, 0.55, z + 2.3], 'wood');
    }
    for (const [x, z] of [[-37, -34], [18, -34], [32, -31], [-7, -22], [20, -20], [31, -8], [-19, -5]]) {
      B.box([x, 0, z], [x + 3, 1.5, z + 1.5], 'crate');
      B.box([x, 1.5, z], [x + 1.5, 3, z + 1.5], 'crate');
      for (const dx of [0.2, 1.1]) B.visual([x + dx, 0, z - 0.03], [x + dx + 0.12, 3.03, z + 1.53], 'rope');
    }
    for (const x of [-29, -23]) B.visual([x, 0.015, -3], [x + 0.2, 0.03, 3], stripe);
    for (const z of [-3, 3]) B.visual([-29, 0.015, z], [-22.8, 0.03, z + 0.2], stripe);
  }
  B.rot = 0;
  const afkSpawns = K.afkBox(35);
  const { group, padRings } = K.finalize(scene);
  landmarks(group);
  const pickups = supplies(group, {
    healthSpots: mirrorList([[-24, 0, -17], [30, 0, -21], [-36, 0, -3]]),
    blinkSpots: mirrorList([[-20, 4, -17], [0, 0, -22], [12, 0, 0]]),
  });
  const half = {
    a_base: [-25, 0, -33], a_top: [-25, 4, -21], a_table: [-20, 4, -21],
    a_view: [-20, 4, -14], a_site: [-26, 0, 0], a_mid: [-5, 0, 0], a_edge: [-38, 0, 0],
  };
  function row(z, xs) {
    for (const x of xs) half['a_' + z + '_' + x] = [x, 0, z];
  }
  row(-36, [-39, -30, -20, -9, 0, 9, 16, 26, 38]);
  row(-28, [-39, -31, -20, -8, 0, 7, 16, 21, 32, 39]);
  row(-21, [-38, -33, -24, -13, 0, 10, 17, 28, 38]);
  row(-17, [-39, -33, -24, -19, -10, 0, 12, 21, 30]);
  row(-10, [-39, -31, -24, -16, -6, 0, 7, 15, 27, 38]);
  row(-5, [-39, -26, -13, -4, 0, 5, 12, 20, 28, 36]);
  const nav = buildNav(world, { half, links: [['a_base', 'a_top']] });
  const north = [-9, -6, -3, 0, 3, 6, 9].map(x => [x, 0, -36]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  return {
    group, padRings, pickups, nav, afkSpawns,
    spawns: mirrorList([...north, [-33, 0, -17], [17, 0, -21], [38, 0, -10], [-16, 0, -10]]),
    teamSpawns: { A: north, B: south }, flags: { A: [0, 0, -36], B: [0, 0, 36] },
    plant: { attack: north, defend: south, sites: [
      { id: 'A', min: [-29, -0.1, -3], max: [-23, 2, 3], mark: [-26, 0, 0] },
      { id: 'B', min: [23, -0.1, -3], max: [29, 2, 3], mark: [26, 0, 0] },
    ] },
    bounds: { minY: -15 }, mmCeiling: 3.5, mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: { top: '#517fb5', mid: '#f5ad91', bot: '#ffd69e', fog: '#ffddba',
      hemiSky: '#ffefe6', hemiGround: '#ccb0ad', sun: '#ffdfac', sunI: 2.3,
      ambient: 'motes', dust: '#ffecb6', cloud: '#ffefe1' },
    preview: { radius: 54, height: 29 },
  };
}
