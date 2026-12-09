import { createKit, buildNav, mirrorList } from '../mapkit.js';

export const info = {
  id: 'oasis',
  name: 'OASIS OUTPOST',
  size: 'MEDIUM',
  blurb: 'A walled caravan stop with a dry cistern, covered arcades and two supply courtyards.',
  tags: ['ARCADES', 'CISTERN', 'COURTYARDS'],
};

export function build(world, scene) {
  const K = createKit(world);
  const { B } = K;
  const X = 24, Z = 27;
  B.box([-X, -0.5, -Z], [X, 0, Z], 'sand');
  K.perimeter(X, Z, 30, 'sandstone', 4.5);

  // The old cistern divides the middle into two crossing lanes.
  B.box([-4, 0, -4], [4, 2.7, 4], 'sandstoneDark');
  B.visual([-4.15, 2.7, -4.15], [4.15, 2.82, 4.15], 'plaster');
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    B.visual([x - 0.1, 0, -4.08], [x + 0.1, 2.7, -4], 'ochre');
    B.visual([x - 0.1, 0, 4], [x + 0.1, 2.7, 4.08], 'ochre');
  }

  for (const rotation of [0, 2]) {
    B.rot = rotation;
    // A wide street on one side and a covered shortcut on the other.
    B.box([-13, 0, -16], [-9, 4.4, -7], 'sandstone');
    B.box([8, 0, -17], [9, 3.4, -7], 'plaster');
    B.box([14, 0, -17], [15, 3.4, -12], 'plaster');
    B.box([14, 0, -9], [15, 3.4, -7], 'plaster');
    B.box([8, 3.2, -17], [15, 3.5, -7], 'sandstoneDark');
    B.visual([8, 2.9, -17.08], [15, 3.2, -17], 'canvasBlue');

    // Spawn screen and supply court cover.
    B.box([-4, 0, -21], [4, 3.2, -20.4], 'plaster');
    B.box([-21, 0, -6.5], [-18, 1.25, -5], 'crate');
    B.box([-15, 0, 1], [-13, 1.55, 3], 'crate');
    B.box([17, 0, -20], [20, 1.2, -18.5], 'crate');
    B.visual([-22, 0.002, -4], [-16, 0.014, 2], 'tile');
    K.palm([-21.5, 0, -11], 4.8);
  }
  B.rot = 0;

  const north = [-7, -3.5, 0, 3.5, 7].map(x => [x, 0, -24]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  const nav = buildNav(world, {
    half: {
      a_spawn: [0, 0, -24], a_west_exit: [-6, 0, -22], a_east_exit: [6, 0, -22],
      a_square: [0, 0, -15], a_west_street: [-17, 0, -16],
      a_west_turn: [-16, 0, -9], a_west_outer: [-22, 0, -8],
      a_east_street: [18, 0, -15], a_arcade: [11.5, 0, -13],
      a_arcade_exit: [11.5, 0, -6], a_inner_west: [-6, 0, -8], a_inner_east: [6, 0, -8],
    },
    centre: {
      west_site: [-19, 0, -1], east_site: [19, 0, 1],
      west_crossing: [-6.5, 0, 0], east_crossing: [6.5, 0, 0],
      west_courtyard: [-11, 0, 0], east_courtyard: [11, 0, 0],
    },
  });
  const afkSpawns = K.afkBox(35);
  const { group, padRings } = K.finalize(scene);
  return {
    group, padRings, nav, afkSpawns,
    spawns: mirrorList([...north, [-17, 0, -16], [18, 0, -15], [0, 0, -15], [11.5, 0, -6]]),
    teamSpawns: { A: north, B: south },
    flags: { A: [0, 0, -24], B: [0, 0, 24] },
    plant: {
      attack: north, defend: south,
      sites: [
        { id: 'A', min: [-22, -0.1, -4], max: [-16, 2, 2], mark: [-19, 0, -1] },
        { id: 'B', min: [16, -0.1, -2], max: [22, 2, 4], mark: [19, 0, 1] },
      ],
    },
    bounds: { minY: -15 },
    mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: {
      top: '#699ed0', mid: '#b5cddb', bot: '#f1d8ae', fog: '#e5cda9',
      hemiSky: '#e7f2ff', hemiGround: '#af956d', sun: '#fff0d3', sunI: 2.5,
      ambient: 'motes', dust: '#efd7b0', cloud: '#fff3de',
    },
    preview: { radius: 36, height: 23 },
  };
}
