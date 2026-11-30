// The painter. One WebGL context, three programs and six passes: procedural sky, the voxel world,
// the water sheet, the drifting clouds, the additive glow of crystals and slimes, then particles and
// the held block. Everything else in the game hands it state; nothing here knows the rules.

import { BLOCK, HOTBAR } from './blocks.js';
import { cubeVertices } from './mesh.js';
import { createDynamic, createMesh, createProgram, createQuad } from './gl.js';
import { GLOW_FS, GLOW_VS, PARTICLE_FS, PARTICLE_VS, SKY_FS, SKY_VS, WORLD_FS, WORLD_VS } from './shaders.js';
import { cloudVertices, crystalVertices, cursorVertices, gateVertices, shaftVertices, slimeVertices } from './entities.js';
import { cameraBasis, invert, multiply, perspective, view } from './matrix.js';
import { mulberry32 } from './rng.js';
import { WORLD } from './tuning.js';

const WORLD_STRIDE = 10;
const GLOW_STRIDE = 7;
const PARTICLE_STRIDE = 8;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL is not available in this browser.');

  const worldProgram = createProgram(gl, WORLD_VS, WORLD_FS);
  const skyProgram = createProgram(gl, SKY_VS, SKY_FS);
  const glowProgram = createProgram(gl, GLOW_VS, GLOW_FS);
  const particleProgram = createProgram(gl, PARTICLE_VS, PARTICLE_FS);
  const skyQuad = createQuad(gl);
  const glowBuffer = createDynamic(gl);
  const cursorBuffer = createDynamic(gl);
  const particleBuffer = createDynamic(gl);
  const handBuffer = createDynamic(gl);

  const cloudData = cloudVertices(mulberry32(9001));
  const clouds = createMesh(gl, cloudData, cloudData.length / WORLD_STRIDE);

  let opaqueChunks = [];
  let waterChunks = [];
  let handBlock = null;
  let handVerts = null;

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

  function setWorld(meshes) {
    for (const chunk of [...opaqueChunks, ...waterChunks]) gl.deleteBuffer(chunk.mesh.buffer);
    const upload = (list) => list.map((chunk) => ({ mesh: createMesh(gl, chunk.data, chunk.count), ox: chunk.ox, oz: chunk.oz }));
    opaqueChunks = upload(meshes.opaque);
    waterChunks = upload(meshes.water);
  }

  function setCloudCount(count) {
    clouds.count = count;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    return { width: canvas.width, height: canvas.height };
  }

  function bindWorldAttributes() {
    const stride = WORLD_STRIDE * 4;
    const pos = worldProgram.attrib('aPos');
    const col = worldProgram.attrib('aColor');
    const glow = worldProgram.attrib('aGlow');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(col);
    gl.enableVertexAttribArray(glow);
    gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(col, 3, gl.FLOAT, false, stride, 24);
    gl.vertexAttribPointer(glow, 1, gl.FLOAT, false, stride, 36);
  }

  function bindGlowAttributes() {
    const stride = GLOW_STRIDE * 4;
    const pos = glowProgram.attrib('aPos');
    const col = glowProgram.attrib('aColor');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(col);
    gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(col, 4, gl.FLOAT, false, stride, 12);
  }

  function bindParticleAttributes() {
    const stride = PARTICLE_STRIDE * 4;
    const pos = particleProgram.attrib('aPos');
    const col = particleProgram.attrib('aColor');
    const size = particleProgram.attrib('aSize');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(col);
    gl.enableVertexAttribArray(size);
    gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, stride, 0);
    gl.vertexAttribPointer(col, 4, gl.FLOAT, false, stride, 12);
    gl.vertexAttribPointer(size, 1, gl.FLOAT, false, stride, 28);
  }

  function drawSky(sky, invViewProj, eye) {
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    skyProgram.use();
    const buf = skyQuad;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(skyProgram.attrib('aPos'));
    gl.vertexAttribPointer(skyProgram.attrib('aPos'), 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(skyProgram.uniform('uInvViewProj'), false, invViewProj);
    gl.uniform3fv(skyProgram.uniform('uEye'), eye);
    gl.uniform3fv(skyProgram.uniform('uZenith'), sky.zenith);
    gl.uniform3fv(skyProgram.uniform('uHorizon'), sky.horizon);
    gl.uniform3fv(skyProgram.uniform('uGround'), sky.ground);
    gl.uniform3fv(skyProgram.uniform('uSunColor'), sky.sunColor);
    gl.uniform3fv(skyProgram.uniform('uSunDir'), sky.sunDir);
    gl.uniform1f(skyProgram.uniform('uNight'), sky.night);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
  }

  function drawWorld(viewProj, eye, sky, chunks, opacity, wrap, drift) {
    worldProgram.use();
    gl.uniformMatrix4fv(worldProgram.uniform('uViewProj'), false, viewProj);
    gl.uniform3fv(worldProgram.uniform('uEye'), eye);
    gl.uniform3fv(worldProgram.uniform('uLight'), sky.light);
    gl.uniform3fv(worldProgram.uniform('uFogColor'), sky.fog);
    gl.uniform1f(worldProgram.uniform('uFogDensity'), sky.fogDensity);
    gl.uniform1f(worldProgram.uniform('uOpacity'), opacity);
    gl.uniform1f(worldProgram.uniform('uWrap'), wrap);
    gl.uniform1f(worldProgram.uniform('uDrift'), drift);
    bindWorldAttributes();
    for (const chunk of chunks) {
      gl.bindBuffer(gl.ARRAY_BUFFER, chunk.mesh.buffer);
      bindWorldAttributes();
      gl.drawArrays(gl.TRIANGLES, 0, chunk.mesh.count);
    }
  }

  function drawGlow(viewProj, data, mode) {
    if (!data.length) return;
    glowProgram.use();
    gl.uniformMatrix4fv(glowProgram.uniform('uViewProj'), false, viewProj);
    glowBuffer.upload(new Float32Array(data));
    bindGlowAttributes();
    gl.drawArrays(mode, 0, data.length / GLOW_STRIDE);
  }

  function drawParticles(viewProj, data) {
    if (!data.length) return;
    particleProgram.use();
    gl.uniformMatrix4fv(particleProgram.uniform('uViewProj'), false, viewProj);
    particleBuffer.upload(new Float32Array(data));
    bindParticleAttributes();
    gl.drawArrays(gl.POINTS, 0, data.length / PARTICLE_STRIDE);
  }

  function drawHand(proj, blockId) {
    if (handBlock !== blockId || !handVerts) {
      handBlock = blockId;
      const def = BLOCK[blockId] ?? BLOCK[HOTBAR[0]];
      const hex = def.top;
      const color = [
        Number.parseInt(hex.slice(1, 3), 16) / 255,
        Number.parseInt(hex.slice(3, 5), 16) / 255,
        Number.parseInt(hex.slice(5, 7), 16) / 255,
      ];
      handVerts = cubeVertices(0, 0, 0, 0.3, 0.3, 0.3, color, 0, 1);
    }
    const bob = Math.sin(performance.now() / 420) * 0.012;
    const sway = Math.cos(performance.now() / 530) * 0.02;
    const cy = Math.cos(-0.55);
    const sy = Math.sin(-0.55);
    const out = new Float32Array(handVerts.length);
    for (let i = 0; i < handVerts.length; i += WORLD_STRIDE) {
      const x = handVerts[i];
      const y = handVerts[i + 1];
      const z = handVerts[i + 2];
      // turn the cube a little, then drop it into the lower-right of the view
      const rx = x * cy + z * sy;
      const rz = -x * sy + z * cy;
      out[i] = rx * 0.24 + 0.5 + sway;
      out[i + 1] = y * 0.24 - 0.36 + bob;
      out[i + 2] = rz * 0.24 - 0.88;
      out[i + 3] = handVerts[i + 3];
      out[i + 4] = handVerts[i + 4];
      out[i + 5] = handVerts[i + 5];
      out[i + 6] = handVerts[i + 6];
      out[i + 7] = handVerts[i + 7];
      out[i + 8] = handVerts[i + 8];
      out[i + 9] = handVerts[i + 9];
    }
    worldProgram.use();
    gl.uniformMatrix4fv(worldProgram.uniform('uViewProj'), false, proj);
    gl.uniform3f(worldProgram.uniform('uEye'), 0, 0, 0);
    gl.uniform3f(worldProgram.uniform('uLight'), 1, 1, 1);
    gl.uniform3f(worldProgram.uniform('uFogColor'), 0, 0, 0);
    gl.uniform1f(worldProgram.uniform('uFogDensity'), 0);
    gl.uniform1f(worldProgram.uniform('uOpacity'), 1);
    gl.uniform1f(worldProgram.uniform('uWrap'), 0);
    gl.uniform1f(worldProgram.uniform('uDrift'), 0);
    handBuffer.upload(out);
    bindWorldAttributes();
    gl.drawArrays(gl.TRIANGLES, 0, out.length / WORLD_STRIDE);
  }

  /** Paint one frame of the game as it currently stands. */
  function render(game) {
    const { width, height } = resize();
    const sky = game.sky;
    const basis = cameraBasis(game.player.yaw, game.player.pitch, game.player.roll);
    const eye = game.player.eye();
    const proj = perspective((game.player.fov * Math.PI) / 180, width / height, 0.06, 300);
    const viewMatrix = view(eye, basis.forward, basis.up);
    const viewProj = multiply(proj, viewMatrix);

    gl.clearColor(sky.horizon[0], sky.horizon[1], sky.horizon[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    drawSky(sky, invert(viewProj), eye);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    drawWorld(viewProj, eye, sky, opaqueChunks, 1, 0, 0);

    // Water and clouds are translucent; depth writes off so they layer cleanly.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (waterChunks.length) drawWorld(viewProj, eye, sky, waterChunks, 0.72, 0, 0);
    if (clouds.count) {
      gl.bindBuffer(gl.ARRAY_BUFFER, clouds.buffer);
      worldProgram.use();
      gl.uniformMatrix4fv(worldProgram.uniform('uViewProj'), false, viewProj);
      gl.uniform3fv(worldProgram.uniform('uEye'), eye);
      gl.uniform3fv(worldProgram.uniform('uLight'), sky.light);
      gl.uniform3fv(worldProgram.uniform('uFogColor'), sky.fog);
      gl.uniform1f(worldProgram.uniform('uFogDensity'), sky.fogDensity * 0.55);
      gl.uniform1f(worldProgram.uniform('uOpacity'), 0.55);
      gl.uniform1f(worldProgram.uniform('uWrap'), 1);
      gl.uniform1f(worldProgram.uniform('uDrift'), game.clock * 1.6);
      bindWorldAttributes();
      gl.drawArrays(gl.TRIANGLES, 0, clouds.count);
    }

    // Everything that glows is additive.
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const glow = [];
    for (const crystal of game.crystals) {
      if (!crystal.taken) {
        glow.push(...crystalVertices(crystal, game.clock, basis.right, basis.up));
        glow.push(...shaftVertices(crystal.pos, crystal.tint, game.clock, 46, crystal.id === 'tide' ? -1 : 1));
      }
    }
    glow.push(...gateVertices(game.portal, game.clock, game.portal.active));
    for (const slime of game.slimes) glow.push(...slimeVertices(slime, game.clock));
    for (const spark of game.flipSparks) {
      const life = spark.life;
      glow.push(spark.x, spark.y, spark.z, 0.65, 0.82, 1.0, life * 0.6);
    }
    drawGlow(viewProj, glow, gl.TRIANGLES);

    const particles = [];
    for (const p of game.particles) {
      const fade = Math.max(0, p.life / p.maxLife);
      particles.push(p.x, p.y, p.z, p.r, p.g, p.b, fade, p.size);
    }
    drawParticles(viewProj, particles);

    if (game.cursorHit) {
      const lineData = cursorVertices(game.cursorHit, game.clock);
      cursorBuffer.upload(new Float32Array(lineData));
      glowProgram.use();
      gl.uniformMatrix4fv(glowProgram.uniform('uViewProj'), false, viewProj);
      bindGlowAttributes();
      gl.drawArrays(gl.LINES, 0, lineData.length / GLOW_STRIDE);
    }

    // The held block rides on top of the world, unlit by the scene's blending.
    if (game.showHand) {
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      drawHand(proj, game.hotbar[game.selected]);
      gl.enable(gl.DEPTH_TEST);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  return { gl, render, setWorld, setCloudCount, resize };
}
