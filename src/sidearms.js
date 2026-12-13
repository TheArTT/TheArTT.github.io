import * as THREE from 'three';
import { panel } from './model-panel.js';
import { mergeByMaterial } from './merge.js';

const finish = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const ink = finish('#10131a', .72, .12);
const graphite = finish('#303744', .42, .48);
const steel = finish('#919fb1', .32, .68);
const shell = [finish('#496075', .37, .57), finish('#bc8954', .34, .68)];
const flash = ['#48f3eb', '#ffae36'].map(color => new THREE.MeshStandardMaterial({
  color, emissive: color, emissiveIntensity: .48, roughness: .36,
}));
const badges = new Map();

// Painted nameplates. Generate once, so the lettering stays crisp during inspection.
function badge(heavy) {
  if (badges.has(heavy)) return badges.get(heavy);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141921'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = heavy ? '#ffae36' : '#48f3eb';
  ctx.transform(1, 0, -.24, 1, 28, 0);
  for (let i = 0; i < 3; i++) ctx.fillRect(10 + i * 22, 18, 13, 92);
  ctx.fillStyle = '#edf1ee';
  ctx.font = '900 74px sans-serif';
  ctx.fillText(heavy ? 'HAMMER .50' : 'K–12', 92, 83, 390);
  ctx.fillStyle = '#8692a4';
  ctx.fillRect(93, 98, 380, 5);
  if (!heavy) {
    ctx.font = 'bold 26px monospace';
    ctx.fillText('S E R I E S  /  12', 270, 77, 210);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: .47 });
  badges.set(heavy, mat);
  return mat;
}

