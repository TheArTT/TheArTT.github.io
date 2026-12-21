// Original blocky "hop-bot" character with a procedural, direction-aware animation rig.
import * as THREE from 'three';
import { buildTerrorist } from './terrorist.js';
import { arcKnife } from './arc-knife.js';
import { GUNS, WEAPONS } from './config.js';
import { reloadMotion } from './reload-motion.js';
import { vx9Body, vx9Inset } from './vx9.js';
import { longboltBody } from './longbolt.js';
import { avatarSidearm } from './sidearms.js';
import { hornetShell } from './hornet.js';
import { mergeByMaterial, bakeVertexColors } from './merge.js';
import { getCharacter } from './characters.js';
import { bindCharacterModel, hasCharacterModel } from './character-models.js';

const VC_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.1 });

let remoteHornet, remoteVx9, remoteLongbolt;
const shared = {};
function mat(color, emissive, extra = {}) {
  const k = color + (emissive || '') + JSON.stringify(extra);
  if (!shared[k]) shared[k] = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.1, emissive: emissive || '#000', emissiveIntensity: emissive ? 1.3 : 0, ...extra });
  return shared[k];
}
function box(parent, w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh);
  return mesh;
}
function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
const lerp = (a, b, k) => a + (b - a) * k;

const POSE_KEYS = ['hipY', 'lean', 'side', 'twist', 'thL', 'thR', 'knL', 'knR', 'thLz', 'thRz'];

// Z offsets for the trigger, support grip and weapon pivot (metres).
const sidearmGrips = [-0.16, -0.19, -0.12];
const swatGrips = {
  rifle: [0.04, -0.11], smg: [-0.03, -0.15], shotgun: [-0.02, -0.14],
  sniper: [0.08, -0.10], atlas: [0, -0.15], bazooka: [-0.15, -0.19, -0.12],
  pistol: sidearmGrips, hcannon: sidearmGrips, wasp: sidearmGrips,
};

// SWAT's gloves are skinned to the forearms. Reach each grip in torso space
// so the fingers stay with the weapon as it pitches, recoils and rolls.
const down = new THREE.Vector3(0, -1, 0);
const palm = new THREE.Vector3(0, -0.325, -0.055);
const forearmLength = palm.length();
const handDirection = palm.clone().normalize();
const target = new THREE.Vector3(), elbow = new THREE.Vector3();
const shoulderRotation = new THREE.Quaternion(), elbowRotation = new THREE.Quaternion();
function reachGrip({ sh, el }, weapon, x, y, z, weight = 1) {
  target.set(x, y, z).applyQuaternion(weapon.quaternion).add(weapon.position).sub(sh.position);
  const upper = -el.position.y;
  const distance = THREE.MathUtils.clamp(target.length(), Math.abs(upper - forearmLength), upper + forearmLength);
  target.normalize();
  // Solve the triangle in the plane from the shoulder to the grip, elbow down and out.
  const along = (upper * upper + distance * distance - forearmLength * forearmLength) / (2 * distance);
  elbow.set(Math.sign(sh.position.x) * 0.6, -1, 0).projectOnPlane(target);
  elbow.setLength(Math.sqrt(Math.max(0, upper * upper - along * along))).addScaledVector(target, along);
  target.multiplyScalar(distance).sub(elbow).normalize();
  shoulderRotation.setFromUnitVectors(down, elbow.normalize());
  sh.quaternion.slerp(shoulderRotation, weight);
  elbowRotation.setFromUnitVectors(handDirection, target).premultiply(shoulderRotation.invert());
  el.quaternion.slerp(elbowRotation, weight);
}

