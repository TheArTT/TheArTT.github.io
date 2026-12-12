import * as THREE from 'three';
import { panel } from './model-panel.js';

const afterglow = new THREE.MeshStandardMaterial({
  color: '#49329d', roughness: 0.39, metalness: 0.22,
});

function loadPrint() {
  const texture = new THREE.TextureLoader().load(new URL('assets/vx9-afterglow.webp', document.baseURI).href, () => {
    afterglow.color.setHex(0xffffff);
    afterglow.emissive.setHex(0xffffff);
    afterglow.emissiveIntensity = 0.18;
    afterglow.map = afterglow.emissiveMap = texture;
    afterglow.needsUpdate = true;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
}

if (typeof Image !== 'undefined') loadPrint();

// Keep the panorama continuous across the stepped side panels. Each end
// of the shell samples a different stripe from the edges of the print.
function printPanel(parent, width, outline, cutouts, bevel) {
  const mesh = panel(parent, afterglow, width, outline, cutouts, bevel);
  const { position, normal, uv } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    const x = position.getX(i) / width + 0.5;
    let u = (z + 0.225) / 0.32;
    if (normal.getX(i) > 0) u = 1 - u;
    if (z < -0.24) u = (z + 0.525) * 0.79;
    if (z > 0.11) u = 0.74 + (z - 0.11);
    const v = Math.abs(normal.getY(i)) > 0.7 ? 0.9 + x * 0.09 : (position.getY(i) + 0.008) / 0.08;
    uv.setXY(i, u, v);
  }
}

// Center the striped sun on the small panel facing the player.
export function vx9Badge(mesh) {
  mesh.material = afterglow;
  const { position, uv } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.504 + position.getX(i) * 3.6, 0.27 + position.getY(i) * 21);
  }
}

export function vx9Body(g, P) {
  printPanel(g, 0.074, [
    [-0.237,0.008], [-0.225,0.061], [-0.186,0.068], [0.083,0.068],
    [0.109,0.05], [0.109,0.004], [0.087,-0.01], [-0.19,-0.01],
  ], [], 0.004);
  panel(g, P.poly, 0.068, [
    [-0.182,0.001], [0.1,0.001], [0.095,-0.026], [0.063,-0.046],
    [-0.037,-0.037], [-0.052,-0.06], [-0.145,-0.06], [-0.163,-0.025],
  ]);
  // Swept side inlay with three raised diagonal marks.
  printPanel(g, 0.079, [
    [-0.206,0.053], [0.075,0.053], [0.048,0.009], [-0.176,0.009],
  ]);
  panel(g, P.accent, 0.081, [[-0.18,0.017], [-0.105,0.017], [-0.087,0.024], [-0.185,0.024]], [], 0.001);
  for (let i = 0; i < 3; i++) {
    const z = 0.002 + i * 0.018;
    panel(g, i === 2 ? P.accent : P.grey, 0.082, [
      [z,0.017], [z+0.009,0.017], [z+0.026,0.045], [z+0.017,0.045],
    ], [], 0.001);
  }

  const windows = [];
  for (let i = 0; i < 6; i++) {
    const z = -0.5 + i * 0.043;
    windows.push([[z,0.048], [z+0.027,0.048], [z+0.039,0.021], [z+0.012,0.021]]);
  }
  printPanel(g, 0.082, [
    [-0.52,0.018], [-0.52,0.052], [-0.492,0.065], [-0.23,0.065],
    [-0.208,0.008], [-0.242,-0.008], [-0.48,-0.008],
  ], windows);
  panel(g, P.dark, 0.052, [[-0.518,0.009], [-0.518,0.054], [-0.224,0.054], [-0.224,0.009]]);
  panel(g, P.accent, 0.084, [[-0.493,0.007], [-0.454,-0.004], [-0.26,-0.004], [-0.239,0.007]], [], 0.001);

  printPanel(g, 0.053, [
    [0.104,0.049], [0.31,0.049], [0.347,0.02], [0.357,-0.065],
    [0.327,-0.065], [0.228,0.002], [0.105,0.009],
  ], [[[0.241,0.029], [0.318,0.029], [0.334,-0.04], [0.241,0.012]]]);
  panel(g, P.rubber, 0.057, [[0.174,0.049], [0.202,0.064], [0.307,0.064], [0.325,0.048]]);
  panel(g, P.accent, 0.056, [[0.321,0.04], [0.34,0.034], [0.36,-0.064], [0.347,-0.064]]);
  panel(g, P.rubber, 0.061, [[0.34,0.042], [0.356,0.032], [0.377,-0.068], [0.358,-0.075]]);

  // Chamfered frame, open in the center from both camera angles.
  const path = (w, h) => [
    [-w,-h], [w,-h], [w,h-0.008], [w-0.008,h], [-w+0.008,h], [-w,h-0.008],
  ].map(([x,y]) => new THREE.Vector2(x,y));
  const frame = new THREE.Shape(path(0.03,0.027));
  frame.holes.push(new THREE.Path(path(0.022,0.02)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, {
    depth: 0.045, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2,
  }), P.poly);
  mesh.position.set(0,0.121,-0.074);
  g.add(mesh);
}

export function vx9Inset(parent, P) {
  panel(parent, P.poly, 0.045, [
    [-0.137,-0.042], [-0.066,-0.042], [-0.062,-0.122], [-0.043,-0.207],
    [-0.113,-0.222], [-0.13,-0.144],
  ], [], 0.003);
  for (let i = 0; i < 3; i++) {
    const z = -0.125 + i * 0.021;
    panel(parent, P.dark, 0.048, [
      [z,-0.073], [z+0.01,-0.073], [z+0.014,-0.132], [z+0.027,-0.195],
      [z+0.017,-0.197], [z+0.004,-0.134],
    ], [], 0.001);
  }
  panel(parent, P.accent, 0.051, [[-0.116,-0.21], [-0.04,-0.194], [-0.037,-0.207], [-0.113,-0.223]]);
}
