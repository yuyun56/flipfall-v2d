// Sky slimes: soft glowing drifters that patrol the air between the isles. They never kill, but a
// bump shoves you sideways and rattles the camera, which is enough to ruin a clean jump or a flip.

import { mulberry32 } from './rng.js';

export function createSlimes(seed, crystals) {
  const rand = mulberry32(seed + 404);
  const homes = [
    [26, 20, 55], [58, 22, 30], [52, 46, 48], [24, 44, 34], [66, 36, 52], [38, 26, 22],
  ];
  return homes.map((home, i) => ({
    x: home[0],
    y: home[1],
    z: home[2],
    home,
    phase: rand() * Math.PI * 2,
    size: 0.42 + rand() * 0.22,
    orbit: 3 + rand() * 5,
    speed: 0.25 + rand() * 0.3,
    cooldown: 0,
    tint: crystals[i % crystals.length].color,
  }));
}

export function updateSlimes(slimes, dt, player, audio) {
  const px = player.x;
  const py = player.y;
  const pz = player.z;
  for (const slime of slimes) {
    slime.cooldown = Math.max(0, slime.cooldown - dt);
    const drift = slime.phase + performance.now() / 1000 * slime.speed;
    let tx = slime.home[0] + Math.cos(drift) * slime.orbit;
    let tz = slime.home[2] + Math.sin(drift * 1.3) * slime.orbit;
    let ty = slime.home[1] + Math.sin(drift * 0.7) * 3.5;

    const dx = px - slime.x;
    const dy = py - slime.y;
    const dz = pz - slime.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 15) {
      // lean toward the player, but lazily: a threat you can outrun
      const pull = (15 - dist) / 15 * 0.75;
      tx = slime.x + dx * pull;
      ty = slime.y + dy * pull;
      tz = slime.z + dz * pull;
    }
    const k = Math.min(1, dt * 0.9);
    slime.x += (tx - slime.x) * k;
    slime.y += (ty - slime.y) * k;
    slime.z += (tz - slime.z) * k;

    if (dist < 1.35 + slime.size && slime.cooldown === 0) {
      slime.cooldown = 1.4;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      player.vx -= (dx / len) * 7;
      player.vz -= (dz / len) * 7;
      player.vy += 2.5 * (player.flipped ? -1 : 1);
      player.shake = 0.75;
      if (audio) audio.bump();
    }
  }
}
