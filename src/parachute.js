import * as THREE from 'three';

// Bake light through the fabric so its underside stays legible in shaded areas.
const fabric = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const cords = new THREE.LineBasicMaterial({ color: '#323944' });

// Origin at the harness. Each fabric panel bulges between two suspension lines.
export function createParachute() {
  const chute = new THREE.Group();
  chute.visible = false;
  const panels = 12, segments = 4;
  const radius = 1.65, rim = 1.95;
  const geometry = new THREE.SphereGeometry(1, panels * segments, 10, 0, 2 * Math.PI, 0.09, Math.PI / 2 - 0.09);
  const position = geometry.attributes.position;
  const lines = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const column = i % (panels * segments + 1);
    const seam = column % segments === 0;
    const bulge = Math.sin(Math.PI * (column % segments) / segments) * (1 - y);
    const width = radius + 0.07 * bulge;
    position.setXYZ(i, x * width, rim + 0.94 * y + 0.09 * bulge, z * width);
    if (seam && column < panels * segments && y < 0.001) {
      lines.push(Math.sign(x) * 0.23, 0, 0.08, x * radius, rim, z * radius);
    }
  }
  // Split vertices at the stripe boundaries so colors stay sharp in one draw.
  const cloth = geometry.toNonIndexed();
  const colors = [];
  const orange = new THREE.Color('#ff802d'), cream = new THREE.Color('#fff1ce'), trim = new THREE.Color('#253244');
  const uv = cloth.attributes.uv;
  for (let i = 0; i < uv.count; i += 3) {
    const u = (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3;
    const v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3;
    const color = v < 0.1 || v > 0.9 ? trim : Math.floor(u * panels) % 3 === 1 ? cream : orange;
    for (let j = i; j < i + 3; j++) {
      const alongPanel = uv.getX(j) * panels;
      const across = Math.abs(Math.sin(Math.PI * alongPanel));
      const light = (0.53 + 0.45 * across) * (0.68 + 0.32 * uv.getY(j));
      colors.push(color.r * light, color.g * light, color.b * light);
    }
  }
  cloth.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  chute.add(new THREE.Mesh(cloth, fabric));
  const rigging = new THREE.BufferGeometry();
  rigging.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  chute.add(new THREE.LineSegments(rigging, cords));
  return chute;
}
