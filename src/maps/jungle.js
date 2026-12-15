import { createKit, buildNav, mirrorList } from '../mapkit.js';
import { supplies } from './supplies.js';
import { islandArt, forestFloor, coastline } from './jungle-art.js';

export const info = {
  id: 'jungle', name: 'JUNGLE FALLS', size: 'EXTRA LARGE',
  blurb: 'Climb the falls, cross the rope bridge to the sun temple or follow the beach to the fishing docks.',
  tags: ['WATERFALL', 'ROPE BRIDGE', 'BEACH'],
};

const X = 84, Z = 74;
const gold = 0xffb52b, jade = 0x039c83, timber = 0x643b24, rope = 0xe9bc74;

// Reliefs on the temple and base walls repeat the jade and gold of the sun gate.
function mask(B, art, x, y, z, s) {
  function tile(dx, dy, width, height, depth, mat) {
    const front = z + s * (depth + .04);
    B.visual([x + dx - width / 2, y + dy - height / 2, Math.min(z, front)],
      [x + dx + width / 2, y + dy + height / 2, Math.max(z, front)], mat);
  }
  tile(0, 0, 3.45, 2.5, .04, 'sandstoneDark');
  tile(0, 0, 2.7, 2.1, .08, 'blueTrim');
  tile(0, -.54, 2, .54, .12, 'dark');
  tile(0, .13, .46, .92, .23, 'carYellow');
  for (const side of [-1, 1]) {
    tile(side * 1.52, .32, .35, 1.25, .17, 'carYellow');
    tile(side * .77, .22, .76, .52, .14, 'dark');
    tile(side * .77, .21, .35, .29, .19, 'lamp');
    tile(side * .73, .62, 1, .26, .21, 'sandstone');
    for (const offset of [.17, .51, .85]) tile(side * offset, -.48, .23, offset + .05, .18, 'sandstone');
    for (let i = 0; i < 3; i++) {
      const a = x + side * (.2 + i * .38);
      art.tri([a - .23, y + 1, z + s * .16], [a + .23, y + 1, z + s * .16],
        [a + side * .27, y + 1.79 - i * .22, z + s * .16], gold);
    }
  }
}

// Carved gateposts with jade, gilt bands and a stepped cap.
function pillar(B, x, y, z, h, r = 1) {
  B.box([x - r, y, z - r], [x + r, y + h, z + r], 'sandstoneDark');
  for (const [dy, w, mat] of [[0, .45, 'sandstone'], [.47, .12, 'carYellow'],
    [h - 1.1, .6, 'blueTrim'], [h - .55, .12, 'carYellow'], [h - .4, .4, 'sandstone']]) {
    const s = r + .16;
    B.visual([x - s, y + dy, z - s], [x + s, y + dy + w, z + s], mat);
  }
  for (const face of [-1, 1]) {
    const f = z + face * r;
    for (const dx of [-.6, .6]) {
      B.visual([x + dx * r - .065, y + .64, f - .06], [x + dx * r + .065, y + h - 1.1, f + .06], 'sandstone');
    }
    for (let k = 1; k < h - 1.3; k++) {
      B.visual([x - .27, y + k, f - .08], [x + .27, y + k + .35, f + .08], k % 2 ? 'blueTrim' : 'carYellow');
    }
  }
}