// Author in small integer units. Keep the two moving groups in the view
// model's coordinate system so recoil and reload offsets are unchanged.
export function sidearm(parent, heavy, distant = false) {
  const body = new THREE.Group();
  const slide = distant ? body : new THREE.Group();
  const mag = distant ? body : new THREE.Group();
  for (const part of new Set([body, slide, mag])) {
    part.scale.setScalar(.001);
    parent.add(part);
  }
  const metal = shell[+heavy], light = flash[+heavy];
  const front = heavy ? -215 : -168, rear = heavy ? 55 : 47;
  const w = heavy ? 26 : 22, top = heavy ? 69 : 57, mid = heavy ? 40 : 35;
  const base = heavy ? -150 : -135;
  function mesh(part, geometry, material, x, y, z) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    part.add(m);
    return m;
  }
  function block(part, mat, x, y, z, width, height, depth, angle = 0) {
    const m = mesh(part, new THREE.BoxGeometry(width, height, depth), mat, x, y, z);
    m.rotation.x = angle;
    return m;
  }
  function disk(part, mat, x, y, z, r, length, side = false) {
    const geo = new THREE.CylinderGeometry(r, r, length, distant ? 8 : 20);
    if (side) geo.rotateZ(Math.PI / 2); else geo.rotateX(Math.PI / 2);
    return mesh(part, geo, mat, x, y, z);
  }
  const profile = (part, mat, width, outline, bevel = 1, holes = []) =>
    panel(part, mat, width, outline, holes, bevel);

  profile(body, graphite, w * 2 - 2, [
    [front + 10, 10], [rear - 4, 10], [rear + 8, 2], [rear + 7, -6],
    [45, -14], [base * -.23 + 39, base + 11], [17, base + 10],
    [0, -57], [-12, -48], [-12, -14], [front + 26, -14], [front + 10, -5],
  ], 2);
  profile(body, ink, 15, [[-85,-10],[-71,-45],[-53,-52],[6,-50],[6,-10]],
    1.3, [[[-74,-15],[-64,-38],[-52,-44],[-3,-43],[-3,-15]]]);
  profile(body, steel, 8, [[-34,-13],[-31,-24],[-23,-33],[-16,-35],[-23,-25],[-24,-13]]);
  profile(slide, metal, w * 2, heavy
    ? [[front,16],[front,48],[-199,62],[-121,62],[-110,top-2],[40,top-2],[rear,52],[rear,19],[38,13],[-185,13]]
    : [[front,19],[front,42],[-154,top-2],[34,top-2],[rear,43],[rear,19],[34,13],[-150,13]], 2);
  block(slide, ink, 0, 12, (front + rear) / 2, 2*w, 3, rear - front - 12);
  block(slide, graphite, 0, top, -32, 2*w - 12, 3, heavy ? 148 : 126);
  if (heavy) block(slide, graphite, 0, 65, -161, 32, 5, 76);
  const nose = heavy ? -230 : -180;
  disk(body, graphite, 0, mid, front + 26, heavy ? 15 : 12, 78);
  disk(body, steel, 0, mid, nose, heavy ? 14 : 11, 5);
  disk(body, ink, 0, mid, nose - 3, heavy ? 10 : 8, 2);
  const plateZ = heavy ? -72 : -65;
  for (const s of [-1, 1]) {
    // Layered flank plates and swept colour bands.
    block(slide, ink, s*w, mid, plateZ, 2, 21, 84);
    block(slide, light, s*w, 20, front / 2, 2, 3, -front - 32);
    block(slide, graphite, s*(w - 5), top - 4, -28, 5, 8, 120);
    block(slide, light, s*(w - 6), top + 1, -28, 2, 2, 88);
    block(body, ink, s*(w - 1), -78, 35, 4, -base - 44, 44, -.22);
    const label = mesh(slide, new THREE.PlaneGeometry(76, 19), badge(heavy), s*(w + 1.1), mid, plateZ);
    label.rotation.y = s * Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const z = -12 + i * 9;
      block(slide, ink, s*w, mid, z, 2.4, heavy ? 36 : 28, 5, .28);
      block(slide, steel, s*(w + 1), mid, z + 2, .8, heavy ? 36 : 28, 1, .28);
    }
    for (let i = 0; i < (heavy ? 5 : 3); i++) {
      block(slide, graphite, s*w, mid, front + 14 + i*11, 2, 23, 6, -.35);
    }
    if (distant) {
      for (let i = 0; i < 5; i++) block(body, graphite, s*(w + 1), -44 - 16*i, 28 + 3.5*i, 2, 6, 36, -.22);
      continue;
    }
    for (const z of [-85, -28, 26]) {
      disk(body, ink, s*w, 1, z, 4.5, 3, true);
      disk(body, steel, s*(w + 1.5), 1, z, 2.6, 1, true);
    }
    for (let i = 0; i < 9; i++) {
      block(body, graphite, s*(w + 1), -38 - 9*i, 26 + 2*i, 2, 4, 38, -.22);
    }
    block(body, metal, s*w, -7, 5, 6, 8, 27, -.12);
    block(body, light, s*(w + 3), -6, 4, 1, 2, 15, -.12);
  }
  // Strong rear silhouettes and inset luminous details visible from the hip.
  block(slide, ink, 0, mid - 1, rear, 2*w - 10, top - 26, 4);
  block(slide, graphite, 0, mid - 1, rear + 2, 2*w - 16, top - 32, 2);
  const aim = heavy ? 80 : 66;
  block(slide, ink, 0, (top + aim) / 2, front + 16, 7, aim - top + 6, 10);
  disk(slide, light, 0, aim, front + 22, 2.3, 2);
  for (const s of [-1, 1]) {
    const x = s*(heavy ? 13 : 11);
    block(slide, ink, x, top + 4, rear - 12, 10, 2*(aim - top), 14);
    block(slide, light, x, aim - 1, rear - 4, 4, 3, 2);
  }
  if (!distant) {
    for (let i = 0; i < 7; i++) {
      block(body, ink, 0, -19 - i*5, 47 + i*1.1, 32, 2, 4, -.22);
    }
    for (const s of [-1, 1]) {
      disk(slide, steel, s*(w - 8), 23, rear + 3, 1.8, 1);
      block(slide, light, s*(w - 5), mid, rear + 2, 1.5, 14, 1);
    }
    if (heavy) {
      disk(slide, ink, 0, mid, rear + 4, 12, 3);
      mesh(slide, new THREE.TorusGeometry(9, 1.5, 6, 28), metal, 0, mid, rear + 6);
      block(slide, light, 0, mid, rear + 6, 4, 10, 2);
    } else {
      for (const s of [-1, 1]) {
        block(slide, light, s*5, mid, rear + 4, 3, 13, 2).rotation.z = -s*.72;
      }
    }
    for (let i = 0; i < 4; i++) {
      block(slide, ink, 0, heavy ? 68 : 58, front + 37 + i*12, 19, 3, 7);
      block(slide, steel, 0, heavy ? 69 : 59, front + 40 + i*12, 17, 2, 1);
    }
    block(slide, ink, 0, top + 2, -48, 21, 2, 46);
    block(slide, steel, 0, top + 3, -48, 17, 1, 39);
    for (let i = 0; i < 5; i++) {
      block(body, ink, 0, -16, front + 30 + 11*i, 2*w - 6, 6, 7);
      disk(mag, ink, 0, -45 - i*16, 25 + i*3.6, 3, 2*w - 8, true);
    }
    block(mag, steel, 0, base / 2, 31, 2*w - 10, -base - 17, 39, -.22);
  }
  block(mag, ink, 0, base, 48, 2*w + 5, 15, 65, -.22);
  block(mag, metal, 0, base - 4, 49, 2*w + 6, 5, 66, -.22);
  return { slide, mag };
}

const remote = new Map();
export function avatarSidearm(heavy) {
  if (!remote.has(heavy)) {
    const root = new THREE.Group();
    sidearm(root, heavy, true);
    mergeByMaterial(root);
    remote.set(heavy, root);
  }
  const model = remote.get(heavy).clone();
  model.position.set(0, -.012, -.2);
  return model;
}
