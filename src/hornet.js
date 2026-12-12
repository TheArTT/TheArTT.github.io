import * as THREE from 'three';

let enamel;
export function hornetFinish() {
  if (!enamel) {
    enamel = new THREE.MeshStandardMaterial({ color: '#ffac24', roughness: 0.38, metalness: 0.32 });
    if (typeof Image !== 'undefined') {
      new THREE.TextureLoader().load(new URL('assets/hornet.webp', document.baseURI).href, texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        enamel.color.setHex(0xffffff);
        enamel.map = texture;
        enamel.needsUpdate = true;
      });
    }
  }
  return enamel;
}

// Project each face independently so the lettering reads on both sides.
// The square end caps use just the emblem from the center of the print.
export function paintHornet(mesh) {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const { position, normal, uv } = geometry.attributes;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    geometry.boundingBox.getParameter(point, point);
    const { x, y, z } = point;
    const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
    if (Math.abs(nz) > 0.7) {
      uv.setXY(i, 0.471 + (x - 0.5) * 0.25, y);
    } else if (Math.abs(ny) > 0.7) {
      uv.setXY(i, z, x);
    } else {
      uv.setXY(i, nx < 0 ? z : 1 - z, y);
    }
  }
}

// Sculpt the side profile in local depth/height coordinates, including
// negative space. The same outlines work at both levels of detail.
function panel(parent, material, width, outline, cutouts = [], bevel = 0.002) {
  const points = path => path.map(([z, y]) => new THREE.Vector2(-z, y));
  const shape = new THREE.Shape(points(outline));
  for (const hole of cutouts) shape.holes.push(new THREE.Path(points(hole)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: width - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
  });
  geometry.translate(0, 0, bevel - width / 2);
  geometry.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

export function hornetShell(parent, graphite, dark, amber) {
  const shell = panel(parent, hornetFinish(), 0.07, [
    [-0.248, 0.011], [-0.248, 0.052], [-0.223, 0.068], [0.027, 0.068],
    [0.047, 0.056], [0.047, 0.005], [0.026, -0.005], [-0.208, -0.005],
  ], [], 0.003);
  paintHornet(shell);
  panel(parent, graphite, 0.069, [
    [-0.22, 0.002], [0.044, 0.002], [0.052, -0.015], [0.032, -0.036],
    [-0.07, -0.034], [-0.096, -0.053], [-0.162, -0.053], [-0.185, -0.03], [-0.22, -0.022],
  ]);
  const slots = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.38 + i * 0.026;
    slots.push([[z, 0.043], [z + 0.014, 0.043], [z + 0.022, 0.016], [z + 0.008, 0.016]]);
  }
  panel(parent, graphite, 0.078, [
    [-0.39, 0.012], [-0.39, 0.046], [-0.371, 0.059], [-0.235, 0.059],
    [-0.224, 0.009], [-0.26, -0.005], [-0.368, -0.005],
  ], slots);
  panel(parent, dark, 0.055, [[-0.387, 0.009], [-0.387, 0.051], [-0.24, 0.051], [-0.24, 0.009]]);
  panel(parent, graphite, 0.037, [
    [0.036, 0.036], [0.142, 0.036], [0.209, 0.016], [0.236, 0.016],
    [0.236, -0.048], [0.208, -0.048], [0.146, -0.008], [0.04, 0.005],
  ], [[[0.096, 0.023], [0.141, 0.023], [0.219, 0.001], [0.219, -0.033], [0.15, 0.005]]]);
  panel(parent, dark, 0.047, [
    [0.222, 0.032], [0.241, 0.03], [0.254, -0.053], [0.245, -0.076], [0.229, -0.07],
  ]);
  panel(parent, amber, 0.041, [[0.055, 0.023], [0.081, 0.023], [0.088, 0.012], [0.055, 0.012]]);
}
