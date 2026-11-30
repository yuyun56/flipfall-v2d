// Every number that shapes Flipfall Isles lives here: the size of the skybox world, the shape of
// the two islands, how the body moves, how long a day lasts, and where the three Sky Crystals wait.
// One world unit is one block; one unit of time is one second. Gameplay code reads these
// constants rather than hard-coding values, so difficulty can be retuned in one place.

export const WORLD = { x: 88, y: 72, z: 88 };
export const CHUNK = 16;
export const STEP = 1 / 60;

export const PHYS = {
  gravity: 30,
  jump: 9.4,
  speed: 6.0,
  sprint: 8.6,
  reach: 6.0,
  halfW: 0.32,
  halfH: 0.9,
  eye: 0.62,
  stepUp: 1.05,
  maxFall: 34,
};

export const FLIP_SECONDS = 0.62;
export const DAY_SECONDS = 190;
export const RESPAWN_SECONDS = 0.9;

/** The lower island, the inverted one hanging over it, and the sky-bridge tower. */
export const LOW_ISLE = { cx: 42, cz: 42, radius: 23, surface: 30 };
export const SKY_ISLE = { cx: 42, cz: 42, radius: 16, underside: 52 };
export const TOWER = { cx: 52, cz: 56, radius: 2.2, top: 57 };
export const POND = { cx: 30, cz: 36, radius: 4.5 };
export const CHASM = { x0: 44, x1: 46, z0: 44, z1: 56, floor: 16 };
export const SPAWN = { x: 36, z: 34 };

/** The three crystals of the sortie, in the order the missions name them. `where` is the HUD
 *  hint shown while that crystal is still missing. */
export const CRYSTALS = [
  { id: 'ember', name: 'Ember Crystal', color: [1.0, 0.55, 0.18], where: 'the low isle shrine' },
  { id: 'tide', name: 'Tide Crystal', color: [0.3, 0.85, 1.0], where: 'the inverted isle, under the sky' },
  { id: 'dusk', name: 'Dusk Crystal', color: [0.78, 0.48, 1.0], where: 'the top of the sky-bridge tower' },
];

export const PORTAL = { x: 36, z: 26 };

export const SCORE = { perCrystal: 1000, timePar: 150, timeBonus: 600, perBlock: 4, perFlip: 12 };
export const CRYSTAL_TAKE_RADIUS = 2.3;
export const PORTAL_RADIUS = 2.4;
