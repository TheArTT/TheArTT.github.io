// MAPLE COURT — compact two-houses-across-a-street arena (original geometry).
// Flow: two 2-storey houses face each other across a street; two hollow box trucks parked at an
// angle break the door-to-door sightline and leave a tight alley between them; the west lane runs
// past the garage and bus stop, the east lane through the side yard; fenced backyards hold the spawns.
import { createKit, buildNav, mirrorList, tf, tp } from '../mapkit.js';
import { mapleMaterials } from './maple-materials.js';
import { mapleDetails } from './maple-details.js';
import { mapleLandscape, mapleSky, maplePavement } from './maple-landscape.js';

const F1 = 0.15, F2 = 3.35, ROOF = 6.5;

export const info = { id: 'maple', name: 'MAPLE COURT', blurb: 'Suburban rooftops, community gardens and recreation courts.', size: 'LARGE', tags: ['GARDENS', 'ROOFTOPS', 'TRAMPOLINES'] };

export function build(world, scene, quality = 'medium') {
  const materials = mapleMaterials(), detail = mapleDetails(materials);
  const K = createKit(world, { uv: {
    grass: 2, farGrass: 4, asphalt: 2.1, brick: 2.5, sidingA: 1.15, sidingB: 1.15,
    interior: 3, wood: 2.5, fence: 1.55, picket: 1.55, hedge: .6, truckShell: 2.4,
  } });
  const { B, stairs } = K;
  const trees = [], beds = [], hedges = [];
  function wall(axis, t0, t1, s0, s1, y0, y1, openings, mat, sill, inside) {
    K.wall(axis, t0, t1, s0, s1, y0, y1, openings, mat, sill, inside);
    if (inside) detail.openings(B.rot, axis, inside === '+' ? t0 : t1, openings);
  }
  function car(min, max, axis, mat) {
    B.draw = false;
    K.car(min, max, axis, mat);
    B.draw = true;
    detail.car(B.rot, min, max, axis, mat);
  }
  function hedge(min, max) {
    B.box(min, max, 'hedge');
    const [a, b] = tf(B.rot, min, max);
    hedges.push({ min: a, max: b });
  }
  function bed(min, max, flower = false) {
    const [a, b] = tf(B.rot, min, max);
    beds.push({ min: a, max: b, flower });
  }

  function side(rot, siding, carMat) {
    B.rot = rot;
    const shutter = rot === 0 ? 'shutterA' : 'shutterB', stripe = rot === 0 ? 'stripeA' : 'stripeB';
    const X0 = -6, X1 = 6, Z0 = -20, Z1 = -11, W = 0.3;
    // ---- house
    B.box([X0 + W, 0, Z0 + W], [X1 - W, F1, Z1 - W], 'wood');
    wall('x', Z1 - W, Z1, X0, X1, 0, ROOF - 0.2, [
      [-0.7, 0.7, F1, 2.45], [-5.2, -2.8, 0.95, 2.85], [2.8, 5.2, 0.95, 2.85],
      [-4.8, -2.8, 4.25, 5.9], [-1, 1, 4.25, 5.9], [2.8, 4.8, 4.25, 5.9],
    ], siding, undefined, '-');
    wall('x', Z0, Z0 + W, X0, X1, 0, ROOF - 0.2, [
      [2.8, 4.2, F1, 2.45], [-4.8, -2.4, 0.95, 2.85], [-4.8, -2.8, 4.25, 5.9], [1, 3, 4.25, 5.9],
    ], siding, undefined, '+');
    wall('z', X0, X0 + W, Z0 + W, Z1 - W, 0, ROOF - 0.2, [[-15.6, -14.2, F1, 2.45], [-17, -15, 4.25, 5.9]], siding, undefined, '+');
    wall('z', X1 - W, X1, Z0 + W, Z1 - W, 0, ROOF - 0.2, [[-16.7, -14.3, 0.95, 2.85], [-15.5, -13.5, 4.25, 5.9]], siding, undefined, '-');
    // stairs along the back wall, rising east, + upstairs floor with a stairwell
    // (1.3 m of floor in front of the bottom step so you can walk straight on)
    stairs(-4.4, Z0 + W, 1.4, '+x', 10, 0.32, 0.45, F1, 'wood');
    B.box([0.1, F2 - 0.2, Z0 + W], [X1 - W, F2, Z1 - W], 'wood');
    B.box([X0 + W, F2 - 0.2, -18.2], [0.1, F2, Z1 - W], 'wood');
    B.box([X0 + W, F2, -18.25], [-0.5, F2 + 1.0, -18.12], 'trim');
    wall('z', 1.9, 2.1, Z0 + W, Z1 - W, F1, F2 - 0.2, [[-16.2, -14.6, F1, 2.45]], 'interior', null);
    wall('x', -15.6, -15.4, 0.5, X1 - W, F2, ROOF - 0.2, [[2.2, 3.6, F2, F2 + 2.3]], 'interior', null);
    B.draw = false;
    B.box([3, F1, -19.6], [5.6, F1 + 1.0, -18.7], 'wood');            // kitchen counter
    B.box([-4.5, F1, -13.3], [-2.3, F1 + 0.8, -12.5], 'carBlue');     // couch
    B.box([-1.6, F1, -16.2], [0.4, F1 + 0.85, -15.0], 'wood');        // dining table
    B.box([3.5, F2, -14.6], [5.7, F2 + 0.7, -12.2], 'white');         // bed
    B.draw = true;
    B.box([-5.6, F2, -15.2], [-4.6, F2 + 1.6, -13], 'wood');          // wardrobe
    detail.house(rot);
    // roof
    B.box([X0, ROOF - 0.2, Z0], [X1, ROOF, Z1], 'roof');
    B.box([X0, ROOF, Z0], [X1, ROOF + 0.6, Z0 + 0.3], 'trim');
    B.box([X0, ROOF, Z1 - 0.3], [X1, ROOF + 0.6, Z1], 'trim');
    B.box([X0, ROOF, Z0 + 0.3], [X0 + 0.3, ROOF + 0.6, Z1 - 0.3], 'trim');
    B.box([X1 - 0.3, ROOF, Z0 + 0.3], [X1, ROOF + 0.6, Z1 - 0.3], 'trim');
    B.box([3.5, ROOF, -17.5], [4.5, ROOF + 1.6, -16.5], 'brick');      // chimney
    B.box([-3.5, ROOF, -17], [-2, ROOF + 1.0, -15.5], 'metal');        // AC unit
    B.visual([4.3, ROOF, -12.4], [4.42, ROOF + 0.9, -12.28], 'steel');  // satellite dish
    B.visual([3.9, ROOF + 0.75, -12.75], [4.8, ROOF + 1.45, -12.62], 'white');
    B.visual([-0.5, ROOF, -18.6], [-0.3, ROOF + 0.7, -18.4], 'dark'); B.visual([1.4, ROOF, -18.8], [1.6, ROOF + 0.5, -18.6], 'dark');
    // shutters beside the street-facing windows, downpipes, open front door, porch light, house number
    for (const [a, b, y0, y1] of [[-5.2, -2.8, 0.95, 2.85], [2.8, 5.2, 0.95, 2.85], [-4.8, -2.8, 4.25, 5.9], [-1, 1, 4.25, 5.9], [2.8, 4.8, 4.25, 5.9]]) {
      detail.shutters(rot, a, b, y0, y1);
      B.visual([a - 0.55, y0, Z1], [a - 0.1, y1, Z1 + 0.07], shutter);
      B.visual([b + 0.1, y0, Z1], [b + 0.55, y1, Z1 + 0.07], shutter);
    }
    for (const x of [X0 - 0.12, X1 - 0.03]) B.visual([x, 0, Z1 - 0.05], [x + 0.15, ROOF, Z1 + 0.1], 'white');
    B.visual([0.62, F1, -12.7], [0.7, 2.4, -11.3], 'wood');
    B.visual([-1.2, 2.0, Z1], [-0.95, 2.3, Z1 + 0.1], 'lamp');
    B.visual([0.95, 2.05, Z1], [1.5, 2.3, Z1 + 0.04], rot === 0 ? 'white' : 'cream');
    B.visual([X1, 0.6, -17], [X1 + 0.8, 1.5, -16], 'steel'); B.collider([X1, 0, -17], [X1 + 0.8, 0.9, -16]);   // AC box in the side yard
    // porch, steps, flower beds, walkway, mailbox
    B.box([-2.4, 0, Z1], [2.4, F1, -9.4], 'wood');
    B.visual([-2.6, 2.6, Z1], [2.6, 2.75, -9.2], 'trim');
    B.box([-2.45, 0, -9.6], [-2.2, 2.6, -9.35], 'trim'); B.box([2.2, 0, -9.6], [2.45, 2.6, -9.35], 'trim');
    B.box([-5.6, 0, -10.95], [-2.8, 0.35, -10.25], 'flowers'); B.box([2.8, 0, -10.95], [5.6, 0.35, -10.25], 'flowers');
    for (const x of [-5.6, 2.8]) bed([x, 0, -10.95], [x + 2.8, .35, -10.25], true);
    B.visual([-0.9, 0, -9.4], [0.9, 0.02, -6.5], 'concrete');
    B.box([2.0, 0, -7.1], [2.12, 1.1, -6.98], 'trim');
    B.box([1.85, 1.1, -7.25], [2.3, 1.4, -6.85], 'blueTrim');
    // backyard trampoline -> roof
    K.pad([-0.9, 0, -24.1], [0.9, 0.35, -22.3], [0, 17.4, 3.4]);
    B.visual([-1.1, 0, -24.3], [1.1, 0.3, -24.1], 'dark'); B.visual([-1.1, 0, -22.3], [1.1, 0.3, -22.1], 'dark');
    // patio
    B.box([3, 0, -24.5], [4.6, 0.85, -23.3], 'wood');
    B.box([-4.5, 0, -24], [-3.8, 1.0, -23.3], 'dark');

    // ---- garage (west of the house) with hoop
    wall('x', -12.3, -12, -17, -10, 0, 3.2, [[-16.3, -10.7, 0, 2.8]], 'brick');
    wall('x', -20, -19.7, -17, -10, 0, 3.2, [[-14.2, -12.8, 0, 2.3]], 'brick');
    wall('z', -17, -16.7, -19.7, -12.3, 0, 3.2, [[-17, -14.5, 1.1, 2.2]], 'brick');
    wall('z', -10.3, -10, -19.7, -12.3, 0, 3.2, [[-16.6, -15.2, 0, 2.3]], 'brick');
    B.box([-17, 3.2, -20], [-10, 3.4, -12], 'roof');
    B.box([-16.3, 2.5, -12.2], [-10.7, 2.8, -12.0], 'white');           // roll-up door, raised
    B.visual([-16.2, 0.9, -19.65], [-14, 2.2, -19.55], 'dark');          // pegboard
    B.visual([-11.6, 0, -16.6], [-10.5, 1.9, -14.4], 'steel');           // shelving
    B.box([-17, 3.4, -20], [-10, 3.7, -19.8], 'trim'); B.box([-17, 3.4, -12.2], [-10, 3.7, -12], 'trim');
    B.box([-16.4, 0, -19.4], [-13.8, 1.0, -18.7], 'wood');           // workbench
    B.box([-12.2, 0, -18.5], [-10.8, 1.2, -17.1], 'crate');
    B.box([-18.3, 0, -16], [-17, 1.1, -14.7], 'crate');                // climb to garage roof
    B.box([-18.3, 0, -17.4], [-17, 2.2, -16], 'crate');
    B.visual([-14.3, 3.75, -11.98], [-12.7, 4.75, -11.88], 'white');
    B.visual([-13.8, 3.8, -11.88], [-13.2, 3.85, -11.35], 'orange');
    B.visual([-16.5, 0, -12], [-10.5, 0.02, -6.5], 'concrete');        // driveway
    car([-14.5, 0, -11.6], [-12.6, 0, -7.4], 'z', carMat);

    // ---- front yards: picket fence with gaps, hedge, trees, playset
    for (const [a, b] of [[-28, -17], [-9.5, -1.3], [1.3, 9.5], [12.5, 28]]) {
      B.box([a, 0, -6.75], [b, 0.95, -6.6], 'picket');
      for (let x = a; x <= b; x += 1.5) B.visual([x, 0, -6.8], [x + 0.12, 1.1, -6.55], 'picket');
    }
    hedge([6.5, 0, -10.8], [8, 1.35, -7]);
    B.box([9, 0, -20], [9.15, 1.0, -17.2], 'picket'); B.box([9, 0, -14.8], [9.15, 1.0, -12], 'picket');
    for (const pos of [[-24,0,-9], [16,0,-9.5], [24,0,-17]]) {
      B.draw = false;
      K.tree(pos);
      B.draw = true;
      trees.push(B.p(pos));
    }
    for (const x of [-27, -21]) { B.box([x, 0, -17.1], [x + 0.15, 2.4, -16.9], 'metal'); B.box([x, 0, -15.1], [x + 0.15, 2.4, -14.9], 'metal'); }
    B.visual([-27, 2.4, -17.1], [-20.85, 2.55, -14.9], 'metal');        // swing frame
    for (const x of [-25.8, -23.2]) { B.visual([x, 0.55, -16.3], [x + 0.9, 0.62, -15.7], 'wood'); B.visual([x + 0.05, 0.62, -16.02], [x + 0.08, 2.4, -15.98], 'rope'); B.visual([x + 0.82, 0.62, -16.02], [x + 0.85, 2.4, -15.98], 'rope'); }
    B.box([12.2, 0, -12.6], [14.4, 0.3, -10.6], 'sandbox'); B.visual([12.2, 0.3, -12.6], [14.4, 0.4, -12.45], 'wood');   // sandpit

    // ---- fenced backyard: privacy fence west + east with gates, divider north-east, gardens
    const fence = (min, max) => { B.box(min, max, 'fence'); };
    fence([-17.3, 0, -27], [-17.1, 1.9, -25.2]); fence([-17.3, 0, -23.6], [-17.1, 1.9, -20]);
    fence([16.9, 0, -27], [17.1, 1.9, -24.4]); fence([16.9, 0, -22.8], [17.1, 1.9, -20.3]);
    fence([9, 0, -20.4], [12.5, 1.9, -20.2]); fence([14, 0, -20.4], [17.1, 1.9, -20.2]);
    for (const [x, z] of [[-17.35, -25.3], [-17.35, -23.6], [16.85, -24.5], [16.85, -22.8], [12.4, -20.45], [14, -20.45]]) B.box([x, 0, z - 0.1], [x + 0.3, 2.1, z + 0.1], 'wood');
    B.visual([-18.4, 0.05, -25.15], [-17.3, 1.8, -25.05], 'wood');      // west gate, swung open
    for (const [x0, x1] of [[-15.6, -13.2], [8.6, 11]]) {               // raised vegetable beds
      B.box([x0, 0, -26.8], [x1, 0.38, -26.0], 'wood');
      B.visual([x0 + 0.1, 0.38, -26.7], [x1 - 0.1, 0.42, -26.1], 'soil');
      bed([x0 + .17,.38,-26.68], [x1 - .15,.43,-26.17]);
      B.visual([x0 + 0.2, 0.38, -26.45], [x0 + 0.26, 1.3, -26.39], 'wood'); B.visual([x1 - 0.26, 0.38, -26.45], [x1 - 0.2, 1.3, -26.39], 'wood');
    }
    B.box([-2.2, 0, -26.9], [-1.2, 0.9, -25.9], 'soil');                // compost bin
    B.visual([-2.25, 0.9, -26.95], [-1.15, 0.98, -25.85], 'dark');
    // clothesline (sheets block sight, not bullets)
    for (const x of [-15.9, -10.2]) B.box([x, 0, -21.35], [x + 0.12, 2.2, -21.2], 'steel');
    B.visual([-15.9, 2.0, -21.3], [-10.1, 2.03, -21.26], 'rope');
    B.visual([-15.1, 0.95, -21.3], [-13.9, 2.0, -21.27], 'cloth'); B.visual([-12.7, 1.15, -21.3], [-11.4, 2.0, -21.27], stripe);
    // patio: grill lid, chairs, umbrella
    B.visual([-4.6, 1.0, -24.1], [-3.7, 1.25, -23.2], 'dark'); B.visual([-4.25, 1.25, -23.75], [-4.05, 1.6, -23.55], 'steel');
    for (const z of [-25.1, -22.7]) B.visual([3.4, 0, z], [4.2, 0.5, z + 0.6], 'cloth');
    B.visual([3.75, 0.85, -23.95], [3.85, 2.3, -23.85], 'steel'); B.visual([2.6, 2.3, -25.1], [5.0, 2.4, -22.7], stripe);
    B.box([20, 0, -26.8], [24.5, 2.6, -23.3], 'wood');                  // shed
    B.box([19.8, 2.6, -27], [24.7, 2.8, -23.1], 'roof');
    B.visual([21.6, 0, -23.32], [22.9, 2.1, -23.25], 'dark');
    B.box([-20.5, 0, -26.6], [-18.5, 1.3, -25.4], 'dark');              // wheelie bins
    B.visual([-20.55, 1.3, -26.65], [-19.55, 1.38, -25.35], stripe);
    // power line behind the back fence (outside the arena)
    for (const x of [-24, -8, 8, 24]) { B.visual([x - 0.15, 0, -30.1], [x + 0.15, 8.6, -29.8], 'trunk'); B.visual([x - 1.1, 8.0, -30.05], [x + 1.1, 8.15, -29.85], 'trunk'); }
    for (const dx of [-0.95, 0.95]) for (const x0 of [-34, -24, -8, 8, 24]) B.visual([x0, 8.12, -29.97], [Math.min(34, x0 === -34 ? -24 : x0 === 24 ? 34 : x0 + 16), 8.15, -29.94], 'dark');

    // ---- street: sidewalk, lamps, hydrant, drains, bus stop cover, dumpster, parked car
    B.box([-30, 0, -6.5], [30, 0.15, -4.5], 'concrete');                // sidewalk
    B.visual([-30, 0.15, -4.62], [30, 0.17, -4.5], 'white');            // kerb line
    B.draw = false;
    for (const x of [-20, 13]) B.box([x - 0.1, 0, -6.1], [x + 0.15, 4.2, -5.85], 'dark');
    B.box([8.4, 0.15, -6.45], [8.8, 0.85, -6.05], 'truckRed');            // hydrant
    B.draw = true;
    // bus stop at the west end: crouch behind the planter wall and aim across the street
    B.box([-27, 0, -4.95], [-22.2, 0.9, -4.6], 'brick');
    bed([-26.9, 0.9, -4.94], [-22.3, .92, -4.63]);
    B.box([-26.2, 0, -6.35], [-23.2, 0.5, -5.95], 'wood');
    for (const x of [-26.85, -22.45]) for (const z of [-6.45, -4.75]) B.box([x, 0.15, z], [x + 0.1, 2.6, z + 0.1], 'steel');
    B.visual([-27, 2.6, -6.55], [-22.25, 2.72, -4.6], 'glass');
    B.visual([-26.8, 0.6, -6.5], [-22.5, 2.55, -6.46], 'glass');
    B.visual([-24.6, 1.0, -6.44], [-23.2, 2.2, -6.4], stripe);           // ad panel
    // dumpster in the west lane, parked hatchback in the east lane
    B.box([-13.6, 0, -2.9], [-11.2, 1.3, -1.4], 'blueTrim');
    B.visual([-13.7, 1.3, -3.0], [-11.1, 1.42, -1.3], 'dark');
    car([16, 0, -4.3], [20.4, 0, -2.45], 'x', carMat);
    B.box([-25, 0, -1.6], [-23, 1.0, -0.8], 'concrete'); B.visual([-25, 1.0, -1.45], [-23, 1.1, -0.95], 'orange');
    // the angled hollow truck on this side of the street
    const yaw = -18 * Math.PI / 180, cab = rot === 0 ? 'truckRed' : 'blueTrim';
    K.atruck(1.8, -2.6, yaw, cab, stripe, 'cream', true);
    detail.truck(rot, 1.8, -2.6, yaw, cab);
    detail.street(rot);
  }

  B.rot = 0;
  B.box([-75, -1, -60], [75, 0, 60], 'grass');
  B.visual([-30, 0, -4.5], [30, 0.02, 4.5], 'asphalt');
  for (let x = -27; x < 28; x += 4) B.visual([x, 0.02, -0.1], [x + 2, 0.03, 0.1], 'white');
  K.perimeter(72, 57, 40, 'fence');
  hedge([-29.9, 0, -4.5], [-28.6, 1.6, 4.5]);
  hedge([28.6, 0, -4.5], [29.9, 1.6, 4.5]);
  side(0, 'sidingA', 'carBlue');
  side(2, 'sidingB', 'carYellow');
  B.rot = 0;
  for (const x of [-14.6, 14.6]) for (let z = -4.2; z < 4.3; z += 1.2) B.visual([x - 0.5, 0.02, z], [x + 0.5, 0.03, z + 0.6], 'white');   // crossings
  // Park paths behind the backyards, with alternating planters for cover.
  for (const rot of [0, 2]) {
    B.rot = rot;
    B.visual([-29, 0, -33], [29, 0.02, -29], 'concrete');
    for (const x of [-18, 0, 18]) hedge([x - 2, 0, -32], [x + 2, 1.15, -30]);
  }
  B.rot = 0;
  // Community gardens and recreation courts, mirrored around the neighborhood.
  for (const rot of [0, 2]) {
    B.rot = rot;
    B.visual([-26, 0, -54], [26, 0.02, -37], 'concrete');
    for (const x of [-18, 0, 18]) {
      B.box([x - 3, 0, -47], [x + 3, 0.9, -42], 'brick');
      B.visual([x - 2.8, 0.9, -46.8], [x + 2.8, 0.94, -42.2], 'soil');
      for (const dx of [-2, 0, 2]) bed([x + dx - .28,.94,-46.5], [x + dx + .28,1.08,-42.5]);
    }
    B.visual([34, 0, -34], [46, 0.02, 34], 'asphalt');
    for (const x of [34.5, 45.5]) B.visual([x - 0.06, 0.02, -33], [x + 0.06, 0.03, 33], 'white');
    for (const z of [-33, -16.5, 0, 16.5, 33]) B.visual([34.5, 0.02, z - 0.06], [45.5, 0.03, z + 0.06], 'white');
    for (const z of [-24, -8, 8, 24]) {
      B.box([35, 0, z - 1], [41, 1.4, z + 1], 'brick');
      B.visual([34.8, 1.4, z - 1.2], [41.2, 1.55, z + 1.2], 'wood');
    }
  }
  // Corner potting sheds and picnic shelters.
  for (const rot of [0, 2]) {
    B.rot = rot;
    wall('x', -56.3, -56, -49, -42, 0, 2.8, [], 'sidingA');
    wall('z', -49, -48.7, -56, -52.8, 0, 2.8, [], 'sidingA');
    B.box([-49.3, 2.8, -56.6], [-41.7, 3.05, -52.6], 'roof');
    B.box([-48.5, 0, -55.6], [-46, 1.05, -54.4], 'crate');
    B.box([-45, 0, -55.6], [-43, 0.65, -54.4], 'brick');
    B.visual([-44.8, 0.65, -55.4], [-43.2, 0.92, -54.6], 'flowers');

    for (const x of [44, 48]) {
      B.box([x, 0, -55], [x + 0.2, 2.9, -54.8], 'wood');
      B.box([x, 0, -51], [x + 0.2, 2.9, -50.8], 'wood');
    }
    B.box([43.7, 2.9, -55.3], [48.5, 3.15, -50.5], 'roof');
    B.box([45.5, 0, -55], [47.5, 0.8, -53.7], 'wood');
    B.visual([45.3, 0.8, -55.2], [47.7, 0.93, -53.5], 'cream');
  }
  // Playable garden cottages and parked cars along the courts.
  for (const rot of [0, 2]) {
    B.rot = rot;
    const siding = rot === 0 ? 'sidingA' : 'sidingB';
    wall('x', -49, -48.7, 27, 38, 0, 3.2, [[31.5, 33.5, 0, 2.45]], siding);
    wall('x', -42.3, -42, 27, 38, 0, 3.2, [[31.5, 33.5, 0, 2.45]], siding);
    wall('z', 27, 27.3, -48.7, -42.3, 0, 3.2, [[-47, -45, 1, 2.3]], siding);
    wall('z', 37.7, 38, -48.7, -42.3, 0, 3.2, [[-46, -44, 1, 2.3]], siding);
    B.box([26.7, 3.2, -49.3], [38.3, 3.48, -41.7], 'roof');
    B.box([27.05, 0, -48.68], [37.95, 0.06, -42.32], 'wood');
    B.box([27.35, 0.06, -47.7], [28.8, 1.15, -45.4], 'crate');
    car([39, 0, -16], [41.1, 1.55, -11.8], 'z', rot === 0 ? 'carBlue' : 'carYellow');
  }
  B.rot = 0;
  const houseNodes = {};
  const houseLinks = [];
  const houseWall = 0.3, storeyHeight = 3.2;
  function neighborhoodBuilding(id, storeys, west, north, facade, facesEast = false, depth = 9) {
    const east = west + 13, south = north + depth, centreZ = north + depth / 2;
    const stairWest = west + 3, stairEast = west + 10, stairWidth = 1.65;
    const stairZ = floor => floor % 2 === 0 ? north + houseWall : south - houseWall - stairWidth;
    const doorX = facesEast ? east : west;
    const pathX = doorX + (facesEast ? 3 : -3);
    houseNodes[`${id}_path`] = [pathX, 0, centreZ];
    houseLinks.push([`${id}_path`, `${id}_floor_0`]);
    B.visual([Math.min(pathX, doorX), 0, centreZ - 1], [Math.max(pathX, doorX), 0.02, centreZ + 1], 'concrete');
    if (id.startsWith('school')) {
      B.visual([doorX - 0.7, 2.65, centreZ - 2], [doorX + 0.7, 2.85, centreZ + 2], 'blueTrim');
    }
    for (let floor = 0; floor < storeys; floor++) {
      const y = floor * storeyHeight, ceiling = (floor + 1) * storeyHeight;
      const windows = [[west + 5, west + 7, y + 1, y + 2.45], [west + 8, west + 10, y + 1, y + 2.45]];
      const endWindows = [[centreZ - 1, centreZ + 1, y + 1, y + 2.45]];
      const entry = floor === 0 ? [[centreZ - 1, centreZ + 1, y, y + 2.45]] : endWindows;
      const siding = floor === 0 ? 'brick' : facade;
      wall('x', north, north + houseWall, west, east, y, ceiling, windows, siding, undefined, '+');
      wall('x', south - houseWall, south, west, east, y, ceiling, windows, siding, undefined, '-');
      wall('z', west, west + houseWall, north + houseWall, south - houseWall, y, ceiling, (facesEast ? endWindows : entry), siding, undefined, '+');
      wall('z', east - houseWall, east, north + houseWall, south - houseWall, y, ceiling, (facesEast ? entry : endWindows), siding, undefined, '-');
      houseNodes[`${id}_floor_${floor}`] = [west + 6.5, y, centreZ];

      if (floor === storeys - 1) {
        B.box([west - 0.25, ceiling, north - 0.25], [east + 0.25, ceiling + 0.28, south + 0.25], 'roof');
        break;
      }

      const z = stairZ(floor), northFlight = floor % 2 === 0;
      const start = northFlight ? stairWest : stairEast;
      const end = northFlight ? stairEast : stairWest;
      stairs(start, z, stairWidth, northFlight ? '+x' : '-x', 10, storeyHeight / 10, 0.7, y, 'wood');

      // End landings span the house. The middle slab leaves the incoming flight open.
      const innerNorth = north + houseWall, innerSouth = south - houseWall;
      const slabNorth = northFlight ? z + stairWidth : innerNorth;
      const slabSouth = northFlight ? innerSouth : z;
      B.box([west + houseWall, ceiling - 0.2, innerNorth], [stairWest, ceiling, innerSouth], 'wood');
      B.box([stairEast, ceiling - 0.2, innerNorth], [east - houseWall, ceiling, innerSouth], 'wood');
      B.box([stairWest, ceiling - 0.2, slabNorth], [stairEast, ceiling, slabSouth], 'wood');
      const railZ = northFlight ? slabNorth : slabSouth - 0.12;
      B.box([stairWest, ceiling, railZ], [stairEast, ceiling + 0.95, railZ + 0.12], 'trim');

      const before = northFlight ? -1 : 1;
      const bottom = `${id}_stair_${floor}_bottom`, mid = `${id}_stair_${floor}_mid`, top = `${id}_stair_${floor}_top`;
      const midpoint = start + (end - start) * 0.54;
      houseNodes[bottom] = [start + before, y, z + stairWidth / 2];
      houseNodes[mid] = [midpoint, y + storeyHeight * 0.6, z + stairWidth / 2];
      houseNodes[top] = [end - before, ceiling, z + stairWidth / 2];
      const lowerLanding = `${id}_landing_${floor}_start`, upperLanding = `${id}_landing_${floor + 1}_end`;
      houseNodes[lowerLanding] = [start + before, y, centreZ];
      houseNodes[upperLanding] = [end - before, ceiling, centreZ];
      houseLinks.push([`${id}_floor_${floor}`, lowerLanding], [lowerLanding, bottom], [bottom, mid],
        [mid, top], [top, upperLanding], [upperLanding, `${id}_floor_${floor + 1}`]);
    }
  }

  neighborhoodBuilding('house', 6, 32, 36, 'sidingB');
  neighborhoodBuilding('house_ranch', 1, 55, -34, 'sidingA');
  neighborhoodBuilding('school', 3, -68, -29, 'cream', true, 17);
  neighborhoodBuilding('house_town', 4, -68, 12, 'sidingB', true);
  neighborhoodBuilding('apartment_midrise', 7, 55, -8, 'concrete');
  neighborhoodBuilding('apartment_tower', 10, 55, 22, 'blueTrim');
  for (const x of [-49, 49]) {
    for (const z of [-35, -25, -15, -5, 5, 15, 25, 35]) {
      houseNodes[`district_${x}_${z}`] = [x, 0, z];
    }
  }
  K.scenery({ ix: 73, iz: 58, bodies: ['farHouse', 'sidingA', 'sidingB'], roof: 'farRoof', seed: 11, trees: false });
  const afkSpawns = K.afkBox(60);
  const { group, padRings } = K.finalize(scene, {
    hill: '#738667', smoothHills: true, material: materials.material,
  });
  for (const mesh of group.children) {
    if (mesh.name.startsWith('map-')) materials.bind(mesh.material, mesh.name.slice(4));
  }
  const props = detail.finish();
  group.add(props.group);
  const setLandscapeQuality = mapleLandscape(group, trees, beds, hedges);
  maplePavement(group);
  mapleSky(group);
  const visual = {
    whenReady: materials.whenReady,
    dispose: materials.dispose,
    setQuality(level) {
      materials.setQuality(level);
      setLandscapeQuality(level);
      props.setQuality(level);
    },
  };
  visual.setQuality(quality);

  const spawns = mirrorList([
    [-3, F1, -14], [4, F2, -17.5], [-13.5, 0, -16], [-8, 0, -25], [8, 0, -25], [-26, 0, -12], [22, 0, -11], [-26, 0, -2.5], [-44, 0, -16], [11, 0, -52], [-25, 0, -31], [25, 0, -31],
  ]);
  const teamA = [[-12, 0, -25.5], [-6, 0, -25.5], [6, 0, -25.5], [12, 0, -25.5], [-14.5, 0, -22.8], [15.5, 0, -25.6], [-3, 0, -21.5], [3, 0, -21.5]];
  const teamSpawns = { A: teamA, B: teamA.map(p => tp(2, p)) };
  const flags = { A: [-8.5, 0, -23.5], B: tp(2, [-8.5, 0, -23.5]) };

  const nav = buildNav(world, {
    half: {
      ...Object.fromEntries([-44, -33, -22, -11, 0, 11, 22, 33, 44].flatMap(x =>
        [-52, -38].map(z => [`a_garden_${x}_${z}`, [x, 0, z]]))),
      ...Object.fromEntries([-44, -33].flatMap(x =>
        [-33, -22, -11, 0, 11, 22, 33].map(z => [`a_court_${x}_${z}`, [x, 0, z]]))),
      a_cottage_n: [32.5, 0, -50.2], a_cottage_in: [32.5, 0.06, -46], a_cottage_s: [32.5, 0, -40.5],
      a_garden_cross_w: [-28, 0, -45], a_garden_cross_m: [-9, 0, -45], a_garden_cross_e: [9, 0, -45],
      a_park_w: [-24, 0, -33], a_park_wm: [-12, 0, -33], a_park_m: [0, 0, -33],
      a_park_em: [12, 0, -33], a_park_e: [24, 0, -33],
      a_st1: [-24, 0, -3.5], a_st2: [-16, 0, -3.8], a_st3: [-4.6, 0, -3.6], a_st4: [13, 0, -1.6], a_st5: [24, 0, -1.8], a_st6: [6.6, 0, -3.4],
      a_tr_rear: [-2.6, 0, -1.2], a_tr_in: [0.28, 0.48, -2.11], a_tr_in2: [1.25, 0.48, -2.84], a_tr_door: [0.75, F1, -4.6],
      a_wgate: [-17.2, 0, -24.4], a_egate: [17.0, 0, -23.6], a_ngate: [13.25, 0, -21.3],
      a_sw1: [-21.2, F1, -5.4], a_sw_mid: [2.5, F1, -5.6], a_sw2: [-8, F1, -5.5], a_sw3: [10, F1, -5.5], a_sw4: [24, F1, -5.5],
      a_fy_w: [-21.6, 0, -9.6], a_drive: [-11.2, 0, -8.5], a_walk: [0, 0, -8], a_fy_e: [14, 0, -9], a_fy_e2: [24, 0, -12],
      a_side_w: [-8, 0, -15], a_side_w2: [-8, 0, -21], a_side_e: [7.5, 0, -16], a_side_e2: [7.5, 0, -21.5],
      a_fw: [-24, 0, -16], a_fw2: [-24, 0, -22], a_fw3: [-19.5, 0, -12],
      a_by1: [-13, 0, -22], a_by2: [-4, 0, -25.5], a_by3: [4, 0, -25.5], a_by4: [13, 0, -22], a_by5: [24, 0, -20.5],
      a_gar_in: [-13.5, 0, -15.5], a_gar_front: [-11.2, 0, -11], a_gar_back: [-13.5, 0, -21.2], a_gar_side: [-9.2, 0, -15.9],
      a_porch: [0, F1, -10.2], a_h_door: [0, F1, -12.2], a_h_liv: [-3, F1, -14.6], a_h_side_in: [-5.1, F1, -14.9], a_h_side_out: [-7.1, 0, -14.9],
      a_h_divw: [1.2, F1, -15.4], a_h_dive: [2.9, F1, -15.4], a_h_east: [4, F1, -13.5], a_h_back_in: [3.5, F1, -18.2], a_h_back_out: [3.5, 0, -21],
      a_stair_b: [-5.0, F1, -17.6], a_stair_m: [-2.1, F1 + 1.92, -19.0], a_stair_t: [0.7, F2, -19.0],
      a_up_hall: [1, F2, -17], a_up_front: [0, F2, -12.5], a_up_east: [4.5, F2, -17.5], a_up_west: [-4, F2, -13.5],
      a_roof: [0, ROOF, -15.5], a_pad: [0, 0.35, -23.2],
    },
    centre: { ...houseNodes, c_0: [0, 0, 0], c_aw: [-2.85, 0, 0.93], c_ae: [2.85, 0, -0.93], c_w: [-20, 0, 0], c_e: [20, 0, 0], c_w2: [-10, 0, 0.6], c_e2: [10, 0, -0.6] },
    links: [...houseLinks, ['a_tr_rear', 'a_tr_in'], ['a_tr_in2', 'a_tr_door'], ['a_stair_b', 'a_stair_m'], ['a_stair_m', 'a_stair_t'], ['a_stair_t', 'a_up_hall'], ['a_h_liv', 'a_stair_b'],
      ['a_porch', 'a_h_door'], ['a_walk', 'a_porch'], ['a_h_side_in', 'a_h_side_out'], ['a_h_back_in', 'a_h_back_out'], ['a_sw2', 'a_walk']],
    oneWay: [['a_pad', 'a_roof'], ['a_roof', 'a_by2'], ['a_by2', 'a_pad'], ['a_by3', 'a_pad']],
    noAuto: ['pad', 'roof', '_stair_', '_landing_'],
  });

  return {
    group, padRings, visual, spawns, teamSpawns, flags, afkSpawns, nav, bounds: { minY: -15 },
    env: { ambient: 'leaves', dust: '#b5a68f', customSky: true, top: '#719bc0', mid: '#b7cbd6',
      bot: '#d9e4e6', fog: '#c5d3d9', fogNear: 69, fogFar: 183, hemiSky: '#dae6ee',
      hemiGround: '#b2a898', hemiI: 1.82, sun: '#fff0d6', sunI: 2.03 },
    mmBounds: { minX: -72.4, maxX: 72.4, minZ: -57.4, maxZ: 57.4 },
    preview: { radius: 61, height: 27, targetY: 3 },
  };
}
