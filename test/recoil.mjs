import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { WEAPONS } from '../src/config.js';

const game = Object.create(Game.prototype);
for (const w of Object.values(WEAPONS).filter(w => w.auto)) {
  const pattern = Array.from({ length: w.mag }, (_, i) => game.recoilKick(w, i));
  assert.ok(pattern.slice(0, 3).every(([, yaw]) => yaw === 0));
  assert.ok(pattern.some(([, yaw]) => yaw > 0) && pattern.some(([, yaw]) => yaw < 0));
  assert.ok(pattern[6][0] > pattern[0][0] && pattern[13][0] > pattern[0][0]);

  // Recovery must agree even when a frame straddles the end of the firing window.
  function recover(fps) {
    game.view = { recoil: 0.06, recoilYaw: -0.01 };
    const player = { weapon: w.id, lastShotT: 0, bloom: w.bloomMax };
    for (let frame = 1; frame <= fps / 2; frame++) {
      game.time = frame / fps;
      game.recoverRecoil(player, 1 / fps);
    }
    assert.equal(player.bloom, 0);
    assert.ok(game.view.recoil < 0.002);
    return game.view.recoil;
  }
  assert.ok(Math.abs(recover(30) - recover(144)) < 1e-10);
}

for (const side of [-1, 1]) {
  const v = game.view = { pitch: 0, yaw: 0, recoil: 0.04, recoilYaw: side * 0.02 };
  game.applyLook(-side * 0.01, -0.02);
  assert.deepEqual(v, { pitch: 0, yaw: 0, recoil: 0.02, recoilYaw: side * 0.01 });
  game.applyLook(-side * 0.02, -0.04);
  assert.deepEqual(v, { pitch: -0.02, yaw: -side * 0.01, recoil: 0, recoilYaw: 0 });
}
console.log('Recoil patterns, recovery and mouse compensation passed.');
