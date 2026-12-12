import * as THREE from 'three';
import { panel } from './model-panel.js';

// Revolve an artist's silhouette around the model's local depth axis.
function contour(parent, material, y, profile, segments) {
  const points = profile.map(([z, radius]) => new THREE.Vector2(radius, z));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, segments), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
}

export function longboltBody(g, P, closeUp = false) {
  const segments = closeUp ? 48 : 12;
  panel(g, P.metal, 0.071, [
    [-0.28, 0.008], [-0.245, 0.054], [-0.194, 0.065], [0.153, 0.065],
    [0.19, 0.042], [0.19, 0.006], [0.14, -0.024], [-0.135, -0.024],
  ], [], 0.004);
  panel(g, P.poly, 0.076, [
    [-0.205, 0.046], [0.058, 0.046], [0.097, 0.013], [0.064, -0.008],
    [-0.113, -0.008], [-0.152, 0.008],
  ]);
  panel(g, P.accent, 0.079, [
    [-0.187, 0.036], [-0.082, 0.036], [-0.058, 0.025], [-0.164, 0.025],
  ], [], 0.001);
  for (let i = 0; i < 3; i++) {
    const z = 0.009 + i * 0.018;
    panel(g, i === 2 ? P.accent : P.grey, 0.08, [
      [z, 0.036], [z+0.009, 0.036], [z+0.036, 0.01], [z+0.027, 0.01],
    ], [], 0.001);
  }
  const slots = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.493 + i * 0.048;
    slots.push([[z, 0.039], [z+0.014, 0.016], [z+0.044, 0.016], [z+0.031, 0.039]]);
  }
  panel(g, P.poly, 0.08, [
    [-0.515, 0.009], [-0.515, 0.044], [-0.482, 0.058], [-0.208, 0.058],
    [-0.17, 0.004], [-0.232, -0.013], [-0.47, -0.013],
  ], slots);
  panel(g, P.dark, 0.049, [[-0.51, 0], [-0.51, 0.047], [-0.23, 0.047], [-0.23, 0]]);
  panel(g, P.accent, 0.082, [[-0.49, 0], [-0.455, -0.009], [-0.248, -0.009], [-0.215, 0]]);
  panel(g, P.poly, 0.05, [
    [0.155, 0.051], [0.433, 0.051], [0.476, 0.028], [0.49, -0.074],
    [0.443, -0.074], [0.226, -0.018], [0.155, -0.018],
  ], [
    [[0.203, 0.027], [0.305, 0.027], [0.28, -0.008], [0.203, 0]],
    [[0.33, 0.027], [0.436, 0.027], [0.457, -0.049], [0.302, -0.013]],
  ]);
  panel(g, P.rubber, 0.061, [[0.247, 0.05], [0.279, 0.076], [0.403, 0.076], [0.433, 0.05]]);
  panel(g, P.accent, 0.055, [[0.451, 0.042], [0.47, 0.042], [0.492, -0.076], [0.474, -0.076]]);
  panel(g, P.rubber, 0.061, [[0.47, 0.046], [0.49, 0.035], [0.51, -0.072], [0.492, -0.082]]);
  contour(g, P.metal, 0.03, [
    [-1.045, 0], [-1.045, 0.019], [-1.039, 0.023], [-0.969, 0.023],
    [-0.956, 0.014], [-0.576, 0.014], [-0.54, 0.022], [-0.5, 0.022],
  ], segments);
  contour(g, P.poly, 0.115, [
    [-0.344, 0], [-0.344, 0.036], [-0.337, 0.041], [-0.267, 0.041],
    [-0.21, 0.024], [0.053, 0.024], [0.086, 0.035], [0.154, 0.035],
    [0.165, 0.032], [0.165, 0.026], [0.157, 0.024], [0.157, 0],
  ], segments);
  for (const z of [-0.312, 0.094]) {
    const radius = z < 0 ? 0.041 : 0.035;
    contour(g, P.accent, 0.115, [
      [z, radius - 0.001], [z, radius + 0.0015],
      [z + 0.006, radius + 0.0015], [z + 0.006, radius - 0.001],
    ], segments);
  }
  for (const z of [-0.17, 0.019]) {
    panel(g, P.dark, 0.052, [[z-0.022, 0.064], [z-0.014, 0.114], [z+0.014, 0.114], [z+0.022, 0.064]]);
    contour(g, P.metal, 0.115, [[z-0.013, 0.022], [z-0.011, 0.03], [z+0.011, 0.03], [z+0.013, 0.022]], segments);
  }
}

export function longboltGlass(g, P) {
  // A convex, coated surface reflects the existing view-model environment.
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#183d74', emissive: '#091737', metalness: 0.55, roughness: 0.15,
    clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.9, envMapIntensity: 1.8,
  });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.026, 48, 24), glass);
  lens.scale.z = 0.23;
  lens.position.set(0, 0.115, 0.157);
  g.add(lens);
  for (const z of [0.108, 0.147, -0.328]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(z < 0 ? 0.041 : 0.035, 0.002, 8, 48), P.metal);
    band.position.set(0, 0.115, z);
    g.add(band);
  }
}
