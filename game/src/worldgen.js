// Building the isles from a seed: a low island of turf over loam over basalt, a second island
// hanging upside down above it, a tower climbed by a spiral stair, a pond, a chasm with a plank
// crossing, shrines for the three crystals, distant islets for depth, and the rune gate that opens
// when the sortie is done. Also returns where everything is, so no other module has to guess.

import {
  AIR, BASALT, CHALK, DUSK_LOAM, DUSK_TURF, LOAM, RUNE, SHALE, SPRING, TIMBER, TURF, WATER,
} from './blocks.js';
import { makeNoise, mulberry32 } from './rng.js';
import { CHASM, CRYSTALS, LOW_ISLE, PHYS, POND, PORTAL, SKY_ISLE, SPAWN, TOWER, WORLD } from './tuning.js';
import { VoxelWorld } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function buildWorld(seed) {
  const world = new VoxelWorld();
  const noise = makeNoise(seed);
  const ridge = makeNoise(seed + 1);
  const detail = makeNoise(seed + 2);
  const rand = mulberry32(seed + 9);
  const crumble = [];
  const columnTop = new Map();
  const topOf = (x, z) => columnTop.get(`${x},${z}`);

  // ---- The low island --------------------------------------------------------------------------
  const lowR = LOW_ISLE.radius;
  for (let x = 0; x < WORLD.x; x += 1) {
    for (let z = 0; z < WORLD.z; z += 1) {
      const dx = x - LOW_ISLE.cx;
      const dz = z - LOW_ISLE.cz;
      const d = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const edge = lowR + (noise(Math.cos(angle) * 2.2 + 8, Math.sin(angle) * 2.2 + 8) - 0.5) * 6;
      if (d > edge) continue;
      const t = d / edge;
      let top = LOW_ISLE.surface + Math.round((noise(x * 0.14, z * 0.14) - 0.5) * 5);
      if (t > 0.7) top -= Math.round((t - 0.7) * 30);
      top = clamp(top, LOW_ISLE.surface - 9, LOW_ISLE.surface + 4);
      const depth = 5 + Math.round(detail(x * 0.3, z * 0.3) * 5) + (t > 0.82 ? 1 : 0);
      for (let y = top; y > top - depth; y -= 1) {
        if (y === top) world.set(x, y, z, t > 0.88 ? SHALE : TURF);
        else if (y > top - 3) world.set(x, y, z, LOAM);
        else world.set(x, y, z, BASALT);
      }
      if (t > 0.88) crumble.push({ x, y: top, z });
      columnTop.set(`${x},${z}`, top);
    }
  }

  // ---- A pond sunk into the turf, ringed by chalk ------------------------------------------------
  for (let x = POND.cx - 8; x <= POND.cx + 8; x += 1) {
    for (let z = POND.cz - 8; z <= POND.cz + 8; z += 1) {
      const top = topOf(x, z);
      if (top === undefined) continue;
      const d = Math.hypot(x - POND.cx, z - POND.cz);
      const rim = POND.radius + noise(x * 0.5, z * 0.5) * 1.5;
      if (d > rim) continue;
      const depth = d < rim - 1.4 ? 3 : 1;
      for (let y = top; y > top - depth; y -= 1) world.set(x, y, z, AIR);
      const wet = d < rim - 1.4;
      for (let y = top - depth; y > top - depth - 4; y -= 1) world.set(x, y, z, wet ? WATER : AIR);
      if (!wet) world.set(x, top - depth, z, CHALK);
      columnTop.set(`${x},${z}`, wet ? top - depth : top - depth + 1);
    }
  }

  // ---- The chasm, cut across the path to the tower ----------------------------------------------
  for (let x = CHASM.x0; x <= CHASM.x1; x += 1) {
    for (let z = CHASM.z0; z <= CHASM.z1; z += 1) {
      const top = topOf(x, z);
      if (top === undefined) continue;
      for (let y = top; y >= CHASM.floor; y -= 1) world.set(x, y, z, AIR);
      columnTop.set(`${x},${z}`, undefined);
    }
  }
  // A plank crossing at walking height, and springstones on both banks as a shortcut over it.
  for (let z = CHASM.z0; z <= CHASM.z1; z += 1) {
    for (let x = CHASM.x0; x <= CHASM.x1; x += 1) world.set(x, 29, z, TIMBER);
  }
  for (const [x, z] of [[CHASM.x0 - 2, 43], [CHASM.x1 + 2, 43]]) {
    const top = topOf(x, z);
    if (top !== undefined) world.set(x, top, z, SPRING);
  }

  // ---- The sky-bridge tower and its spiral stair ------------------------------------------------
  const towerTop = TOWER.top;
  const towerBase = topOf(TOWER.cx, TOWER.cz) ?? LOW_ISLE.surface;
  for (let x = TOWER.cx - 3; x <= TOWER.cx + 3; x += 1) {
    for (let z = TOWER.cz - 3; z <= TOWER.cz + 3; z += 1) {
      if (Math.hypot(x - TOWER.cx, z - TOWER.cz) > TOWER.radius + 0.4) continue;
      for (let y = towerBase; y < towerTop; y += 1) {
        world.set(x, y, z, y % 8 === 0 ? CHALK : BASALT);
      }
    }
  }
  for (let i = 0; i < 30; i += 1) {
    const y = towerBase + 3 + i;
    if (y >= towerTop) break;
    const ang = i * 0.62;
    const r = TOWER.radius + 0.7;
    world.set(Math.round(TOWER.cx + Math.cos(ang) * r), y, Math.round(TOWER.cz + Math.sin(ang) * r), i % 2 ? TIMBER : CHALK);
    // a second block half a step behind, so the stair reads as a walkable ramp
    const ang2 = ang - 0.31;
    world.set(Math.round(TOWER.cx + Math.cos(ang2) * r), y, Math.round(TOWER.cz + Math.sin(ang2) * r), TIMBER);
  }
  // The crowning platform, ringed with runestones, carries the Dusk Crystal.
  for (let x = TOWER.cx - 3; x <= TOWER.cx + 3; x += 1) {
    for (let z = TOWER.cz - 3; z <= TOWER.cz + 3; z += 1) {
      const d = Math.hypot(x - TOWER.cx, z - TOWER.cz);
      if (d > 3.4) continue;
      world.set(x, towerTop, z, CHALK);
      if (d > 2.4) world.set(x, towerTop + 1, z, RUNE);
    }
  }

  // ---- The inverted island: a slab hanging overhead, walkable on its underside -------------------
  for (let x = 0; x < WORLD.x; x += 1) {
    for (let z = 0; z < WORLD.z; z += 1) {
      const dx = x - SKY_ISLE.cx;
      const dz = z - SKY_ISLE.cz;
      const d = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const edge = SKY_ISLE.radius + (ridge(Math.cos(angle) * 2 + 4, Math.sin(angle) * 2 + 4) - 0.5) * 4.5;
      if (d > edge) continue;
      const t = d / edge;
      let under = SKY_ISLE.underside - Math.round((ridge(x * 0.13, z * 0.13) - 0.5) * 6);
      if (t > 0.72) under += Math.round((t - 0.72) * 30);
      const depth = 4 + Math.round(detail(x * 0.25 + 11, z * 0.25 + 7) * 4);
      for (let y = under; y < under + depth; y += 1) {
        if (y === under) world.set(x, y, z, t > 0.9 ? SHALE : DUSK_TURF);
        else if (y < under + 3) world.set(x, y, z, DUSK_LOAM);
        else world.set(x, y, z, BASALT);
      }
      if (t > 0.9) crumble.push({ x, y: under, z });
    }
  }
  // Stalactites and glow-lichen, so the ceiling reads as a place rather than a plate.
  for (let i = 0; i < 46; i += 1) {
    const ang = rand() * Math.PI * 2;
    const r = 3 + rand() * (SKY_ISLE.radius - 4);
    const x = Math.round(SKY_ISLE.cx + Math.cos(ang) * r);
    const z = Math.round(SKY_ISLE.cz + Math.sin(ang) * r);
    let under = SKY_ISLE.underside;
    for (let y = SKY_ISLE.underside + 5; y > SKY_ISLE.underside - 10; y -= 1) {
      if (world.get(x, y, z) !== AIR) under = y;
    }
    if (rand() > 0.6) {
      const depth = 2 + Math.floor(rand() * 3);
      for (let k = 1; k <= depth; k += 1) world.set(x, under - k, z, k === depth ? SPRING : DUSK_TURF);
    } else {
      world.set(x, under, z, SPRING);
    }
  }
  // A gap in the ceiling so the sun can pour through.
  for (let x = SKY_ISLE.cx - 3; x <= SKY_ISLE.cx + 3; x += 1) {
    for (let z = SKY_ISLE.cz + 7; z <= SKY_ISLE.cz + 11; z += 1) {
      for (let y = SKY_ISLE.underside - 3; y < SKY_ISLE.underside + 12; y += 1) world.set(x, y, z, AIR);
    }
  }

  // ---- Shrines: rings cut into the ground around the crystals -----------------------------------
  const emberX = 28;
  const emberZ = 46;
  const emberTop = topOf(emberX, emberZ) ?? LOW_ISLE.surface;
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      const d = Math.hypot(dx, dz);
      const px = emberX + dx;
      const pz = emberZ + dz;
      const top = topOf(px, pz);
      if (top === undefined) continue;
      if (d > 1.6 && d <= 2.4) world.set(px, top, pz, CHALK);
      else if (d > 0.7 && d <= 1.6) world.set(px, top, pz, RUNE);
      else if (d <= 0.7) world.set(px, top, pz, CHALK);
    }
  }

  const tideX = SKY_ISLE.cx - 5;
  const tideZ = SKY_ISLE.cz - 3;
  // (the sky isle shrine hangs in the middle of the inverted underside)
  let tideUnder = SKY_ISLE.underside;
  for (let y = SKY_ISLE.underside + 5; y > SKY_ISLE.underside - 8; y -= 1) {
    if (world.get(tideX, y, tideZ) !== AIR) tideUnder = y;
  }
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      const d = Math.hypot(dx, dz);
      const px = tideX + dx;
      const pz = tideZ + dz;
      let under = tideUnder;
      for (let y = SKY_ISLE.underside + 5; y > SKY_ISLE.underside - 8; y -= 1) {
        if (world.get(px, y, pz) !== AIR) under = y;
      }
      if (d > 1.6 && d <= 2.4) world.set(px, under, pz, CHALK);
      else if (d > 0.7 && d <= 1.6) world.set(px, under, pz, RUNE);
    }
  }

  // ---- Spires of timber and glowcap, scattered over the low isle --------------------------------
  const blocked = (x, z) => Math.hypot(x - emberX, z - emberZ) < 6
    || Math.hypot(x - POND.cx, z - POND.cz) < POND.radius + 3
    || Math.hypot(x - TOWER.cx, z - TOWER.cz) < 6
    || Math.hypot(x - SPAWN.x, z - SPAWN.z) < 11
    || Math.hypot(x - PORTAL.x, z - PORTAL.z) < 6
    || (x >= CHASM.x0 - 2 && x <= CHASM.x1 + 2 && z >= CHASM.z0 && z <= CHASM.z1);
  let planted = 0;
  for (let attempt = 0; attempt < 240 && planted < 9; attempt += 1) {
    const x = Math.round(LOW_ISLE.cx + (rand() - 0.5) * lowR * 1.3);
    const z = Math.round(LOW_ISLE.cz + (rand() - 0.5) * lowR * 1.3);
    const top = topOf(x, z);
    if (top === undefined || blocked(x, z)) continue;
    if (Math.hypot(x - LOW_ISLE.cx, z - LOW_ISLE.cz) > lowR * 0.82) continue;
    const height = 3 + Math.floor(rand() * 3);
    for (let k = 1; k <= height; k += 1) world.set(x, top + k, z, TIMBER);
    // glowcap crown: one bright cap over two short branches
    world.set(x, top + height + 1, z, SPRING);
    if (rand() > 0.4) {
      world.set(x + 1, top + height, z, TIMBER);
      world.set(x - 1, top + height, z, TIMBER);
    }
    planted += 1;
  }

  // ---- Distant islets, so the sky has depth -----------------------------------------------------
  const islets = [
    { x: 12, y: 40, z: 68, r: 5.5 },
    { x: 76, y: 34, z: 14, r: 4.5 },
    { x: 74, y: 46, z: 72, r: 6.5 },
    { x: 16, y: 24, z: 12, r: 3.6 },
  ];
  for (const islet of islets) {
    for (let x = Math.floor(islet.x - islet.r); x <= islet.x + islet.r; x += 1) {
      for (let z = Math.floor(islet.z - islet.r); z <= islet.z + islet.r; z += 1) {
        const d = Math.hypot(x - islet.x, z - islet.z);
        const edge = islet.r + (noise(x * 0.3 + 40, z * 0.3 + 40) - 0.5) * 3;
        if (d > edge) continue;
        const top = Math.round(islet.y - (d / edge) * 2);
        for (let y = top; y > top - 4 - Math.round((1 - d / edge) * 5); y -= 1) {
          world.set(x, y, z, y === top ? TURF : y > top - 3 ? LOAM : BASALT);
        }
      }
    }
    world.set(Math.round(islet.x), Math.round(islet.y) + 1, Math.round(islet.z), TIMBER);
    world.set(Math.round(islet.x), Math.round(islet.y) + 2, Math.round(islet.z), SPRING);
  }

  // ---- The rune gate, a doorway of standing stones behind the spawn -----------------------------
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dy = 0; dy <= 4; dy += 1) {
      if (Math.abs(dx) === 2 || dy === 4) {
        const px = Math.round(PORTAL.x) + dx;
        const pz = Math.round(PORTAL.z);
        const base = topOf(px, pz) ?? LOW_ISLE.surface;
        world.set(px, base + dy, pz, RUNE);
      }
    }
  }

  // ---- A waterfall spilling off the inverted isle -----------------------------------------------
  const fallX = SKY_ISLE.cx - 13;
  const fallZ = SKY_ISLE.cz + 4;
  for (let y = SKY_ISLE.underside + 1; y > SKY_ISLE.underside - 14; y -= 1) world.set(fallX, y, fallZ, WATER);

  // ---- Lamps framing the rune gate, behind the spawn ---------------------------------------------
  for (const [x, z] of [[PORTAL.x - 4, PORTAL.z - 2], [PORTAL.x + 4, PORTAL.z - 2]]) {
    const base = topOf(x, z);
    if (base === undefined) continue;
    world.set(x, base + 1, z, BASALT);
    world.set(x, base + 2, z, BASALT);
    world.set(x, base + 3, z, SPRING);
  }

  const crystals = [
    { ...CRYSTALS[0], pos: [emberX + 0.5, emberTop + 2.4, emberZ + 0.5] },
    { ...CRYSTALS[1], pos: [tideX + 0.5, tideUnder - 2.4, tideZ + 0.5] },
    { ...CRYSTALS[2], pos: [TOWER.cx + 0.5, towerTop + 2.8, TOWER.cz + 0.5] },
  ];

  // Stand the body on the turf, not inside it: the top face of the highest block plus half a body.
  const spawnTop = topOf(Math.floor(SPAWN.x), Math.floor(SPAWN.z)) ?? LOW_ISLE.surface;
  const spawn = {
    x: SPAWN.x,
    y: spawnTop + 1 + PHYS.halfH + 0.02,
    z: SPAWN.z,
    yaw: 2.95,
  };

  return { world, spawn, crystals, crumble, lowSurface: topOf, towerTop };
}
