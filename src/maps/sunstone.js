// SUNSTONE — original desert market town built on the classic three-lane, figure-eight idea:
// a long open road, a mid street with an arch choke, and a covered bazaar, crossing at a
// central plaza, with short connectors near each base. Point-symmetric, so each team's lanes
// mirror the other's (an open half and a close-quarters half per lane).
import * as THREE from 'three';
import { sunstoneMaterials } from './sunstone-materials.js';
import { sunstoneDetails } from './sunstone-details.js';
import { sunstoneLandscape, sunstoneSky, sunstoneWater, sunstoneWear } from './sunstone-landscape.js';
import { createKit, buildNav, mirrorList, tp } from '../mapkit.js';

export const info = { id: 'sunstone', name: 'SUNSTONE', blurb: 'Desert bazaar with caravan yards, ruined roads and rooftop routes.', size: 'LARGE', tags: ['CARAVAN YARDS', 'BAZAAR', 'ROOFTOPS'] };

const environment = {
  ambient: 'sand', customSky: true, dust: '#c4aa82', top: '#648fb9', mid: '#bacbd3',
  bot: '#d8c8af', fog: '#d5c8b2', fogNear: 69, fogFar: 183, hemiSky: '#dedfee',
  hemiGround: '#c4b8a5', hemiI: 1.85, sun: '#fff4e3', sunI: 2.55,
};

