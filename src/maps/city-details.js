import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tf } from '../mapkit.js';

export function cityDetails(B, materials) {
  const batches = new Map(), signs = [], round = new Map();

  function label(text, center, width, height) {
    signs.push({ text, center: B.p(center), width, height, rot: B.rot });
  }

  function cylinder(center, radius, depth, material, axis = 'y') {
    const geometry = new THREE.CylinderGeometry(radius, radius, depth, 24);
    if (axis === 'z') geometry.rotateX(Math.PI / 2);
    geometry.translate(...B.p(center));
    if (!round.has(material)) round.set(material, []);
    round.get(material).push(geometry);
  }

  function fine(min, max, material, level = 'medium') {
    const key = level + '/' + material;
    if (!batches.has(key)) batches.set(key, { material, level, boxes: [] });
    batches.get(key).boxes.push(tf(B.rot, min, max));
  }

  function finish(group) {
    const tiers = { medium: new THREE.Group(), high: new THREE.Group() };
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const transform = new THREE.Object3D();
    for (const [level, tier] of Object.entries(tiers)) {
      tier.name = 'city-detail-' + level;
      group.add(tier);
    }
    for (const { material, level, boxes } of batches.values()) {
      const mat = new THREE.MeshStandardMaterial(materials.material(material));
      const mesh = new THREE.InstancedMesh(geometry, mat, boxes.length);
      for (const [i, [min, max]] of boxes.entries()) {
        transform.position.set(...min.map((v, j) => (v + max[j]) / 2));
        transform.scale.set(...min.map((v, j) => max[j] - v));
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
      }
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      tiers[level].add(mesh);
    }
    for (const [material, geometries] of round) {
      const mesh = new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshStandardMaterial(materials.material(material)));
      mesh.receiveShadow = true;
      group.add(mesh);
      geometries.forEach(geo => geo.dispose());
    }
    group.add(signMesh(signs));
    return level => {
      tiers.medium.visible = level !== 'low';
      tiers.high.visible = level === 'high';
    };
  }

  return { fine, label, cylinder, finish };
}

function signMesh(signs) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const geometries = signs.map(({ text, center, width, height, rot }, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = col * 256, y = row * 64;
    ctx.fillStyle = '#434d50';
    ctx.fillRect(x, y, 256, 64);
    ctx.strokeStyle = '#a4aaa4';
    ctx.strokeRect(x+5,y+5,246,54);
    ctx.fillStyle = '#f2eee0';
    ctx.font = '600 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, x+128, y+41, 229);
    const geometry = new THREE.PlaneGeometry(width, height);
    const uv = geometry.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (x + 1 + uv.getX(j) * 254) / 512, 1 - (y + 63 - uv.getY(j) * 62) / 512);
    }
    if (rot === 2) geometry.rotateY(Math.PI);
    geometry.translate(...center);
    return geometry;
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshStandardMaterial({ map, roughness: .88 }));
  mesh.name = 'city-signs';
  mesh.receiveShadow = true;
  geometries.forEach(geo => geo.dispose());
  return mesh;
}

export function apartmentFrame(B, axis, t0, t1, openings, y) {
  const piece = (a, lo, b, hi, depth0, depth1, mat) => {
    if (axis === 'x') B.visual([a, lo, depth0], [b, hi, depth1], mat);
    else B.visual([depth0, lo, a], [depth1, hi, b], mat);
  };
  for (const [a, b, lo, hi] of openings) {
    for (const [p, q] of [[t0 - .055, t0 + .045], [t1 - .045, t1 + .055]]) {
      piece(a - .11, lo, a, hi, p, q, 'cityRib');
      piece(b, lo, b + .11, hi, p, q, 'cityRib');
      piece(a - .11, hi, b + .11, hi + .10, p, q, 'cityRib');
      if (lo > y) piece(a - .14, lo - .11, b + .14, lo - .075, p - .05, q + .05, 'trim');
    }
  }
}

