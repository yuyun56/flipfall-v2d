// The voxel volume: one flat byte array, a few readers, and the two edits the game makes (mine a
// block, place a block). Generation lives next door in worldgen.js.

import { AIR, BLOCK, isLiquid, isSolid } from './blocks.js';
import { WORLD } from './tuning.js';

export class VoxelWorld {
  constructor() {
    this.size = WORLD;
    this.data = new Uint8Array(WORLD.x * WORLD.y * WORLD.z);
  }

  index(x, y, z) {
    return (y * WORLD.z + z) * WORLD.x + x;
  }

  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < WORLD.x && y < WORLD.y && z < WORLD.z;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.data[this.index(x, y, z)];
  }

  set(x, y, z, id) {
    if (!this.inside(x, y, z)) return;
    this.data[this.index(x, y, z)] = id;
  }

  solidAt(x, y, z) {
    return isSolid(this.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  }

  liquidAt(x, y, z) {
    return isLiquid(this.get(Math.floor(x), Math.floor(y), Math.floor(z)));
  }

  /** True when the column's first non-air block at or above y is liquid (a pond surface). */
  surfaceLiquid(x, y, z) {
    return isLiquid(this.get(x, y, z));
  }

  /** Walk a ray through the grid, returning the first solid block hit and the face it entered by. */
  raycast(origin, dir, maxDistance) {
    let x = Math.floor(origin[0]);
    let y = Math.floor(origin[1]);
    let z = Math.floor(origin[2]);
    const stepX = dir[0] > 0 ? 1 : -1;
    const stepY = dir[1] > 0 ? 1 : -1;
    const stepZ = dir[2] > 0 ? 1 : -1;
    const tDeltaX = dir[0] === 0 ? Infinity : Math.abs(1 / dir[0]);
    const tDeltaY = dir[1] === 0 ? Infinity : Math.abs(1 / dir[1]);
    const tDeltaZ = dir[2] === 0 ? Infinity : Math.abs(1 / dir[2]);
    let tMaxX = dir[0] === 0 ? Infinity : (stepX > 0 ? x + 1 - origin[0] : origin[0] - x) * tDeltaX;
    let tMaxY = dir[1] === 0 ? Infinity : (stepY > 0 ? y + 1 - origin[1] : origin[1] - y) * tDeltaY;
    let tMaxZ = dir[2] === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin[2] : origin[2] - z) * tDeltaZ;
    let face = [0, 0, 0];
    let travelled = 0;
    while (travelled <= maxDistance) {
      const id = this.get(x, y, z);
      if (isSolid(id)) return { x, y, z, id, face, distance: travelled };
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        travelled = tMaxX;
        tMaxX += tDeltaX;
        face = [-stepX, 0, 0];
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        travelled = tMaxY;
        tMaxY += tDeltaY;
        face = [0, -stepY, 0];
      } else {
        z += stepZ;
        travelled = tMaxZ;
        tMaxZ += tDeltaZ;
        face = [0, 0, -stepZ];
      }
    }
    return null;
  }

  /** Break a block; returns the id that was there (air if it was already empty). */
  mine(x, y, z) {
    const id = this.get(x, y, z);
    if (!BLOCK[id] || !BLOCK[id].cut) return AIR;
    this.set(x, y, z, AIR);
    return id;
  }

  place(x, y, z, id) {
    if (this.get(x, y, z) !== AIR) return false;
    this.set(x, y, z, id);
    return true;
  }
}