function temple(K, art) {
  const { B } = K;
  B.box([-12, 0, -12], [12, 5, 12], 'sandstone');
  // A stone compass set into the floor lines up with the three stairs and the bridge.
  const point = (angle, radius) => [radius * Math.cos(angle), 5.025, radius * Math.sin(angle)];
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, b = a + Math.PI / 16;
    for (const [r, w, color] of [[2.3, .32, gold], [2.62, .48, jade], [7, .42, i % 2 ? jade : gold]]) {
      art.quad(point(a, r), point(b, r), point(b, r + w), point(a, r + w), color);
    }
    if (i % 2 === 0) art.tri(point(a - .16, 3.14), point(a + .16, 3.14), point(a, i % 8 ? 4.7 : 6.7), 0x376d60);
  }
  for (const [y, h, mat] of [[.06, .55, 'sandstoneDark'], [3.8, .8, 'sandstoneDark'], [4.57, .15, 'carYellow']]) {
    B.visual([-12.09, y, -12.09], [12.09, y + h, 12.09], mat);
  }
  K.stairs(22, -3, 6, '-x', 20, .25, .5, 0, 'sandstone');
  for (const s of [-1, 1]) {
    K.stairs(-3, s * 22, 6, s < 0 ? '+z' : '-z', 20, .25, .5, 0, 'sandstone');
    pillar(B, s * 5, 5, 0, 7, 1.6);
    for (const side of [-1, 1]) {
      mask(B, art, side * 7.7, 2.18, s * 12, s);
      for (let i = 0; i < 4; i++) art.vine(side * (9.8 + .6 * i), 5, s * 12.22, 1.7 + i * .6);
      pillar(B, side * 4.5, 0, s * 18, 3.2, .75);
      pillar(B, side * 9.7, 5, s * 9.7, 3.45);
      B.box([side * 7.5 - 2, 5, s * 10 - .45], [side * 7.5 + 2, 6, s * 10 + .45], 'sandstoneDark');
      art.plant(side * 9.7, 8.45, s * 9.7, 1.6, true);
      art.vine(side * 9.2, 8.45, s * 10.85, 2.8);
      art.plant(side * 10.3, 0, s * 12.3, 1.45, true);
      art.pole([side * 4.5, 3.2, s * 18], [side * 4.5, 3.8, s * 18], .44, gold, .7, 8);
      art.blob(side * 4.5, 4.16, s * 18, .45, .9, .45, 0xff671d);
      art.blob(side * 4.5, 4.04, s * 18, .53, .58, .53, 0xffce33);
    }
  }
  for (let i = 0; i < 4; i++) {
    const w = 8.6 - i * 1.38, y = 12 + i * .92;
    B.box([-w, y, -2], [w, y + .92, 2], i % 2 ? 'sandstoneDark' : 'sandstone');
    B.visual([-w - .1, y + .6, -2.13], [w + .1, y + .8, 2.13], i === 1 ? 'blueTrim' : 'carYellow');
  }
  // Twin sun disks above the arch, with a turquoise eye and radial gold feathers.
  for (const s of [-1, 1]) {
    const p = (a, r, depth) => [r * Math.cos(a), 14.7 + r * Math.sin(a), s * depth];
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      art.tri(p(a - .125, 2.47, 2.24), p(a + .125, 2.47, 2.24), p(a, i % 2 ? 3.2 : 3.85, 2.22), gold);
    }
    for (const [r, d, color] of [[2.66, 2.28, gold], [2.4, 2.45, 0x174943], [2.1, 2.56, jade],
      [1.73, 2.64, gold], [1.2, 2.77, 0x603e21], [.88, 2.88, 0x2ffff0]]) {
      art.pole([0, 14.7, 2 * s], [0, 14.7, d * s], r, color, r, 24);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      art.quad(p(a, 1.78, 2.62), p(a + .1, 1.93, 2.62), p(a, 2.08, 2.62), p(a - .1, 1.93, 2.62), gold);
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) art.vine((5.4 + j * .57) * side, 12.9, s * 2.18, 1.3 + art.rand() * 3);
      art.plant(side * 5.3, 14.76, s * 1.55, 1.6);
    }
  }
}

