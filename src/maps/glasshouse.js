import { createKit, buildNav, mirrorList } from '../mapkit.js';

export const info = {
  id: 'glasshouse',
  name: 'GLASSHOUSE',
  blurb: 'A raised conservatory flanked by nursery sheds, lily ponds and service yards.',
  size: 'LARGE',
  tags: ['NURSERIES', 'BALCONY', 'JUMP PADS'],
};

export function build(world, scene) {
  const K = createKit(world);
  const { B } = K;

  B.box([-34, -0.5, -38], [34, 0, 38], 'tile');

  // The conservatory deck connects the stairs, with a ground-level route underneath.
  B.box([-5, 2.4, -5], [5, 2.8, 5], 'metal');
  for (const x of [-4.7, 4.7]) {
    for (const z of [-4.5, 4.5]) {
      B.box([x - 0.2, 0, z - 0.2], [x + 0.2, 7, z + 0.2], 'steel');
    }
    B.box([x - 0.15, 2.8, -4.7], [x + 0.15, 3.85, 4.7], 'concrete');
    B.visual([x - 0.12, 4.8, -4.7], [x + 0.12, 7, 4.7], 'glass');
  }
  B.visual([-5, 7, -5], [5, 7.18, 5], 'skylight');
  for (const z of [-5, -2.5, 0, 2.5, 5]) {
    B.visual([-5.1, 6.85, z - 0.09], [5.1, 7.2, z + 0.09], 'steel');
  }

  for (const z of [-3, 0, 3]) {
    B.visual([-0.65, 6.72, z - 0.12], [0.65, 6.85, z + 0.12], 'lamp');
    B.visual([-0.65, 2.26, z - 0.12], [0.65, 2.4, z + 0.12], 'lamp');
  }
  for (const x of [-3.6, 3.6]) {
    B.box([x - 0.55, 2.8, -1.15], [x + 0.55, 3.55, 1.15], 'terracotta');
    for (const z of [-0.75, 0, 0.75]) {
      B.visual([x - 0.36, 3.55, z - 0.22], [x + 0.36, 3.82, z + 0.22], 'veg');
      B.visual([x - 0.11, 3.82, z - 0.1], [x + 0.11, 3.96, z + 0.1], 'flowers');
    }
  }

  for (const rot of [0, 2]) {
    B.rot = rot;
    const paint = rot === 0 ? 'paintA' : 'paintB';
    B.box([-34, 0, -38], [34, 7, -37], 'plaster');
    B.box([-34, 0, -37], [-33, 7, 37], 'plaster');
    B.collider([-34, 7, -38], [34, 55, -37], 'invisible');
    B.collider([-34, 7, -37], [-33, 55, 37], 'invisible');
    B.visual([-8, 0, -26], [8, 0.015, -22], paint);

    // A service yard behind each base links the two outer walks.
    B.visual([-32, 0, -36], [32, 0.012, -28.5], 'asphalt');
    for (const [left, right] of [[-19, -6], [6, 19]]) {
      B.box([left, 0, -28.7], [right, 2.6, -28.3], 'brick');
      B.visual([left - 0.08, 2.6, -28.78], [right + 0.08, 2.72, -28.22], 'concrete');
    }
    for (const x of [-25, 25]) {
      // Irrigation drums and a pipe manifold sit on a raised service plinth.
      B.box([x - 2, 0, -34.8], [x + 2, 0.22, -32.4], 'concrete');
      for (const offset of [-1.25, 0, 1.25]) {
        const drumX = x + offset;
        B.box([drumX - 0.48, 0.22, -34.35], [drumX + 0.48, 1.38, -33.15], 'barrel');
        B.visual([drumX - 0.5, 0.95, -34.37], [drumX + 0.5, 1.07, -33.13], 'steel');
      }
      B.visual([x - 1.6, 1.39, -34.15], [x + 1.6, 1.54, -33.96], 'blueTrim');
      B.visual([x - 2.2, 0.013, -32.05], [x + 2.2, 0.024, -31.87], 'hazard');
    }
    for (const x of [-12, 12]) {
      B.box([x - 1.6, 0, -34.5], [x + 1.6, 0.18, -32.6], 'pallet');
      B.box([x - 1.4, 0.18, -34.3], [x - 0.1, 1.45, -32.8], 'crate');
      B.box([x + 0.1, 0.18, -34.3], [x + 1.4, 0.9, -32.8], 'crate');
      B.visual([x - 0.95, 0.8, -32.8], [x - 0.56, 1.13, -32.78], 'white');
    }

    K.stairs(-3.8, -12, 2.6, '+z', 14, 0.2, 0.5, 0, 'concrete');
    K.pad([1.5, 0, -8.7], [3.5, 0.2, -6.7], [0, 11.5, 5.2]);

    // Raised beds alternate between low cover and taller hedges.
    for (const [x, z, height] of [[-13, -17, 2.4], [12, -15, 1.15], [-16, -5, 1.15], [12, -6, 2.4], [0, -19, 2.4]]) {
      B.box([x - 2.4, 0, z - 1.1], [x + 2.4, 0.65, z + 1.1], 'brick');
      B.box([x - 2.2, 0.65, z - 0.9], [x + 2.2, height, z + 0.9], 'hedge');
    }
    // The nursery shed has open ends and a side doorway onto the main garden.
    B.box([-29, 0, -20], [-28.75, 3.2, -9], 'sidingA');
    K.wall('z', -23.25, -23, -20, -9, 0, 3.2, [[-16, -13, 0, 2.5]], 'sidingA', null);
    B.box([-29.3, 3.2, -20.3], [-22.7, 3.4, -8.7], 'roofsheet');
    B.box([-28.6, 0, -16.9], [-27.5, 0.9, -12.1], 'wood');
    for (const z of [-16.4, -15.1, -13.8, -12.5]) {
      B.visual([-28.35, 0.9, z - 0.22], [-27.85, 1.15, z + 0.22], 'terracotta');
      B.visual([-28.27, 1.15, z - 0.16], [-27.93, 1.42, z + 0.16], 'veg');
    }

    // The pond blocks the direct approach and leaves room to run around either bank.
    B.box([24, 0, -17], [30, 0.55, -9], 'concrete');
    B.box([24.2, 0.55, -16.8], [29.8, 0.58, -9.2], 'water');
    for (const [x, z] of [[25.1, -15.5], [28.6, -14.3], [26.9, -11.2]]) {
      B.visual([x - 0.3, 0.58, z - 0.25], [x + 0.3, 0.61, z + 0.25], 'veg');
      B.visual([x - 0.1, 0.61, z - 0.1], [x + 0.1, 0.7, z + 0.1], 'flowers');
    }
    for (const [x, z] of [[-27, -4], [27, -22], [28, -5]]) {
      B.box([x - 1.3, 0, z - 1.3], [x + 1.3, 0.5, z + 1.3], 'brick');
      B.visual([x - 1.1, 0.5, z - 1.1], [x + 1.1, 0.54, z + 1.1], 'soil');
      K.tree([x, 0.5, z], 3.6);
    }

    for (const x of [-20, 20]) {
      B.visual([x - 1.2, 0, -24], [x + 1.2, 0.01, 0], 'concrete');
    }
  }
  B.rot = 0;

  const teamA = [[-7, 0, -25], [-3.5, 0, -25], [0, 0, -25], [3.5, 0, -25], [7, 0, -25]];
  const teamB = teamA.map(([x, y, z]) => [-x, y, -z]);
  const nav = buildNav(world, {
    half: {
      a_service_mid: [0, 0, -32], a_service_west: [-20, 0, -31],
      a_service_east: [20, 0, -31], a_service_west_gate: [-25, 0, -27],
      a_service_east_gate: [25, 0, -27], a_service_back_west: [-10, 0, -36],
      a_service_back_east: [10, 0, -36],
      a_base: [0, 0, -23], a_west_exit: [-9, 0, -20], a_east_exit: [9, 0, -20],
      a_west_walk: [-20, 0, -13], a_east_walk: [20, 0, -13],
      a_west_inner: [-8, 0, -9], a_east_inner: [7, 0, -10],
      a_stair_foot: [-2.5, 0, -13], a_stair_head: [-2.5, 2.8, -4.3],
      a_nursery_entry: [-26, 0, -22], a_nursery: [-26, 0, -14.5],
      a_nursery_exit: [-25, 0, -7], a_nursery_outer: [-31, 0, -12],
      a_pond_entry: [24, 0, -20], a_pond_inner: [22, 0, -13],
      a_pond_outer: [31.5, 0, -13], a_pond_exit: [25, 0, -7],
      a_under: [0, 0, -5.5],
    },
    centre: {
      west_outer: [-31, 0, 0], east_outer: [31, 0, 0],
      west_walk: [-20, 0, 0], east_walk: [20, 0, 0],
      west_cross: [-8, 0, 0], east_cross: [8, 0, 0],
      under: [0, 0, 0], deck: [0, 2.8, 0],
    },
    links: [['a_stair_foot', 'a_stair_head']],
  });
  const afkSpawns = K.afkBox(45);
  const { group, padRings } = K.finalize(scene);

  return {
    group, padRings, nav, afkSpawns,
    spawns: mirrorList([...teamA, [-20, 0, -13], [20, 0, -13], [-8, 0, -9], [7, 0, -10], [-26, 0, -22], [25, 0, -7], [-20, 0, -31], [20, 0, -31]]),
    teamSpawns: { A: teamA, B: teamB },
    flags: { A: [0, 0, -23], B: [0, 0, 23] },
    bounds: { minY: -15 },
    mmBounds: { minX: -34, maxX: 34, minZ: -38, maxZ: 38 },
    env: {
      ambient: 'motes', dust: '#d6e4a4', cloud: '#ffffff',
      top: '#76aeb1', mid: '#badbcd', bot: '#e5e9c9', fog: '#c4d9ce',
      hemiSky: '#edfafa', hemiGround: '#719260', sun: '#fff3d4', sunI: 2,
    },
    preview: { radius: 27, height: 15 },
  };
}