export function build(world, scene, quality = 'medium') {
  const materials = sunstoneMaterials(), details = new THREE.Group();
  const art = sunstoneDetails(details, materials);
  const K = createKit(world, { uv: {
    sand: 2.8, sandstone: 3.2, sandstoneDark: 3.2, plaster: 2.7, ochre: 2.7,
    tile: 2.8, terracotta: 1.1, wood: 1.55, crate: 1.22, blueTrim: 1.4,
  } });
  const { B, wall, stairs } = K;
  const palms = [];

  function palm(point, height = 5.2) {
    const [x,y,z] = point;
    B.collider([x-.22,y,z-.22],[x+.22,y+height,z+.22],undefined,'trunk');
    palms.push({ point: B.p(point), height });
  }

  function cropJar(min, max) {
    B.collider(min,max,undefined,'terracotta');
    art.jar(B.rot,(min[0]+max[0])/2,min[1],(min[2]+max[2])/2,(max[0]-min[0])*.48,max[1]-min[1]);
  }

  function box(min, max, name) {
    B.box(min, max, name);
    if (name === 'crate') art.crate(B.rot, min, max);
  }

  function fabric(min, max, name) {
    art.cloth(name, B.rot, min, max, max[1]-min[1] > .25);
  }

  function stall(x, z, cloth) {
    B.box([x - 1, 0, z - 0.5], [x + 1, 0.95, z + 0.5], 'wood');
    art.crate(B.rot,[x-1,0,z-.5],[x+1,.95,z+.5]);
    fabric([x - 1.25, 2.3, z - 0.85], [x + 1.25, 2.4, z + 0.85], cloth);
    for (const sx of [-1.15, 1.05]) for (const sz of [-.75,.65]) {
      B.visual([x + sx, 0.95, z + sz], [x + sx + 0.1, 2.3, z + sz + 0.1], 'wood');
    }
    art.goods(B.rot,x,z);
  }

  function shutters(axis, t, a, b, y0, y1) {
    for (const start of [a-.45,b+.05]) {
      if(axis==='x') {
        B.visual([start,y0,t-.068],[start+.4,y1,t],'blueTrim');
        for(let y=y0+.08;y<y1-.05;y+=.12) B.visual([start+.035,y,t-.091],[start+.365,y+.045,t-.064],'blueTrim');
      } else {
        B.visual([t-.068,y0,start],[t,y1,start+.4],'blueTrim');
        for(let y=y0+.08;y<y1-.05;y+=.12) B.visual([t-.091,y,start+.035],[t-.064,y+.045,start+.365],'blueTrim');
      }
    }
  }

  function bunting(axis, t, a, b, y, colors) {
    art.pennants(B.rot,axis,t,a,b,y,colors);
  }

  // wooden frame around a doorway; `face` is the wall surface, `out` = +1/-1 normal direction
  function frame(axis, face, a, b, top, out) {
    const f0 = out > 0 ? face : face - 0.08, f1 = out > 0 ? face + 0.08 : face;
    if (axis === 'x') { B.visual([a - 0.16, 0, f0], [a, top + 0.16, f1], 'wood'); B.visual([b, 0, f0], [b + 0.16, top + 0.16, f1], 'wood'); B.visual([a - 0.16, top, f0], [b + 0.16, top + 0.16, f1], 'wood'); }
    else { B.visual([f0, 0, a - 0.16], [f1, top + 0.16, a], 'wood'); B.visual([f0, 0, b], [f1, top + 0.16, b + 0.16], 'wood'); B.visual([f0, top, a - 0.16], [f1, top + 0.16, b + 0.16], 'wood'); }
  }
  // protruding roof beams along a wall face
  function vigas(face, out, x0, x1, y) { for (let x = x0 + 0.5; x < x1 - 0.3; x += 1.4) B.visual([x, y, out > 0 ? face : face - 0.45], [x + 0.2, y + 0.2, out > 0 ? face + 0.45 : face], 'wood'); }
  function pots(x, z) {
    B.collider([x, 0, z], [x + 0.55, 0.7, z + 0.55], undefined, 'terracotta');
    art.jar(B.rot,x+.275,0,z+.275,.265,.85);
    cropJar([x + 0.65, 0, z + 0.1], [x + 1.05, 0.5, z + 0.5]);
  }

  function side(rot, wallMat) {
    B.rot = rot;
    const team = rot === 0 ? 'stripeA' : 'stripeB';
    // ---------------- base (team spawn + flag) ----------------
    B.visual([-46, 0, -12], [-34.6, 0.02, 12], 'tile');
    wall('z', -34.6, -34, -12.6, 12.6, 0, 4.2, [[-2.5, 2.5, 0, 3.4]], 'sandstoneDark', null);
    B.visual([-34.8, 3.4, -2.9], [-33.8, 3.7, 2.9], 'sandstone');
    wall('x', 12, 12.6, -46, -34.6, 0, 4.2, [[-41, -37.5, 0, 3.4]], 'sandstoneDark', null);
    wall('x', -12.6, -12, -46, -34.6, 0, 4.2, [[-41, -37.5, 0, 3.4]], 'sandstoneDark', null);
    B.box([-46, 0, -9], [-44, 2.2, 9], 'sandstone');                       // rampart
    B.box([-44.15, 2.2, -9], [-44, 3.0, 6.3], 'sandstoneDark');            // rampart parapet
    stairs(-41.5, 6.5, 2.0, '-x', 5, 0.44, 0.5, 0, 'sandstone');
    B.visual([-39.6, 0, -0.6], [-38.4, 0.12, 0.6], wallMat === 'ochre' ? 'orange' : 'blueTrim'); // flag plinth
    box([-45.6, 0, 9.8], [-44.4, 1.2, 11.4], 'crate');
    box([-36.6, 0, 10.6], [-35.4, 1.0, 11.6], 'crate');
    fabric([-37.4, 3.0, 8.4], [-34.8, 3.1, 12], 'canvasRed');
    palm([-45.2, 0, -11]);

    // ---------------- north lane: long open road ----------------
    B.box([-30, 0, 17], [-27, 1.1, 17.6], 'sandstone');
    box([-22.6, 0, 19.4], [-21.4, 1.2, 20.6], 'crate'); box([-22.4, 1.2, 19.6], [-21.6, 2.0, 20.4], 'crate');
    B.box([-14, 0.3, 14], [-11, 1.3, 15.6], 'wood');                       // cart
    art.cart(rot);
    B.collider([-14, 0, 14.2], [-11, 0.3, 15.4]);
    cropJar([-6.6, 0, 22], [-5.8, 1.1, 22.8]); cropJar([-5.6, 0, 22.4], [-4.8, 1.1, 23.2]);
    // lookout platform with stairs from the east
    B.box([-20, 0, 21.6], [-15, 2.6, 25.4], 'sandstone');
    B.box([-20, 2.6, 21.6], [-15, 3.4, 21.85], 'sandstoneDark');
    stairs(-12, 22.2, 1.6, '-x', 6, 0.433, 0.5, 0, 'sandstone');
    fabric([-20.2, 4.6, 21.4], [-14.8, 4.7, 25.4], 'canvasBlue');
    for (const x of [-20.1, -15.1]) B.visual([x, 2.6, 21.6], [x + 0.2, 4.6, 21.8], 'wood');
    palm([-44, 0, 22]);
    box([-45, 0, 15], [-43.6, 1.0, 16.4], 'crate');

    // ---------------- north block: NB1 house + NB2 tower, bridged ----------------
    const H1 = 3.6;
    wall('x', 5.5, 5.9, -32, -23, 0, H1, [[-29, -27.6, 0, 2.5], [-26, -24.5, 1.0, 2.2]], wallMat);
    wall('x', 11.6, 12, -32, -23, 0, H1, [[-26, -24.6, 0, 2.5], [-31, -29.5, 1.0, 2.2]], wallMat);
    wall('z', -32, -31.6, 5.9, 11.6, 0, H1, [], wallMat);
    wall('z', -23.4, -23, 5.9, 11.6, 0, H1, [[8, 9.4, 1.0, 2.2]], wallMat);
    shutters('x', 5.5, -26, -24.5, 1.0, 2.2);
    B.box([-32, H1, 5.5], [-23, H1 + 0.2, 12], 'sandstone');
    const R1 = H1 + 0.2;
    B.box([-32, R1, 5.5], [-23, R1 + 0.5, 5.8], 'sandstoneDark');
    B.box([-27.8, R1, 11.7], [-23, R1 + 0.5, 12], 'sandstoneDark');
    B.box([-32, R1, 5.8], [-31.7, R1 + 0.5, 11.7], 'sandstoneDark');
    B.visual([-32.035, R1 + .45, 5.46], [-22.965, R1 + .52, 5.84], 'sandstone');
    B.visual([-27.84, R1 + .45, 11.66], [-22.96, R1 + .52, 12.04], 'sandstone');
    B.box([-23.3, R1, 5.8], [-23, R1 + 0.5, 8.0], 'sandstoneDark'); B.box([-23.3, R1, 9.4], [-23, R1 + 0.5, 11.7], 'sandstoneDark');
    stairs(-32, 12, 1.2, '+x', 9, 0.42, 0.45, 0, 'sandstone');            // outside stairs to the roof
    box([-31.4, 0, 6.3], [-30.2, 1.1, 7.5], 'crate');
    B.box([-23, 3.6, 8.0], [-20, 3.8, 9.4], 'wood');                       // plank bridge over the alley
    // NB2: two storeys
    const H2 = 6.8;
    wall('x', 5.5, 5.9, -20, -8, 0, H2, [[-12, -10.6, 0, 2.5], [-18.5, -16.5, 1.0, 2.4], [-18, -16, 4.6, 6.0], [-14, -12, 4.6, 6.0]], 'ochre');
    wall('x', 11.6, 12, -20, -8, 0, H2, [[-17, -15, 1.0, 2.4], [-16.5, -14.5, 4.6, 6.0], [-11, -9, 4.6, 6.0]], 'ochre');
    wall('z', -20, -19.6, 5.9, 11.6, 0, H2, [[7.4, 8.8, 0, 2.5], [8, 9.4, 3.6, 5.8]], 'ochre');
    wall('z', -8.4, -8, 5.9, 11.6, 0, H2, [[7, 9, 1.0, 2.4]], 'ochre');
    shutters('x', 5.5, -18.5, -16.5, 1.0, 2.4); shutters('x', 5.5, -14, -12, 4.6, 6.0);
    stairs(-9.8, 7.0, 1.4, '+z', 9, 0.4, 0.45, 0, 'wood');               // starts 1.1 m off the wall
    B.box([-19.6, 3.4, 5.9], [-9.8, 3.6, 11.6], 'wood');
    B.box([-9.8, 3.4, 11.05], [-8.4, 3.6, 11.6], 'wood');
    B.box([-10.0, 3.6, 5.9], [-9.85, 4.6, 9.9], 'trim');
    B.box([-20, H2, 5.5], [-8, H2 + 0.2, 12], 'sandstone');
    fabric([-13, 2.8, 4.3], [-9.6, 2.9, 5.5], 'canvasRed');
    box([-18.8, 0, 10.2], [-17.6, 1.1, 11.4], 'crate'); box([-15, 3.6, 10.4], [-13.8, 4.5, 11.4], 'crate');

    // ---------------- mid street with an arch choke ----------------
    B.visual([-34, 0, -5.5], [-8, 0.02, 5.5], 'tile');
    wall('z', -21, -20.4, -5.5, 5.5, 0, 4.4, [[-2, 2, 0, 3.4]], 'sandstone', null);
    art.arch(rot,-20.7,2);
    box([-30.6, 0, -3.8], [-29.4, 1.2, -2.6], 'crate');
    box([-15.6, 0, 2.4], [-14.4, 1.2, 3.6], 'crate'); box([-15.4, 1.2, 2.6], [-14.6, 1.9, 3.4], 'crate');
    B.box([-12.5, 0, -3.4], [-10.5, 1.2, -1.8], 'wood');

    // ---------------- south block: SB1 + SB2 hall ----------------
    wall('x', -5.9, -5.5, -32, -25, 0, 3.6, [[-30, -28.6, 0, 2.5]], 'terracotta');
    wall('x', -12, -11.6, -32, -25, 0, 3.6, [[-28, -26.6, 0, 2.5]], 'terracotta');
    wall('z', -32, -31.6, -11.6, -5.9, 0, 3.6, [[-9.5, -8, 1.0, 2.2]], 'terracotta');
    wall('z', -25.4, -25, -11.6, -5.9, 0, 3.6, [], 'terracotta');
    B.box([-32, 3.6, -12], [-25, 3.8, -5.5], 'sandstone');
    box([-29.6, 0, -11], [-28.4, 1.1, -9.8], 'crate');
    wall('x', -5.9, -5.5, -22, -8, 0, 4.4, [[-15, -13.6, 0, 2.6], [-20, -18, 1.2, 2.4], [-11, -9, 1.2, 2.4]], wallMat);
    wall('x', -12, -11.6, -22, -8, 0, 4.4, [[-11, -9.6, 0, 2.6], [-19.5, -17.5, 1.2, 2.4]], wallMat);
    wall('z', -22, -21.6, -11.6, -5.9, 0, 4.4, [[-9.6, -8.2, 0, 2.5]], wallMat);
    wall('z', -8.4, -8, -11.6, -5.9, 0, 4.4, [[-9.4, -7.4, 1.0, 2.4]], wallMat);
    shutters('x', -5.5 + 0.06, -20, -18, 1.2, 2.4);
    B.box([-22, 4.4, -12], [-8, 4.6, -5.5], 'sandstone');
    B.box([-17.25, 0, -9], [-16.75, 4.4, -8.5], 'sandstoneDark'); B.box([-12.25, 0, -9], [-11.75, 4.4, -8.5], 'sandstoneDark');
    box([-20.8, 0, -7.2], [-19.6, 1.1, -6.2], 'crate');

    // ---------------- south lane: covered bazaar ----------------
    B.box([-30, 4.0, -22], [-6, 4.25, -14], 'sandstone');
    for (const x of [-30, -24, -18, -12, -6]) for (const z of [-14, -22]) B.box([x - 0.25, 0, z - 0.25], [x + 0.25, 4.0, z + 0.25], 'sandstoneDark');
    stall(-26, -18.2, 'canvasRed'); stall(-20, -16.2, 'canvasBlue'); stall(-14, -19.6, 'canvasRed'); stall(-9, -17.4, 'canvasBlue');
    B.visual([-24, 0, -20.5], [-21, 0.03, -18.5], 'terracotta');
    for (const x of [-27, -21, -15, -9]) art.lantern(rot,x,3.54,-18,4);
    cropJar([-28, 0, -24.6], [-27.2, 0.9, -23.8]); box([-16, 0, -24.8], [-15, 1.0, -23.8], 'crate');
    // south-west ruins pocket
    B.box([-44, 0, -20], [-40, 2.2, -19.4], 'sandstoneDark');
    B.box([-38, 0, -24], [-37.4, 1.6, -21], 'sandstoneDark');
    palm([-43, 0, -23.5]);

    // ---------------- dressing: bunting, door frames, beams, lamps, goods, roof clutter ----------------
    bunting('z', -26, -5.5, 5.5, 4.1, ['canvasRed', 'orange', 'canvasBlue', 'cream']);
    bunting('z', -14, -5.5, 5.5, 4.3, [team, 'cream', 'orange']);
    bunting('x', -14.1, -29.7, -6.3, 3.75, ['canvasBlue', 'cream', 'canvasRed']);
    bunting('x', 7, -8, 8, 4.15, ['orange', team, 'cream', 'canvasBlue']);
    for (let x = -7.2; x < 8; x += 2.4) art.lantern(rot,x,3.72,7,3.98);
    frame('x', 5.5, -12, -10.6, 2.5, -1); frame('x', 5.5, -29, -27.6, 2.5, -1);
    frame('x', -5.5, -30, -28.6, 2.5, 1); frame('x', -5.5, -15, -13.6, 2.6, 1);
    frame('z', -34, -2.5, 2.5, 3.4, 1);
    vigas(5.5, -1, -32, -23, 3.15); vigas(5.5, -1, -20, -8, 6.35); vigas(5.5, -1, -20, -8, 3.2);
    vigas(-5.5, 1, -32, -25, 3.15); vigas(-5.5, 1, -22, -8, 3.95);
    for (const [x, z] of [[-30.2, 5.4], [-12.8, 5.4], [-26.4, -5.4], [-15.9, -5.4]]) {
      art.lantern(rot,x,2.77,z,3.08);
      B.visual([x-.035,3.04,z-.12],[x+.035,3.1,z+.12],'metal');
    }
    fabric([-34.66, 0.9, 4.2], [-34.6, 3.1, 6.4], 'canvasBlue'); fabric([-34.66, 0.9, -6.4], [-34.6, 3.1, -4.2], 'canvasRed');
    B.visual([-34.68, 1.3, 4.6], [-34.64, 2.7, 6.0], 'cream');
    // Pottery at the market entrances and along the outer road.
    pots(-29.4, -25.6); pots(-12.6, -25.6); pots(-44.9, 12.2); pots(-21.3, 25.0);
    B.box([-7.4, 0, 24.6], [-6.2, 0.6, 25.6], 'wood'); B.visual([-7.3, 0.6, 24.7], [-6.3, 0.85, 25.5], 'veg');
    art.groundDetail(rot);
    // roof clutter
    B.box([-31.4, R1, 6.2], [-30.2, R1 + 1.5, 7.4], 'steel'); B.visual([-31.5, R1 + 1.5, 6.1], [-30.1, R1 + 1.6, 7.5], 'dark');
    for (const x of [-31.5, -28.9]) B.visual([x, R1, 10.75], [x + 0.08, R1 + 1.7, 10.85], 'wood');
    B.visual([-31.5, R1 + 1.62, 10.77], [-28.82, R1 + 1.65, 10.83], 'rope');
    fabric([-31.1, R1 + 0.7, 10.78], [-30.2, R1 + 1.62, 10.82], 'cloth'); fabric([-29.9, R1 + 0.85, 10.78], [-29.2, R1 + 1.62, 10.82], team);
    B.visual([-19, H2 + 0.2, 6.4], [-17.6, H2 + 1.6, 7.8], 'steel'); B.visual([-12, H2 + 0.2, 10], [-10.4, H2 + 0.7, 11.2], 'metal');
    B.visual([-31, 3.8, -11], [-29.6, 5.1, -9.6], 'steel'); B.visual([-27.6, 3.8, -7.4], [-26.4, 4.3, -6.6], 'metal');
    B.visual([-20.5, 4.6, -11], [-18.5, 5.2, -9.8], 'metal'); B.visual([-11, 4.6, -7.4], [-9.6, 5.9, -6.0], 'steel');
    B.visual([-29.5, 4.25, -21.5], [-27.5, 4.7, -20.3], 'crate'); B.visual([-12.5, 4.25, -15.6], [-11.2, 4.9, -14.6], 'crate');
  }

  B.rot = 0;
  B.box([-68, -1, -59], [68, 0, 59], 'sand');
  K.perimeter(64, 55, 30, 'sandstoneDark', 6);
  side(0, 'plaster');
  side(2, 'ochre');

  // ---------------- centre plaza (shared, symmetric) ----------------
  B.rot = 0;
  B.visual([-8, 0, -12], [8, 0.02, 12], 'tile');
  B.box([-1.3, 0, -1.3], [1.3, 1.0, 1.3], 'sandstoneDark');
  B.visual([-1.0, 1.0, -1.0], [1.0, 1.02, 1.0], 'water');
  B.box([-1.3, 1.0, -0.15], [-1.1, 2.6, 0.15], 'wood'); B.box([1.1, 1.0, -0.15], [1.3, 2.6, 0.15], 'wood');
  B.visual([-1.3, 2.6, -0.15], [1.3, 2.8, 0.15], 'wood');
  art.well();
  for (const [x, z] of [[5, 4], [-5, 4], [5, -4], [-5, -4]]) { B.box([x - 0.8, 0, z - 0.8], [x + 0.8, 0.8, z + 0.8], 'terracotta'); palm([x, 0.8, z], 4.6); }
  for (const s of [1, -1]) {
    const [z0, z1] = s > 0 ? [7.5, 10.5] : [-10.5, -7.5];
    B.box([-3.5, 0, z0], [3.5, 1.0, z1], 'sandstone');
    const [sa, sb] = s > 0 ? [6.7, 7.5] : [-7.5, -6.7];
    B.box([-3.5, 0, sa], [3.5, 0.5, sb], 'sandstone');
  }
  B.box([-2, 0, 18], [2, 1.1, 18.6], 'sandstone'); B.box([-2, 0, -18.6], [2, 1.1, -18], 'sandstone');

  // Outer wall caps and buttresses frame the caravan yards.
  for (const rot of [0, 2]) {
    B.rot = rot;
    B.visual([-64.6, 6, -55.45], [64.6, 6.3, -54.85], 'sandstone');
    B.visual([-64.45, 6, -55.4], [-63.85, 6.3, 55.4], 'sandstone');
    for (let x = -56; x <= 56; x += 8) B.box([x - 0.45, 0, -55], [x + 0.45, 5.4, -54.55], 'sandstone');
  }
  B.rot = 0;
  // Outer lanes give each side a covered route around the market.
  for (const rot of [0, 2]) {
    B.rot = rot;
    for (const [x, z] of [[-32, -30], [-12, -32], [8, -30], [28, -32]]) {
      B.box([x - 2.2, 0, z - 0.7], [x + 2.2, 1.25, z + 0.7], 'sandstone');
    }
  }
  B.rot = 0;
  // Caravan stalls open onto a tiled yard, with ruined walls along the west road.
  for (const rot of [0, 2]) {
    B.rot = rot;
    B.visual([-44, 0, -52], [44, 0.02, -36], 'tile');
    for (const x of [-32, -10, 12, 34]) {
      B.box([x - 3, 0, -46], [x + 3, 1.15, -44], 'sandstoneDark');
      for (const dx of [-3, 3]) B.box([x + dx - 0.16, 0, -45], [x + dx + 0.16, 3.2, -44.7], 'wood');
      fabric([x - 3.4, 3.1, -47], [x + 3.4, 3.25, -42], rot === 0 ? 'canvasRed' : 'canvasBlue');
    }
    for (const z of [-33, -11, 11, 33]) {
      B.box([-55, 0, z - 3], [-53.8, 2.7, z + 3], 'sandstone');
      B.box([-53.8, 0, z + 2], [-50, 1.4, z + 3], 'sandstoneDark');
    }
  }
  // Lantern posts and supplies at the caravan yard entrances.
  for (const rot of [0, 2]) {
    B.rot = rot;
    for (const x of [-61, 61]) {
      B.box([x - 1.5, 0, -54], [x + 1.5, 0.65, -51.7], 'terracotta');
      palm([x, 0.65, -53], 5.2);
      B.box([x - 0.14, 0, -47.2], [x + 0.14, 3.75, -46.92], 'wood');
      art.lantern(rot,x,3.49,-46.71,3.77);
      B.visual([x-.035,3.73,-47.05],[x+.035,3.8,-46.68],'metal');
      box([x - 1, 0, -44.5], [x + 1, 1.25, -43.2], 'crate');
      box([x - 0.8, 1.25, -44.4], [x + 0.1, 1.95, -43.45], 'crate');
    }
  }
  // Pass-through caravan storehouses with window openings and rooftop cover.
  for (const rot of [0, 2]) {
    B.rot = rot;
    wall('x', -48.3, -48, 18, 27, 0, 3.4, [[21, 23.5, 0, 2.6]], 'ochre');
    wall('x', -42.3, -42, 18, 27, 0, 3.4, [[21, 23.5, 0, 2.6]], 'ochre');
    wall('z', 18, 18.3, -48, -42.3, 0, 3.4, [[-46.5, -44, 1, 2.4]], 'sandstone');
    wall('z', 26.7, 27, -48, -42.3, 0, 3.4, [[-46.5, -44, 1, 2.4]], 'sandstone');
    B.box([17.7, 3.4, -48.6], [27.3, 3.65, -41.7], 'sandstoneDark');
    box([18.2, 0, -47.7], [20.1, 1.1, -45.5], 'crate');
    B.box([18, 3.65, -48.3], [27, 4.3, -48], 'sandstone');
  }
  B.rot = 0;
  // Stepped rooftop towers beyond the perimeter give the town a varied skyline.
  for (const rot of [0,2]) {
    B.rot = rot;
    for (const [x,z,height] of [[-36,-79,19],[15,-76,15],[81,-21,18]]) {
      B.visual([x-2.6,-.05,z-2.6],[x+2.6,height-2.8,z+2.6],'plaster');
      B.visual([x-2.85,height-2.8,z-2.85],[x+2.85,height-2.45,z+2.85],'sandstone');
      B.visual([x-1.6,height-2.45,z-1.6],[x+1.6,height,z+1.6],'sandstoneDark');
      for (const side of [-1,1]) {
        B.visual([x+side*.85-.25,height-1.75,z+1.6],[x+side*.85+.25,height-.68,z+1.62],'dark');
        B.visual([x-2.62,height-4.95,z+side*1.04-.25],[x-2.6,height-3.63,z+side*1.04+.25],'dark');
      }
    }
  }
  B.rot = 0;
  K.scenery({ ix: 65, iz: 56, ground: 'sand', bodies: ['sandstone', 'plaster', 'ochre', 'sandstoneDark'], roof: 'sandstoneDark', window: 'dark', trees: false, flatRoof: true, tall: true, domes: true, hillsAt: 0, seed: 23 });

  const afkSpawns = K.afkBox(60);
  const { group, padRings } = K.finalize(scene, {
    dome: '#cab797', material: materials.material,
  });
  for (const mesh of group.children) {
    if (mesh.name.startsWith('map-')) materials.bind(mesh.material, mesh.name.slice(4));
  }
  details.name = 'sunstone-market-details';
  group.add(details);
  const setDetailQuality = art.finish();
  const setLandscapeQuality = sunstoneLandscape(group,palms,materials);
  sunstoneSky(group,environment);
  sunstoneWear(group);
  sunstoneWater(group);
  const visual = {
    whenReady: materials.whenReady,
    dispose: materials.dispose,
    setQuality(level) {
      materials.setQuality(level);
      setDetailQuality(level);
      setLandscapeQuality(level);
    },
  };
  visual.setQuality(quality);

  const spawns = mirrorList([
    [-38, 0, -6], [-38, 0, 6], [-28.5, 0, 8.7], [-14, 3.6, 8.5], [-30, 0, 20], [-17.5, 2.6, 23.5],
    [-28.5, 0, -8.7], [-15, 0, -10], [-24, 0, -18], [-41, 0, -17], [-36, 0, -31], [-19, 0, -30], [-22, 0, -50], [-59, 0, -16],
  ]);
  const teamA = [[-40, 0, -8], [-40, 0, 8], [-37, 0, -5], [-37, 0, 5], [-43, 0, -4], [-43, 0, 4], [-45, 2.2, 0], [-36, 0, -10]];
  const teamSpawns = { A: teamA, B: teamA.map(p => tp(2, p)) };
  const flags = { A: [-39, 0, 0], B: [39, 0, 0] };

  const nav = buildNav(world, {
    half: {
      ...Object.fromEntries([-55, -44, -33, -22, -11, 0, 11, 22, 33, 44, 55].flatMap(x =>
        [-51, -39].map(z => [`a_caravan_${x}_${z}`, [x, 0, z]]))),
      ...Object.fromEntries([-59, -48].flatMap(x =>
        [-33, -22, -11, 0, 11, 22, 33].map(z => [`a_ruins_${x}_${z}`, [x, 0, z]]))),
      a_store_n: [22.25, 0, -49.7], a_store_in: [22.25, 0, -45], a_store_s: [22.25, 0, -40.5],
      a_caravan_cross_w: [-44, 0, -45], a_caravan_cross_e: [44, 0, -45],
      a_outer1: [-40, 0, -30], a_outer2: [-30, 0, -28], a_outer3: [-20, 0, -30],
      a_outer4: [-10, 0, -29], a_outer5: [1, 0, -32], a_outer6: [12, 0, -32],
      a_outer7: [22, 0, -29], a_outer8: [33, 0, -30], a_outer9: [41, 0, -30],
      a_b1: [-40, 0, -6], a_b2: [-40, 0, 6], a_b3: [-36, 0, 0], a_flag: [-38.5, 0, 2.5], a_gate_out: [-32.8, 0, 0],
      a_ng_in: [-39.2, 0, 10.4], a_ng_out: [-39.2, 0, 14.5], a_sg_in: [-39.2, 0, -10.4], a_sg_out: [-39.2, 0, -14.5],
      a_ramp_b: [-40.6, 0, 7.5], a_ramp_t: [-44.8, 2.2, 7.5], a_ramp_m: [-45, 2.2, 0],
      a_n1: [-44, 0, 18.5], a_n2: [-33, 0, 15], a_n3: [-26, 0, 15.8], a_n4: [-25, 0, 22.5], a_n5: [-17, 0, 18], a_n6: [-9, 0, 18],
      a_n7: [-3.5, 0, 23.5], a_n8: [-3, 0, 14.5], a_look_b: [-11.2, 0, 23], a_look_m: [-13.6, 1.3, 23], a_look_t: [-17.5, 2.6, 23.5],
      a_cw_n: [-33, 0, 8], a_cw_s: [-33, 0, -8],
      a_nb1_s_out: [-28.3, 0, 4.3], a_nb1_in: [-27.3, 0, 8.7], a_nb1_n_out: [-25.3, 0, 13.8],
      a_nb1_stb: [-33, 0, 12.6], a_nb1_stm: [-30.2, 1.68, 12.6], a_nb1_roof: [-27, 3.8, 9], a_nb1_roof_e: [-24, 3.8, 8.7],
      a_bridge: [-21.5, 3.8, 8.7], a_nb2_up_w: [-18.6, 3.6, 8.7], a_nb2_up: [-14, 3.6, 8.5], a_nb2_up_e: [-11.5, 3.6, 10.8],
      a_nb2_st_t: [-9.1, 3.6, 11.2], a_nb2_st_m: [-9.1, 2.0, 8.85], a_nb2_st_b: [-10.2, 0, 6.5],
      a_al1_s: [-21.5, 0, 4.2], a_al1_m: [-21.5, 0, 8.7], a_al1_n: [-21.5, 0, 13.5],
      a_nb2_door_out: [-11.3, 0, 4.2], a_nb2_in: [-14, 0, 8.5], a_nb2_w_in: [-18.8, 0, 8.1],
      a_m1: [-30, 0, 1], a_m2: [-24, 0, 0], a_m3: [-17, 0, 0], a_m4: [-12, 0, 0.5], a_m5: [-9.5, 0, -3.2],
      a_sb1_n_out: [-29.3, 0, -4.3], a_sb1_in: [-28.5, 0, -8.7], a_sb1_s_out: [-27.3, 0, -13],
      a_al2_n: [-23.5, 0, -4.3], a_al2_m: [-23.5, 0, -8.9], a_al2_s: [-23.5, 0, -13],
      a_sb2_n_out: [-14.3, 0, -4.3], a_sb2_in: [-14.5, 0, -10.2], a_sb2_s_out: [-10.3, 0, -13], a_sb2_w_in: [-20.8, 0, -8.9],
      a_s1: [-36, 0, -16.5], a_s2: [-30.5, 0, -17], a_s3: [-27, 0, -15], a_s4: [-23, 0, -19.5], a_s5: [-17, 0, -18],
      a_s6: [-11, 0, -15.5], a_s7: [-6, 0, -19], a_s8: [-3, 0, -15], a_s9: [-20, 0, -23.5], a_s10: [-8, 0, -23.5],
      a_r1: [-41, 0, -22.5], a_r2: [-44, 0, -16],
    },
    centre: { c_n: [0, 0, 3.4], c_s: [0, 0, -3.4], c_w: [-3.2, 0, 0], c_e: [3.2, 0, 0], c_nn: [0, 0, 14], c_ss: [0, 0, -14],
      c_stg_n: [0, 1.0, 9], c_stg_s: [0, 1.0, -9], c_nw: [-6.5, 0, 9], c_se: [6.5, 0, -9] },
    links: [['a_ramp_b', 'a_ramp_t'], ['a_ramp_t', 'a_ramp_m'], ['a_look_b', 'a_look_m'], ['a_look_m', 'a_look_t'],
      ['a_nb1_stb', 'a_nb1_stm'], ['a_nb1_stm', 'a_nb1_roof'], ['a_nb1_roof', 'a_nb1_roof_e'], ['a_nb1_roof_e', 'a_bridge'], ['a_bridge', 'a_nb2_up_w'],
      ['a_nb2_st_b', 'a_nb2_st_m'], ['a_nb2_st_m', 'a_nb2_st_t'], ['a_nb2_st_t', 'a_nb2_up_e'],
      ['c_stg_n', 'c_n'], ['c_stg_s', 'c_s']],
    noAuto: ['stg'],
  });

  return {
    group, padRings, visual, spawns, teamSpawns, flags, afkSpawns, nav, bounds: { minY: -15 },
    // plant & defuse: attackers from the west base, defenders from the east, both sites on the east half
    plant: {
      attack: teamSpawns.A, defend: teamSpawns.B,
      sites: [
        { id: 'A', min: [12, -0.5, 15], max: [26, 3.5, 21], mark: [18.5, 0, 19] },
        { id: 'B', min: [12, -0.5, -24], max: [26, 4, -16], mark: [21, 0, -18] },
      ],
    },
    env: environment,
    mmBounds: { minX: -64.7, maxX: 64.7, minZ: -55.5, maxZ: 55.5 },
    preview: { radius: 72, height: 32, targetY: 2 },
  };
}
