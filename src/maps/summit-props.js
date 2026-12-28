import * as THREE from 'three';
import { mergeByMaterial } from '../merge.js';
import { summitRandom } from './summit-landscape.js';

export function summitProps(group, materials) {
  const palette = new Map(), props = new THREE.Group(), fine = new THREE.Group();
  props.name = 'summit-freight-props'; fine.name = 'summit-small-details';
  group.add(props, fine);
  function paint(color, roughness = .68, metalness = .12, glow) {
    if (!palette.has(color)) palette.set(color, new THREE.MeshStandardMaterial({
      color, roughness, metalness, emissive: glow ?? 0, emissiveIntensity: glow ? .45 : 0,
    }));
    return palette.get(color);
  }
  const rubber = paint('#282a2b', .98), alloy = paint('#82888b', .55, .4);
  const window = paint('#394951', .29, .38);
  const lamp = paint('#e6d9bb', .43, .04, '#ba956c');
  const tail = paint('#893a32', .36, 0, '#9d3e32');
  const trim = paint('#3c4143'), bolt = paint('#676f74', .59, .37);
  const puddle = paint('#484e52', .18, .24);
  materials.bind({ material: window }, 'glass');
  materials.bind({ material: alloy }, 'steel');
  materials.bind({ material: puddle }, 'puddle');

  function place(geometry, material, transform, target = props, shadow = false) {
    geometry.applyMatrix4(transform);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    target.add(mesh);
  }
  function frame(rotation, x, z, yaw = 0) {
    const m = new THREE.Matrix4().makeRotationY(rotation === 2 ? Math.PI : 0);
    return m.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z));
  }
  const translation = new THREE.Matrix4();
  function box(root, x, y, z, w, h, d, material, target = props, shadow = false) {
    place(new THREE.BoxGeometry(w, h, d), material,
      root.clone().multiply(translation.makeTranslation(x, y, z)), target, shadow);
  }
  function profile(root, points, width, material, shadow) {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: width - .1, bevelEnabled: true,
      bevelSize: .05, bevelThickness: .05, bevelSegments: 1, steps: 1, curveSegments: 1 });
    geometry.translate(0, 0, -width * .5 + .05);
    geometry.rotateY(Math.PI / 2);
    place(geometry, material, root, props, shadow);
  }
  function wheels(root, width, positions, r) {
    for (const z of positions) for (const side of [-1, 1]) {
      const tire = new THREE.CylinderGeometry(r, r, .28, 12, 1);
      tire.rotateZ(Math.PI / 2);
      tire.translate(side * (width / 2 - .125), r, z);
      place(tire, rubber, root);
      const hub = new THREE.CylinderGeometry(r * .63, r * .63, .055, 9);
      hub.rotateZ(Math.PI / 2);
      hub.translate(side * (width / 2 + .012), r, z);
      place(hub, alloy, root);
    }
  }

  function car(rotation, x, z, width, length, color) {
    const root = frame(rotation, x, z), l = length * .5 - .055;
    profile(root, [[-l,.33], [l,.33], [l,.71], [l-.23,.88], [-l+.28,.97], [-l,.8]], width - .06, paint(color), true);
    profile(root, [[-.98,.91], [1.01,.91], [.68,1.42], [-.46,1.46]], width - .30, window, false);
    box(root, 0, 1.48, .1, width - .45, .05, 1.26, paint(color), props, true);
    wheels(root, width, [-l+.73,l-.77], .34);
    for (const side of [-1, 1]) {
      box(root, side * (width * .34), .72, l, .34,.17,.08,lamp);
      box(root, side * (width * .34), .71, -l, .36,.14,.08,tail);
      box(root, side * (width * .43), 1.17, .01, .07,.48,.075,trim);
      box(root, side * (width * .44), 1.06, .67, .22,.16,.25,trim);
    }
    for (const z of [-l,l]) box(root, 0, .43, z, width - .12,.16,.13,trim);
  }

  function truck(rotation, x, z, cargo, color) {
    const root = frame(rotation, x + 3.55, z + 1.25, Math.PI / 2);
    profile(root, [[1.52,.47], [3.49,.47], [3.5,1.48], [3.12,2.4], [1.62,2.43]],
      2.22, paint(color), true);
    profile(root, [[2.24,1.57], [3.46,1.57], [3.09,2.34], [2.26,2.34]], 2.23, window, false);
    box(root, 0, 1.24, 3.52, 1.1,.37,.09,trim);
    box(root, 0, .5, 3.52, 2.22,.19,.12,alloy);
    for (const side of [-1, 1]) {
      box(root, side * .84, 1.08, 3.52, .33,.21,.08,lamp);
      box(root, side * 1.18, 1.76, 2.96, .14,.27,.15,trim);
      box(root, side * .93, .69, -3.54, .24,.17,.08,tail);
    }
    wheels(root, 2.45, [-2.55,.45,2.65], .42);
    // Keep the cargo box's original cover silhouette and replace the cab underneath it.
    const textureName = cargo === 'corrugated' ? 'corrugated' : cargo;
    const container = new THREE.MeshStandardMaterial(materials.material(textureName));
    const geometry = new THREE.BoxGeometry(2.5, 2.73, 5.1);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.7, uv.getY(i) * 1.5);
    place(geometry, container, root.clone().multiply(translation.makeTranslation(0, 1.825, -1)), props, true);
    materials.bind({ material: container }, textureName);
    box(root, 0, 2.14, -3.57, .045,1.91,.045,trim);
    for (const x of [-.65,.65]) box(root, x, 2.08, -3.57, .055,1.92,.055,alloy);
  }

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512; signCanvas.height = 96;
  const signContext = signCanvas.getContext('2d');
  signContext.fillStyle = '#263038';
  signContext.fillRect(0, 0, 512, 96);
  signContext.strokeStyle = '#a4aaa8';
  signContext.lineWidth = 3;
  signContext.strokeRect(7, 7, 498, 82);
  signContext.fillStyle = '#e2e4d8';
  signContext.font = 'bold 42px sans-serif';
  signContext.textAlign = 'center';
  signContext.fillText('SUMMIT FREIGHT', 256, 63);
  const sign = new THREE.CanvasTexture(signCanvas);
  sign.colorSpace = THREE.SRGBColorSpace;
  const signMaterial = new THREE.MeshStandardMaterial({ map: sign, roughness: .82 });
  function stationSign(root, z, direction) {
    const face = new THREE.PlaneGeometry(4.5, .84);
    if (direction < 0) face.rotateY(Math.PI);
    face.translate(0, 3.28, z);
    place(face, signMaterial, root);
  }

  function fittings(rotation) {
    const m = frame(rotation, 0, 0), ref = paint('#dec599');
    stationSign(m, -35.063, -1);
    stationSign(m, -26.425, 1);
    for (const z of [-20, 7]) {
      for (const x of [-3.32, -.68]) {
        box(m, x, 9.5, z, .045,.085,3.13,alloy);
        box(m, x, 10.86, z, .045,.085,3.13,trim);
        box(m, x, 9.98, z + .66, .05,.085,.29,alloy);
      }
      for (const dz of [-.36, .36]) {
        const wheel = new THREE.CylinderGeometry(.17,.17,.11,10);
        wheel.rotateZ(Math.PI / 2); wheel.translate(-2, 12.95, z + dz);
        place(wheel, alloy, m);
      }
      box(m,-2,12.85,z,.23,.15,.98,trim);
      box(m,-2,11.31,z,.41,.13,.42,alloy);
    }
    for (const [x,z] of [[9,-19],[27,-32],[28,-15],[-14,-10],[-36,-5]]) {
      for (const dx of [.22,2.78]) for (const y of [.37,1.48,2.65]) {
        box(m,x+dx,y,z+7.035,.21,.1,.082,bolt,fine);
      }
      for (const dx of [.54,2.54]) box(m,x+dx,.94,z+7.12,.34,.06,.062,alloy);
      box(m,x+1.5,1.9,z+7.045,.52,.19,.025,ref);
    }
    for (let x = -9.5; x < 10; x += 2.25) {
      for (const z of [-2.42, 2.42]) {
        const peg = new THREE.CylinderGeometry(.042,.042,.022,6);
        peg.rotateX(Math.PI / 2); peg.translate(x,3.78,z < 0 ? z-.10 : z+.10);
        place(peg, alloy, m, fine);
      }
    }
  }

  function finish() {
    for (const x of [-2, 2]) {
      const curve = new THREE.CatmullRomCurve3([
        [x, 13.18, -52], [x, 13.05, -31], [x, 12.91, -15], [x, 12.88, 0],
        [x, 12.91, 15], [x, 13.05, 31], [x, 13.18, 52],
      ].map(point => new THREE.Vector3(...point)));
      place(new THREE.TubeGeometry(curve, 44, .039, 5, false), trim, new THREE.Matrix4());
    }
    const rand = summitRandom(1977);
    for (const [x,z,w,l] of [[-4.9,-16,.62,1.67],[5.3,-4,.46,1.22],[-4.8,20,.43,2.16],
      [3.1,14,.63,.94],[-3.4,6,.45,.72],[4.9,25,.66,1.13],[4.9,-23,.36,.83]]) {
      const shape = new THREE.Shape();
      for (let i = 0; i < 13; i++) {
        const a = i / 13 * Math.PI * 2, r = .69 + rand() * .28;
        const u = Math.cos(a) * r * w, v = Math.sin(a) * r * l;
        if (i === 0) shape.moveTo(u,v); else shape.lineTo(u,v);
      }
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2); geo.translate(x,.0128,z);
      place(geo, puddle, new THREE.Matrix4());
    }
    mergeByMaterial(props);
    mergeByMaterial(fine);
    return level => { fine.visible = level === 'high'; };
  }
  return { car, truck, fittings, finish };
}
