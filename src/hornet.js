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
