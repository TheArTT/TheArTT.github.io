import * as THREE from 'three';

// Model in millimetres. +Y runs from the wrist to the knuckles, +Z is the
// back of the hand. Mirror the thumb and finger spread for the left hand.
const sides = 16;
const circle = Array.from({ length: sides }, (_, i) => {
  const a = i * 2 * Math.PI / sides;
  return [Math.cos(a), Math.sin(a)];
});
const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .57, metalness: .025 });
const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
const color = hex => new THREE.Color(hex);
const seam = color('#15151b'), piping = color('#44434b');
const skin = color('#a76a40'), crease = color('#955732'), nail = color('#bf845f');
const cloth = color('#393c56'), hem = color('#282b43');
const scout = { glove: color('#292a32'), pad: color('#505058'), trim: color('#383840') };
const strike = { glove: color('#201f22'), pad: color('#29272a'), trim: color('#393538') };
const rounded = (x, power) => Math.sign(x) * Math.pow(Math.abs(x), power);

// Sweep closed rings into a single indexed mesh, including raised panels.
// Only the finger positions change during play.
function surface() {
  const vertices = [], colors = [], indices = [];
  function ring(first, sample) {
    const start = vertices.length / 3;
    for (let i = 0; i < sides; i++) {
      const [x, y, z, tint, light = 1] = sample(...circle[i]);
      vertices.push(x * .001, y * .001, z * .001);
      colors.push(tint.r * light, tint.g * light, tint.b * light);
      if (first) continue;
      const a = start + i, b = start + (i + 1) % sides;
      indices.push(a - sides, a, b - sides, b - sides, a, b);
    }
  }
  // Bevelled leather or rubber patch following the curvature of its backing.
  function patch(x, y, w, h, height, layers, power = .56) {
    layers.forEach(([size, rise, tint], i) => {
      ring(!i, (u, v) => {
        const px = x + w * size * rounded(u, power);
        const py = y - h * size * rounded(v, power);
        return [px, py, height(px, py) + rise, tint];
      });
    });
  }
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  return { ring, patch, finish };
}

// Stagger the knuckle line and shorten the little finger. The last entry is
// the thumb, starting inside the heel of the palm.
// [across, along, depth, length, radius, open spread in degrees]
const digits = [
  [-33, 78, -2, 83, 11.7, -11],
  [-10, 82,  0, 89, 11.8,  -3],
  [ 12, 79, -1, 83, 11.0,   5],
  [ 32, 71, -5, 68, 10.1,  15],
  [-22, 21, -8, 92, 14.2, -48],
];