function ridge(K, art) {
  const { B } = K;
  B.box([-84, 0, -14], [-71, 10, 14], 'sandstoneDark');
  B.box([-71, 0, -14], [-43, 5, 14], 'sandstone');
  B.box([-43, 4.62, -2.7], [-12, 5, 2.7], 'tarwood');
  for (let i = 0; i < 50; i++) {
    const x = -43 + i * .62, d = 2.75 + art.rand() * .25;
    B.visual([x, 4.86, -d], [x + .57, 5.02, d], 'wood');
  }
  for (const s of [-1, 1]) {
    K.stairs(-56, s * 24, 6, s < 0 ? '+z' : '-z', 20, .25, .5, 0, 'sandstone');
    K.stairs(-61, s * 8 - 2, 4, '-x', 20, .25, .5, 5, 'sandstoneDark');
    pillar(B, -46, 5, 6 * s, 4.5);
    pillar(B, -59, 5, 11.5 * s, 3.3);
    B.box([-80, 10, s * 5 - 1], [-77, 11.2, s * 5 + 1], 'sandstone');
    for (const [x, r, h] of [[-80, 4, 11], [-74, 3.6, 9.7], [-68, 3, 4.9], [-63, 3.6, 5.6],
      [-59, 2.3, 3.8], [-47, 3.1, 5.4], [-43, 2, 4.8]]) {
      art.crag(x, 0, 14 * s, r, h, r);
      B.collider([x - r * .67, 0, 14 * s - r * .7], [x + r * .67, h, 14 * s + r * .7], 'solid', 'sandstoneDark');
      art.plant(x, h, 14 * s, 1.3);
    }
    // Main cables sag between tall anchor posts. Low rails leave the middle open.
    const z = s * 2.65;
    let last;
    for (let i = 0; i <= 16; i++) {
      const x = -42.5 + i * 1.875, height = 6.3 + 4.5 * ((i - 8) / 8) ** 2;
      if (i % 8 === 0) {
        const h = i === 8 ? 6.6 : 11.2;
        B.box([x - .19, 0, z - .19], [x + .19, h, z + .19], 'trunk');
        for (const y of [5.4, h - .6]) art.pole([x, y, z], [x, y + .35, z], .33, rope);
      }
      const p = [x, height, z];
      if (last) art.pole(last, p, .11, rope);
      art.pole([x, 4.6, z], p, .046, rope);
      if (i % 3 === 1) art.vine(x, 4.75, z, 1 + art.rand());
      last = p;
    }
    art.pole([-42.5, 5.85, z], [-12.5, 5.85, z], .07, rope);
    K.pad([-29, 0, s * 9 - 1], [-27, .2, s * 9 + 1], [0, 16, -s * 7]);
    K.pad([-54, 0, s * 39 - 1], [-52, .2, s * 39 + 1], [0, 18, -s * 19]);
  }
}

// Open-sided trading posts with overlapping thatch and exposed roof frames.
function lodge(B, art, x, z, s, w) {
  const accent = s < 0 ? 'paintA' : 'paintB';
  B.visual([x - w, .002, z - 5], [x + w, .022, z + 5], 'pallet');
  for (const side of [-1, 1]) {
    const post = x + (w - .6) * side;
    for (const dz of [-4, 4]) {
      B.box([post - .26, 0, z + dz - .26], [post + .26, 4.7, z + dz + .26], 'trunk');
      for (const y of [.5, 3.84]) art.pole([post, y, z + dz], [post, y + .33, z + dz], .41, rope);
      art.pole([post, 3, z + dz], [post - 2 * side, 4.6, z + dz], .16, timber);
    }
    const a = x + (w - 2.3) * side;
    B.box([a - 1.8, 0, z + s * 4 - .2], [a + 1.8, 4.6, z + s * 4 + .2], 'wood');
    B.visual([a - 1.76, 2.6, z + s * 4 - .25], [a + 1.76, 4.55, z + s * 4 + .25], accent);
    B.box([a - 1.35, 0, z - s * 4 - .3], [a + 1.35, 1.2, z - s * 4 + .3], 'wood');
    for (const dz of [-3.35, 3.35]) {
      art.pole([a, 4.6, z + dz], [a, 3.6, z + dz], .056, timber);
      art.blob(a, 3.45, z + dz, .46, .64, .46, gold);
      for (const y of [2.98, 3.82]) art.pole([a, y, z + dz], [a, y + .1, z + dz], .27, timber);
    }
    // Woven canopy fringe and coloured pottery at the trading counters.
    for (let i = 0; i < 5; i++) {
      const cx = a + i * .46 - .92, cz = z - s * 4;
      const color = [jade, 0xb44f2d, 0xebb049][i % 3];
      art.pole([cx, 1.2, cz], [cx, 1.51, cz], .12, color, .22, 8);
      art.pole([cx, 1.51, cz], [cx, 1.7, cz], .22, color, .12, 8);
      art.pole([cx, 1.7, cz], [cx, 1.78, cz], .15, gold, .15, 8);
    }
  }
  for (let i = 0; i < 6; i++) {
    const d = 6 - i, y = 4.6 + i * .55;
    B.collider([x - w - .8, y, z - d], [x + w + .8, y + .55, z + d], 'solid', 'wood');
    for (const side of [-1, 1]) {
      const edge = z + side * d;
      for (let j = -w - 1; j < w + 1; j += .5) {
        const a = x + j, end = edge + side * art.rand() * .28;
        art.quad([a, y, end], [a + .52, y, end], [a + .52, y + .67, edge - side * 1.1],
          [a, y + .67, edge - side * 1.1], [0xc47a2c, 0xd89538, 0xecad4b, 0xffc15d][Math.floor(art.rand() * 4)]);
      }
    }
  }
  for (const side of [-1, 1]) {
    const end = x + side * (w + .8);
    art.tri([end, 4.6, z - 6], [end, 4.6, z + 6], [end, 7.9, z], timber);
    for (const dz of [-6, 6]) art.pole([end, 4.6, z + dz], [end, 8.45, z - dz * .18], .22, timber);
    B.visual([x - w - .8, 4.3, z + 5.85 * side - .16], [x + w + .8, 4.6, z + 5.85 * side + .16], accent);
    for (let i = -w; i < w; i++) {
      const cz = z + 6.03 * side;
      art.tri([x + i, 4.36, cz], [x + i + 1, 4.36, cz], [x + i + .5, 4, cz], i % 2 ? rope : gold);
    }
  }
  art.pole([x - w - 1.4, 7.86, z], [x + w + 1.4, 7.86, z], .3, timber);
}