export function apartmentDetails(B, detail, x, y, z, floor, accent) {
  const box = (a, b, mat) => B.visual([x+a[0], y+a[1], z+a[2]], [x+b[0], y+b[1], z+b[2]], mat);
  const fine = (a, b, mat, tier) => detail.fine([x+a[0], y+a[1], z+a[2]], [x+b[0], y+b[1], z+b[2]], mat, tier);
  // Fabric layers over the existing bed and sofa. Their outer edges follow the cover.
  box([1.03,.41,-7.97], [4.47,.52,-4.53], 'cityCushion');
  box([1.03,.532,-6.79], [4.47,.686,-4.54], 'cloth');
  for (const u of [1.32, 3.02]) box([u,.89,-7.85], [u+1.11,.94,-7.16], 'cityCushion');
  for (const w of [3.4,4.48,5.56]) {
    box([1.45,.621,w], [2.57,.685,w+1.03], floor % 2 ? 'canvasBlue' : 'canvasRed');
    fine([2.53,.61,w+.04], [2.61,.64,w+.99], 'cityCushion');
  }
  box([1.04,.67,3.39], [1.41,1.235,6.6], floor % 2 ? 'canvasBlue' : 'canvasRed');
  box([-7.99,1.132,7.23], [-4.54,1.174,8.52], 'trim');
  box([-5.61,1.174,7.38], [-4.69,1.184,8.32], 'truss');
  for (let u = -7.95; u < -4.6; u += .86) {
    fine([u+.08,.72,7.114], [u+.72,.75,7.163], 'cityRib');
  }
  fine([-7.8,1.175,7.95], [-7.3,1.24,8.38], floor % 2 ? 'cityPaper' : 'cityCushion');
  fine([-6.81,1.175,7.93], [-6.53,1.4,8.2], 'cream');
  fine([7.9,.84,3.29], [8,2.015,3.81], 'cityRib');
  box([-2.1,3.232,-2.14], [-1.52,3.25,2.14], 'truss');
  box([3.92,3.232,2.92], [5.08,3.25,4.08], 'truss');
  // Raceway and outlet covers are attached to the existing stair core.
  fine([-4.737,.21,-3.47], [-4.71,.26,3.47], 'cityRib');
  for (const w of [-2.7,2.6]) fine([-4.723,.27,w], [-4.71,.41,w+.13], 'cream', 'high');
  if (floor) {
    for (const u of [2.2, 4.9, 7.65]) {
      box([u,.03,10.775], [u+.10,.94,10.813], 'truss');
    }
    box([2.04,.54,10.784], [7.95,.576,10.815], 'cityRib');
  }
  // Alternate a maintenance unit and vertical drain run on the solid facade piers.
  box([-7.7,.32,9.015], [-6.58,1.04,9.225], 'corrugated');
  for (let i = 0; i < 5; i++) fine([-7.57,.46+i*.09,9.226], [-6.71,.485+i*.09,9.25], 'truss');
  box([-8.29,0,9.02], [-8.19,3.5,9.13], 'cityRib');
  for (const h of [.4,2.79]) fine([-8.32,h,9.009], [-8.16,h+.045,9.145], 'steel', 'high');
  box([8.22,.13,9.015], [8.44,.32,9.044], accent);
}

export function roofDetails(B, detail, x, y, z) {
  for (const [u, w, width, depth] of [[0,-9,18.3,.22],[0,9,18.3,.22],[-9,0,.22,17.78],[9,0,.22,17.78]]) {
    B.visual([x+u-width/2,y-.12,z+w-depth/2], [x+u+width/2,y+.025,z+w+depth/2], 'cityRib');
  }
  for (const u of [-6,-2]) {
    B.visual([x+u+.14,y+1.59,z-2.86], [x+u+2.86,y+1.619,z-.14], 'truss');
    for (let i = 0; i < 7; i++) detail.fine([x+u+.27+i*.37,y+1.62,z-2.73],
      [x+u+.34+i*.37,y+1.65,z-.26], 'cityRib');
    B.visual([x+u-.035,y+.18,z-2.94], [x+u+.03,y+1.45,z-.08], 'cityRib');
  }
}

