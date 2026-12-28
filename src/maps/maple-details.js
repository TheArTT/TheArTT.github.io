import * as THREE from 'three';
import { mergeByMaterial } from '../merge.js';

export function mapleDetails(materials) {
  const group = new THREE.Group(), fine = new THREE.Group();
  group.name = 'maple-details';
  fine.name = 'maple-small-details';
  const hardware = new THREE.Group();
  hardware.name = 'maple-hardware';
  group.add(fine, hardware);
  const palette = new Map();
  const paint = (color, roughness = .83, metalness = 0) => {
    if (!palette.has(color)) palette.set(color, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    return palette.get(color);
  };
  const trim = paint('#d7d2c3'), frame = paint('#b6b2a5'), rubber = paint('#282926', .98);
  const alloy = paint('#a0a6a6', .53, .36), black = paint('#393e3d'), tail = paint('#923c31', .48);
  const headlight = paint('#e1d7b6', .41), cushion = paint('#6e7875'), plaster = paint('#e0d9ca');
  const cloth = paint('#d4cbb7'), bark = paint('#6a5541');
  const glass = new THREE.MeshStandardMaterial({ ...materials.material('glass'), transparent: false });
  materials.bind(glass, 'glass');
  materials.bind(alloy, 'paint');
  const center = new THREE.Vector3(), direction = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();

  function root(rot, x = 0, z = 0, yaw = 0) {
    return new THREE.Matrix4().makeRotationY(rot === 2 ? Math.PI : 0)
      .multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z));
  }

  function place(geo, mat, transform, target = group) {
    geo.applyMatrix4(transform);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = target === group;
    mesh.receiveShadow = true;
    target.add(mesh);
  }

  function box(transform, x, y, z, w, h, d, mat, target) {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(x, y, z);
    place(geo, mat, transform, target);
  }

  function rod(transform, a, b, r0, r1, mat, sides = 8, target) {
    center.fromArray(a);
    direction.fromArray(b).sub(center);
    const geo = new THREE.CylinderGeometry(r1, r0, direction.length(), sides);
    center.addScaledVector(direction, .5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    matrix.makeRotationFromQuaternion(rotation).setPosition(center);
    geo.applyMatrix4(matrix);
    place(geo, mat, transform, target);
  }

  function profile(transform, points, width, material, bevel = .035) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: true,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1, curveSegments: 1 });
    geo.translate(0, 0, -width / 2 + bevel);
    geo.rotateY(Math.PI / 2);
    place(geo, material, transform);
  }

  function wheels(transform, track, positions, r) {
    for (const z of positions) for (const s of [-1, 1]) {
      const x = s * track / 2;
      rod(transform, [x - .115, r, z], [x + .115, r, z], r, r, rubber, 18);
      rod(transform, [x, r, z], [x + s * .125, r, z], r * .64, r * .64, alloy, 14);
      rod(transform, [x + s * .125, r, z], [x + s * .145, r, z], r * .28, r * .28, black, 10, fine);
    }
  }

  function car(rot, min, max, axis, name) {
    const [x0, , z0] = min, [x1, , z1] = max;
    const transform = root(rot, (x0 + x1) / 2, (z0 + z1) / 2, axis === 'x' ? Math.PI / 2 : 0);
    const width = axis === 'x' ? z1 - z0 : x1 - x0;
    const end = (axis === 'x' ? x1 - x0 : z1 - z0) / 2;
    const body = paint(materials.material(name).color, .42, .16);
    materials.bind(body, 'paint');
    profile(transform, [[-end+.035,.315], [end-.035,.315], [end-.035,.77], [end-.29,.94],
      [.83,1.015], [-1.25,1.015], [-end+.08,.89]], width, body);
    profile(transform, [[-end*.44,1.015], [end*.44,1.015], [end*.29,1.465], [-end*.31,1.50]],
      width - .24, glass, .04);
    box(transform, 0, 1.502, -end*.03, width - .3, .075, end*.60, body);
    wheels(transform, width - .17, [-end+.72,end-.72], .33);
    for (const s of [-1, 1]) {
      box(transform, s * width*.34, .78, end-.027, .39,.17,.055,headlight);
      box(transform, s * width*.34, .79, -end+.025, .32,.16,.055,tail);
      box(transform, s * (width*.5-.13), 1.23, .0, .055,.45,.085,black);
      box(transform, s * (width*.5-.08), 1.09, .63, .18,.135,.23,black);
      box(transform, s * width*.5, .95, -.27, .026,.037,.19,alloy,fine);
    }
    for (const z of [-end+.055,end-.055]) box(transform, 0,.43,z,width-.07,.14,.12,black);
    box(transform, 0,.62,end-.011,.73,.19,.04,black);
    box(transform, 0,.57,-end+.012,.28,.11,.027,trim,fine);
  }

  function truck(rot, x, z, yaw, name) {
    const transform = root(rot, x, z, Math.PI / 2 - yaw);
    const body = paint(materials.material(name).color, .47, .12);
    materials.bind(body, 'paint');
    profile(transform, [[1.64,.26], [3.76,.26], [3.76,1.26], [3.48,1.49],
      [3.06,1.54], [2.91,2.38], [2.68,2.455], [1.64,2.455]], 2.3, body);
    profile(transform, [[1.8,1.57], [3.043,1.57], [2.885,2.32], [1.8,2.32]],
      2.316, glass, .012);
    const windshield = new THREE.BufferGeometry();
    windshield.setAttribute('position', new THREE.Float32BufferAttribute([
      -1.02,1.58,3.11, 1.02,1.58,3.11, 1.02,2.32,2.96, -1.02,2.32,2.96,
    ], 3));
    windshield.setAttribute('uv', new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1], 2));
    windshield.setIndex([0,1,2,0,2,3]);
    windshield.computeVertexNormals();
    place(windshield, glass, transform);
    box(transform, 0,1.954,3.04,.034,.76,.019,black,fine);
    box(transform, 0,.52,3.8,2.2,.20,.10,black);
    box(transform, 0,.99,3.785,1.29,.43,.075,black);
    for (let i = 0; i < 6; i++) box(transform, 0,.83+i*.062,3.83,1.20,.025,.02,alloy,fine);
    for (const s of [-1,1]) {
      box(transform, s*.86,1.04,3.808,.33,.23,.09,headlight);
      box(transform, s*1.22,1.73,2.84,.22,.28,.16,black);
      box(transform, s*.96,.58,-3.745,.29,.16,.08,tail);
      box(transform, s*1.16,1.42,2.03,.024,.047,.16,alloy,fine);
      for (const y of [.5,3.04]) box(transform, s*1.26,y,-1.1,.035,.07,5.25,alloy);
      for (const z of [-3.6,-2.64,-1.23,.25,1.42]) box(transform, s*1.10,1.76,z,.043,2.51,.045,alloy,fine);
    }
    wheels(transform, 2.49, [-3,-2.05,2.9], .45);
  }

  function openings(rot, axis, t, openings) {
    const transform = root(rot);
    const piece = (s, y, w, h, mat, depth) => {
      if (axis === 'x') box(transform, s,y,t,w,h,depth,mat);
      else box(transform, t,y,s,depth,h,w,mat);
    };
    for (const [a,b,lo,hi] of openings) {
      piece((a+b)/2,hi+.047,b-a+.18,.092,trim,.086);
      for (const s of [a-.045,b+.045]) piece(s,(lo+hi)/2,.087,hi-lo,trim,.086);
      if (lo > .5) piece((a+b)/2,lo-.057,b-a+.23,.092,frame,.16);
    }
  }

  function shutters(rot, a, b, low, high) {
    const transform = root(rot);
    const color = paint(rot === 0 ? '#46616b' : '#65493f');
    for (const x of [a-.325,b+.325]) for (let y = low+.09; y < high-.07; y += .091) {
      box(transform,x,y,-10.924,.375,.047,.029,color,hardware);
    }
  }

  function house(rot) {
    const transform = root(rot);
    for (const x of [-5.91,5.91]) box(transform,x,3.21,-10.98,.18,6.42,.09,trim);
    for (const z of [-19.94,-11.06]) box(transform,0,6.54,z,12,.13,.22,frame);
    for (const x of [-5.86,5.86]) box(transform,x,6.54,-15.5,.22,.13,8.76,frame);
    for (const x of [-2.32,2.32]) {
      box(transform,x,.26,-9.47,.31,.23,.31,frame);
      box(transform,x,2.51,-9.47,.33,.12,.33,trim);
    }
    box(transform,0,3.145,-15.42,11.38,.025,8.52,plaster);
    box(transform,0,6.284,-15.5,11.38,.025,8.41,plaster);
    for (const x of [-5,-.2,4.7]) {
      box(transform,x,3.11,-14.5,.29,.05,.29,trim);
      box(transform,x,6.245,-13.7,.29,.05,.29,trim);
    }
    // Furniture keeps the solid top and outer edges of the original cover.
    box(transform,-3.4,.48,-12.9,2.19,.67,.79,cushion);
    box(transform,-3.4,.82,-13.19,2.19,.25,.21,cushion);
    for (const x of [-4.39,-2.41]) box(transform,x,.76,-12.90,.21,.33,.77,cushion);
    for (const x of [-4.0,-3.4,-2.8]) box(transform,x,.73,-12.83,.585,.16,.55,cushion);
    box(transform,-.6,.924,-15.6,2,.15,1.2,paint('#7d6249'));
    for (const x of [-1.51,.31]) for (const z of [-16.1,-15.1]) box(transform,x,.51,z,.13,.72,.13,bark);
    box(transform,4.3,1.087,-19.15,2.6,.126,.90,paint('#a09b8c'));
    for (const x of [3.28,3.8,4.32,4.84,5.36]) {
      box(transform,x,.59,-19.15,.501,.87,.89,paint('#9e9883'));
      box(transform,x,.9,-18.696,.22,.035,.028,alloy,fine);
    }
    box(transform,4.6,3.65,-13.4,2.2,.60,2.4,paint('#81715e'));
    box(transform,4.6,3.925,-13.4,2.18,.25,2.38,cloth);
    box(transform,4.6,4.006,-12.95,2.18,.087,1.48,paint('#74837d'));
    for (const x of [3.95,5.18]) box(transform,x,4.015,-14.12,.84,.069,.42,trim);
    for (let x = -5.59; x < -.52; x += .24) box(transform,x,3.83,-18.185,.044,.86,.06,trim);
    box(transform,-3.1,4.31,-18.185,5.13,.08,.115,frame);
    for (const x of [-3.28,-2.98,-2.68,-2.38,-2.08]) box(transform,x,7.035,-15.48,.055,.7,.035,black,fine);
    for (const x of [-4.62,-3.8,3.8,4.62]) {
      box(transform,x,.195,-10.64,.18,.39,.61,frame,fine);
    }
    const sign = document.createElement('canvas');
    sign.width = 128;
    sign.height = 64;
    const g = sign.getContext('2d');
    g.fillStyle = '#cbc6b4';
    g.fillRect(0,0,128,64);
    g.strokeStyle = '#716e62';
    g.strokeRect(4,4,120,56);
    g.fillStyle = '#353c3a';
    g.font = 'bold 42px sans-serif';
    g.textAlign = 'center';
    g.fillText(rot === 0 ? '24' : '25',64,47);
    const map = new THREE.CanvasTexture(sign);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.PlaneGeometry(.53,.25);
    label.translate(1.225,2.175,-10.955);
    place(label,new THREE.MeshStandardMaterial({map,roughness:.8}),transform);
  }

  function street(rot) {
    const transform = root(rot);
    for (let x = -29; x < 30; x += 1.9) box(transform,x,.151,-5.51,.019,.004,1.98,paint('#8d8a80'),fine);
    for (const x of [-10,21]) {
      box(transform,x+.55,.034,-4.225,1.1,.012,.45,black);
      for (let i = 0; i < 13; i++) box(transform,x+.043+i*.08,.043,-4.225,.041,.013,.356,alloy,fine);
    }
    rod(transform,[-6.1,.029,-1.7],[-6.1,.041,-1.7],.46,.46,black,24,fine);
    for (let i = 0; i < 9; i++) box(transform,-6.42+i*.08,.045,-1.7,.023,.01,.46,alloy,fine);
    for (const x of [-20,13]) {
      rod(transform,[x+.025,0,-5.975],[x+.025,4.21,-5.975],.18,.12,black);
      box(transform,x+.025,4.37,-5.975,.89,.16,.46,black);
      box(transform,x+.025,4.257,-5.975,.78,.052,.39,headlight);
    }
    rod(transform,[8.6,.15,-6.25],[8.6,.73,-6.25],.21,.17,tail);
    rod(transform,[8.6,.73,-6.25],[8.6,.85,-6.25],.22,.13,tail);
    rod(transform,[8.37,.54,-6.25],[8.83,.54,-6.25],.097,.097,tail);
    for (const x of [-26.85,-22.45]) box(transform,x,2.56,-5.55,.105,.115,1.86,black);
    for (const z of [-6.49,-4.65]) box(transform,-24.60,2.63,z,4.76,.115,.09,alloy);
    for (const x of [-18,0,18]) for (const z of [-47.06,-41.94]) {
      box(transform,x,.905,z,6.12,.085,.19,frame);
    }
    for (const z of [-24,-8,8,24]) for (const x of [35.34,40.66]) {
      box(transform,x,1.2,z,.085,.50,2.11,frame);
    }
  }

  function finish() {
    mergeByMaterial(group);
    return { group, setQuality(level) {
      fine.visible = level !== 'low';
      hardware.visible = level === 'high';
    } };
  }
  return { car, truck, openings, shutters, house, street, finish };
}