function palmGeometry({ glove, pad, trim }, fingerless) {
  const mesh = surface();
  // A cupped palm with a broad metacarpal arch and a narrower wrist.
  const sections = [
    [-11, 0, 0, 0], [-8, 24, 16, 0], [1, 30, 21, 0], [12, 35, 23, -1],
    [24, 40, 23, -2], [40, 44, 22, -2], [55, 46, 20, -1],
    [70, 45, 17, -1], [79, 43, 14, -2], [85, 37, 10, -3], [87, 0, 0, -3],
  ];
  sections.forEach(([y, w, d, z], i) => {
    mesh.ring(!i, (u, v) => {
      const x = w * rounded(u, .78);
      const arch = Math.max(0, (y - 43) / 44);
      const outer = Math.max(0, x / 43);
      return [x, y - arch * (13 * outer ** 2 + 4 * u * u),
        z + d * rounded(v, .71) - 5 * arch * outer ** 2,
        i < 3 ? seam : glove, .87 + .13 * v];
    });
  });
  // The heel and outer edge support the grip when viewed palm-up.
  for (const [cx, cy, width, height] of [[-19, 26, 21, 27], [24, 39, 19, 35]]) {
    const layers = [[1, -6, seam], [.93, 0, trim], [.84, 1, glove], [.56, 4, glove], [0, 5, glove]];
    layers.forEach(([size, rise, tint], i) => {
      mesh.ring(!i, (u, v) => {
        const x = cx + width * size * u, y = cy + height * size * v;
        return [x, y, -25 + .006 * x * x - rise, tint];
      });
    });
  }
  const back = (x, y) => 21 - .0035 * x * x - .093 * (y - 27)
    - 8 * Math.max(0, x / 43) ** 2 * THREE.MathUtils.smoothstep(y, 43, 74);
  if (fingerless) {
    // Strike's bound oval opening above the wrist.
    mesh.patch(-2, 36, 27, 12, back, [
      [1, -3, seam], [1, 1, seam], [.93, 2, trim], [.84, 2, trim],
      [.78, .5, seam], [.77, .5, skin], [.62, 1.3, skin], [0, 1.8, skin],
    ], .76);
  } else {
    mesh.patch(0, 62, 44, 17, back, [
      [1, -13, seam], [1, 1, seam], [.96, 3, trim], [.91, 4, pad], [0, 4, pad],
    ]);
    mesh.patch(0, 25, 27, 13, back, [
      [1, -2, seam], [1, 2, seam], [.95, 4, pad], [.83, 4, pad],
      [.8, 3, seam], [.77, 3.5, trim], [0, 3.5, trim],
    ], .34);
    for (const y of [20, 25, 30]) {
      mesh.patch(0, y, 14, 1, back, [[1, 3.5, piping], [.8, 4.3, seam], [0, 4.3, seam]]);
    }
  }
  for (const [x, y, , , radius] of digits.slice(0, 4)) {
    const base = fingerless ? 0 : 4;
    mesh.patch(x * .94, y - 10, radius * .9, 13, back, [
      [1, -12, seam], [1, base, trim], [.86, base + 2, pad], [.69, base + 5, pad],
      [.46, base + 6, pad], [0, base + 6.5, pad],
    ], .83);
  }
  return mesh.finish();
}

function armGeometry({ glove, trim }, fingerless) {
  const mesh = surface();
  // Raised wrist fastening, then bare forearm or a gathered ripstop sleeve.
  const wrist = [
    [-16, 0, 0, glove], [-12, 24, 18, glove], [-7, 33, 24, glove], [0, 35, 26, trim],
    [2, 35, 26, seam], [4, 37, 28, glove], [6, 37, 28, glove],
    [24, 37, 28, glove], [26, 37, 28, seam], [28, 35, 26, trim],
    [31, 33, 24, seam], [32, 30, 22, seam],
  ];
  const sleeve = fingerless ? [
    [32.5, 30, 22, skin], [38, 31, 23, skin], [51, 32, 25, skin], [67, 32, 26, skin],
    [95, 36, 30, skin], [143, 46, 39, skin], [196, 54, 46, skin],
    [241, 53, 48, skin], [261, 51, 47, skin], [264, 56, 51, seam],
    [270, 61, 55, trim], [278, 63, 56, glove], [303, 65, 58, trim],
  ] : [
    [31, 39, 31, hem], [35, 44, 35, cloth], [38, 44, 35, hem],
    [41, 43, 34, cloth], [61, 47, 39, cloth], [64, 48, 40, hem],
    [67, 47, 39, cloth], [69, 43, 36, hem], [79, 53, 46, cloth],
    [92, 54, 46, cloth], [105, 50, 42, cloth], [115, 56, 47, cloth],
    [136, 57, 48, cloth], [154, 55, 46, cloth], [165, 60, 53, cloth],
    [197, 63, 56, cloth], [226, 59, 52, cloth], [238, 66, 59, cloth],
    [260, 62, 54, cloth], [286, 67, 60, cloth], [309, 64, 58, cloth],
  ];
  [...wrist, ...sleeve, [350, 60, 54, glove], [351, 0, 0, glove]].forEach(([y, w, d, tint], i) => {
    mesh.ring(!i, (u, v) => {
      const angle = Math.atan2(v, u);
      const fold = !fingerless && y >= 69 ? Math.cos(angle * 4 + y * .074) : 0;
      const slant = !fingerless && y > 32 ? 7 * u + 3 * v : 0;
      const muscle = tint === skin ? Math.sin(Math.PI * (y - 32) / 230) : 0;
      const ridge = muscle * Math.cos(3 * angle + .009 * y);
      return [(w + 4 * fold + 2 * ridge) * u + 4 * muscle, y + slant + 4 * fold,
        (d + 4 * fold + 2 * ridge) * v, tint,
        .93 + .07 * v + .12 * fold + .07 * ridge - (y === 32.5 ? .4 : 0)];
    });
  });
  mesh.patch(0, 15, 21, 10, x => 28 - .011 * x * x, [
    [1, -2, seam], [1, 2, seam], [.93, 3.5, piping], [.84, 3.5, trim], [0, 3.5, trim],
  ], .4);
  return mesh.finish();
}

