export const POINTS_PER_KILL = 100;
export const KILL_POINTS = { knife: 250, headshot: 200, explosive: 150 };

export function pointsForKill(weapon, headshot) {
  if (weapon === 'knife') return KILL_POINTS.knife;
  if (headshot) return KILL_POINTS.headshot;
  if (weapon === 'grenade' || weapon === 'bazooka' || weapon === 'charge') return KILL_POINTS.explosive;
  return POINTS_PER_KILL;
}

export const BIG_JUMP = {
  id: 'bigJump',
  name: 'Big Jump',
  cost: 500,
  description: 'Boosts your next ground jump up to 30 metres. Use your parachute to survive a full drop.',
};
export const EXTRA_HP = {
  id: 'extraHp',
  name: 'Extra HP',
  cost: 750,
  health: 250,
  description: 'Raises current health to 250 HP. Lost bonus HP cannot be healed. Normal healing tops out at 100 HP.',
};
export const EXTRA_BLINK = {
  id: 'extraBlink',
  name: 'Extra Blink',
  cost: 200,
  cap: 10,
  description: 'Store a charge to throw another Blink disc during cooldown.',
};
export const EXTRA_FRAG = {
  id: 'extraFrag',
  name: 'Extra Frag',
  cost: 250,
  cap: 10,
  description: 'Store a frag grenade and throw it when your regular grenades run out.',
};
export const EXTRA_SPEED = {
  id: 'extraSpeed',
  name: 'Extra Speed',
  cost: 565,
  multiplier: 1.6,
  duration: 12,
  description: 'Move 1.6× as fast for 12 seconds. Activates on purchase.',
};
export const DEADPOOL = {
  id: 'deadpool',
  name: 'Deadpool',
  cost: 650,
  duration: 12,
  healRate: 12,
  description: 'Regenerates 12 HP per second for 12 seconds, up to 100 HP. Activates on purchase.',
};
export const POINT_ITEMS = [BIG_JUMP, EXTRA_HP, EXTRA_BLINK, EXTRA_FRAG, EXTRA_SPEED, DEADPOOL];
