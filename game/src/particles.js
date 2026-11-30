// Sparks: block chips when you mine, a puff when you place, a ring of motes when a crystal is taken
// or gravity turns over. Plain arrays of billboard points, updated on the fixed step.

import { BLOCK } from './blocks.js';
import { makeNoise } from './rng.js';

export function createParticles(seed) {
  const rand = makeNoise(seed + 77);
  const list = [];

  function spawn(x, y, z, r, g, b, opts = {}) {
    const spread = opts.spread ?? 1.6;
    const up = opts.up ?? 2;
    const life = opts.life ?? 0.7;
    list.push({
      x, y, z,
      vx: (rand(x * 0.7 + list.length, y * 0.3) - 0.5) * spread,
      vy: (rand(z * 0.4, x * 0.9 + list.length) - 0.5) * spread + up,
      vz: (rand(y * 0.8 + list.length, z * 0.6) - 0.5) * spread,
      r, g, b,
      life,
      maxLife: life,
      size: opts.size ?? 0.12,
      gravity: opts.gravity ?? 1,
    });
  }

  function burstAt(x, y, z, color, count, opts = {}) {
    for (let i = 0; i < count; i += 1) {
      spawn(
        x + (rand(i * 1.7, x) - 0.5) * 0.7,
        y + (rand(i * 2.3, z) - 0.5) * 0.7,
        z + (rand(i * 3.1, y) - 0.5) * 0.7,
        color[0], color[1], color[2],
        opts,
      );
    }
  }

  function blockChips(x, y, z, id) {
    const def = BLOCK[id];
    if (!def || !def.top) return;
    const hex = def.top;
    const color = [
      Number.parseInt(hex.slice(1, 3), 16) / 255,
      Number.parseInt(hex.slice(3, 5), 16) / 255,
      Number.parseInt(hex.slice(5, 7), 16) / 255,
    ];
    burstAt(x + 0.5, y + 0.5, z + 0.5, color, 16, { spread: 2.4, up: 2.2, life: 0.85, gravity: 1 });
  }

  function flipRing(x, y, z, up) {
    for (let i = 0; i < 34; i += 1) {
      const ang = (i / 34) * Math.PI * 2;
      spawn(
        x + Math.cos(ang) * 0.9,
        y,
        z + Math.sin(ang) * 0.9,
        0.6, 0.82, 1.0,
        { spread: 0.5, up: up * (2.5 + (i % 4) * 0.9), life: 0.9, size: 0.16, gravity: 0.1 },
      );
    }
  }

  function sparkle(x, y, z, color) {
    for (let i = 0; i < 40; i += 1) {
      spawn(x, y, z, color[0], color[1], color[2], {
        spread: 4.5, up: 3.4, life: 1.3, size: 0.18, gravity: 0.25,
      });
    }
  }

  function update(dt, gravityDir) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.vy -= gravityDir * 9 * p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.985;
      p.vz *= 0.985;
    }
  }

  return { list, spawn, burstAt, blockChips, flipRing, sparkle, update };
}