function cargo(B, art, x, z, y = 0) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [-1, 1.6]]) {
    const a = x + dx, b = y + dy;
    B.box([a - .98, b, z - .84], [a + .98, b + 1.6, z + .84], 'crate');
    for (const s of [-1, 1]) {
      B.visual([a + s * .68 - .075, b, z - .88], [a + s * .68 + .075, b + 1.63, z + .88], 'tarwood');
      art.pole([a - .86, b + .1, z + s * .9], [a + .86, b + 1.48, z + s * .9], .075, rope, .075, 4);
    }
  }
  // A layer of mangoes on the lower case.
  for (let i = 0; i < 9; i++) art.blob(x + .52 + (i % 3) * .43, y + 1.78, z - .4 + Math.floor(i / 3) * .4,
    .28, .26, .26, i % 3 ? 0xfda128 : 0xe15222);
}

function docks(B, art) {
  B.box([72, 0, -58], [81, .22, 58], 'wood');
  for (const z of [-40, 0, 40]) {
    B.box([60, 0, z - 4], [72, .22, z + 4], 'wood');
    for (const dz of [-3.8, 3.8]) for (let x = 62; x < 72; x += 3) {
      B.box([x - .16, 0, z + dz - .16], [x + .16, 1.16, z + dz + .16], 'trunk');
      art.pole([x, .8, z + dz], [x, 1.02, z + dz], .26, rope);
    }
  }
  for (let z = -56; z <= 56; z += 4) {
    B.box([80.45, 0, z - .22], [80.9, 1.65, z + .22], 'trunk');
    B.visual([80.42, 1.4, z - .25], [80.93, 1.71, z + .25], 'lamp');
    if (z < 56) for (const dz of [-2, 2]) {
      art.pole([80.7, .93, z + 2], [80.7, 1.31, z + 2 + dz], .066, rope);
    }
  }
  for (const s of [-1, 1]) {
    for (const [x, z] of [[74, 15], [78, 29], [74, 49]]) cargo(B, art, x, s * z, .22);
    // A line of pennants over each approach to the pier.
    for (const x of [72.5, 80]) {
      B.box([x - .16, .22, s * 7 - .16], [x + .16, 5, s * 7 + .16], 'trunk');
      B.visual([x - .21, 3.5, s * 7 - .21], [x + .21, 4.6, s * 7 + .21], 'paintB');
    }
    art.pole([72.5, 4.2, s * 7], [80, 4.2, s * 7], .12, timber);
    for (let i = 0; i < 9; i++) {
      const x = 72.6 + i * .81;
      art.tri([x, 4.2, s * 7], [x + .8, 4.2, s * 7], [x + .4, 3.3, s * 7], [gold, jade, 0xff5731][i % 3]);
    }
    for (let i = 0; i < 4; i++) {
      const x = 48.8 + i * 1.05, z = 7 * s;
      B.collider([x - .44, 0, z - .44], [x + .44, 1.48, z + .44], 'solid', 'wood');
      art.pole([x, 0, z], [x, 1.48, z], .5, 0xa85a29, .5, 10);
      for (const y of [.12, 1.18]) art.pole([x, y, z], [x, y + .12, z], .52, timber, .52, 10);
    }
  }
}

