// The sky's clock: one sun that rises over the low isle and sets behind the tower, with the light,
// fog and star colours derived from where it is. Pure functions of time, so a seed and a time
// always paint the same frame.

import { DAY_SECONDS } from './tuning.js';

const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const DAY = {
  zenith: [0.2, 0.44, 0.86],
  horizon: [0.66, 0.82, 0.97],
  ground: [0.3, 0.42, 0.56],
  light: [1.0, 0.98, 0.94],
  sun: [1.0, 0.95, 0.84],
};
const DUSK = {
  zenith: [0.24, 0.24, 0.52],
  horizon: [0.96, 0.58, 0.36],
  ground: [0.28, 0.24, 0.34],
  light: [0.95, 0.74, 0.58],
  sun: [1.0, 0.62, 0.3],
};
const NIGHT = {
  zenith: [0.02, 0.03, 0.09],
  horizon: [0.06, 0.08, 0.19],
  ground: [0.03, 0.04, 0.09],
  light: [0.3, 0.36, 0.58],
  sun: [0.35, 0.42, 0.7],
};

export function skyAt(time) {
  const phase = ((time / DAY_SECONDS) % 1 + 1) % 1;
  const angle = (phase - 0.25) * Math.PI * 2;
  // The sun rises over the far rim (in front of the spawn) and sets behind the tower, so dawn and
  // dusk both throw colour across the isles instead of behind the camera.
  const sunDir = [Math.cos(angle) * 0.6, Math.sin(angle), Math.cos(angle) * 0.62];
  const altitude = sunDir[1];
  const daylight = clamp01((altitude + 0.12) / 0.5);
  const dusk = clamp01(1 - Math.abs(altitude) / 0.34) * clamp01((altitude + 0.3) / 0.3);

  let zenith = mix3(NIGHT.zenith, DAY.zenith, daylight);
  let horizon = mix3(NIGHT.horizon, DAY.horizon, daylight);
  let ground = mix3(NIGHT.ground, DAY.ground, daylight);
  let light = mix3(NIGHT.light, DAY.light, daylight);
  const sunColor = mix3(NIGHT.sun, DAY.sun, daylight);

  zenith = mix3(zenith, DUSK.zenith, dusk * 0.7);
  horizon = mix3(horizon, DUSK.horizon, dusk * 0.85);
  ground = mix3(ground, DUSK.ground, dusk * 0.7);
  light = mix3(light, DUSK.light, dusk * 0.55);

  // The crystals throw their own light, but the world's shadows deepen at night.
  const lightBoost = 1 + dusk * 0.12;
  return {
    phase,
    sunDir,
    daylight,
    dusk,
    night: 1 - daylight,
    zenith,
    horizon,
    ground,
    light: [light[0] * lightBoost, light[1] * lightBoost, light[2] * lightBoost],
    sunColor,
    fog: horizon,
    fogDensity: 0.0058 + (1 - daylight) * 0.002,
  };
}

/** A short, readable name for the current hour, shown beside the clock in the HUD. */
export function timeName(phase) {
  if (phase < 0.2 || phase >= 0.86) return 'Night';
  if (phase < 0.32) return 'Dawn';
  if (phase < 0.62) return 'Day';
  if (phase < 0.74) return 'Dusk';
  return 'Twilight';
}
