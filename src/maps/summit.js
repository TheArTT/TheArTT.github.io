import * as THREE from 'three';
import { createKit, buildNav, mirrorList } from '../mapkit.js';
import { mergeByMaterial } from '../merge.js';

export const info = {
  id: 'summit', name: 'SUMMIT LINE', size: 'LARGE',
  blurb: 'Cross the alpine tramway above the road or slip through the lodges. Collect health and blink charges.',
  tags: ['SKYBRIDGE', 'LODGES', 'PICKUPS'],
};

function skyline(group) {
  const scenery = new THREE.Group();
  const [stone, snow, pine] = ['#637994', '#eef7ff', '#20534a'].map(color =>
    new THREE.MeshLambertMaterial({ color, flatShading: true }));
  function cone(x, y, z, r, h, mat) {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat);
    mesh.position.set(x, y + h / 2, z);
    scenery.add(mesh);
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12, x = 81 * Math.cos(a), z = 84 * Math.sin(a);
    const h = 32 + (i * 17 % 29);
    cone(x, -9, z, 29, h, stone);
    cone(x, h * 0.62 - 9, z, 11.3, h * 0.39, snow);
  }
  for (const sign of [-1, 1]) for (let i = 0; i < 32; i++) {
    const h = 6 + (i * 7 % 9);
    for (const [x, z] of [[sign * (42 + i % 4), i * 3 - 46], [i * 2.6 - 40, sign * (48 + i % 3)]]) {
      cone(x, 0, z, 2.6, h * 0.8, pine);
      cone(x, h * 0.36, z, 1.9, h * 0.64, pine);
      cone(x, h * 0.65, z, 1.1, h * 0.36, snow);
    }
  }
  mergeByMaterial(scenery);
  group.add(scenery);
}

function supplies(group) {
  const items = [];
  for (const [x, y, z] of mirrorList([[-24, 0, -18], [21, 0, -9], [0, 0, -19], [6, 4, 0]])) {
    const health = Math.abs(x) > 10;
    const mesh = new THREE.Group();
    const color = health ? '#ff364c' : '#27ebff';
    const bright = new THREE.MeshBasicMaterial({ color });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.035, 6, 24), bright);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.06, z);
    group.add(ring, mesh);
    mesh.position.set(x, y + 0.85, z);
    if (health) {
      mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.62, 0.34), bright));
      const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      for (const w of [0.12, 0.42]) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.54 - w, 0.36), white));
    } else {
      mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.45), bright));
      mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.53), new THREE.MeshBasicMaterial({ wireframe: true })));
    }
    items.push({ x, y, z, health, color, mesh, ring, readyAt: 0 });
  }
  return items;
}

