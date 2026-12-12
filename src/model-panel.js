import * as THREE from 'three';

// Sculpt the side profile in local depth/height coordinates, including
// negative space. The same outlines work at both levels of detail.
export function panel(parent, material, width, outline, cutouts = [], bevel = 0.002) {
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
