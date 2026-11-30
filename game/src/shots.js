// The four staged scenes behind screenshots/. Each one builds a real game state and points the
// camera at it; nothing here is a drawing or a composite, so the captures are renders of the game.

import { AIR, RUNE, TIMBER } from './blocks.js';
import { skyAt } from './atmosphere.js';
import { buildMeshes } from './mesh.js';
import { DAY_SECONDS, SKY_ISLE, TOWER } from './tuning.js';

// Point the body at a point in the world, matching player.forward(): yaw is measured from -z, so
// atan2(dx, -dz) and atan2(dy, horizontal) put the crosshair exactly on the target.
function aim(player, target) {
  const dx = target[0] - player.x;
  const dy = target[1] - player.y;
  const dz = target[2] - player.z;
  player.yaw = Math.atan2(dx, -dz);
  player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
}

function setTime(game, phase) {
  game.worldTime = phase * DAY_SECONDS;
  game.sky = skyAt(game.worldTime);
}

export function stageShot(name, game) {
  const player = game.player;
  game.showHand = true;
  game.cursorHit = null;
  game.player.shake = 0;
  game.bannerAt = 0;

  if (name === 'start') {
    // The spawn vista: the low isle rolling out, the tower to the right, the inverted isle hanging
    // overhead, an Ember beacon on the left and the sun low behind the far rim.
    player.x = 36.5;
    player.y = 34.6;
    player.z = 33.0;
    player.flipped = false;
    player.roll = 0;
    player.yaw = 3.16;
    player.pitch = 0.1;
    game.elapsed = 1.2;
    game.mined = 0;
    game.flips = 0;
    game.selected = 0;
    setTime(game, 0.29);
    game.meshes = buildMeshes(game.world);
    return;
  }

  if (name === 'play') {
    // Close-up of building: a fresh cut in the turf, chips in the air, a stub just placed, the held
    // block in view, and the rim of the isle and its skyline behind so the scene has air in it.
    const x = 43;
    const z = 38;
    let top = 40;
    while (top > 20 && game.world.get(x, top, z) === AIR) top -= 1;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        game.world.set(x + dx, top, z + dz, AIR);
        if (dx === 0 && dz === 0) game.world.set(x, top - 2, z, RUNE);
      }
    }
    game.world.set(x + 2, top, z, TIMBER);
    game.world.set(x + 2, top + 1, z, TIMBER);
    game.world.set(x + 2, top + 2, z, RUNE);
    player.x = x + 4.2;
    player.y = top + 3.1;
    player.z = z + 5.4;
    player.flipped = false;
    player.roll = 0;
    aim(player, [x + 0.2, top + 0.2, z + 0.2]);
    game.elapsed = 63;
    game.mined = 14;
    game.flips = 1;
    game.collected = 1;
    game.crystals[0].taken = true;
    game.selected = 3;
    setTime(game, 0.4);
    game.meshes = buildMeshes(game.world);
    game.particles.length = 0;
    game.particleSystem.burstAt(x + 0.5, top + 0.6, z + 0.5, [0.87, 0.72, 0.5], 26, { spread: 1.5, up: 2.6, life: 30, size: 0.13 });
    game.cursorHit = { x: x + 1, y: top, z: z, id: 1, face: [0, 1, 0], distance: 2.4 };
    return;
  }

  if (name === 'flip') {
    // Mid-turn over the low isle's rim: the horizon rolled on its side, the inverted isle overhead and
    // the low isle's edge dropping away, with sparks trailing the body.
    player.x = 30.5;
    player.y = 33.5;
    player.z = 72.0;
    player.flipped = true;
    player.flipT = 0.72;
    player.roll = 2.35;
    player.vy = 9;
    aim(player, [SKY_ISLE.cx, SKY_ISLE.underside - 4, SKY_ISLE.cz + 2]);
    game.elapsed = 71;
    game.mined = 9;
    game.flips = 2;
    game.collected = 1;
    game.crystals[0].taken = true;
    game.selected = 0;
    setTime(game, 0.62);
    game.meshes = buildMeshes(game.world);
    game.flash = 0.3;
    game.particles.length = 0;
    game.particleSystem.burstAt(player.x, player.y - 0.6, player.z, [0.62, 0.82, 1.0], 26, { spread: 3.2, up: -3.2, life: 30, size: 0.15, gravity: 0.05 });
    game.flipSparks = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return { x: player.x + Math.cos(a) * 0.9, y: player.y - 0.5 - (i % 5) * 0.22, z: player.z + Math.sin(a) * 0.9, life: 0.9 };
    });
    return;
  }

  if (name === 'shrine') {
    // Standing on the underside of the inverted isle, the Tide Crystal and its rune ring burning above
    // the head while the low isle hangs below.
    const crystal = game.crystals[1];
    const [cx, cy, cz] = crystal.pos;
    player.x = cx - 3.2;
    player.y = cy + 0.3;
    player.z = cz + 3.3;
    player.flipped = true;
    player.flipT = 1;
    player.roll = Math.PI;
    aim(player, [cx, cy, cz]);
    game.elapsed = 96;
    game.mined = 21;
    game.flips = 3;
    game.collected = 2;
    game.crystals[0].taken = true;
    setTime(game, 0.58);
    game.meshes = buildMeshes(game.world);
    game.particles.length = 0;
    for (let i = 0; i < 10; i += 1) {
      game.particleSystem.spawn(cx, cy, cz, 0.35, 0.9, 1.0, { spread: 1.4, up: 0.6, life: 2.4, size: 0.13, gravity: 0 });
    }
    return;
  }
}