function forest(B, art, shade) {
  function grove(x, z, h, coconut) {
    const r = coconut ? .36 : .85;
    B.collider([x - r, 0, z - r], [x + r, h, z + r], 'solid', 'trunk');
    if (coconut) art.palm(x, 0, z, h);
    else art.tree(x, 0, z, h);
    shade.push([x, z, coconut ? 3 : 6]);
    for (let i = 0; i < 5; i++) {
      const dx = Math.cos(i * 2.4) * (r + art.rand()), dz = Math.sin(i * 2.4) * (r + art.rand());
      art.plant(x + dx, 0, z + dz, .62 + art.rand() * .72, i === 1);
    }
  }
  function rock(x, z, r, h) {
    art.crag(x, 0, z, r, h, r);
    // Two tiers approximate the taper so players can stand on the moss.
    for (const [w, min, max] of [[.78, 0, .68], [.6, .68, 1]]) {
      B.collider([x - r * w, h * min, z - r * w], [x + r * w, h * max, z + r * w], 'solid', 'sandstoneDark');
    }
    shade.push([x, z, r * 2]);
    for (let i = 0; i < 5; i++) art.plant(x + r * Math.cos(i * 1.26), 0, z + r * Math.sin(i * 1.26), .9 + art.rand(), i === 0);
    art.plant(x - r * .38, h, z, .8);
  }
  for (const s of [-1, 1]) {
    for (const [x, z, r, h] of [
      [-77, 62, 7, 9], [-68, 48, 4, 3], [-76, 33, 5, 6], [-61, 58, 4, 4], [-52, 48, 4, 5],
      [-43, 62, 5, 3], [-41, 33, 5, 6], [-34, 41, 3, 2], [-34, 12, 3, 3.2], [-22, 19, 4, 4.5],
      [-23, 63, 3, 3], [-15, 33, 4, 2.7], [-8, 43, 3, 3], [12, 36, 4, 4.5], [21, 51, 4, 2.5],
      [33, 60, 6, 6], [34, 13, 4, 3], [46, 20, 3, 3.8], [48, 58, 3.5, 3], [60, 26, 3, 1.6],
      [64, 54, 4, 3], [69, 70, 5, 5],
    ]) rock(x, z * s, r, h);
    for (const [x, z] of [
      [-79, 45], [-73, 52], [-65, 24], [-63, 37], [-58, 66], [-47, 53], [-44, 23], [-39, 38],
      [-36, 54], [-35, 18], [-28, 66], [-27, 38], [-24, 11], [-20, 45], [-17, 58], [-13, 28],
      [-10, 52], [10, 42], [13, 57], [17, 18], [22, 30], [25, 66], [29, 47], [34, 21], [45, 50],
    ]) grove(x, z * s, 11 + art.rand() * 6, false);
    for (const [x, z] of [
      [-69, 66], [-46, 42], [-33, 31], [-20, 23], [-5, 34], [9, 29], [17, 49], [21, 9], [28, 39],
      [37, 51], [42, 66], [43, 11], [49, 37], [52, 26], [54, 53], [58, 15], [60, 61], [63, 32], [66, 9],
    ]) grove(x, z * s, 7 + art.rand() * 5, true);

    // Silhouettes outside the boundary fill gaps between individual trees and the distant peaks.
    for (let x = -86; x < 57; x += 5) {
      const z = s * (77 + art.rand() * 4);
      art.crag(x, 0, z, 5, 2 + art.rand() * 5, 4);
      if (x > 35) art.palm(x, 0, z, 8 + art.rand() * 5);
      else art.tree(x, 0, z, 11 + art.rand() * 10);
    }
    for (let z = 22; z < 74; z += 6) {
      art.crag(-89, 0, s * z, 6, 3 + art.rand() * 7, 6);
      art.tree(-88, 0, s * z, 11 + art.rand() * 6);
    }
  }
  grove(39, 0, 10, true);
  rock(30, 0, 3.3, 2.2);
}