export function build(world, scene) {
  const K = createKit(world), { B } = K;
  const X = 38, Z = 44;
  B.box([-X, -0.5, -Z], [X, 0, Z], 'saltcrust');
  K.perimeter(X, Z, 30, 'shellconc', 2.5);
  B.visual([-6, 0.001, -28], [6, 0.012, 28], 'asphalt');
  B.box([-11, 3.55, -2.5], [11, 4, 2.5], 'metal');
  for (const x of [-2, 2]) B.visual([x - 0.05, 13, -52], [x + 0.05, 13.1, 52], 'dark');

  for (const rot of [0, 2]) {
    B.rot = rot;
    const paint = rot ? 'paintB' : 'paintA', body = rot ? 'contB' : 'contA';
    for (let z = -27; z < 0; z += 4) B.visual([-0.09, 0.013, z], [0.09, 0.023, z + 2], 'hazard');
    B.visual([-5.8, 0.013, -28], [-5.6, 0.023, 28], 'white');

    // Snow poles, service lights and marked parking bays along the outer loop.
    for (let z = -42; z < 44; z += 8) {
      B.visual([-38.1, 2.5, z], [-37.9, 3.8, z + 0.18], 'orange');
      B.visual([-38.1, 3.3, z], [-37.9, 3.55, z + 0.19], 'white');
    }
    for (const z of [-35, -15, 6, 26]) {
      B.box([-38, 0, z], [-37.5, 6, z + 0.5], 'truss');
      B.visual([-38, 6, z], [-35, 6.25, z + 0.5], 'truss');
      B.visual([-36.5, 5.85, z], [-35, 6, z + 0.5], 'lamp');
    }
    B.visual([12, 0.001, -43], [37, 0.012, -34], 'slab');
    for (let x = 13; x <= 36; x += 3) B.visual([x, 0.013, -42], [x + 0.15, 0.024, -36], 'white');
    K.car([28.4, 0, -42], [30.6, 0, -37.5], 'z', rot ? 'truckRed' : 'carBlue');
    for (let z = -22; z < -15; z++) B.visual([26, 0.001, z], [31, 0.018, z + 0.45], 'hazard');

    // Tram terminal with paired gates, clerestory and a central ticket booth.
    for (const z of [-35, -27]) {
      K.wall('x', z, z + 0.45, -13, 13, 0, 6, [[-9, -4, 0, 4], [4, 9, 0, 4]], 'corrugated');
      B.visual([-13, 4, z - 0.08], [13, 4.45, z + 0.53], paint);
      for (let x = -12; x < 13; x += 2) B.visual([x - 0.87, 4.6, z - 0.04], [x + 0.87, 5.85, z + 0.49], 'glass');
    }
    B.box([-13.5, 6, -36], [13.5, 6.45, -25.5], 'roofsheet');
    B.visual([-13.4, 6.45, -35.9], [13.4, 6.6, -25.6], 'white');
    B.box([-2, 0, -32], [2, 1.2, -30], body);
    B.box([-2, 1.2, -32], [2, 2.55, -30], 'glass');
    B.box([-2.2, 2.55, -32.2], [2.2, 2.85, -29.8], 'truss');
    for (const x of [-7, 7]) B.visual([x - 0.18, 5.9, -34], [x + 0.18, 6, -28], 'lamp');
    B.box([-0.55, 6.45, -31], [0.55, 12.6, -30], 'steel');
    B.box([-3, 12.6, -31.3], [3, 13, -29.7], 'truss');

    // Suspended cabins, with a matching return line on the opposite side.
    for (const z of [-20, 7]) {
      B.box([-3.3, 8.4, z - 1.6], [-0.7, 9.5, z + 1.6], body);
      B.box([-3.25, 9.5, z - 1.55], [-0.75, 10.9, z + 1.55], 'glass');
      for (const t of [-1.5, 0, 1.5]) B.visual([-3.29, 9.5, z + t - 0.06], [-0.71, 10.9, z + t + 0.06], 'dark');
      B.box([-3.35, 10.9, z - 1.65], [-0.65, 11.2, z + 1.65], body);
      B.visual([-2.12, 11.2, z - 0.14], [-1.88, 13, z + 0.14], 'truss');
    }

    K.stairs(-19, -2.5, 5, '+x', 16, 0.25, 0.5, 0, 'slab');
    B.box([-10, 0, -2.5], [-8.5, 3.55, 2.5], 'shellconc');
    B.box([-10, 4, -2.5], [10, 4.85, -2.22], 'truss');
    B.visual([-10, 4.85, -2.5], [10, 4.94, -2.22], paint);
    for (let x = -9; x <= 9; x += 2) B.visual([x, 3.65, -2.55], [x + 0.35, 4.82, -2.5], 'steel');
    K.pad([-1, 0, -9], [1, 0.25, -7], [0, 16, 6]);
    K.car([-5, 0, -16], [-2.7, 0, -11.5], 'z', 'carYellow');

    // Timber lodge, four entrances and open windows overlooking the site.
    for (const z of [-26, -11]) K.wall('x', z, z + 0.4, -31, -17, 0, 4.5,
      [[-29, -27, 1.05, 3], [-26, -22, 0, 3.4], [-21, -19, 1.05, 3]], 'wood');
    for (const x of [-31, -17.4]) K.wall('z', x, x + 0.4, -25.6, -11, 0, 4.5, [[-20, -16, 0, 3.3]], 'wood');
    B.box([-31.7, 4.5, -26.7], [-16.3, 4.85, -10], 'truss');
    B.visual([-31.6, 4.85, -26.6], [-16.4, 5.05, -10.1], 'white');
    B.box([-30, 4.85, -24], [-28.8, 7, -22.8], 'brick');
    B.visual([-31.5, 3.6, -10.6], [-16.5, 4.3, -10.5], paint);
    B.visual([-31, 0.001, -26], [-17, 0.01, -10.6], 'pallet');
    for (const x of [-29, -20]) B.box([x, 0, -15], [x + 1.5, 1.2, -12], 'crate');

    // Freight yard, striped loading bays and staggered cover.
    K.truck(17, -23, 'corrugated', rot ? 'carBlue' : 'truckRed');
    K.truck(-29, -36, body);
    for (const [x, z] of [[9, -19], [27, -32], [28, -15], [-14, -10], [-36, -5]]) {
      B.box([x, 0, z], [x + 3, 3, z + 7], body);
      for (const y of [0.1, 2.75]) B.visual([x - 0.06, y, z - 0.06], [x + 3.06, y + 0.15, z + 7.06], 'truss');
      for (const dx of [0.5, 1.3, 1.7, 2.5]) B.visual([x + dx, 0.25, z + 7], [x + dx + 0.08, 2.75, z + 7.08], 'steel');
    }
    for (const [x, z] of [[-18, -33], [15, -36], [19, -15], [32, -22], [-29, -7], [21, -5], [7, -24]]) {
      B.box([x, 0, z], [x + 3, 1.5, z + 1.5], 'crate');
      B.box([x, 1.5, z], [x + 1.5, 3, z + 1.5], 'crate');
      for (const dx of [0.2, 1.15]) B.visual([x + dx, 0, z - 0.02], [x + dx + 0.1, 3.02, z + 1.52], 'dark');
    }
    B.visual([-30, 0.002, -3], [-24, 0.012, 3], 'slab');
    for (const x of [-30, -24]) B.visual([x - 0.1, 0.013, -3], [x + 0.1, 0.022, 3], paint);
    for (const z of [-3, 3]) B.visual([-30, 0.013, z - 0.1], [-24, 0.022, z + 0.1], paint);
  }
  B.rot = 0;
  const half = { a_steps: [-20, 0, 0], a_landing: [-10, 4, 0], a_site: [-27, 0, 0] };
  function row(z, xs) {
    for (const x of xs) half['a_' + z + '_' + x] = [x, 0, z];
  }
  row(-39, [-33, -24, -15, -6, 0, 6, 15, 24, 33]);
  row(-31, [-34, -24, -14, -6, 6, 13, 23, 34]);
  row(-24, [-35, -24, -12, -6, 0, 6, 15, 25, 34]);
  row(-18, [-35, -29, -24, -19, -14, -7, 0, 5, 15, 24, 34]);
  row(-12, [-35, -24, -15, -8, 0, 6, 15, 24, 34]);
  row(-7, [-35, -24, -19, -8, -4, 5, 10, 16, 21, 27, 34]);
  const afkSpawns = K.afkBox(35);
  const { group, padRings } = K.finalize(scene);
  skyline(group);
  const pickups = supplies(group);
  const nav = buildNav(world, { half, centre: { road: [0, 0, 0], bridge: [0, 4, 0] },
    links: [['a_steps', 'a_landing']] });
  const north = [-9, -6, -3, 0, 3, 6, 9].map(x => [x, 0, -40]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  return {
    group, padRings, pickups, nav, afkSpawns,
    spawns: mirrorList([...north, [-34, 0, -31], [34, 0, -18], [-19, 0, -18], [15, 0, -12]]),
    teamSpawns: { A: north, B: south }, flags: { A: [0, 0, -40], B: [0, 0, 40] },
    plant: { attack: north, defend: south, sites: [
      { id: 'A', min: [-30, -0.1, -3], max: [-24, 2, 3], mark: [-27, 0, 0] },
      { id: 'B', min: [24, -0.1, -3], max: [30, 2, 3], mark: [27, 0, 0] },
    ] },
    bounds: { minY: -15 }, mmCeiling: 4.5, mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: { top: '#3978bd', mid: '#aed8f5', bot: '#edf6ff', fog: '#d2e6f5',
      hemiSky: '#e7f2ff', hemiGround: '#abb9cd', sun: '#fff2db', sunI: 2.2,
      ambient: 'motes', dust: '#ffffff', cloud: '#ffffff' },
    preview: { radius: 55, height: 32 },
  };
}