// Cross sections along a digit, with a rolled glove edge on Strike and
// grooved joint protectors on SWAT. Only the dorsal side carries armour.
function fingerTemplate({ glove, pad, trim }, fingerless) {
  const mesh = surface();
  const tip = fingerless ? skin : glove;
  const sections = [
    // fraction of length, radius, colour, raised dorsal pad
    [-.18, 0, glove], [-.10, 1.07, glove], [0, 1.03, glove], [.05, 1.02, glove], [.10, 1, glove],
    [.16, .95, glove], [.185, .96, trim], [.21, .94, glove], [.30, .92, glove], [.33, .94, seam],
    ...(fingerless ? [
      [.345, .99, trim], [.37, .98, trim], [.385, .93, seam], [.388, .81, seam],
      [.39, .81, skin], [.425, .85, skin], [.46, .88, skin], [.475, .86, crease], [.495, .87, skin], [.515, .83, skin],
      [.56, .79, skin],
    ] : [
      [.34, .94, glove, .04], [.37, .97, glove, .2], [.4, .98, glove, .21],
      [.415, .98, glove, .13], [.43, .98, glove, .21], [.47, .98, glove, .21],
      [.485, .97, glove, .13], [.5, .96, glove, .21], [.54, .93, glove, .18],
      [.56, .91, glove, .04], [.58, .9, seam],
    ]),
    [.62, fingerless ? .76 : .88, tip], [.675, fingerless ? .76 : .86, tip],
    [.715, fingerless ? .79 : .87, tip], [.74, fingerless ? .77 : .86, fingerless ? crease : tip],
    [.76, fingerless ? .78 : .85, tip],
    [.78, fingerless ? .74 : .83, fingerless ? skin : seam],
    [.82, fingerless ? .72 : .82, tip], [.88, fingerless ? .72 : .8, tip],
    [.92, fingerless ? .69 : .77, tip], [.955, fingerless ? .59 : .65, tip],
    [.985, .39, tip], [1, 0, tip],
  ];
  // Cache the joint weights once for each glove. Straight sections share
  // the same rotation, and the rings around each joint blend the two bones.
  const rings = [];
  function addRing(digit, t) {
    rings.push({
      digit, t,
      base: digit === 4 ? 1 : THREE.MathUtils.smoothstep(t, -.12, .12),
      pip: THREE.MathUtils.smoothstep(t, .32, .59),
      dip: THREE.MathUtils.smoothstep(t, .62, .83),
    });
  }
  for (const [digit, [, , , length, radius]] of digits.entries()) {
    sections.forEach(([t, width, tint, raised = 0], i) => {
      addRing(digit, t);
      // Blend the thumb into the thenar pad and widen the web by the index.
      const web = digit === 4 ? THREE.MathUtils.smoothstep(t, -.08, .08) *
        (1 - THREE.MathUtils.smoothstep(t, .08, .49)) : 0;
      mesh.ring(!i, (u, v) => {
        const top = v > .5 && raised > 0;
        const shade = .74 + .14 * v + .18 * Math.abs(v) - (t === .39 ? .32 : 0);
        const front = rounded(v, .84) * width * (v > 0 ? .87 : .96);
        const ridge = top ? raised : 0;
        const tintAtVertex = top ? (raised === .13 ? seam : pad) : tint;
        return [radius * rounded(u, .85) * (width + web * .61), t * length,
          radius * (front + web * v * (v < 0 ? 1.24 : .19) + ridge), tintAtVertex, shade];
      });
    });
    if (fingerless) {
      // The nails travel with the last phalanx. Recess the cuticle and
      // taper the pale free edge before the rounded end of the fingertip.
      const layers = [[1, -.65, skin], [.93, .12, nail], [.76, .38, nail], [0, .45, nail]];
      mesh.patch(0, length * .875, radius * .48, length * .07,
        (x, y) => .645 * radius - .54 * x * x / radius - .012 * (y - length * .85) ** 2,
        layers);
      for (let i = 0; i < layers.length; i++) addRing(digit, 1);
    }
  }
  return { geometry: mesh.finish(), rings };
}

