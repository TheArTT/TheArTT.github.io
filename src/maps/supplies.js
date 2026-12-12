import * as THREE from 'three';

export function supplies(group, { healthSpots, blinkSpots }) {
  const items = [];
  for (const spot of [...healthSpots, ...blinkSpots]) {
    const [x, y, z] = spot;
    const health = healthSpots.includes(spot);
    const mesh = new THREE.Group();
    const color = health ? '#ff364c' : '#27ebff';
    const bright = new THREE.MeshBasicMaterial({ color });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.035, 6, 24), bright);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.06, z);
    group.add(ring, mesh);
    mesh.position.set(x, y + 0.85, z);
    if (health) {
      mesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.62, 0.34), bright));
      const white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      for (const w of [0.12, 0.42]) mesh.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.54 - w, 0.36), white));
    } else {
      mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.45), bright));
      mesh.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.53), new THREE.MeshBasicMaterial({ wireframe: true })));
    }
    items.push({ x, y, z, health, color, mesh, ring, readyAt: 0 });
  }
  return items;
}
