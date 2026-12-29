// Central tuning values. Units: metres, seconds, radians.

export const SIM_HZ = 120;
export const SIM_DT = 1 / SIM_HZ;

export const PLAYER = {
  radius: 0.38,          // half-width of player box
  height: 1.8,
  crouchHeight: 1.15,
  eye: 1.62,
  crouchEye: 1.0,
  stepHeight: 0.5,
  mantleHeight: 0.9,
  maxHealth: 100,
  safeFallHeight: 5,
  fallDamagePerMeter: 10,
  regenDelay: 4.0,       // seconds after last damage before regen
  regenRate: 25,         // hp per second
  spawnProtect: 1.5,
  respawnTime: 3.0,
};

export const MOVE = {
  gravity: 19,
  parachuteSpeed: 3.5,  // maximum descent speed while deployed
  groundSpeed: 7.6,
  crouchSpeed: 3.6,
  adsSpeedMul: 0.72,
  groundAccel: 12,
  friction: 5.6,
  stopSpeed: 2.5,
  airWishCap: 1.15,      // quake-style air control cap -> enables air strafing
  airAccel: 70,
  airControlFwd: 6,      // gentle forward air control so W-only still steers
  maxHorizSpeed: 17,
  jumpVel: 6.6,
  bigJumpVel: 122,       // peaks at about 30 m after half a second at 120 Hz
  bigJumpDecel: 244,
  simpleJumpCooldown: 0.35, // grounded time required between jumps
  doubleJumpVel: 6.2,
  doubleJumpBoost: 2.2,  // horizontal push in wish dir on double jump
  slideBoost: 4.2,
  slideMinSpeed: 5.0,
  slideFriction: 0.9,
  slideEndSpeed: 3.2,
  slideCooldown: 0.9,
  slideMaxTime: 1.1,
  jumpPadVel: 15.5,
};

// Direct hits use torso damage as the baseline. Head hits are lethal after protection checks.
export const HIT_MULTIPLIERS = { body: 1, arm: 0.75, hand: 0.65, leg: 0.85, foot: 0.6 };

export const WEAPONS = {
  rifle: {
    id: 'rifle', name: 'VX-9 Rifle', kind: 'primary', auto: true,
    interval: 0.092, damage: 24, falloffStart: 28, falloffEnd: 55, minDamage: 16,
    mag: 30, reload: 1.95, spreadHip: 0.016, spreadAds: 0.005, bloomPerShot: 0.0016, bloomMax: 0.014,
    recoilPitch: 0.0042, recoilYaw: 0.0016, adsFov: 0.72, moveSpread: 0.025, airSpread: 0.05,
    swayPeriod: 12, sprayReset: 0.32,
  },
  sniper: {
    id: 'sniper', name: 'LR-7 Longbolt', kind: 'primary', auto: false, bolt: true, scope: true,
    interval: 0.55, damage: 85,
    mag: 5, reload: 2.4, spreadHip: 0.085, spreadAds: 0.0004, bloomPerShot: 0, bloomMax: 0,
    recoilPitch: 0.03, recoilYaw: 0.004, adsFov: 0.27, moveSpread: 0.022, airSpread: 0.09, speedMul: 0.93,
  },
  bazooka: {
    id: 'bazooka', name: 'Bazooka', kind: 'primary', auto: false, rocket: true,
    interval: 0.9, damage: 160, mag: 1, reload: 2.8, speedMul: 0.92,
    spreadHip: 0, spreadAds: 0, bloomPerShot: 0, bloomMax: 0,
    recoilPitch: 0.055, recoilYaw: 0.006, adsFov: 0.86, moveSpread: 0, airSpread: 0,
  },
  pistol: {
    id: 'pistol', name: 'K-12 Sidearm', kind: 'secondary', auto: false,
    interval: 0.15, damage: 32, falloffStart: 18, falloffEnd: 40, minDamage: 19,
    mag: 12, reload: 1.1, spreadHip: 0.011, spreadAds: 0.007, bloomPerShot: 0.006, bloomMax: 0.025,
    recoilPitch: 0.009, recoilYaw: 0.0022, adsFov: 0.85, moveSpread: 0.012, airSpread: 0.03,
  },
  smg: {
    id: 'smg', name: 'Hornet SMG', kind: 'primary', auto: true,
    interval: 0.066, damage: 19, falloffStart: 14, falloffEnd: 34, minDamage: 10,
    mag: 32, reload: 1.65, spreadHip: 0.02, spreadAds: 0.009, bloomPerShot: 0.0011, bloomMax: 0.015,
    recoilPitch: 0.003, recoilYaw: 0.0016, adsFov: 0.8, moveSpread: 0.007, airSpread: 0.028, speedMul: 1.05,
    swayPeriod: 10, sprayReset: 0.26,
  },
  shotgun: {
    id: 'shotgun', name: 'Breacher-8', kind: 'primary', auto: false, pump: true, shells: true,
    interval: 0.8, damage: 14, pellets: 9, pelletCone: 0.062, falloffStart: 7, falloffEnd: 22, minDamage: 3,
    mag: 6, reload: 0.38, reloadStart: 0.25, reloadEnd: 0.37, spreadHip: 0.012, spreadAds: 0.004, bloomPerShot: 0, bloomMax: 0,
    recoilPitch: 0.042, recoilYaw: 0.006, adsFov: 0.88, moveSpread: 0.004, airSpread: 0.012, speedMul: 0.98,
  },
  hcannon: {
    id: 'hcannon', name: 'Hammer .50', kind: 'secondary', auto: false, heavy: true,
    interval: 0.36, damage: 55, falloffStart: 20, falloffEnd: 45, minDamage: 35,
    mag: 7, reload: 1.7, spreadHip: 0.014, spreadAds: 0.0045, bloomPerShot: 0.024, bloomMax: 0.05,
    recoilPitch: 0.032, recoilYaw: 0.006, adsFov: 0.82, moveSpread: 0.03, airSpread: 0.06, speedMul: 0.97,
  },
  atlas: {
    id: 'atlas', name: 'Atlas LMG', kind: 'primary', auto: true,
    interval: 0.105, damage: 26, falloffStart: 24, falloffEnd: 52, minDamage: 17,
    mag: 60, reload: 3.5, spreadHip: 0.027, spreadAds: 0.0075, bloomPerShot: 0.0015, bloomMax: 0.018,
    recoilPitch: 0.0052, recoilYaw: 0.0019, adsFov: 0.76, moveSpread: 0.039, airSpread: 0.064, speedMul: 0.85,
    swayPeriod: 15, sprayReset: 0.37,
  },
  wasp: {
    id: 'wasp', name: 'Wasp Auto', kind: 'secondary', auto: true,
    interval: 0.088, damage: 16, falloffStart: 10, falloffEnd: 28, minDamage: 9,
    mag: 18, reload: 1.3, spreadHip: 0.025, spreadAds: 0.01, bloomPerShot: 0.0024, bloomMax: 0.028,
    swayPeriod: 9, sprayReset: 0.29,
    recoilPitch: 0.0048, recoilYaw: 0.002, adsFov: 0.88, moveSpread: 0.022, airSpread: 0.043,
  },
  knife: {
    id: 'knife', name: 'Arc Knife', kind: 'melee', melee: true, auto: false, interval: 0.5, mag: 0, reload: 0,
    spreadHip: 0, spreadAds: 0, bloomPerShot: 0, bloomMax: 0, recoilPitch: 0, recoilYaw: 0, adsFov: 1, moveSpread: 0, airSpread: 0,
  },
};

