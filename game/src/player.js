// The body: an axis-aligned box walked around a voxel world whose "down" can change to "up".
// Gravity is always toward -up, jump always toward up, and the camera rolls half a turn around its
// own forward axis whenever the body turns over, so the world really does turn upside down.

import { SHALE, SPRING, isLiquid, isSolid } from './blocks.js';
import { FLIP_SECONDS, PHYS, WORLD } from './tuning.js';

// Half the body's height: the box spans y-0.9..y+0.9 around its centre.
const HALF = 0.9;

export class Player {
  constructor(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.z = spawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = spawn.yaw ?? 0;
    this.pitch = -0.05;
    this.roll = 0;
    this.flipped = false;
    this.flipT = 1;
    this.onGround = false;
    this.fov = 72;
    this.walkBob = 0;
    this.shake = 0;
    this.safe = { x: spawn.x, y: spawn.y, z: spawn.z, flipped: false };
    this.safeTimer = 0;
    this.spawn = { ...spawn };
    this.inWater = false;
  }

  get up() {
    return this.flipped ? -1 : 1;
  }

  eye() {
    return [this.x, this.y + this.up * PHYS.eye, this.z];
  }

  forward() {
    const cp = Math.cos(this.pitch);
    return [Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp];
  }

  /** Turn gravity over; the roll animation drives the camera's half turn. */
  flip() {
    this.flipped = !this.flipped;
    this.flipT = 0;
    // a shove in the new "up" so the body leaves the old floor cleanly and the fall reads
    this.vy = this.up * 6.5;
    this.onGround = false;
  }

  reset(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.z = spawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = spawn.yaw ?? 0;
    this.pitch = -0.05;
    this.roll = 0;
    this.flipped = false;
    this.flipT = 1;
    this.onGround = false;
    this.safe = { x: spawn.x, y: spawn.y, z: spawn.z, flipped: false };
  }

  collides(world, x, y, z) {
    const hw = PHYS.halfW;
    const x0 = Math.floor(x - hw);
    const x1 = Math.floor(x + hw);
    const z0 = Math.floor(z - hw);
    const z1 = Math.floor(z + hw);
    const y0 = Math.floor(y - HALF);
    const y1 = Math.floor(y + HALF - 0.001);
    for (let by = y0; by <= y1; by += 1) {
      for (let bz = z0; bz <= z1; bz += 1) {
        for (let bx = x0; bx <= x1; bx += 1) {
          if (isSolid(world.get(bx, by, bz))) return true;
        }
      }
    }
    return false;
  }

  /** Move one axis by `delta`, stopping at the first blocked voxel. Returns true on a hit. */
  moveAxis(world, axis, delta, stepUp) {
    if (delta === 0) return false;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.22));
    const slice = delta / steps;
    for (let i = 0; i < steps; i += 1) {
      const nx = this.x + (axis === 0 ? slice : 0);
      const ny = this.y + (axis === 1 ? slice : 0);
      const nz = this.z + (axis === 2 ? slice : 0);
      if (!this.collides(world, nx, ny, nz)) {
        this.x = nx;
        this.y = ny;
        this.z = nz;
        continue;
      }
      if (stepUp && axis !== 1 && this.onGround) {
        // A lip one block high should not stop a walk: lift, try again, settle back down.
        const lift = this.up * PHYS.stepUp;
        if (!this.collides(world, nx, ny + lift, nz) && !this.collides(world, this.x, this.y + lift, this.z)) {
          this.y += lift;
          this.x = nx;
          this.z = nz;
          continue;
        }
      }
      return true;
    }
    return false;
  }

  update(dt, world, cmd) {
    const inWater = isLiquid(world.get(Math.floor(this.x), Math.floor(this.y + this.up * 0.1), Math.floor(this.z)));
    this.inWater = inWater;

    let ix = 0;
    let iz = 0;
    if (cmd.move) {
      ix = cmd.move.x;
      iz = cmd.move.z;
    }
    const len = Math.hypot(ix, iz);
    if (len > 0) {
      ix /= len;
      iz /= len;
    }
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const speed = (cmd.sprint ? PHYS.sprint : PHYS.speed) * (inWater ? 0.6 : 1);
    const targetX = (sin * iz + cos * ix) * speed;
    const targetZ = (-cos * iz + sin * ix) * speed;
    const grip = this.onGround ? 13 : 5.5;
    this.vx += (targetX - this.vx) * Math.min(1, dt * grip);
    this.vz += (targetZ - this.vz) * Math.min(1, dt * grip);
    if (len === 0 && this.onGround) {
      this.vx *= 0.86;
      this.vz *= 0.86;
    }

    // Gravity always pulls toward -up; jumping always pushes toward up.
    const gravity = PHYS.gravity * (inWater ? 0.32 : 1) * (this.onGround ? 0.4 : 1);
    this.vy -= this.up * gravity * dt;
    if (inWater) this.vy *= 0.94;
    if (cmd.jump) {
      if (this.onGround) {
        this.vy = this.up * PHYS.jump;
        this.onGround = false;
      } else if (inWater) {
        this.vy = this.up * 4.2;
      }
    }
    const maxFall = PHYS.maxFall;
    this.vy = Math.max(-maxFall, Math.min(maxFall, this.vy));

    this.onGround = false;
    const hitY = this.moveAxis(world, 1, this.vy * dt, false);
    if (hitY) {
      if (this.vy * this.up < 0) this.onGround = true;
      this.vy = 0;
    }
    const hitX = this.moveAxis(world, 0, this.vx * dt, true);
    if (hitX) this.vx = 0;
    const hitZ = this.moveAxis(world, 2, this.vz * dt, true);
    if (hitZ) this.vz = 0;

    // Landing on a springstone throws the body back toward "up".
    if (this.onGround) {
      const below = world.get(
        Math.floor(this.x),
        Math.floor(this.y - this.up * (HALF + 0.1)),
        Math.floor(this.z),
      );
      if (below === SPRING) {
        this.vy = this.up * 17;
        this.onGround = false;
        this.springHit = true;
      }
    }

    // Roll the camera around its forward axis until it has turned over (or back).
    const target = this.flipped ? Math.PI : 0;
    if (this.roll !== target) {
      this.flipT = Math.min(1, this.flipT + dt / FLIP_SECONDS);
      const eased = 1 - Math.pow(1 - this.flipT, 3);
      this.roll = target * eased;
    }

    if (this.onGround) {
      const speedish = Math.hypot(this.vx, this.vz);
      this.walkBob += dt * (4 + speedish * 1.3);
    }
    this.shake = Math.max(0, this.shake - dt * 2.6);

    // A safe spot to come back to: solid ground, not the crumbling lip.
    this.safeTimer += dt;
    if (this.onGround && this.safeTimer > 0.6) {
      this.safeTimer = 0;
      const groundId = world.get(Math.floor(this.x), Math.floor(this.y - this.up * (HALF + 0.15)), Math.floor(this.z));
      if (groundId === SHALE) return; // shale crumbles: not a promise
      this.safe = { x: this.x, y: this.y + this.up * 0.05, z: this.z, flipped: this.flipped };
    }

    if (this.y < 1 || this.y > WORLD.y + 6) this.fell = true;
  }
}
