// Geometry for everything that is not a world block: the spinning crystals and their light shafts,
// the gate's swirl, the drifting slimes, the block cursor and the cloud bank. Each function returns
// a flat Float32Array of pos3 + colour4 vertices for the additive glow pass, except the clouds,
// which return world-shader vertices.

import { cubeVertices } from './mesh.js';

const GLOW_STRIDE = 7;

function build(list) {
  return new Float32Array(list);
}

function pushQuad(out, a, b, c, d, color, alphaA, alphaB) {
  // Two triangles, with the alpha gradient baked into the colour's fourth channel.
  out.push(a[0], a[1], a[2], color[0], color[1], color[2], alphaA);
  out.push(b[0], b[1], b[2], color[0], color[1], color[2], alphaB);
  out.push(c[0], c[1], c[2], color[0], color[1], color[2], alphaB);
  out.push(a[0], a[1], a[2], color[0], color[1], color[2], alphaA);
  out.push(c[0], c[1], c[2], color[0], color[1], color[2], alphaB);
  out.push(d[0], d[1], d[2], color[0], color[1], color[2], alphaB);
}

/** An octahedron with a soft halo behind it, bobbing and spinning. */
export function crystalVertices(crystal, time, right, up) {
  const out = [];
  const [cx, cy, cz] = crystal.pos;
  const bob = Math.sin(time * 1.8 + crystal.phase) * 0.22;
  const scale = 0.55 * (crystal.taken ? 0.0 : 1);
  if (scale === 0) return build(out);
  const y = cy + bob;
  const spin = time * 1.1 + crystal.phase;
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  const top = [cx, y + scale * 1.35, cz];
  const bottom = [cx, y - scale * 1.35, cz];
  const ring = [
    [cx + c * scale, y, cz + s * scale],
    [cx - s * scale, y, cz + c * scale],
    [cx - c * scale, y, cz - s * scale],
    [cx + s * scale, y, cz - c * scale],
  ];
  const col = crystal.tint;
  const pulse = 0.7 + 0.3 * Math.sin(time * 3 + crystal.phase);
  for (let i = 0; i < 4; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % 4];
    out.push(...top, col[0] * 1.1, col[1] * 1.1, col[2] * 1.1, 0.85 * pulse);
    out.push(...b, col[0], col[1], col[2], 0.55 * pulse);
    out.push(...a, col[0], col[1], col[2], 0.55 * pulse);
    out.push(...bottom, col[0] * 0.7, col[1] * 0.7, col[2] * 0.7, 0.5 * pulse);
    out.push(...a, col[0], col[1], col[2], 0.55 * pulse);
    out.push(...b, col[0], col[1], col[2], 0.55 * pulse);
  }
  // Halo: two camera-facing quads for a cheap bloom.
  const halo = 3.4;
  const r = right;
  const u = up;
  pushQuad(out,
    [cx - r[0] * halo - u[0] * halo, y - r[1] * halo - u[1] * halo, cz - r[2] * halo - u[2] * halo],
    [cx + r[0] * halo - u[0] * halo, y + r[1] * halo - u[1] * halo, cz + r[2] * halo - u[2] * halo],
    [cx + r[0] * halo + u[0] * halo, y + r[1] * halo + u[1] * halo, cz + r[2] * halo + u[2] * halo],
    [cx - r[0] * halo + u[0] * halo, y - r[1] * halo + u[1] * halo, cz - r[2] * halo + u[2] * halo],
    col, 0.0, 0.0);
  return build(out);
}

/** A tall column of light, so a crystal can be found from across the isle. */
export function shaftVertices(pos, color, time, height = 46, dir = 1) {
  const out = [];
  const [x, y, z] = pos;
  const a = 0.4 + Math.sin(time * 2.2 + x) * 0.07;
  const w = 1.35;
  const bottom = dir > 0 ? y - 1.5 : y - height;
  const top = dir > 0 ? y + height : y + 1.5;
  pushQuad(out,
    [x - w, bottom, z], [x + w, bottom, z], [x + w, top, z], [x - w, top, z],
    color, a, 0.0);
  pushQuad(out,
    [x, bottom, z - w], [x, bottom, z + w], [x, top, z + w], [x, top, z - w],
    color, a, 0.0);
  return build(out);
}

