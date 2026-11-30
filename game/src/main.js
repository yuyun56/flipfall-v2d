// Boot and the one loop. A seeded world is built, the renderer and the HUD are wired to it, input is
// read once a frame, the simulation advances in fixed 1/60 s steps, and the canvas is painted.
// ?shot=start|play|flip|shrine stages a screenshot scene and sets window.__shotReady when painted.

import { createGame } from './game.js';
import { createHud } from './hud.js';
import { createInput, ACT } from './input.js';
import { createRenderer } from './renderer.js';
import { buildMeshes } from './mesh.js';
import { stageShot } from './shots.js';
import { STEP } from './tuning.js';

const MAX_FRAME = 0.2;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7 + Math.floor(Math.random() * 900);

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
document.body.classList.toggle('touch', input.isTouch);

let game = createGame(seed);
let hud = createHud(game, input);
renderer.setWorld(game.meshes);
// A small handle for the devtools console and the headless play-test; the game never reads it.
window.__flipfall = { get game() { return game; }, input, renderer };

function boot(nextSeed) {
  game = createGame(nextSeed);
  hud = createHud(game, input);
  renderer.setWorld(game.meshes);
}

function applyLook() {
  const look = input.takeLook();
  game.player.yaw += look.dx * 0.0022;
  game.player.pitch = Math.max(-1.45, Math.min(1.45, game.player.pitch - look.dy * 0.0022));
}

function runShot(name) {
  stageShot(name, game);
  renderer.setWorld(game.meshes ?? buildMeshes(game.world));
  let painted = 0;
  function paint() {
    renderer.render(game);
    hud.update(0);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    applyLook();

    const actions = input.takeActions();
    if (actions & ACT.MUTE) game.setToast(game.audio.toggleMute() ? 'Sound off (M)' : 'Sound on (M)', 2);
    if (actions & ACT.PAUSE) {
      game.mode = game.mode === 'paused' ? 'play' : 'paused';
    }
    if (game.mode === 'paused' && actions & ACT.CONFIRM) game.mode = 'play';
    if (game.mode === 'complete' && (actions & ACT.RESPAWN || actions & ACT.CONFIRM)) {
      boot(seed + game.flips);
      accumulator = 0;
      return;
    }
    if (game.mode === 'play' && actions & ACT.RESPAWN) game.respawn();

    const clicks = input.takeClicks();
    const wheel = input.takeWheel();
    const slot = input.takeSlot();
    const cmd = {
      move: input.move(),
      jump: input.jump(),
      sprint: input.sprint(),
      clicks: game.mode === 'play' ? clicks : { mine: false, place: false },
      slot,
      wheel,
      flip: Boolean(actions & ACT.FLIP) && game.mode === 'play',
    };

    // Fixed 1/60 s simulation steps: the frame's elapsed time is spent in whole steps, so physics
    // and scoring stay identical regardless of the display's refresh rate.
    while (accumulator >= STEP) {
      game.step(STEP, cmd);
      // one-shot intents must not fire on every fixed step of a long frame
      cmd.flip = false;
      cmd.slot = undefined;
      cmd.wheel = 0;
      accumulator -= STEP;
    }

    if (game.needsRebuild) {
      game.needsRebuild = false;
      game.meshes = buildMeshes(game.world);
      renderer.setWorld(game.meshes);
    } else if (game.meshes === null) {
      game.meshes = buildMeshes(game.world);
      renderer.setWorld(game.meshes);
    }

    hud.update(STEP);
    renderer.render(game);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === 'play') game.mode = 'paused';
  });
  canvas.addEventListener('pointerdown', () => input.ensureAudio?.());
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