export class Avatar {
  constructor(color, characterId) {
    const character = getCharacter(characterId);
    this.character = character.id;
    this.color = color;
    const suit = mat(character.suit), kit = mat(character.gear), cloth = mat(character.cloth);
    const plate = mat(color), trim = mat(character.accent), dark = mat('#14161b');
    const visor = mat('#0b0c10', color), joint = mat('#4b5262');
    this.root = new THREE.Group();
    this.body = group(this.root);                        // falls over on death
    this.importedModel = hasCharacterModel(character.id);
    this.swat = this.importedModel && character.id === 'scout';
    const standardBody = !this.importedModel && character.id !== 'terrorist';
    this.hips = group(this.body, 0, 0.9, 0);
    if (standardBody) {
      box(this.hips, 0.42, 0.16, 0.26, suit, 0, 0.02, 0);
    }
    // legs: thigh -> knee -> shin -> foot
    this.legs = [];
    for (const sx of [-1, 1]) {
      const th = group(this.hips, sx * 0.13, -0.04, 0);
      if (standardBody) {
        box(th, 0.17, 0.43, 0.2, suit, 0, -0.2, 0);
        box(th, 0.2, 0.15, 0.22, kit, 0, -0.12, -0.005);
        box(th, 0.12, 0.075, 0.035, trim, 0, -0.12, -0.125);
      }
      const kn = group(th, 0, -0.41, 0);
      if (standardBody) {
        box(kn, 0.12, 0.1, 0.12, joint, 0, 0, 0);
        box(kn, 0.15, 0.38, 0.17, suit, 0, -0.2, 0);
        box(kn, 0.19, 0.15, 0.07, kit, 0, -0.1, -0.105);
        box(kn, 0.12, 0.045, 0.035, trim, 0, -0.1, -0.15);
        box(kn, 0.19, 0.09, 0.31, dark, 0, -0.41, -0.055);
        box(kn, 0.2, 0.11, 0.13, cloth, 0, -0.31, 0.015);
      }
      this.legs.push({ th, kn });
    }
    // torso
    this.torso = group(this.hips, 0, 0.08, 0);
    if (standardBody) {
      box(this.torso, 0.5, 0.48, 0.3, suit, 0, 0.26, 0);
      // Modern plate carrier, layered webbing, rifle magazines and radio pack.
      box(this.torso, 0.54, 0.38, 0.34, kit, 0, 0.27, -0.005);
      box(this.torso, 0.42, 0.28, 0.07, plate, 0, 0.31, -0.195);
      box(this.torso, 0.45, 0.045, 0.035, cloth, 0, 0.48, -0.205);
      for (const x of [-0.2, 0.2]) {
        box(this.torso, 0.085, 0.32, 0.045, cloth, x, 0.43, -0.2);
        box(this.torso, 0.09, 0.34, 0.04, cloth, x, 0.43, 0.18);
      }
      for (const x of [-0.165, -0.055, 0.055, 0.165]) {
        box(this.torso, 0.09, 0.115, 0.085, cloth, x, 0.105, -0.22);
        box(this.torso, 0.075, 0.025, 0.02, trim, x, 0.12, -0.269);
      }
      box(this.torso, 0.55, 0.095, 0.34, dark, 0, 0.035, -0.015);
      box(this.torso, 0.16, 0.13, 0.12, kit, 0.28, 0.13, -0.01);
      box(this.torso, 0.1, 0.18, 0.08, cloth, -0.29, 0.2, 0.02);
      box(this.torso, 0.34, 0.38, 0.17, dark, 0, 0.28, 0.22);
      box(this.torso, 0.31, 0.12, 0.19, kit, 0, 0.49, 0.23);
      box(this.torso, 0.1, 0.17, 0.07, trim, 0.1, 0.32, 0.315);
      box(this.torso, 0.025, 0.33, 0.025, dark, -0.12, 0.67, 0.25);
      for (const sx of [-1, 1]) {
        box(this.torso, 0.18, 0.13, 0.33, kit, sx * 0.3, 0.48, 0);
        box(this.torso, 0.12, 0.045, 0.035, trim, sx * 0.3, 0.48, -0.17);
      }
    }
    this.head = group(this.torso, 0, 0.52, 0);
    if (standardBody) {
      box(this.head, 0.12, 0.08, 0.12, joint, 0, 0.03, 0);
      box(this.head, 0.36, 0.32, 0.36, suit, 0, 0.2, 0);
      box(this.head, 0.32, 0.11, 0.04, visor, 0, 0.22, -0.18);
      box(this.head, 0.38, 0.06, 0.38, plate, 0, 0.37, 0);
      box(this.head, 0.04, 0.16, 0.04, plate, 0.13, 0.46, 0.06);
      // Ballistic helmet rails, ear protection, face covering and front mount.
      for (const x of [-0.2, 0.2]) {
        box(this.head, 0.075, 0.12, 0.16, kit, x, 0.17, 0.02);
        box(this.head, 0.035, 0.055, 0.065, trim, x * 1.12, 0.17, 0.02);
      }
      box(this.head, 0.24, 0.075, 0.055, cloth, 0, 0.08, -0.19);
      for (const x of [-0.075, 0, 0.075]) box(this.head, 0.025, 0.018, 0.012, dark, x, 0.085, -0.222);
      box(this.head, 0.095, 0.08, 0.085, kit, 0, 0.37, -0.02);
      box(this.head, 0.07, 0.045, 0.075, trim, 0, 0.385, -0.075);
      for (const x of [-0.17, 0.17]) box(this.head, 0.035, 0.035, 0.19, dark, x, 0.31, 0.015);
    }
    // arms (shoulder -> elbow), posed to hold the weapon
    this.arms = [];
    for (const sx of [-1, 1]) {
      const sh = group(this.torso, sx * 0.31, 0.42, 0);
      if (standardBody) {
        box(sh, 0.13, 0.3, 0.13, suit, 0, -0.14, 0);
      }
      const el = group(sh, 0, -0.29, 0);
      if (standardBody) {
        box(el, 0.12, 0.28, 0.12, suit, 0, -0.13, 0);
        box(el, 0.14, 0.1, 0.14, plate, 0, -0.06, 0);
        box(el, 0.13, 0.12, 0.13, kit, 0, -0.29, 0);
        box(el, 0.14, 0.11, 0.17, dark, 0, -0.39, -0.035);
      }
      this.arms.push({ sh, el });
    }
    if (!this.importedModel && character.id === 'terrorist') {
      buildTerrorist(this, {
        suit, kit, cloth, trim, plate, dark, joint,
        amber: mat('#ff980e'), glint: mat('#fff4ab'),
      });
    }
    // weapon pivot at chest
    this.gunPivot = group(this.torso, 0.05, 0.3, -0.18);
    this.rifle = group(this.gunPivot);
    this.rifle.position.set(0, -0.032, -0.02);
    box(this.rifle, 0.042, 0.109, 0.046, dark, 0, -0.09, 0.06);
    box(this.rifle, 0.032, 0.03, 0.49, dark, 0, 0.079, -0.19);
    box(this.rifle, 0.033, 0.033, 0.2, dark, 0, 0.032, -0.62);
    this.bazooka = group(this.gunPivot);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.78, 8), plate);
    tube.rotation.x = -Math.PI / 2;
    tube.position.z = -0.29;
    tube.castShadow = true;
    this.bazooka.add(tube);
    box(this.bazooka, 0.22, 0.22, 0.1, dark, 0, 0, -0.65);
    box(this.bazooka, 0.24, 0.023, 0.1, mat('#ff9d35'), 0, 0.103, -0.65);
    box(this.bazooka, 0.065, 0.17, 0.1, dark, 0, -0.11, -0.15);
    this.pistol = group(this.gunPivot);
    this.sniper = group(this.gunPivot, 0, -0.03, -0.02);
    box(this.sniper, 0.05, 0.09, 0.09, dark, 0, -0.065, -0.07);
    box(this.sniper, 0.052, 0.012, 0.092, plate, 0, -0.11, -0.07);
    box(this.sniper, 0.044, 0.11, 0.05, dark, 0, -0.08, 0.1);
    this.smg = group(this.gunPivot);
    this.smg.position.set(0, -0.032, -0.05);
    box(this.smg, 0.04, 0.16, 0.05, dark, 0, -0.10, -0.13);
    box(this.smg, 0.04, 0.11, 0.05, dark, 0, -0.065, 0.02, -0.2);
    box(this.smg, 0.036, 0.036, 0.12, dark, 0, 0.034, -0.44);
    box(this.smg, 0.05, 0.014, 0.16, dark, 0, 0.076, -0.11);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.006, 5, 16), dark);
    rim.position.set(0, 0.105, -0.06);
    this.smg.add(rim);
    this.shotgun = group(this.gunPivot);
    box(this.shotgun, 0.07, 0.1, 0.36, dark, 0, 0, -0.1);
    box(this.shotgun, 0.035, 0.035, 0.5, dark, 0, 0.025, -0.48);
    box(this.shotgun, 0.06, 0.05, 0.18, plate, 0, -0.035, -0.42);
    box(this.shotgun, 0.05, 0.14, 0.07, dark, 0, -0.1, -0.02);
    this.hcannon = group(this.gunPivot);
    this.atlas = group(this.gunPivot);
    const ochre = mat('#b48f4b');
    box(this.atlas, 0.1, 0.1, 0.37, ochre, 0, 0.035, -0.28);
    box(this.atlas, 0.11, 0.15, 0.14, dark, 0, -0.08, -0.17);
    box(this.atlas, 0.042, 0.04, 0.29, dark, 0, 0.03, -0.56);
    box(this.atlas, 0.065, 0.067, 0.18, plate, 0, 0.015, 0.05);
    this.wasp = group(this.gunPivot);
    const teal = mat('#35aeab');
    box(this.wasp, 0.071, 0.064, 0.25, teal, 0, 0.029, -0.24);
    box(this.wasp, 0.046, 0.158, 0.061, dark, 0, -0.048, -0.15);
    this.knife = group(this.swat ? this.arms[1].el : this.gunPivot);
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.02, -0.56); this.gunPivot.add(this.muzzle);


    // collapse ~45 boxes into one mesh per animated part (big draw-call saving)
    bakeVertexColors(this.root, VC_MAT, o => o.material.emissiveIntensity > 0 || o.material.metalness > 0.5);
    mergeByMaterial(this.root);
    this.knife.add(arcKnife());
    if (this.swat) {
      this.knife.position.copy(palm);
      this.knife.rotation.x = -0.85;
      this.knife.visible = false; // The portrait hides only the gun pivot.
    } else {
      this.knife.position.set(.12, -.05, -.19);
      this.knife.rotation.x = .08;
    }
    this.pistol.add(avatarSidearm(false));
    this.hcannon.add(avatarSidearm(true));
    if (!remoteVx9) {
      const colors = { metal: joint, poly: mat('#282e37'), dark, rubber: mat('#111419'), grey: mat('#7d8696'), accent: new THREE.MeshStandardMaterial() };
      remoteVx9 = new THREE.Group();
      vx9Body(remoteVx9, colors);
      vx9Inset(remoteVx9, colors);
      remoteLongbolt = new THREE.Group();
      longboltBody(remoteLongbolt, colors);
      for (const model of [remoteVx9, remoteLongbolt]) {
        mergeByMaterial(model);
        model.children.find(mesh => mesh.material === colors.accent).name = 'accent';
      }
    }
    this.rifleShell = remoteVx9.clone();
    this.rifleShell.getObjectByName('accent').material = plate;
    this.rifle.add(this.rifleShell);
    this.longboltShell = remoteLongbolt.clone();
    this.longboltShell.getObjectByName('accent').material = plate;
    this.sniper.add(this.longboltShell);
    if (!remoteHornet) {
      remoteHornet = new THREE.Group();
      hornetShell(remoteHornet, mat('#262e3b'), dark, mat('#ffae19'));
      mergeByMaterial(remoteHornet);
    }
    this.shell = remoteHornet.clone();
    this.smg.add(this.shell);
    const shadowParts = new Set([this.hips, this.torso, this.head, ...this.legs.flatMap(l => [l.th, l.kn])]);
    this.root.traverse(o => { if (o.isMesh) o.castShadow = shadowParts.has(o.parent) && o.material === VC_MAT; });

    if (this.importedModel) this.skeleton = bindCharacterModel(this);
    this.breath = 0;
    this.draw = 0;
    this.ads = 0;
    this.reloadPose = 0;
    this.phase = 0;
    this.pose = Object.fromEntries(POSE_KEYS.map(k => [k, 0]));
    this.pose.hipY = 0.9;
    this.kick = 0; this.meleeT = 0;
    this.dead = false; this.deathT = 0; this.weapon = 'rifle';
  }

  shoot() { this.kick = 1; }
  melee() { this.meleeT = 0.32; }

  // st: {pos, yaw, pitch, vel, crouched, airborne, sliding, alive, weapon}
  update(dt, st) {
    // ---- death / respawn
    if (!st.alive) {
      if (!this.dead) { this.dead = true; this.deathT = 0; this.fallDir = Math.random() < 0.5 ? 1 : -1; }
      this.deathT += dt;
      const k = Math.min(1, this.deathT / 0.45);
      const e = k * k;
      this.body.rotation.x = this.fallDir * e * 1.45;
      this.body.position.y = -e * 0.15;
      this.root.visible = this.deathT < 1.6;
      return;
    }
    if (this.dead) { this.dead = false; this.draw = this.ads = this.reloadPose = this.kick = this.meleeT = 0; this.body.rotation.set(0, 0, 0); this.body.position.y = 0; }
    this.root.visible = true;
    this.root.position.set(st.pos[0], st.pos[1], st.pos[2]);
    this.root.rotation.y = st.yaw;

    // ---- locomotion values in the character's frame
    const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
    const fwd = st.vel[0] * -sy + st.vel[2] * -cy;
    const side = st.vel[0] * cy + st.vel[2] * -sy;
    const speed = Math.hypot(st.vel[0], st.vel[2]);
    const amp = Math.min(1, speed / 6.5);
    const stride = st.crouched ? 0.9 : 1.5;
    if (!st.airborne && !st.sliding) this.phase += (speed * dt / stride) * Math.PI;
    const ph = this.phase;
    const fr = speed > 0.3 ? fwd / speed : 1, sr = speed > 0.3 ? side / speed : 0;
    const dirSign = fr >= -0.2 ? 1 : -1;

    // ---- target pose
    const T = {};
    const swing = Math.sin(ph) * 0.75 * amp;
    if (st.sliding) {
      Object.assign(T, { hipY: 0.46, lean: 0.38, side: 0, twist: 0.15, thL: 1.35, knL: -0.2, thR: 0.35, knR: -1.75, thLz: 0, thRz: 0 });
    } else if (st.airborne) {
      Object.assign(T, { hipY: 0.92, lean: -0.08, side: -sr * 0.1, twist: 0, thL: 0.95, knL: -1.3, thR: -0.25, knR: -0.5, thLz: 0, thRz: 0 });
    } else if (st.crouched) {
      Object.assign(T, {
        hipY: 0.42 - Math.abs(Math.cos(ph)) * 0.02 * amp, lean: -0.28, side: -sr * 0.08, twist: Math.sin(ph) * 0.06 * amp,
        thL: 1.35 + swing * 0.5 * fr, thR: 1.35 - swing * 0.5 * fr, knL: -2.1 + Math.max(0, Math.sin(ph)) * 0.4 * amp, knR: -2.1 + Math.max(0, -Math.sin(ph)) * 0.4 * amp,
        thLz: swing * 0.25 * sr, thRz: -swing * 0.25 * sr,
      });
    } else {
      const bob = Math.abs(Math.cos(ph)) * 0.06 * amp;
      Object.assign(T, {
        hipY: 0.9 - bob + 0.02, lean: -fwd * 0.022, side: -side * 0.02, twist: Math.sin(ph) * 0.14 * amp * dirSign,
        thL: swing * fr, thR: -swing * fr,
        knL: -(0.1 + Math.max(0, Math.sin(ph + 1.2)) * 1.1) * amp, knR: -(0.1 + Math.max(0, Math.sin(ph + 1.2 + Math.PI)) * 1.1) * amp,
        thLz: swing * 0.45 * sr - 0.02, thRz: -swing * 0.45 * sr + 0.02,
      });
    }
    const k = this.importedModel && st.crouched ? 1 - Math.exp(-12 * dt) : Math.min(1, dt * 14);
    for (const key of POSE_KEYS) this.pose[key] = lerp(this.pose[key], T[key], k);
    const P = this.pose;

    this.hips.position.y = P.hipY;
    if (this.importedModel) {
      this.breath += dt * 2.4;
      this.torso.position.y = 0.08 + Math.sin(this.breath) * 0.006 * (1 - amp);
    }
    this.hips.rotation.set(0, P.twist * 0.5, 0);
    const [L, R] = this.legs;
    L.th.rotation.set(P.thL, 0, P.thLz); L.kn.rotation.x = P.knL;
    R.th.rotation.set(P.thR, 0, P.thRz); R.kn.rotation.x = P.knR;
    this.torso.rotation.set(P.lean, -P.twist, P.side);
    this.head.rotation.x = Math.max(-0.6, Math.min(0.6, st.pitch * 0.5));

    // ---- weapon + arms follow aim pitch
    if (st.weapon !== this.weapon) {
      this.weapon = st.weapon;
      if (st.weapon === 'hcannon') this.muzzle.position.set(0, .028, -.435);
      else if (st.weapon === 'pistol' || st.weapon === 'wasp') this.muzzle.position.set(0, .023, -.385);
      else if (st.weapon === 'atlas') this.muzzle.position.set(0, .03, -.71);
      else this.muzzle.position.set(0, .02, -.56);
      this.draw = 1;
      this.reloadPose = 0;
      if (this.kick === 1) this.draw = 0;
    }
    for (const w of GUNS) this[w].visible = st.weapon === w && !(this.meleeT > 0);
    this.knife.visible = st.weapon === 'knife' || this.meleeT > 0;
    this.kick *= Math.exp(-16 * dt);
    const aim = st.pitch - P.lean; // keep the gun on the aim line, compensating torso lean
    this.gunPivot.rotation.set(aim, 0, 0);
    this.gunPivot.position.z = -0.18 + this.kick * 0.06;
    const [AL, AR] = this.arms;
    let meleeSwing = 0;
    if (this.meleeT > 0) { this.meleeT -= dt; meleeSwing = Math.sin((1 - this.meleeT / 0.32) * Math.PI); }
    const armUp = 1.2 + aim;
    if (st.weapon === 'knife' || this.meleeT > 0) {
      this.gunPivot.position.y = 0.3;
      this.reloadPose = this.ads = 0;
      AR.sh.rotation.set(0.5 + meleeSwing * 1.4 + Math.sin(ph) * -0.3 * amp, 0, -0.1 - meleeSwing * 0.5);
      AR.el.rotation.set(0.6 - meleeSwing * 0.4, 0, 0);
      AL.sh.rotation.set(Math.sin(ph) * 0.5 * amp, 0, 0.12); AL.el.rotation.set(0.3, 0, 0);
    } else if (this.importedModel) {
      this.ads = lerp(this.ads, st.ads || 0, k);
      this.draw *= Math.exp(-10 * dt);
      const crouch = THREE.MathUtils.smoothstep(0.92 - P.hipY, 0, 0.5);
      const strideBob = st.airborne || st.sliding ? 0 : Math.sin(ph * 2) * amp * (1 - this.ads);
      const tuck = this.draw * 0.52;
      const lift = this.ads * 0.10 + crouch * 0.035 + strideBob * 0.012;
      const recoil = this.kick * (WEAPONS[st.weapon]?.kind === 'secondary' ? 0.24 : 0.13);
      const roll = this.draw * 0.24 - crouch * 0.06;
      this.gunPivot.rotation.set(aim + recoil - tuck, 0, roll);
      this.gunPivot.position.y = 0.3 + lift - tuck * 0.1;
      this.torso.rotation.x += this.kick * 0.045;
      this.head.rotation.x += crouch * 0.18 - this.ads * 0.09;

      const reach = aim + lift * 1.65 + recoil * 0.6 - tuck;
      AR.sh.rotation.set(0.82 + reach, 0.48 + roll * 0.25, -0.10);
      AR.el.rotation.set(0.83 + recoil, 0.36, 0);
      AL.sh.rotation.set(1.02 + reach, -0.56, 0.15);
      AL.el.rotation.set(0.40 + recoil, -0.34, 0);
    } else {
      AR.sh.rotation.set(armUp, 0, -0.18);
      AR.el.rotation.set(0.45, 0, 0);
      AL.sh.rotation.set(armUp + 0.1, 0, 0.42);
      AL.el.rotation.set(0.75, 0, 0);
    }
    if (st.reload > 0 && !this.knife.visible) {
      const motion = reloadMotion(st.weapon, st.reload, st.shells);
      this.reloadPose = lerp(this.reloadPose, motion.hold, k);
      const turn = this.reloadPose * motion.roll;
      const dip = motion.dip * motion.weight;
      const tuck = this.reloadPose * 0.26 - motion.bounce * 0.075;
      this.gunPivot.rotation.x -= tuck;
      this.gunPivot.rotation.y -= turn * 0.42;
      this.gunPivot.rotation.z += turn + motion.sweep * 0.12;
      this.gunPivot.position.z += this.reloadPose * 0.075;
      this.gunPivot.position.y += motion.bounce * 0.014;
      this.torso.rotation.y += turn * 0.15;
      this.head.rotation.x -= this.reloadPose * 0.25;
      this.head.rotation.z = turn * 0.12;
      AR.sh.rotation.x -= tuck;
      AR.sh.rotation.y += turn * 0.23;
      AR.el.rotation.x += motion.bounce * 0.1;
      AL.sh.rotation.x -= tuck + dip * 0.92;
      AL.sh.rotation.z += dip * 0.21;
      AL.el.rotation.x += dip * 0.67;
      AL.el.rotation.y -= turn * 0.42;
    } else {
      this.reloadPose = 0;
      this.head.rotation.z = 0;
    }
    if (this.swat && !this.knife.visible && Object.hasOwn(swatGrips, st.weapon)) {
      const [trigger, support, offset = -0.18] = swatGrips[st.weapon];
      this.gunPivot.position.z += offset;
      reachGrip(AR, this.gunPivot, 0.018, -0.09, trigger);
      // Let the support hand leave the gun for the existing reload motion.
      reachGrip(AL, this.gunPivot, -0.04, -0.065, support, 1 - this.reloadPose);
    }
  }

  muzzleWorld(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return this.muzzle.getWorldPosition(out);
  }

  dispose(scene) {
    scene.remove(this.root);
    this.skeleton?.dispose();
    this.knife.clear();
    this.pistol.clear(); this.hcannon.clear();
    this.sniper.remove(this.longboltShell);
    this.rifle.remove(this.rifleShell);
    this.smg.remove(this.shell); // Shared geometry belongs to the cached model.
    this.root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); });
  }
}
