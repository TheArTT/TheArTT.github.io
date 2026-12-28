import { supplies } from './supplies.js';
import { createKit, buildNav, mirrorList } from '../mapkit.js';
import { summitMaterials, summitSky } from './summit-materials.js';
import { summitGround, summitLandscape } from './summit-landscape.js';
import { summitProps } from './summit-props.js';

export const info = {
  id: 'summit', name: 'SUMMIT LINE', size: 'LARGE',
  blurb: 'Cross the alpine tramway above the road or slip through the lodges. Collect health and blink charges.',
  tags: ['SKYBRIDGE', 'LODGES', 'PICKUPS'],
};

export function build(world, scene, quality = 'medium') {
  const K = createKit(world), { B } = K;
  const materials = summitMaterials();
  const X = 38, Z = 44;
  B.box([-X, -0.5, -Z], [X, 0, Z], 'saltcrust');
  K.perimeter(X, Z, 30, 'shellconc', 2.5);
  B.visual([-6, 0.001, -28], [6, 0.012, 28], 'asphalt');
  B.box([-11, 3.55, -2.5], [11, 4, 2.5], 'metal');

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
    B.draw = false;
    K.car([28.4, 0, -42], [30.6, 0, -37.5], 'z', rot ? 'truckRed' : 'carBlue');
    B.draw = true;
    for (let z = -22; z < -15; z++) B.visual([26, 0.001, z], [31, 0.018, z + 0.45], 'hazard');

    // Tram terminal with paired gates, clerestory and a central ticket booth.
    for (const z of [-35, -27]) {
      K.wall('x', z, z + 0.45, -13, 13, 0, 6, [[-9, -4, 0, 4], [4, 9, 0, 4]], 'corrugated');
      B.visual([-13, 4, z - 0.08], [13, 4.45, z + 0.53], paint);
      for (let x = -12; x < 13; x += 2) B.visual([x - 0.87, 4.6, z - 0.04], [x + 0.87, 5.85, z + 0.49], 'glass');
    }
    B.box([-13.5, 6, -36], [13.5, 6.45, -25.5], 'roofsheet');
    B.visual([-13.4, 6.45, -35.9], [13.4, 6.6, -25.6], 'summitRoofSnow');
    for (const z of [-35, -27]) {
      for (const x of [-9,-4,4,9]) B.visual([x - .09, 0, z - .048], [x + .09, 4.12, z + .495], 'truss');
      for (let x = -11; x <= 11; x += 2) {
        B.visual([x - .035, 4.52, z - .06], [x + .035, 5.92, z + .51], 'truss');
      }
    }
    for (const x of [-12.5, -4.25, 4.25, 12.5]) B.visual(
      [x - .07, 5.71, -35.4], [x + .07, 6.01, -26], 'truss');
    B.visual([-13.5, 6.14, -36.04], [13.5, 6.25, -35.94], 'steel');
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
    B.draw = false;
    K.car([-5, 0, -16], [-2.7, 0, -11.5], 'z', 'carYellow');
    B.draw = true;

    // Timber lodge, four entrances and open windows overlooking the site.
    for (const z of [-26, -11]) K.wall('x', z, z + 0.4, -31, -17, 0, 4.5,
      [[-29, -27, 1.05, 3], [-26, -22, 0, 3.4], [-21, -19, 1.05, 3]], 'wood');
    for (const x of [-31, -17.4]) K.wall('z', x, x + 0.4, -25.6, -11, 0, 4.5, [[-20, -16, 0, 3.3]], 'wood');
    B.box([-31.7, 4.5, -26.7], [-16.3, 4.85, -10], 'truss');
    B.visual([-31.6, 4.85, -26.6], [-16.4, 5.05, -10.1], 'summitRoofSnow');
    B.box([-30, 4.85, -24], [-28.8, 7, -22.8], 'brick');
    B.visual([-31.5, 3.6, -10.6], [-16.5, 4.3, -10.5], paint);
    for (const z of [-26, -11]) {
      for (const x of [-31,-29,-27,-26,-22,-21,-19,-17]) {
        const y = [-29,-27,-21,-19].includes(x) ? 1.05 : 0;
        B.visual([x - .065, y, z - .055], [x + .065, 4.48, z + .455], 'truss');
      }
      B.visual([-31, 3.4, z - .05], [-17, 3.51, z + .45], 'truss');
    }
    for (const x of [-30.7, -27.4, -23.9, -20.4, -17.3]) {
      B.visual([x - .09, 4.29, -26.05], [x + .09, 4.54, -10.88], 'wood');
    }
    B.visual([-31.7, 4.57, -10.07], [-16.3, 4.69, -9.96], 'steel');
    B.visual([-31.03, .15, -10.99], [-30.92, 4.62, -10.87], 'steel');
    B.visual([-31, 0.001, -26], [-17, 0.01, -10.6], 'pallet');
    for (const x of [-28, -20]) {
      B.visual([x - .15, 4.38, -23.6], [x + .15, 4.5, -12.4], 'truss');
      B.visual([x - .11, 4.36, -21.2], [x + .11, 4.38, -15.1], 'lamp');
    }
    for (const x of [-29, -20]) B.box([x, 0, -15], [x + 1.5, 1.2, -12], 'crate');

    // Freight yard, striped loading bays and staggered cover.
    B.draw = false;
    K.truck(17, -23, 'corrugated', rot ? 'carBlue' : 'truckRed');
    K.truck(-29, -36, body);
    B.draw = true;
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
  const { group, padRings } = K.finalize(scene, { material: materials.material });
  for (const mesh of group.children) {
    if (mesh.name.startsWith('map-')) materials.bind(mesh, mesh.name.slice(4));
  }
  group.add(summitSky());
  const landscapeQuality = summitLandscape(group, materials);
  summitGround(group);
  const props = summitProps(group, materials);
  for (const rot of [0, 2]) {
    const body = rot ? 'contB' : 'contA';
    props.car(rot, 29.5, -39.75, 2.2, 4.5, rot ? '#865047' : '#546a7c');
    props.car(rot, -3.85, -13.75, 2.3, 4.5, '#a79159');
    props.truck(rot, 17, -23, 'corrugated', rot ? '#536b7d' : '#874d42');
    props.truck(rot, -29, -36, body, '#874d42');
    props.fittings(rot);
  }
  const propsQuality = props.finish();
  const visual = {
    whenReady: materials.whenReady,
    setQuality(level) {
      materials.setQuality(level);
      landscapeQuality(level);
      propsQuality(level);
    },
    dispose() {
      materials.dispose();
    },
  };
  visual.setQuality(quality);
  const pickups = supplies(group, {
    healthSpots: mirrorList([[-24, 0, -18], [21, 0, -9]]),
    blinkSpots: mirrorList([[0, 0, -19], [6, 4, 0]]),
  });
  const nav = buildNav(world, { half, centre: { road: [0, 0, 0], bridge: [0, 4, 0] },
    links: [['a_steps', 'a_landing']] });
  const north = [-9, -6, -3, 0, 3, 6, 9].map(x => [x, 0, -40]);
  const south = north.map(([x, y, z]) => [-x, y, -z]);
  return {
    group, padRings, pickups, nav, afkSpawns, visual,
    spawns: mirrorList([...north, [-34, 0, -31], [34, 0, -18], [-19, 0, -18], [15, 0, -12]]),
    teamSpawns: { A: north, B: south }, flags: { A: [0, 0, -40], B: [0, 0, 40] },
    plant: { attack: north, defend: south, sites: [
      { id: 'A', min: [-30, -0.1, -3], max: [-24, 2, 3], mark: [-27, 0, 0] },
      { id: 'B', min: [24, -0.1, -3], max: [30, 2, 3], mark: [27, 0, 0] },
    ] },
    bounds: { minY: -15 }, mmCeiling: 4.5, mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: { top: '#a0afb7', mid: '#bcc8cd', bot: '#c6cfd2', fog: '#b3c0c6',
      fogNear: 43, fogFar: 180, overcast: true, hemiI: 2.45,
      hemiSky: '#dce4ec', hemiGround: '#adb2b4', sun: '#edf0f2', sunI: 1.16, dust: '#d2d3cf' },
    preview: { radius: 57, height: 34, targetY: 7 },
  };
}
