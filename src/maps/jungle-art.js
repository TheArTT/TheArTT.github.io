// The island's faceted scenery is batched by location so the camera can cull whole groves.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const { sin, cos } = Math;
const bark = 0x865337, vineGreen = 0x568336;
const leaves = [0x268450, 0x40ab56, 0x7dc23c, 0xb9d647, 0x44ab75];
const canopy = [0x236e4c, 0x227e51, 0x469545, 0x70af3c, 0x9ac344];
const stone = [0x47535a, 0x5d6866, 0x798076, 0x929980];
const moss = [0x416526, 0x627f2c, 0x82a532];

export function islandArt() {
  let seed = 8093;
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const pick = colors => colors[Math.floor(rand() * colors.length)];
  const cells = new Map(), palette = new Map();
  const ico = new THREE.IcosahedronGeometry(1).attributes.position.array;

  function tri(a, b, c, color) {
    const key = Math.floor(a[0] / 42) * 100 + Math.floor(a[2] / 42);
    if (!cells.has(key)) cells.set(key, { positions: [], colors: [] });
    const cell = cells.get(key);
    if (!palette.has(color)) palette.set(color, new THREE.Color(color).toArray());
    const rgb = palette.get(color);
    cell.positions.push(...a, ...b, ...c);
    cell.colors.push(...rgb, ...rgb, ...rgb);
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color);
    tri(c, d, a, color);
  }
  function blob(x, y, z, w, h, d, color) {
    const p = i => [x + w * ico[i], y + h * ico[i + 1], z + d * ico[i + 2]];
    for (let i = 0; i < ico.length; i += 9) tri(p(i), p(i + 3), p(i + 6), color);
  }
  // Tapered sticks for branches, cables, lashings and roof frames.
  function pole(a, b, r, color, end = r, sides = 5) {
    const dir = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const u = new THREE.Vector3(Math.abs(dir.y) > .9 ? 1 : 0, Math.abs(dir.y) > .9 ? 0 : 1, 0).cross(dir).normalize();
    const v = new THREE.Vector3().crossVectors(dir, u);
    const point = (p, radius, angle) => p.map((coord, i) =>
      coord + radius * (cos(angle) * u.getComponent(i) + sin(angle) * v.getComponent(i)));
    let last = point(a, r, 0), top = point(b, end, 0);
    for (let i = 1; i <= sides; i++) {
      const t = TAU * i / sides, p = point(a, r, t), q = point(b, end, t);
      quad(last, p, q, top, color);
      if (end > .12) tri(b, top, q, color);
      last = p; top = q;
    }
  }

  // A folded blade with a raised midrib. Longer palm leaves split along the edges.
  function blade(x, y, z, a, length, lift, width, color, palm = false) {
    const point = (t, side, drop) => [
      x + length * t * cos(a) - side * sin(a),
      y + lift * t + length * t * (1 - t) * (palm ? 1.1 : .65) - drop,
      z + length * t * sin(a) + side * cos(a),
    ];
    const n = palm ? 6 : 2;
    for (let j = 0; j < n; j++) {
      const t = j / n, f = (j + 1) / n;
      const w = width * sin(Math.PI * t), w1 = width * sin(Math.PI * f);
      const p = point(t, 0, 0), q = point(f, 0, 0);
      for (const s of [-1, 1]) {
        const a = point(t + (palm ? .09 : 0), s * w, w * .5);
        const b = point(f + (palm ? .04 : 0), s * w1, w1 * .65);
        if (j) tri(p, a, q, color);
        if (j < n - 1) tri(q, a, b, color);
      }
    }
  }
  function plant(x, y, z, size = 1, flower = false) {
    const phase = rand() * TAU;
    for (let i = 0; i < 9; i++) {
      const k = .25 + i * .1;
      blade(x, y, z, phase + i * 2.4, size * k, size * (1.22 - k), size * .2, pick(leaves));
    }
    if (flower) {
      pole([x, y, z], [x, y + size, z], .025, vineGreen);
      for (let i = 0; i < 5; i++) {
        const a = phase + Math.PI * i;
        blob(x + .09 * cos(a), y + size * (.73 + i * .095), z + .09 * sin(a),
          .16, .15, .16, i === 4 ? 0xffc329 : i % 2 ? 0xff5033 : 0xff8234);
      }
    }
  }
  function vine(x, y, z, length) {
    let a = [x, y, z];
    for (let i = 1; i <= 5; i++) {
      const b = [x + .16 * sin(i * 1.8), y - length * i / 5, z + .15 * cos(i * 1.8)];
      pole(a, b, .044, vineGreen, .04, 3);
      blade(...b, i * 2.4, .45, -.38, .2, pick(leaves));
      a = b;
    }
  }

  function palm(x, y, z, h) {
    const phase = rand() * TAU, r = .34;
    pole([x, y, z], [x, y + h, z], r * 1.4, 0x996137, .24, 8);
    for (let i = .4; i < h; i += .55) {
      const w = .51 - i / h * .22;
      pole([x, y + i, z], [x, y + i + .11, z], w, bark, w - .045, 7);
    }
    for (let i = 0; i < 13; i++) {
      const t = i / 13;
      blade(x, y + h, z, phase + i * 2.4, (5.7 - 2.8 * t) * (.8 + rand() * .4),
        t * 5 - 2.6, .65 + rand() * .32, leaves[Math.floor(t * 4)], true);
    }
    for (let i = 0; i < 5; i++) blob(x + .36 * cos(i * 2.4), y + h - .18 - rand() * .36,
      z + .36 * sin(i * 2.4), .39, .48, .39, i % 2 ? 0xbd8427 : 0x889025);
  }
  function tree(x, y, z, h) {
    const r = .86, phase = rand() * TAU;
    pole([x, y, z], [x, y + h, z], r * 1.2, bark, r * .55, 9);
    for (let i = 0; i < 6; i++) {
      const a = phase + i * TAU / 6, dx = cos(a), dz = sin(a);
      pole([x + dx * 1.65, y, z + dz * 1.65], [x, y + 3, z], .43, 0x593823, .2);
      const by = y + h * (.76 + rand() * .23), bx = x + 3.8 * dx, bz = z + 3.8 * dz;
      pole([x, by - 3.6, z], [bx, by, bz], .42, bark, .18);
      blob(bx, by, bz, 4.7, 2.6, 4.7, canopy[i % 3]);
      blob(bx + dx, by + 1.5, bz + dz, 3.8, 2.2, 3.8, canopy[2 + i % 3]);
      if (i % 2) {
        vine(bx, by, bz, 3 + rand() * 2);
        for (let j = 0; j < 5; j++) blade(bx, by - 1.4, bz, a + j * 2.4, 2.3, -1.5, .56, leaves[j]);
      }
      if (i % 3 === 0) plant(x + .8 * dx, y + 2.9 + i * .6, z + .8 * dz, 1.15, i === 3);
    }
    blob(x, y + h + 1.4, z, 6, 3.6, 6, canopy[3]);
  }

  function undergrowth(x, z, r) {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, d = r + .5 + rand() * 2.8;
      const tx = x + d * cos(a), tz = z + d * sin(a);
      for (let j = 0; j < 5; j++) {
        const dx = tx + rand() * .65, dz = tz + rand() * .65;
        tri([dx - .09, 0, dz], [dx + .09, 0, dz + .09],
          [dx + rand() * .5 - .25, .16 + rand() * .38, dz + .16], pick(leaves));
      }
      // Fallen leaves just off the trail.
      const cx = tx + cos(a), cz = tz + sin(a);
      quad([cx, .018, cz], [cx + .13, .045, cz + .04], [cx + .22, .02, cz + .36],
        [cx + .04, .015, cz + .22], i % 2 ? 0xcca341 : 0x9bba44);
    }
  }

  // Uneven basalt columns with moss on their shoulders and a level walkable cap.
  function crag(x, y, z, w, h, d) {
    const n = 9, phase = rand(), radii = Array.from({ length: n }, () => .9 + rand() * .19);
    const ring = (scale, height, rough) => radii.map((r, i) => {
      const a = phase + i * TAU / n;
      return [x + w * r * scale * cos(a), y + h * (height - rand() * rough), z + d * r * scale * sin(a)];
    });
    let base = ring(1, 0, 0);
    for (const [radius, level, rough, colors] of [[.96, .7, .33, stone], [.82, .96, .16, stone], [.65, 1, 0, moss]]) {
      const next = ring(radius, level, rough);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        quad(base[i], base[j], next[j], next[i], pick(colors));
      }
      base = next;
    }
    for (let i = 0; i < n; i++) tri(base[i], base[(i + 1) % n], [x, y + h, z], pick(moss));
  }
  function peak(x, z, r, h) {
    crag(x, -3, z, r, h + 3, r * .83);
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9;
      const dx = cos(a) * r, dz = .83 * sin(a) * r;
      const top = h * (.25 + rand() * .38);
      crag(x + dx * .83, -3, z + dz * .83, r * .45, top + 3, r * .42);
      for (const [t, y] of [[.83, top], [.47, h]]) {
        blob(x + dx * t, y, z + dz * t, r * .34, 3 + rand() * 3, r * .34, pick(canopy));
      }
    }
  }

  function finish(group) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const { positions, colors } of cells.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = 'jungle-scenery';
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      mesh.castShadow = mesh.receiveShadow = min.x < 85 && max.x > -85 && min.z < 75 && max.z > -75;
      group.add(mesh);
    }
    cells.clear();
  }
  return { rand, tri, quad, pole, blob, plant, vine, tree, palm, crag, peak, undergrowth, finish };
}