export function streetDetails(B, detail) {
  for (const [x, z] of [[-18,-13.1],[12,-42],[3,-7.4]]) {
    detail.cylinder([x,.020,z], .39, .012, 'citySeal');
    detail.cylinder([x,.029,z], .331, .008, 'cityRib');
    for (let i = -3; i <= 3; i++) {
      detail.fine([x-.20,.032,z+i*.075], [x+.20,.039,z+i*.075+.027], 'citySeal');
    }
  }
  detail.label('METRO • STOP 08', [15.99,2.38,-18.268], 1.65, .42);
  for (const [roadStart, roadEnd] of [[-46,-39],[-18,-11]]) {
    for (const edge of [roadStart, roadEnd]) {
      const sidewalk = edge === roadStart ? edge-.79 : edge+.035;
      B.visual([-49.96,.003,sidewalk], [49.96,.024,sidewalk+.755], 'concrete');
      for (let x = -48.6; x < 49; x += 2.4) {
        detail.fine([x,.024,sidewalk], [x+.023,.027,sidewalk+.755], 'citySeal');
      }
    }
    for (const x of [-41,-28,-14,7,30,41]) {
      const z = roadStart + .27 + ((x+50)*7 % 17)*.25;
      const length = .45 + ((x+50) % 4)*.33;
      B.visual([x,.013,z], [x+length,.016,z+.36], 'cityPatch');
      detail.fine([x-.31,.017,z+.10], [x+length+.26,.019,z+.127], 'citySeal', 'high');
    }
    for (const x of [-42, -16, 11, 39]) {
      B.visual([x,.013,roadEnd-.48], [x+.69,.022,roadEnd-.16], 'citySeal');
      for (let i = 0; i < 7; i++) detail.fine([x+.065+i*.088,.022,roadEnd-.45],
        [x+.098+i*.088,.028,roadEnd-.19], 'cityRib');
    }
  }
  for (const x of [11.92,18.96]) {
    B.visual([x,0,-18.68], [x+.12,2.9,-18.29], 'truss');
  }
  for (const y of [.12,2.77]) B.visual([12,y,-18.64], [19,y+.105,-18.29], 'cityRib');
  for (const x of [-45,-26,-7,7,26,45]) {
    B.visual([x-.09,0,-11], [x+.31,.22,-10.59], 'concrete');
    B.visual([x-.19,5.23,-13], [x+.41,5.27,-12], 'truss');
    detail.fine([x+.035,.27,-10.677], [x+.19,.65,-10.654], 'cityRib');
  }
}

export function deliveryTruck(B, detail, x, z, paint) {
  const box = (a, b, mat) => B.visual([x+a[0],a[1],z+a[2]], [x+b[0],b[1],z+b[2]], mat);
  box([0,.45,0], [5.1,3.2,2.5], 'metal');
  box([5.1,.45,.10], [7.1,2.45,2.4], paint);
  for (const [lo, hi] of [[.078,.102],[2.398,2.422]]) {
    box([5.79,1.55,lo], [7.05,2.3,hi], 'cityWindow');
    box([5.79,1.25,lo], [6.08,1.30,hi], 'cityRib');
  }
  box([7.099,1.56,.26], [7.125,2.29,2.24], 'cityWindow');
  box([7.098,.55,.18], [7.155,.73,2.32], 'truss');
  box([7.099,.85,.67], [7.126,1.29,1.83], 'truss');
  for (const w of [.30,1.9]) box([7.099,1.01,w], [7.128,1.28,w+.30], 'lamp');
  for (const w of [-.024,2.494]) {
    const wheelZ = z + w + .017;
    for (const u of [1,4,6.2]) {
      detail.cylinder([x+u,.44,wheelZ], .436, .30, 'dark', 'z');
      detail.cylinder([x+u,.44,wheelZ + (w < 0 ? -.153 : .153)], .245, .025, 'cityRib', 'z');
    }
    box([.10,.66,w], [5.02,.739,w+.03], 'cityRib');
    box([.10,3.04,w], [5.02,3.104,w+.03], 'cityRib');
  }
  for (const w of [.13,1.33]) {
    box([-.029,.61,w], [.004,3.04,w+1.12], 'corrugated');
  }
  for (const w of [.86,2.25]) box([-.069,.77,w], [-.027,2.93,w+.058], 'cityRib');
}

export function bridgeDetails(B, detail, y) {
  for (const z of [-2,1.8]) {
    B.visual([-12,y-.31,z-.09], [12,y-.21,z+.28], 'steel');
    B.visual([-12,y+.91,z-.045], [12,y+.99,z+.245], 'cityRib');
    for (let x = -11; x <= 11; x += 2) {
      B.visual([x-.095,y+.14,z-.066], [x+.25,y+.24,z+.268], 'cityRib');
      for (const u of [x-.06,x+.17]) {
        detail.fine([u,y+.173,z-.098], [u+.046,y+.217,z-.067], 'steel', 'high');
        detail.fine([u,y+.173,z+.27], [u+.046,y+.217,z+.30], 'steel', 'high');
      }
    }
  }
  for (let x = -10; x <= 10; x += 2) detail.fine([x,y+.002,-1.78], [x+.028,y+.007,1.78], 'citySeal');
}