function navigation(world) {
  const half = {
    a_spawn: [0, 0, -66], a_temple: [0, 0, -24], a_altar: [0, 5, -10],
    a_pass: [-53, 0, -26], a_terrace: [-53, 5, -12],
    a_climb: [-59, 5, -8], a_view: [-73, 10, -8], a_edge: [-76, 10, -10],
    a_gate: [-46, 5, -10], a_west: [-8, 5, -7], a_east: [8, 5, -7],
    a_cove: [-69, 0, -55], a_path: [-34, 0, -27], a_bend: [-31, 0, -6], a_palm: [24, 0, -7],
    a_post: [33, 0, -5], a_tide: [65, 0, -12], a_pier: [66, .22, -40],
  };
  const centre = {
    falls: [-77, 10, 0], spring: [-65, 5, 0], siteA: [-53, 5, 0],
    bridgeWest: [-42, 5, 0], bridgeMid: [-28, 5, 0], bridgeEast: [-14, 5, 0],
    west: [-9, 5, 0], altar: [0, 5, 0], east: [10, 5, 0], stairs: [24, 0, 0],
    siteB: [56, 0, 0], pier: [66, .22, 0], dock: [76, .22, 0],
    ravine: [-39, 0, 0], under: [-28, 0, 0], shadow: [-17, 0, 0], beach: [48, 0, 0],
  };
  function row(z, xs) {
    for (const x of xs) half['a_' + x + '_' + z] = [x, x >= 72 && z >= -58 ? .22 : 0, z];
  }
  row(-68, [-66, -53, -42, -33, -21, -15, -8, 6, 15, 23, 30, 39, 48, 57, 63]);
  row(-60, [-66, -53, -49, -29, -15, -6, 3, 10, 21, 39, 57, 66, 75]);
  row(-50, [-78, -64, -56, -44, -33, -24, -15, -5, 3, 14, 30, 39, 48, 57, 69, 78]);
  row(-40, [-75, -69, -60, -49, -42, -24, -17, -11, 3, 21, 30, 48, 56, 75]);
  row(-30, [-69, -60, -53, -48, -24, -6, 3, 12, 30, 39, 48, 57, 70, 75]);
  row(-20, [-78, -69, -60, -40, -31, -15, -6, 12, 21, 39, 57, 66, 75]);
  row(-10, [-40, -15, 39, 46, 54, 75]);
  return buildNav(world, { half, centre, mirror: 'z', maxLink: 15,
    links: [['a_temple', 'a_altar'], ['a_pass', 'a_terrace'], ['a_climb', 'a_view'], ['stairs', 'east']] });
}