/** The rune gate: dormant stone glow, and a spinning swirl once all three crystals are in. */
export function gateVertices(portal, time, active) {
  const out = [];
  const [x, y, z] = portal.pos;
  const col = [0.55, 0.42, 1.0];
  if (!active) {
    out.push(...cubeVertices(x, y + 1.6, z, 0.35, 1.6, 0.35, col, 0.25));
    return build(out.map((v, i) => (i % 10 === 9 ? v : v)));
  }
  const spin = time * 2.4;
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const ang = spin + t * Math.PI * 2;
    const rr = 0.5 + (1 - t) * 1.1;
    const px = x + Math.cos(ang) * rr;
    const pz = z + Math.sin(ang) * rr;
    const py = y + 0.2 + t * 3.2;
    const a = 0.55 * (1 - t) + 0.12;
    out.push(px, py, pz, 0.6 + t * 0.4, 0.45, 1.0, a);
  }
  return build(out);
}

/** A slime: two glowing cubes, breathing. */
export function slimeVertices(slime, time) {
  const out = [];
  const bob = Math.sin(time * 1.4 + slime.phase) * 0.4;
  const pulse = 0.9 + Math.sin(time * 2.6 + slime.phase) * 0.1;
  const col = [0.42, 1.0, 0.62];
  const verts = cubeVertices(slime.x, slime.y + bob, slime.z, slime.size * pulse, slime.size * pulse, slime.size * pulse, col, 0.0, 0.9);
  for (let i = 0; i < verts.length; i += 10) {
    out.push(verts[i], verts[i + 1], verts[i + 2], col[0], col[1], col[2], 0.62);
  }
  return build(out);
}

/** The wireframe box around the block under the crosshair. */
export function cursorVertices(hit, time) {
  const out = [];
  const pulse = 0.42 + Math.sin(time * 6) * 0.12;
  const x0 = hit.x;
  const y0 = hit.y;
  const z0 = hit.z;
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const z1 = z0 + 1;
  const e = 0.004;
  const color = [1, 0.95, 0.78];
  const seg = (a, b) => {
    out.push(...a, color[0], color[1], color[2], pulse);
    out.push(...b, color[0], color[1], color[2], pulse);
  };
  const corners = [
    [x0 - e, y0 - e, z0 - e], [x1 + e, y0 - e, z0 - e], [x1 + e, y0 - e, z1 + e], [x0 - e, y0 - e, z1 + e],
    [x0 - e, y1 + e, z0 - e], [x1 + e, y1 + e, z0 - e], [x1 + e, y1 + e, z1 + e], [x0 - e, y1 + e, z1 + e],
  ];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [a, b] of edges) seg(corners[a], corners[b]);
  return build(out);
}

/** The cloud bank: low boxes drifting across the sky, wrapped in the vertex shader. */
export function cloudVertices(rand) {
  const chunks = [];
  for (let i = 0; i < 16; i += 1) {
    const cx = 10 + rand() * 120;
    const cz = 10 + rand() * 110 - 20;
    const cy = 60 + rand() * 8;
    const puffs = 3 + Math.floor(rand() * 4);
    const tone = 0.82 + rand() * 0.18;
    for (let p = 0; p < puffs; p += 1) {
      const px = cx + (rand() - 0.5) * 12;
      const pz = cz + (rand() - 0.5) * 8;
      const py = cy + (rand() - 0.5) * 2;
      const sx = 2.6 + rand() * 4;
      const sy = 0.9 + rand() * 0.9;
      const sz = 2 + rand() * 3;
      chunks.push(...cubeVertices(px, py, pz, sx, sy, sz, [tone, tone * 0.99, tone], 0, 1));
    }
  }
  return new Float32Array(chunks);
}