export const PRIMARIES = ['rifle', 'smg', 'shotgun', 'sniper', 'bazooka', 'atlas'];
export const SECONDARIES = ['pistol', 'hcannon', 'wasp'];
export const GUNS = [...PRIMARIES, ...SECONDARIES];
export const DEFAULT_LOADOUT = { primary: 'rifle', secondary: 'pistol' };

export function reloadDuration(weapon, rounds = weapon.mag) {
  return weapon.shells ? weapon.reloadStart + rounds * weapon.reload + weapon.reloadEnd : weapon.reload;
}

export const KNIFE = {
  id: 'knife', name: 'Arc Knife', slot: 4,
  range: 2.3, damage: 200, cooldown: 0.5, hitDelay: 0.07, cone: 0.55, speedMul: 1.08,
};

export const GRENADE = {
  max: 2, rechargeTime: 11, fuse: 1.5, throwSpeed: 19, upBoost: 4, radius: 6.8,
  maxDamage: 175, minFrac: 0.45, selfDamageMul: 0.5, restitution: 0.38, gravity: 19,
};

export const ROCKET = {
  speed: 42, life: 3, radius: 5.2, maxDamage: 110, minFrac: 0.15, selfDamageMul: 0.5,
};

export const BLINK = {
  throwSpeed: 26, gravity: 7, life: 2.6, cooldown: 6,
};

export const MATCH = {
  killLimit: 20,
  roundTime: 240,   // seconds
  intermission: 12,
  warmup: 3,
  scoreKill: 100,
  scoreHeadshotBonus: 25,
  scoreStreakBonus: 10, // per kill while on streak >= 3
};

// Plant & defuse mode: timings, blast and economy.
export const PLANT = {
  warmup: 3, buyTime: 12, post: 5, plantTime: 3.2, defuseTime: 7, kitDefuseTime: 3.5, fuse: 40,
  blastRadius: 17, blastKill: 7, pickup: 1.5, defuseRange: 2.0,
  startMoney: 800, maxMoney: 9000, win: 3000, lossBase: 1900, lossStep: 500, lossMax: 2900,
  kill: 250, knifeKill: 600, plantBonus: 300, defuseBonus: 300, plantTeamBonus: 600,
  armourAbsorb: 0.5,
  prices: { rifle: 2700, smg: 1300, shotgun: 1500, sniper: 4200, bazooka: 4800, hcannon: 700, atlas: 3400, wasp: 500, armour: 650, nade: 300, kit: 400 },
  maxNades: 2,
};

export const STREAKS = {
  3: 'KILLING SPREE',
  5: 'RAMPAGE',
  7: 'UNSTOPPABLE',
  10: 'GODLIKE',
  15: 'LEGENDARY',
};

export const COLORS = ['#ff5a5f', '#3ec1ff', '#ffd23f', '#7bdb6a', '#c77dff', '#ff9f43', '#4ef0d0', '#ff6fb5', '#a0a8ff', '#e8e8e8'];

// Online play. TURN relays let players behind strict NATs connect; add your own here, e.g.
// { urls: 'turn:global.relay.metered.ca:80', username: '…', credential: '…' } (free tiers exist).
export const NET = { turn: [] };
