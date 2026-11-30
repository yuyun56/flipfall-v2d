// Turning the voxel volume into triangles. Only faces that touch open space are emitted, each
// corner gets a little ambient occlusion from its neighbours, and each block gets a whisper of
// colour jitter so two blocks of turf never look like a flat sheet. Output is chunked interleaved
// vertex data ready for one gl.bufferData call per chunk.

import { BLOCK, FACE_SHADE, isSolid } from './blocks.js';
import { hash3 } from './rng.js';
import { CHUNK, WORLD } from './tuning.js';

const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], shade: 'x' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], shade: 'x' },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], shade: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], shade: 'bottom' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], shade: 'z' },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], shade: 'z' },
];

const STRIDE = 10;

function parseHex(hex) {
  return [
    Number.parseInt(hex.slice(1, 3), 16) / 255,
    Number.parseInt(hex.slice(3, 5), 16) / 255,
    Number.parseInt(hex.slice(5, 7), 16) / 255,
  ];
}

const palette = BLOCK.map((b) => (b && b.top ? {
  top: parseHex(b.top),
  side: parseHex(b.side ?? b.top),
  bottom: parseHex(b.bottom ?? b.side ?? b.top),
  shade: 1,
} : null));

const AO_LEVEL = [0.44, 0.62, 0.8, 1.0];

export function buildMeshes(world) {
  const opaque = [];
  const water = [];
  const chunksX = Math.ceil(WORLD.x / CHUNK);
  const chunksZ = Math.ceil(WORLD.z / CHUNK);
  for (let cz = 0; cz < chunksZ; cz += 1) {
    for (let cx = 0; cx < chunksX; cx += 1) {
      const solidVerts = [];
      const waterVerts = [];
      const x0 = cx * CHUNK;
      const z0 = cz * CHUNK;
      for (let y = 0; y < WORLD.y; y += 1) {
        for (let z = z0; z < Math.min(z0 + CHUNK, WORLD.z); z += 1) {
          for (let x = x0; x < Math.min(x0 + CHUNK, WORLD.x); x += 1) {
            const id = world.get(x, y, z);
            if (!id) continue;
            const def = BLOCK[id];
            if (!def) continue;
            const isWater = id === 11;
            const target = isWater ? waterVerts : solidVerts;
            for (let f = 0; f < FACES.length; f += 1) {
              const face = FACES[f];
              const nx = x + face.n[0];
              const ny = y + face.n[1];
              const nz = z + face.n[2];
              const neighbour = world.get(nx, ny, nz);
              const seeThrough = isWater ? neighbour === 0 : !isSolid(neighbour);
              if (!seeThrough) continue;
              const col = palette[id];
              const base = face.shade === 'top' ? col.top : face.shade === 'bottom' ? col.bottom : col.side;
              const jitter = 0.9 + hash3(x, y, z) * 0.2;
              const shade = FACE_SHADE[face.shade] * jitter;
              const glow = def.glow ? 1 : 0;
              const corners = [
                [-1, -1], [1, -1], [1, 1], [-1, 1],
              ];
              const push = (su, sv) => {
                const px = x + 0.5 + face.n[0] * 0.5 + (face.u[0] * su + face.v[0] * sv) * 0.5;
                const py = y + 0.5 + face.n[1] * 0.5 + (face.u[1] * su + face.v[1] * sv) * 0.5;
                const pz = z + 0.5 + face.n[2] * 0.5 + (face.u[2] * su + face.v[2] * sv) * 0.5;
                let ao = 1;
                if (!isWater) {
                  const s1 = isSolid(world.get(nx + face.u[0] * su, ny + face.u[1] * su, nz + face.u[2] * su)) ? 1 : 0;
                  const s2 = isSolid(world.get(nx + face.v[0] * sv, ny + face.v[1] * sv, nz + face.v[2] * sv)) ? 1 : 0;
                  const cn = isSolid(world.get(
                    nx + face.u[0] * su + face.v[0] * sv,
                    ny + face.u[1] * su + face.v[1] * sv,
                    nz + face.u[2] * su + face.v[2] * sv,
                  )) ? 1 : 0;
                  ao = s1 && s2 ? AO_LEVEL[0] : AO_LEVEL[3 - (s1 + s2 + cn)];
                }
                const light = shade * ao;
                target.push(px, py, pz, face.n[0], face.n[1], face.n[2],
                  base[0] * light, base[1] * light, base[2] * light, glow);
              };
              push(corners[0][0], corners[0][1]);
              push(corners[1][0], corners[1][1]);
              push(corners[2][0], corners[2][1]);
              push(corners[0][0], corners[0][1]);
              push(corners[2][0], corners[2][1]);
              push(corners[3][0], corners[3][1]);
            }
          }
        }
      }
      if (solidVerts.length) opaque.push({ ox: x0, oz: z0, data: new Float32Array(solidVerts), count: solidVerts.length / STRIDE });
      if (waterVerts.length) water.push({ ox: x0, oz: z0, data: new Float32Array(waterVerts), count: waterVerts.length / STRIDE });
    }
  }
  return { opaque, water };
}

/** Build one cube as vertices for a small thing (clouds, slimes, crystals). */
export function cubeVertices(cx, cy, cz, hx, hy, hz, color, glow = 0, shade = 1) {
  const out = [];
  for (const face of FACES) {
    const faceShade = FACE_SHADE[face.shade] * shade;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const push = (su, sv) => {
      out.push(
        cx + face.n[0] * hx + (face.u[0] * su + face.v[0] * sv) * hx * 0.5 * 2,
        cy + face.n[1] * hy + (face.u[1] * su + face.v[1] * sv) * hy * 0.5 * 2,
        cz + face.n[2] * hz + (face.u[2] * su + face.v[2] * sv) * hz * 0.5 * 2,
        face.n[0], face.n[1], face.n[2],
        color[0] * faceShade, color[1] * faceShade, color[2] * faceShade, glow,
      );
    };
    push(corners[0][0], corners[0][1]);
    push(corners[1][0], corners[1][1]);
    push(corners[2][0], corners[2][1]);
    push(corners[0][0], corners[0][1]);
    push(corners[2][0], corners[2][1]);
    push(corners[3][0], corners[3][1]);
  }
  return out;
}
