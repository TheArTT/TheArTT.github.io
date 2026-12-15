import { MathUtils } from 'three';
import { WEAPONS, reloadDuration } from './config.js';

// Normalized animation beats shared by the first-person and character rigs.
const profiles = {
  rifle:   { reach: 0.14, low: 0.42, lift: 0.64, finish: 0.79, weight: 1, roll: 0.58 },
  atlas:   { reach: 0.16, low: 0.44, lift: 0.65, finish: 0.81, weight: 1.4, roll: 0.62 },
  wasp:    { reach: 0.12, low: 0.36, lift: 0.62, finish: 0.81, weight: 0.72, roll: 0.48 },
  smg:     { reach: 0.11, low: 0.36, lift: 0.59, finish: 0.76, weight: 0.8, roll: 0.76 },
  sniper:  { reach: 0.24, low: 0.47, lift: 0.66, finish: 0.85, weight: 1.2, roll: 0.53 },
  pistol:  { reach: 0.12, low: 0.34, lift: 0.61, finish: 0.82, weight: 0.65, roll: 0.46 },
  hcannon: { reach: 0.16, low: 0.41, lift: 0.66, finish: 0.83, weight: 1.05, roll: 0.64 },
  bazooka: { reach: 0.16, low: 0.43, lift: 0.65, finish: 0.81, weight: 1.45, roll: 0.7 },
  shotgun: { weight: 1, roll: 0.74 },
};

export function reloadMotion(id, progress, shells = 1) {
  const profile = Object.hasOwn(profiles, id) ? profiles[id] : profiles.rifle;
  const { weight, roll } = profile;
  const t = MathUtils.clamp(progress, 0, 1);
  const pulse = (a, b, c) => MathUtils.smoothstep(t, a, b) - MathUtils.smoothstep(t, b, c);
  let { reach, low, lift, finish } = profile;
  let hold = MathUtils.smoothstep(t, 0, 0.16) - MathUtils.smoothstep(t, 0.82, 1);
  if (id === 'shotgun') {
    const { reloadStart, reload, reloadEnd } = WEAPONS.shotgun;
    const count = MathUtils.clamp(shells || 1, 1, WEAPONS.shotgun.mag);
    const duration = reloadDuration(WEAPONS.shotgun, count);
    const cycle = MathUtils.clamp(Math.floor((t * duration - reloadStart) / reload), 0, count - 1);
    reach = (reloadStart + cycle * reload) / duration;
    low = reach + 0.35 * reload / duration;
    lift = reach + 0.82 * reload / duration;
    finish = 1 - 0.5 * reloadEnd / duration;
    hold = MathUtils.smoothstep(t, 0, reloadStart / duration) - MathUtils.smoothstep(t, 1 - reloadEnd / duration, 1);
  }
  const impact = pulse(lift - 0.035, lift, lift + Math.min(0.055, (lift - reach) * 0.2));
  const settle = pulse(finish, finish + 0.055, 1);
  return {
    hold, weight, roll, reach, low, lift,
    dip: pulse(reach, low, lift),
    sweep: pulse(0, 0.075, 0.19) - pulse(0.7, finish, 1),
    bounce: weight * (impact - 0.45 * settle),
  };
}
