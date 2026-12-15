import { PLAYER, HIT_MULTIPLIERS } from './config.js';
import { rayBox } from './physics.js';

// Shared across skins and peers. Local -Z is forward, with the hands in front of the chest.
function hitboxes(crouched) {
  // Both character rigs lean forward when crouching and extend above the movement hull.
  const top = crouched ? PLAYER.crouchHeight + 0.18 : PLAYER.height + 0.08;
  const neck = top - 0.39, headZ = crouched ? -0.13 : 0;
  const hip = crouched ? 0.39 : 0.85;
  const boxes = [
    ['head', [-0.19, neck, headZ - 0.2], [0.19, top, headZ + 0.2]],
    ['body', [-0.26, hip, -0.23], [0.26, neck, 0.23]],
    ['leg', [-0.27, 0.15, crouched ? -0.4 : -0.17], [0.27, hip, 0.17]],
    ['foot', [-0.27, 0, crouched ? -0.5 : -0.24], [0.27, 0.15, 0.14]],
  ];
  for (const side of [-1, 1]) {
    const arm = side * 0.32, hand = side * 0.17;
    boxes.push(
      ['arm', [arm - 0.08, neck - 0.39, headZ - 0.32], [arm + 0.08, neck, headZ + 0.14]],
      ['hand', [hand - 0.09, neck - 0.36, headZ - 0.58], [hand + 0.09, neck - 0.14, headZ - 0.32]],
    );
  }
  return boxes;
}

const standing = hitboxes(false), crouching = hitboxes(true);

export function tracePlayer(origin, dir, pos, yaw, crouched) {
  // Rotate the ray once into the target's frame so every zone uses the same slab test.
  const x = origin[0] - pos[0], y = origin[1] - pos[1], z = origin[2] - pos[2];
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const ox = c * x - s * z, oz = s * x + c * z;
  const dx = c * dir[0] - s * dir[2], dz = s * dir[0] + c * dir[2];
  let best = null;
  for (const [part, min, max] of crouched ? crouching : standing) {
    const hit = rayBox(ox, y, oz, dx, dir[1], dz, min, max);
    if (hit && (!best || hit.t < best.t)) best = { t: hit.t, part };
  }
  return best;
}

// Keep fractional pellet damage until the entire shot has been resolved.
export function hitDamage(weapon, part, distance, cover = 1) {
  if (part === 'head') return PLAYER.maxHealth;
  let damage = weapon.damage;
  if (weapon.falloffStart != null && distance > weapon.falloffStart) {
    const fraction = Math.min(1, (distance - weapon.falloffStart) / (weapon.falloffEnd - weapon.falloffStart));
    damage += (weapon.minDamage - damage) * fraction;
  }
  return damage * HIT_MULTIPLIERS[part] * cover;
}
