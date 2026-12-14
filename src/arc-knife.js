import * as THREE from 'three';
import { panel } from './model-panel.js';
import { mergeByMaterial } from './merge.js';

const alloy = new THREE.MeshStandardMaterial({ color: '#596783', metalness: .64, roughness: .33 });
const graphite = new THREE.MeshStandardMaterial({ color: '#17192c', metalness: .22, roughness: .58 });
const gold = new THREE.MeshStandardMaterial({ color: '#ffb84c', metalness: .58, roughness: .29 });
const glow = new THREE.MeshStandardMaterial({ color: '#adffff', emissive: '#32ebff', emissiveIntensity: .85 });
const prism = new THREE.MeshStandardMaterial({
  vertexColors: true, side: THREE.DoubleSide, metalness: .42, roughness: .25,
});

// Cross sections of the crystal, from the dark violet base to its luminous tip.
// Each strip has its own normals so the facets catch the light independently.
function crystal() {
  const sections = [
    [50, -17, 18, '#5233af'], [73, -22, 21, '#733ee8'],
    [106, -20, 17, '#4551cf'], [144, -18, 19, '#2064ce'],
    [178, -14, 23, '#178dde'], [207, -6, 24, '#17c2de'],
    [233, 8, 24, '#58e6fa'], [258, 22, 22, '#ddffff'],
  ];
  const positions = [], colors = [];
  const bands = [[0, 0, 2.8], [.21, 4, .94], [.56, 6, .48], [.84, 4, 1.15], [1, 0, 1.8]];
  function vertex(i, j, side) {
    const [depth, low, high, tint] = sections[i];
    const [t, width, brightness] = bands[j];
    const taper = Math.min(1, (high - low) / 32);
    positions.push(side * width * taper, low + (high - low) * t, -depth);
    const color = j === 0 ? new THREE.Color('#d4f7ff') : new THREE.Color(tint).multiplyScalar(brightness);
    colors.push(color.r, color.g, color.b);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < sections.length - 1; i++) {
      for (let j = 0; j < bands.length - 1; j++) {
        vertex(i, j, side); vertex(i + 1, j, side); vertex(i, j + 1, side);
        if (i < sections.length - 2) {
          vertex(i + 1, j, side); vertex(i + 1, j + 1, side); vertex(i, j + 1, side);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, prism);
}

function buildArc() {
  const root = new THREE.Group();
  root.scale.setScalar(.001);
  root.add(crystal());
  function mesh(geometry, material, x, y, z) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    root.add(part);
    return part;
  }
  function band(material, radius, length, z) {
    const part = mesh(new THREE.CylinderGeometry(radius, radius, length, 12), material, 0, 0, z);
    part.rotation.x = Math.PI / 2;
    part.scale.z = 1.13;
  }

  // Twin lightning inlays and a three-stripe signature.
  for (const side of [-1, 1]) {
    panel(root, glow, .5, [[-85, 2], [-126, 6], [-121, 1], [-158, 6], [-152, 2],
      [-202, 11], [-145, -3], [-149, 2], [-114, -4], [-118, 1]], [], .06).position.x = side * 6;
    for (let i = 0; i < 3; i++) {
      const dash = mesh(new THREE.BoxGeometry(1, 12 - i * 2, 2.5), gold, side * 6, 1, -67 - i * 6);
      dash.rotation.x = -.35;
    }
  }
  panel(root, graphite, 22, [[-61, -18], [-60, 17], [-50, 26], [-37, 22],
    [-30, 12], [-30, -16], [-44, -30], [-53, -29]], [], 1.4);
  panel(root, alloy, 26, [[-56, -14], [-56, 13], [-49, 21], [-42, 18],
    [-35, 9], [-35, -13], [-45, -24], [-50, -24]], [], 1);
  for (const side of [-1, 1]) {
    const socket = mesh(new THREE.CylinderGeometry(11, 11, 3, 12), graphite, side * 14, 0, -46);
    socket.rotation.z = Math.PI / 2;
    const ring = mesh(new THREE.TorusGeometry(8, 1.5, 6, 24), gold, side * 16, 0, -46);
    ring.rotation.y = Math.PI / 2;
    mesh(new THREE.OctahedronGeometry(5), glow, side * 16, 0, -46);
  }
  band(graphite, 15, 110, 17);
  for (let i = 0; i < 9; i++) band(alloy, 15.8, 4, -26 + i * 11);
  for (const z of [-32, 63]) {
    band(gold, 17.5, 5, z);
    band(glow, 16, 2, z + 4);
  }
  band(graphite, 18, 14, 74);
  band(alloy, 16, 4, 82);
  band(graphite, 12, 2, 85);
  band(glow, 6, 2, 87);
  mergeByMaterial(root);
  return root;
}

let template;
export function arcKnife() {
  template ??= buildArc();
  return template.clone();
}