// Paint trails and soft contact shadows beneath the canopy, including on low graphics.
export function forestFloor(group, art, shade) {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'), { rand } = art;
  g.scale(size / 200, size / 200);
  g.translate(110, 100);
  g.fillStyle = '#719b40';
  g.fillRect(-110, -100, 200, 200);
  function spot(x, z, r, color) {
    const grad = g.createRadialGradient(x, z, 0, x, z, r);
    grad.addColorStop(0, color); grad.addColorStop(1, 'transparent');
    g.fillStyle = grad;
    g.fillRect(x - r, z - r, r * 2, r * 2);
  }
  for (let i = 0; i < 1600; i++) {
    spot(rand() * 175 - 100, rand() * 180 - 90, rand() * 8 + 1, i % 2 ? '#2b653ec0' : '#c8c94f80');
  }
  for (let z = -100; z < 100; z += .25) {
    const x = 48 + 3 * sin(z * .19) + 2 * cos(z * .43) + rand();
    const beach = g.createLinearGradient(x - 5, 0, x + 17, 0);
    beach.addColorStop(0, '#d6bd7300'); beach.addColorStop(.4, '#eabf77');
    beach.addColorStop(.78, '#ffe4a0'); beach.addColorStop(1, '#caa66c');
    g.fillStyle = beach;
    g.fillRect(x - 5, z, 65, .35);
  }
  const paths = [
    [[0, 0], [0, 25], [-3, 37], [2, 50], [0, 68]],
    [[-53, 0], [-53, 30], [-44, 44], [-23, 54], [0, 66]],
    [[58, 0], [56, 35], [42, 48], [16, 59], [0, 66]],
    [[-75, 35], [-51, 32], [-31, 26], [0, 26], [22, 23], [38, 31], [56, 35]],
    [[-29, 0], [-30, 21], [-22, 39], [-1, 48], [22, 36], [28, 16], [25, 0]],
    [[0, 0], [22, 0], [37, 3], [59, 0]],
  ];
  for (const sign of [-1, 1]) for (const path of paths) {
    g.beginPath();
    for (const [x, z] of path) g.lineTo(x, z * sign);
    g.lineJoin = g.lineCap = 'round';
    for (const [width, color] of [[8, '#bda35856'], [6, '#c59e5f91'], [4, '#dcac67bc']]) {
      g.lineWidth = width; g.strokeStyle = color; g.stroke();
    }
  }
  for (const [x, z, r] of shade) spot(x, z, r, '#102f25b0');
  for (const [x, z, r] of shade) if (x < 50) art.undergrowth(x, z, r * .38);
  for (let i = 0; i < 78000; i++) {
    g.fillStyle = i % 2 ? '#fff1ab28' : '#3f2e1833';
    g.fillRect(rand() * 180 - 96, rand() * 168 - 84, .07 + rand() * .32, .06 + rand() * .16);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = -10;
  floor.receiveShadow = true;
  group.add(floor);
}

// Flow along the UVs of the lagoon or waterfall, without a separate animation loop.
function water(group, art, strips, falls) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = falls ? '#c1e6f4' : '#b4e6f4';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 270; i++) {
    g.fillStyle = i % 3 ? '#ffffffb0' : '#328dc42d';
    const x = art.rand() * 256, y = art.rand() * 256, length = 3 + art.rand() * 42;
    for (const j of [-256, 0]) {
      if (falls) g.fillRect(x, y + j, 1 + art.rand() * 3, length * 2);
      else g.fillRect(x + j, y, length, .6 + art.rand() * 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  const pos = [], colors = [], uv = [], indices = [];
  for (const row of strips) {
    const start = pos.length / 3;
    for (const [j, [x, y, z, color]] of row.entries()) {
      pos.push(x, y, z);
      colors.push(...new THREE.Color(color).toArray());
      uv.push(z / 10, falls ? (y - Math.max(0, x + 85) * .45) / 12 : x / 8);
      const k = start + j;
      if (start && j) indices.push(k - 1, k, k - row.length, k - row.length, k - row.length - 1, k - 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide }));
  mesh.onBeforeRender = () => { map.offset.y = (performance.now() * (falls ? .00065 : .000034)) % 1; };
  group.add(mesh);
}

export function coastline(group, art) {
  const { rand, peak, blob, pole, tri, quad } = art;
  // The beach continues into walkable shallows. Foam follows the meandering shoreline.
  const sea = [];
  for (let z = -200; z <= 200; z++) {
    const x = 63 + 3 * sin(z * .2) + 1.4 * cos(z * .47) + rand() * .5;
    sea.push([[x, .045, z, 0xffffff], [x + rand() * .9, .045, z, 0xcaffef],
      [x + 2, .045, z, 0x66fce3], [x + 13, .045, z, 0x12d4d9],
      [x + 29, .045, z, 0x039ecf], [x + 65, .045, z, 0x1964ac], [250, .045, z, 0x145998]]);
  }
  water(group, art, sea, false);
  for (const [x, z, r, h] of [[123, -31, 12, 31], [131, -12, 8, 15], [143, 63, 23, 39],
    [107, -78, 16, 26], [111, 32, 7, 11], [86, 102, 14, 31]]) peak(x, z, r, h);
  for (const sign of [-1, 1]) {
    for (let x = -93; x < 56; x += 22) peak(x, sign * (101 + rand() * 8), 13 + rand() * 7, 15 + rand() * 32);
    for (const z of [29, 56, 78]) peak(-108, sign * z, 17, 28 + rand() * 32);
    // Outrigger fishing boats with striped lateen sails and crossbeams.
    for (const [x, z] of [[92, sign * 18], [105, sign * 56], [125, sign * 5]]) {
      const paint = sign === 1 ? 0xf7532e : 0xf5af1b;
      blob(x, .25, z, 1.55, .91, 6, 0x783c23);
      blob(x, .8, z, 1.65, .48, 6.6, paint);
      pole([x, .7, z], [x, 10.5, z], .14, bark);
      pole([x + 3, .15, z - 4], [x + 3, .15, z + 4], .25, 0xd4ac62);
      for (const dz of [-2, 2]) pole([x, 1, z + dz], [x + 3, .34, z + dz], .13, bark);
      for (let i = 0; i < 6; i++) {
        const edge = n => [x + .55 * sin(n * Math.PI / 6), 10 - n * 1.26, z + n * .81];
        quad([x, 10 - i * 1.26, z], edge(i), edge(i + 1), [x, 10 - (i + 1) * 1.26, z], i % 3 ? 0xffefbb : paint);
      }
      tri([x, 8, z], [x, 2, z - 4], [x, 2, z], 0xffffe0);
    }
  }
  peak(-114, 0, 19, 57);
  const falls = [];
  for (let i = 0; i <= 42; i++) {
    const z = i * .48 - 10, x = -86 - rand() * 1.2, y = 42 + .6 * sin(z * .8);
    falls.push([[-102, y + 1, z, 0x25bdec], [x - 5, y, z, 0xc0ffff], [x - 1, y - 5, z, 0x75e9ff],
      [x, 15, z, i % 3 ? 0x6ae0fc : 0xe9ffff], [x + 1.4, 10, z, 0xffffff]]);
    blob(x + 1.8, 10.1 + rand() * 1.4, z, 1 + rand(), 1.6, 2, i % 3 ? 0xe2ffff : 0x95edfc);
  }
  water(group, art, falls, true);
  for (const z of [-18, 18]) peak(-99, z, 11, 46);
  // The spring spills over the upper terrace and fans out in a shallow pool.
  const spring = [];
  for (let i = 0; i <= 32; i++) {
    const z = (i - 16) / 16, lip = -70.8 + .15 * rand();
    spring.push([[-87, 10.08, z * 10, 0xf0ffff], [-77, 10.08, z * 3.5, 0x21cddf],
      [lip, 10.08, z * 3, 0xc3ffff], [lip + .6, 9.5, z * 3, 0xafffff],
      [-69.8 + rand() * .2, 5.12, z * 3.4, 0x6cddff], [-66, 5.08, z * 4.5, 0x3bdae8],
      [-62 + 3 * Math.cos(z * 1.57) + rand() * .28, 5.08, z * 4, 0xafffff]]);
    blob(-69.6 + rand() * .36, 5.22, z * 3.4, .55, rand() * .68, .68, 0xd7ffff);
  }
  water(group, art, spring, true);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      blob(-70 + i, 5.06, s * (4 + rand() * .55), .8, .26 + rand() * .25, .66, stone[i % stone.length]);
      if (i % 2) art.plant(-70 + i, 5.15, s * 4.7, 1.1, true);
    }
    for (const dx of [-5, -2, 0, 3, 5]) {
      const x = -91 + dx;
      art.crag(x, 10, 11 * s, 4, 26 + rand() * 7, 3.5);
      art.vine(x + 2, 34, 9 * s, 8 + rand() * 10);
    }
    for (const z of [4, 5, 10, 11, 12]) art.vine(-70.75, 10.15, z * s, 2 + rand() * 2.5);
  }
}