// Angles of the three finger segments relative to the palm, in degrees.
// The opposed thumb turns across the palm first and then along the grip.
const grips = {
  trigger:  [[18, 83, 130], [57, 121, 152], [57, 116, 148], [48, 109, 142], [86, 35, 18]],
  support:  [[2, 29, 65], [9, 48, 86], [20, 54, 94], [26, 66, 104], [54, 46, 34]],
  vertical: [[45, 114, 160], [49, 118, 166], [52, 124, 169], [59, 130, 178], [-33, -13, 1]],
  pistol:   [[29, 86, 123], [34, 96, 133], [37, 98, 138], [40, 106, 142], [15, 8, 11]],
  brace:    [[9, 43, 69], [12, 48, 74], [15, 52, 79], [19, 55, 84], [79, 58, 37]],
  knife:    [[59, 129, 175], [65, 132, 179], [59, 128, 172], [45, 114, 152], [79, 37, -12]],
  grenade:  [[35, 87, 135], [13, 56, 95], [15, 59, 96], [22, 68, 105], [82, 54, 30]],
  disc:     [[40, 89, 128], [14, 53, 85], [18, 60, 94], [10, 48, 81], [75, 43, 8]],
};
const thumbSpread = {
  trigger: [-23, 3, 12], support: [-46, -34, -34], brace: [-39, -61, -78],
  knife: [-14, 15, 44], pistol: [-39, -21, 0], vertical: [-40, -18, 3],
  grenade: [-27, -6, 9], disc: [-22, -7, 12],
};
// Fan the fingers around a sphere, tuck the little finger under a short grip.
const fingerSpread = { grenade: [-12, -2, 5, 12], vertical: [-2, -1, 1, -5] };
const relaxedSpread = [-2.7, -.9, .9, 2.7];
const templates = new Map();
function outfit(id) {
  if (!templates.has(id)) {
    const fingerless = id === 'terrorist';
    const palette = fingerless ? strike : scout;
    templates.set(id, {
      palm: palmGeometry(palette, fingerless),
      arm: armGeometry(palette, fingerless),
      fingers: fingerTemplate(palette, fingerless),
    });
  }
  return templates.get(id);
}

