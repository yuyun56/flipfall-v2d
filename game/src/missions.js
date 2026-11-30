// The sortie's rules, kept apart from the physics: what the objective says, which crystal is
// closest, how the compass should point, and what the run is worth when the gate opens.

import { CRYSTAL_TAKE_RADIUS, PORTAL_RADIUS, SCORE } from './tuning.js';

export function remaining(crystals) {
  return crystals.filter((c) => !c.taken);
}

export function nearestCrystal(game) {
  // The sortie is a chain, not a scavenger hunt: Ember, then Tide, then Dusk.
  const crystal = game.crystals.find((c) => !c.taken);
  if (!crystal) return null;
  const distance = Math.hypot(
    crystal.pos[0] - game.player.x,
    crystal.pos[1] - game.player.y,
    crystal.pos[2] - game.player.z,
  );
  return { crystal, distance };
}

export function objectiveText(game) {
  const left = remaining(game.crystals);
  if (left.length === 0) return 'The gate is open — return to the rune gate';
  const nearest = nearestCrystal(game);
  if (!nearest) return '';
  const crystal = nearest.crystal;
  if (crystal.id === 'tide' && !game.player.flipped) return 'Press F — fall UP to the inverted isle';
  if (crystal.id === 'ember') return 'Find the Ember Crystal in the low isle shrine';
  if (crystal.id === 'tide') return 'Take the Tide Crystal from the inverted isle';
  return 'Climb the sky-bridge tower for the Dusk Crystal';
}

/** Bearing (radians, 0 = straight ahead) to the nearest crystal or, at the end, to the gate. */
export function compassBearing(game) {
  const target = remaining(game.crystals).length === 0
    ? { pos: [game.portal.pos[0], game.portal.pos[1] + 1, game.portal.pos[2]], taken: false }
    : (nearestCrystal(game)?.crystal ?? null);
  if (!target) return null;
  const dx = target.pos[0] - game.player.x;
  const dz = target.pos[2] - game.player.z;
  const worldAngle = Math.atan2(dx, -dz);
  let delta = worldAngle - game.player.yaw;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function distanceToTarget(game) {
  const nearest = nearestCrystal(game);
  if (nearest) return nearest.distance;
  const p = game.portal.pos;
  return Math.hypot(p[0] - game.player.x, p[1] - game.player.y, p[2] - game.player.z);
}

export function canTakeCrystal(game) {
  for (const crystal of game.crystals) {
    if (crystal.taken) continue;
    const d = Math.hypot(crystal.pos[0] - game.player.x, crystal.pos[1] - game.player.y + 0.4, crystal.pos[2] - game.player.z);
    if (d < CRYSTAL_TAKE_RADIUS) return crystal;
  }
  return null;
}

export function atPortal(game) {
  const p = game.portal.pos;
  return game.portal.active
    && Math.hypot(p[0] - game.player.x, p[1] + 1.4 - game.player.y, p[2] - game.player.z) < PORTAL_RADIUS;
}

export function runScore(game) {
  const crystals = game.collected * SCORE.perCrystal;
  const blocks = Math.min(game.mined, 120) * SCORE.perBlock;
  const flips = game.flips * SCORE.perFlip;
  const timeLeft = Math.max(0, SCORE.timePar - game.elapsed);
  const speed = game.complete ? Math.round(SCORE.timeBonus * Math.min(1, timeLeft / SCORE.timePar)) : 0;
  return {
    crystals,
    blocks,
    flips,
    speed,
    total: crystals + blocks + flips + speed,
    time: game.elapsed,
  };
}
