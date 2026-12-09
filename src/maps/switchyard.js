// SWITCHYARD — two rail sidings flank a raised crossing through the middle.
import { createKit, buildNav, mirrorList } from '../mapkit.js';

export const info = {
  id: 'switchyard',
  name: 'SWITCHYARD',
  size: 'MEDIUM',
  blurb: 'Freight cars split the yard into three lanes, with a raised crossing and two loading sites.',
  tags: ['FREIGHT CARS', 'JUMP PADS', 'GANTRY'],
};

const X = 26;
const Z = 24;
const DECK = 2.6;

export function build(world, scene) {
  const K = createKit(world);
  const { B } = K;
  B.box([-X, -0.5, -Z], [X, 0, Z], 'slab');
  K.perimeter(X, Z, 30, 'corrugated', 3.2);

  // Rails and sleepers are flush visuals so they never interrupt movement.
  for (const x of [-10, 10]) {
    B.visual([x - 2, 0, -Z], [x + 2, 0.008, Z], 'asphalt');
    for (let z = -23.5; z < Z; z += 1) {
      B.visual([x - 1.2, 0.008, z], [x + 1.2, 0.02, z + 0.18], 'tarwood');
    }
    for (const rail of [x - 0.75, x + 0.75]) {
      B.visual([rail - 0.045, 0.02, -Z], [rail + 0.045, 0.055, Z], 'steel');
    }
  }

  // The crossing has enough headroom to run underneath it.
  B.box([-4, DECK - 0.22, -5], [4, DECK, 5], 'steel');
  for (const x of [-4, 3.75]) {
    B.box([x, DECK, -5], [x + 0.25, DECK + 0.9, 5], 'truss');
    B.visual([x - 0.02, DECK + 0.9, -5], [x + 0.27, DECK + 0.98, 5], 'hazard');
    for (const z of [-4.6, 4.2]) B.box([x, 0, z], [x + 0.25, DECK, z + 0.4], 'truss');
  }

  function freightCar(x, z, length, material) {
    B.box([x - 1.6, 0, z], [x + 1.6, 2.95, z + length], material);
    B.visual([x - 1.64, 0.12, z - 0.03], [x + 1.64, 0.46, z + length + 0.03], 'truss');
    for (let rib = z + 0.5; rib < z + length; rib += 0.55) {
      for (const side of [x - 1.63, x + 1.6]) {
        B.visual([side, 0.52, rib], [side + 0.03, 2.9, rib + 0.045], 'dark');
      }
    }
    B.visual([x - 1.58, 2.93, z - 0.02], [x + 1.58, 2.99, z + length + 0.02], 'steel');
  }

  // Rotate the cover, spawn exits and elevated approaches for the opposite team.
  for (const rot of [0, 2]) {
    B.rot = rot;
    const paint = rot === 0 ? 'paintA' : 'paintB';
    const car = rot === 0 ? 'contA' : 'contB';
    freightCar(-10, -16, 10, car);
    freightCar(10, -12, 9, car);

    B.box([-4.5, 0, -17.8], [4.5, 3.1, -17], 'shellconc');
    B.visual([-4.5, 2.75, -17.83], [4.5, 2.9, -17.8], paint);
    B.visual([-8, 0, -22], [8, 0.018, -21.8], paint);
    B.box([-20, 0, -12.5], [-16, 1.45, -10.5], 'crate');
    B.box([17, 0, -14.5], [21, 2.3, -12.7], 'corrugated');
    B.box([21, 0, 1], [23.8, 1.15, 3.6], 'crate');
    B.box([-6.5, 0, -3.2], [-5.3, 1.25, -0.8], 'shellconc');

    K.stairs(-2.8, -11.5, 2.4, '+z', 13, 0.2, 0.5, 0, 'steel');
    K.pad([1.2, 0, -8.3], [3.4, 0.18, -6.3], [0, 11.5, 4.4]);
  }
  B.rot = 0;

  const north = [-6, -3, 0, 3, 6].map(x => [x, 0, -21]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  const nav = buildNav(world, {
    half: {
      a_base: [0, 0, -20], a_left_gate: [-6, 0, -18], a_right_gate: [6, 0, -18],
      a_left_yard: [-17, 0, -17], a_right_yard: [17, 0, -17],
      a_left_lane: [-14, 0, -9], a_right_lane: [14, 0, -9],
      a_left_flank: [-23, 0, -8], a_right_flank: [23, 0, -8],
      a_middle: [0, 0, -14], a_left_inner: [-5, 0, -9], a_right_inner: [5, 0, -9],
      a_stair_foot: [-1.6, 0, -12.2], a_stair_top: [-1.6, DECK, -4.4],
      a_car_gap: [-10, 0, -4],
    },
    centre: {
      west_site: [-18, 0, 0], east_site: [18, 0, 0],
      west_cross: [-8, 0, 0], east_cross: [8, 0, 0],
      underpass: [0, 0, 0], crossing: [0, DECK, 0],
    },
    links: [['a_stair_foot', 'a_stair_top']],
  });
  const afkSpawns = K.afkBox(35);
  const { group, padRings } = K.finalize(scene);

  return {
    group, padRings, nav, afkSpawns,
    spawns: mirrorList([...north, [-17, 0, -17], [17, 0, -17], [-14, 0, -9], [14, 0, -9], [5, 0, -9]]),
    teamSpawns: { A: north, B: south },
    flags: { A: [0, 0, -20], B: [0, 0, 20] },
    plant: {
      attack: north, defend: south,
      sites: [
        { id: 'A', min: [-21, -0.1, -3], max: [-15, 2, 3], mark: [-18, 0, 0] },
        { id: 'B', min: [15, -0.1, -3], max: [21, 2, 3], mark: [18, 0, 0] },
      ],
    },
    bounds: { minY: -15 },
    mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: {
      top: '#6f8dab', mid: '#c4cbd2', bot: '#f4c9a5', fog: '#d9c8b7',
      hemiSky: '#e5eeff', hemiGround: '#a69482', sun: '#ffdbab', sunI: 2.3,
      ambient: 'motes', dust: '#f1d9bf', cloud: '#e9e4dc',
    },
    preview: { radius: 34, height: 20 },
  };
}