export function buildHand(parent, { side, wrist, elbow, forward, back, grip, scale = 1 }) {
  const hand = new THREE.Group();
  const axis = new THREE.Vector3(...forward).normalize();
  const dorsal = new THREE.Vector3(...back).projectOnPlane(axis).normalize();
  const across = new THREE.Vector3().crossVectors(axis, dorsal);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, axis, dorsal));
  hand.position.fromArray(wrist);
  hand.scale.setScalar(scale);

  const palm = new THREE.Mesh(undefined, leather);
  palm.scale.x = side;
  const fingers = new THREE.Mesh(undefined, leather);
  fingers.userData.keep = true;
  fingers.frustumCulled = false;
  const forearm = new THREE.Mesh(undefined, fabric);
  forearm.position.copy(hand.position);
  forearm.scale.setScalar(scale);
  hand.add(palm, fingers);
  parent.add(hand, forearm);
  const restElbow = new THREE.Vector3(...elbow);
  restElbow.z += .10;
  restElbow.y -= .055;

  const elbowAnchor = new THREE.Vector3(side * .24, -.35, -.085);
  const target = new THREE.Vector3();
  const armAxis = new THREE.Vector3(), armBack = new THREE.Vector3(), armAcross = new THREE.Vector3();
  const orientation = new THREE.Matrix4();
  function poseArm(blend = 0) {
    target.copy(restElbow);
    if (blend) target.lerp(parent.worldToLocal(armAxis.copy(elbowAnchor)), blend);
    armAxis.subVectors(target, hand.position);
    forearm.scale.y = Math.max(.07, armAxis.length()) / .35;
    armAxis.normalize();
    armBack.copy(dorsal).projectOnPlane(armAxis);
    if (armBack.lengthSq() < 1e-5) armBack.copy(across).projectOnPlane(armAxis);
    armBack.normalize();
    armAcross.crossVectors(armAxis, armBack);
    forearm.quaternion.setFromRotationMatrix(orientation.makeBasis(armAcross, armAxis, armBack));
  }
  poseArm();

  let template, lastGrip, lastOpen, lastTrigger;
  function pose(nextGrip = grip, open = 0, trigger = 0) {
    if (nextGrip === lastGrip && open === lastOpen && trigger === lastTrigger) return;
    lastGrip = nextGrip;
    lastOpen = open;
    lastTrigger = trigger;
    const source = template.geometry.attributes.position;
    const target = fingers.geometry.attributes.position;
    const radians = Math.PI / 180;
    const angles = grips[nextGrip];
    const [root, knuckle, tip] = thumbSpread[nextGrip];
    const spreads = fingerSpread[nextGrip] || relaxedSpread;
    let x, y, z, prev, dx, dy, dz;
    for (let ring = 0; ring < template.rings.length; ring++) {
      const { digit, t, base, pip, dip } = template.rings[ring];
      const [baseX, baseY, baseZ, length, , splay] = digits[digit];
      const thumb = digit === 4;
      const [proximal, middle, distal] = angles[digit];
      const curl = proximal * base + (middle - proximal) * pip + (distal - middle) * dip;
      const pull = digit === 0 ? trigger * (4 * base + 9 * pip + 5 * dip) : 0;
      const bend = radians * (THREE.MathUtils.lerp(curl, thumb ? 26 : 4 + 8 * pip, open) + pull);
      const closed = thumb ? root + (knuckle - root) * pip + (tip - knuckle) * dip : spreads[digit];
      const spread = side * radians * THREE.MathUtils.lerp(closed, splay, open);
      const cb = Math.cos(bend), sb = Math.sin(bend);
      const cs = Math.cos(spread), ss = Math.sin(spread);
      // Advance the centre along the average tangent of adjacent rings.
      if (ring === 0 || template.rings[ring - 1].digit !== digit) {
        x = baseX * side + ss * t * length;
        y = baseY + cs * cb * t * length;
        z = baseZ - cs * sb * t * length;
      } else {
        const step = (t - prev) * length * .5;
        x += (dx + ss) * step;
        y += (dy + cs * cb) * step;
        z += (dz - cs * sb) * step;
      }
      dx = ss; dy = cs * cb; dz = -cs * sb;
      prev = t;
      // The thumbnail faces across the hand. Keep each nail rigid in the
      // fingertip's frame by carrying its offset along the final tangent.
      for (let i = ring * sides; i < (ring + 1) * sides; i++) {
        const u = thumb ? -side * source.getZ(i) : source.getX(i);
        const v = thumb ? side * source.getX(i) : source.getZ(i);
        const along = source.getY(i) - t * length * .001;
        target.setXYZ(i,
          x * .001 + u * cs + along * dx,
          y * .001 - u * ss * cb + v * sb + along * dy,
          z * .001 + u * ss * sb + v * cb + along * dz);
      }
    }
    target.needsUpdate = true;
    fingers.geometry.computeVertexNormals();
  }

  function setCharacter(id) {
    const model = outfit(id);
    palm.geometry = model.palm;
    forearm.geometry = model.arm;
    template = model.fingers;
    fingers.geometry.dispose();
    fingers.geometry = template.geometry.clone();
    fingers.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
    fingers.geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    const currentGrip = lastGrip;
    lastGrip = null;
    pose(currentGrip, lastOpen, lastTrigger);
  }

  return { hand, grip, pose, poseArm, setCharacter };
}