export function build(world, scene) {
  const K = createKit(world), { B } = K, art = islandArt(), shade = [];
  B.collider([-X, -.5, -Z], [X, 0, Z], 'solid', 'grass');
  K.perimeter(X, Z, 42, 'tarwood', .48);
  for (let z = -72; z <= 72; z += 6) {
    B.visual([83.87, 0, z - .12], [84.25, 1.08, z + .12], 'trunk');
    B.visual([83.84, .85, z - .15], [84.28, 1.12, z + .15], 'buoy');
  }
  temple(K, art);
  ridge(K, art);
  docks(B, art);
  for (const s of [-1, 1]) {
    lodge(B, art, 0, 66 * s, s, 12);
    lodge(B, art, 39, 32 * s, s, 7);
    for (const [x, z] of [[-60, 50], [-32, 58], [-16, 48], [16, 64], [26, 30], [37, 41], [53, 42], [60, 11]]) {
      cargo(B, art, x, z * s);
      shade.push([x, z * s, 3.7]);
    }
    // Remnants of the old processional way.
    for (const [x, z, h] of [[-57, 34, 6], [-48, 34, 3.5], [-28, 48, 4], [-23, 48, 7],
      [-7, 24, 6], [7, 24, 6], [19, 40, 4], [29, 19, 5], [44, 5, 4]]) {
      pillar(B, x, 0, s * z, h);
      art.plant(x, h, s * z, 1.15);
      art.vine(x + .55, h, s * z + 1.2, h * .65);
      shade.push([x, s * z, 3]);
    }
    B.box([-5, 0, s * 56 - 1], [5, 3, s * 56 + 1], 'sandstoneDark');
    B.visual([-5.08, 1.82, s * 56 - 1.06], [5.08, 2.8, s * 56 + 1.06], s < 0 ? 'paintA' : 'paintB');
    mask(B, art, 0, 1.46, 57 * s, s);
    mask(B, art, 0, 1.46, 55 * s, -s);
    for (let i = 0; i < 9; i++) art.plant(i - 4, 3, s * 56, .9, i % 3 === 1);
    for (let i = 0; i < 12; i++) {
      const z = s * (24 + i * 2.35);
      B.obox([Math.sin(i * 1.2) * 1.3, .01, z], [1 + art.rand(), .014, .5 + art.rand() * .45], art.rand() * .45 - .2, 'tile', false);
    }
  }
  forest(B, art, shade);
  const sites = [[-53, 5, 'paintA'], [56, 0, 'paintB']];
  for (const [x, y, color] of sites) for (const s of [-1, 1]) {
    B.visual([x - 3.6, y + .01, s * 3.5 - .1], [x + 3.6, y + .03, s * 3.5 + .1], color);
    B.visual([x + s * 3.5 - .1, y + .01, -3.5], [x + s * 3.5 + .1, y + .03, 3.5], color);
  }
  const afkSpawns = K.afkBox(64);
  const { group, padRings } = K.finalize(scene);
  // Keep the kit's depth ordering without pulling sloped faces through the inlays.
  for (const mesh of group.children) {
    if (mesh.material?.polygonOffset) mesh.material.polygonOffsetFactor = 0;
  }
  // Tint just this map's masonry, keeping the shared kit textures and UVs.
  group.getObjectByName('map-sandstoneDark').material.color.set('#788985');
  group.getObjectByName('map-sandstone').material.color.set('#d6d7b8');
  group.getObjectByName('map-blueTrim').material.color.set(jade);
  group.getObjectByName('map-carYellow').material.color.set(gold);
  forestFloor(group, art, shade);
  coastline(group, art);
  art.finish(group);
  const nav = navigation(world);
  const pickups = supplies(group, {
    healthSpots: mirrorList([[-62, 0, -45], [-28, 0, -20], [39, 0, -32], [76, .22, -21]], 'z'),
    blinkSpots: [...mirrorList([[-14, 0, -42], [19, 0, -57], [10, 5, -6], [57, 0, -33]], 'z'),
      [-77, 10, 0], [-28, 5, 0]],
  });
  const north = [-9, -6, -3, 0, 3, 6, 9].map(x => [x, 0, -66]);
  const south = north.map(([x, y, z]) => [x, y, -z]);
  return {
    group, padRings, pickups, nav, afkSpawns,
    spawns: mirrorList([...north, [-74, 0, -41], [-56, 0, -29], [-31, 0, -51], [-17, 0, -22],
      [23, 0, -36], [39, 0, -27], [54, 0, -17], [77, .22, -36], [-76, 10, -10]], 'z'),
    teamSpawns: { A: north, B: south }, flags: { A: [0, 0, -66], B: [0, 0, 66] },
    plant: { attack: north, defend: south, sites: sites.map(([x, y], i) => ({
      id: i ? 'B' : 'A', min: [x - 3.5, y - .1, -3.5], max: [x + 3.5, y + 2, 3.5], mark: [x, y, 0], floor: y + .04,
    })) },
    bounds: { minY: -15 }, mmCeiling: 5.5, mmBounds: { minX: -X, maxX: X, minZ: -Z, maxZ: Z },
    env: { top: '#2280cf', mid: '#a0e2f6', bot: '#fff2c6', fog: '#bce6e5',
      hemiSky: '#f5ffff', hemiGround: '#d3c897', sun: '#ffefd4', sunI: 2.55,
      ambient: 'leaves', dust: '#e5c992', cloud: '#fffaf0' },
    preview: { radius: 36, height: 42 },
  };
}
