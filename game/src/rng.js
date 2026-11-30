// Seeded randomness: one small generator and one value-noise helper, so a seed always rebuilds the
// same islands and the screenshot scenes never drift between captures. Everything in world
// generation and decoration draws from here, never from Math.random, which keeps determinism.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 hash of a block's coordinates, for per-block colour jitter. Stateless on
 *  purpose: the same block looks the same on every frame and in every capture. */
export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 2D value noise with smooth interpolation, seeded once per world. */
export function makeNoise(seed) {
  const perm = new Uint8Array(512);
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) p[i] = i;
  for (let i = 255; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = p[i];
    p[i] = p[j];
    p[j] = swap;
  }
  for (let i = 0; i < 512; i += 1) perm[i] = p[i & 255];
  const lattice = (x, z) => perm[(perm[x & 255] + z) & 255] / 255;
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise2(x, z) {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const tx = smooth(x - xi);
    const tz = smooth(z - zi);
    const a = lattice(xi, zi);
    const b = lattice(xi + 1, zi);
    const c = lattice(xi, zi + 1);
    const d = lattice(xi + 1, zi + 1);
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  };
}
