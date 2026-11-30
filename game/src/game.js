// The rules and the state of one sortie: the world, the body, the crystals, the gate, the slimes,
// the crumbling rim, the clock and the score. main.js feeds it input and the renderer reads it.

import { AIR, BLOCK, DUSK_TURF, SHALE, isSolid } from './blocks.js';
import { skyAt } from './atmosphere.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createSlimes, updateSlimes } from './mobs.js';
import { Player } from './player.js';
import { buildMeshes } from './mesh.js';
import { buildWorld } from './worldgen.js';
import { mulberry32 } from './rng.js';
import { DAY_SECONDS, PHYS, PORTAL, SCORE } from './tuning.js';
import { atPortal, canTakeCrystal, distanceToTarget, objectiveText, runScore } from './missions.js';

const START_TIME = DAY_SECONDS * 0.33;
const MINE_INTERVAL = 0.17;
const PLACE_INTERVAL = 0.2;

export function createGame(seed) {
  const generated = buildWorld(seed);
  const audio = createAudio();
  const particles = createParticles(seed);
  const rand = mulberry32(seed + 11);

  const crystals = generated.crystals.map((crystal, i) => ({
    ...crystal,
    tint: crystal.color,
    phase: i * 2.1 + rand() * 0.8,
    taken: false,
  }));

  const game = {
    seed,
    world: generated.world,
    meshes: null,
    player: new Player(generated.spawn),
    crystals,
    portal: {
      pos: [PORTAL.x, generated.lowSurface(Math.floor(PORTAL.x), Math.floor(PORTAL.z)) + 0.4, PORTAL.z],
      active: false,
    },
    slimes: createSlimes(seed, crystals),
    particles: particles.list,
    particleSystem: particles,
    flipSparks: [],
    needsRebuild: false,
    crumble: generated.crumble,
    crumbleQueue: [],
    crumbleOn: 0,
    audio,
    clock: 0,
    worldTime: START_TIME,
    sky: skyAt(START_TIME),
    elapsed: 0,
    mined: 0,
    placed: 0,
    flips: 0,
    collected: 0,
    complete: false,
    score: null,
    best: null,
    mode: 'play',
    menuTime: 0,
    hotbar: [1, 2, 3, 4, 5],
    selected: 0,
    showHand: true,
    cursorHit: null,
    mineTimer: 0,
    placeTimer: 0,
    stepTimer: 0,
    flash: 0,
    toastText: '',
    toastTimer: 0,
    banner: '',
    hintIndex: 0,
    hintTimer: 0,
  };

  game.meshes = buildMeshes(game.world);

  game.setToast = (text, seconds = 3.4) => {
    game.toastText = text;
    game.toastTimer = seconds;
  };

  game.respawn = () => {
    const safe = game.player.safe;
    game.player.x = safe.x;
    game.player.y = safe.y + 0.4;
    game.player.z = safe.z;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.vz = 0;
    game.player.fell = false;
    game.flash = 0.9;
    game.setToast('Caught by a sky current — back on solid ground', 2.6);
    audio.fall();
  };

  game.useFlip = () => {
    game.player.flip();
    game.flips += 1;
    audio.flip();
    const up = game.player.up;
    particles.flipRing(game.player.x, game.player.y, game.player.z, up);
    game.flash = 0.55;
    for (let i = 0; i < 22; i += 1) {
      const ang = (i / 22) * Math.PI * 2;
      game.flipSparks.push({
        x: game.player.x + Math.cos(ang) * 0.7,
        y: game.player.y,
        z: game.player.z + Math.sin(ang) * 0.7,
        life: 1,
      });
    }
  };

  game.mineAt = (hit) => {
    const removed = game.world.mine(hit.x, hit.y, hit.z);
    if (!removed) return;
    game.mined += 1;
    game.needsRebuild = true;
    particles.blockChips(hit.x, hit.y, hit.z, removed);
    audio.dig();
  };

  game.placeAt = (hit) => {
    const x = hit.x + hit.face[0];
    const y = hit.y + hit.face[1];
    const z = hit.z + hit.face[2];
    if (game.world.get(x, y, z) !== AIR) return;
    // never seal the player inside a block
    const p = game.player;
    const hw = PHYS.halfW + 0.05;
    if (x + 1 > p.x - hw && x < p.x + hw && z + 1 > p.z - hw && z < p.z + hw && y + 1 > p.y - 0.95 && y < p.y + 0.95) return;
    const id = game.hotbar[game.selected];
    if (!game.world.place(x, y, z, id)) return;
    game.placed += 1;
    game.needsRebuild = true;
    audio.place();
    particles.burstAt(x + 0.5, y + 0.5, z + 0.5, [0.9, 0.9, 0.85], 5, { spread: 0.8, up: 0.8, life: 0.4, size: 0.08 });
  };

  game.step = (dt, cmd) => {
    if (game.mode !== 'play' || game.complete) {
      game.menuTime += dt;
      game.clock += dt;
      game.worldTime += dt * 0.15;
      game.sky = skyAt(game.worldTime);
      particles.update(dt, game.player.up);
      return;
    }

    game.clock += dt;
    game.worldTime += dt;
    game.elapsed += dt;
    game.sky = skyAt(game.worldTime);
    game.flash = Math.max(0, game.flash - dt * 2);
    game.toastTimer = Math.max(0, game.toastTimer - dt);

    if (cmd.look) {
      game.player.yaw += cmd.look.dx * 0.0022;
      // pitch stays shy of the poles so the roll never degenerates
      game.player.pitch = Math.max(-1.45, Math.min(1.45, game.player.pitch - cmd.look.dy * 0.0022));
    }
    if (cmd.slot !== undefined) game.selected = (cmd.slot + game.hotbar.length) % game.hotbar.length;
    if (cmd.wheel) game.selected = (game.selected + cmd.wheel + game.hotbar.length) % game.hotbar.length;
    if (cmd.flip) game.useFlip();

    const wasGrounded = game.player.onGround;
    game.player.update(dt, game.world, {
      move: cmd.move,
      jump: cmd.jump,
      sprint: cmd.sprint,
    });
    if (game.player.springHit) {
      game.player.springHit = false;
      audio.spring();
      particles.burstAt(game.player.x, game.player.y, game.player.z, [0.3, 0.95, 0.85], 18, { spread: 2, up: 2, life: 0.7 });
    }
    if (game.player.fell) game.respawn();

    // footsteps
    if (game.player.onGround && !wasGrounded) audio.step(true);
    if (game.player.onGround) {
      game.stepTimer += dt * (1.4 + Math.hypot(game.player.vx, game.player.vz) * 0.32);
      if (game.stepTimer > 0.55) {
        game.stepTimer = 0;
        audio.step();
      }
    }

    // look at whatever the crosshair is on
    const eye = game.player.eye();
    const fwd = game.player.forward();
    game.cursorHit = game.world.raycast(eye, fwd, PHYS.reach);

    game.mineTimer = Math.max(0, game.mineTimer - dt);
    game.placeTimer = Math.max(0, game.placeTimer - dt);
    if (cmd.clicks?.mine && game.cursorHit && game.mineTimer === 0) {
      game.mineAt(game.cursorHit);
      game.mineTimer = MINE_INTERVAL;
      game.cursorHit = game.world.raycast(eye, fwd, PHYS.reach);
    }
    if (cmd.clicks?.place && game.cursorHit && game.placeTimer === 0) {
      game.placeAt(game.cursorHit);
      game.placeTimer = PLACE_INTERVAL;
    }

    // The rim gives way: stand on shale and it is gone a moment later, then it grows back.
    const feetX = Math.floor(game.player.x);
    const feetY = Math.floor(game.player.y - game.player.up * (PHYS.halfH + 0.2));
    const feetZ = Math.floor(game.player.z);
    const underfoot = game.world.get(feetX, feetY, feetZ);
    if (game.player.onGround && underfoot === SHALE) {
      game.crumbleOn += dt;
      game.player.safeTimer = 0;
      if (game.crumbleOn > 0.42) {
        game.crumbleOn = 0;
        game.world.set(feetX, feetY, feetZ, AIR);
        game.needsRebuild = true;
        particles.blockChips(feetX, feetY, feetZ, SHALE);
        audio.dig();
        game.crumbleQueue.push({ x: feetX, y: feetY, z: feetZ, at: game.clock + 7 });
        game.player.y -= game.player.up * 0.06;
      }
    } else {
      game.crumbleOn = 0;
    }
    for (let i = game.crumbleQueue.length - 1; i >= 0; i -= 1) {
      const c = game.crumbleQueue[i];
      if (game.clock >= c.at) {
        game.world.set(c.x, c.y, c.z, SHALE);
        game.needsRebuild = true;
        game.crumbleQueue.splice(i, 1);
      }
    }

    updateSlimes(game.slimes, dt, game.player, audio);

    game.flipSparks = game.flipSparks.map((s) => ({ ...s, life: s.life - dt * 1.2 })).filter((s) => s.life > 0);

    particles.update(dt, game.player.up);

    for (const crystal of game.crystals) {
      if (crystal.taken) continue;
      const d = Math.hypot(crystal.pos[0] - game.player.x, crystal.pos[1] - game.player.y, crystal.pos[2] - game.player.z);
      // a faint pull, so a near miss still feels like a near miss
      if (d < 6) crystal.pull = (6 - d) / 6;
      else crystal.pull = 0;
    }

    const picked = canTakeCrystal(game);
    if (picked) {
      picked.taken = true;
      game.collected += 1;
      particles.sparkle(picked.pos[0], picked.pos[1], picked.pos[2], picked.tint);
      audio.pickup();
      if (game.collected === game.crystals.length) {
        game.portal.active = true;
        audio.open();
        game.setToast('All three crystals singing — the rune gate is open!', 4.2);
      } else {
        game.setToast(`${picked.name} secured · ${game.collected}/3`, 3.2);
      }
    }

    if (atPortal(game)) {
      game.complete = true;
      game.mode = 'complete';
      game.score = runScore(game);
      audio.win();
      if (game.best === null || game.elapsed < game.best) {
        game.best = game.elapsed;
        try { window.localStorage.setItem('flipfall-best', String(game.best)); } catch { /* private mode */ }
      }
    }
  };

  // On first boot, load a best time if one was ever saved.
  try {
    const stored = Number.parseFloat(window.localStorage.getItem('flipfall-best') ?? '');
    if (Number.isFinite(stored) && stored > 0) game.best = stored;
  } catch { /* storage can be off */ }

  return game;
}

export { objectiveText, distanceToTarget, runScore, isSolid, DUSK_TURF, SCORE };
