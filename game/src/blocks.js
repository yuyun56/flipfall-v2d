// The island's palette. Every block owns its name, the colours its top, side and bottom faces are
// painted with, and its flags: solid, cuttable, glowing, translucent, or the kind of ground that
// gives way under a step. Nothing here is borrowed: turf, loam, basalt, dusk-turf, springstone...
// Blocks are addressed by the numeric ids below; AIR (0) and WATER are the two non-solid entries,
// so isSolid() is the single gate every collision and placement check goes through.

export const AIR = 0;
export const TURF = 1;
export const LOAM = 2;
export const BASALT = 3;
export const TIMBER = 4;
export const CHALK = 5;
export const SPRING = 6;
export const DUSK_TURF = 7;
export const DUSK_LOAM = 8;
export const SHALE = 9;
export const RUNE = 10;
export const WATER = 11;

export const BLOCK = [
  { id: AIR, name: 'air', solid: false },
  { id: TURF, name: 'turf', top: '#67a94b', side: '#7d5a39', bottom: '#5f4429', cut: true },
  { id: LOAM, name: 'loam', top: '#7d5a39', side: '#74522f', bottom: '#654627', cut: true },
  { id: BASALT, name: 'basalt', top: '#949aa6', side: '#7f8591', bottom: '#6a707b', cut: true },
  { id: TIMBER, name: 'timber', top: '#c0965d', side: '#ab8250', bottom: '#946f43', cut: true },
  { id: CHALK, name: 'chalk', top: '#eff2f7', side: '#dbe0e9', bottom: '#c6ccd8', cut: true },
  { id: SPRING, name: 'springstone', top: '#3ce0c4', side: '#2fb9a6', bottom: '#2fb9a6', glow: 1, cut: true },
  { id: DUSK_TURF, name: 'dusk turf', top: '#8d76e8', side: '#6a55b4', bottom: '#5f4ba6', cut: true },
  { id: DUSK_LOAM, name: 'dusk loam', top: '#5d5194', side: '#4f4580', bottom: '#443b6c', cut: true },
  { id: SHALE, name: 'shale', top: '#a9805a', side: '#96704e', bottom: '#846246', crumble: true, cut: true },
  { id: RUNE, name: 'runestone', top: '#5a4c96', side: '#6c5bb0', bottom: '#4a3f7c', glow: 1, cut: true },
  { id: WATER, name: 'water', top: '#2f78c8', side: '#2a6cb4', bottom: '#2a6cb4', liquid: true, see: 0.72 },
];

/** The blocks the hotbar offers, in key order 1..5. */
export const HOTBAR = [TURF, LOAM, BASALT, TIMBER, CHALK];

/** Face-normal colour shade, so unlit cubes still read as cubes: the top face keeps full
 *  brightness and the bottom is dimmed hardest, which gives even-overcast faces their depth. */
export const FACE_SHADE = { top: 1.0, bottom: 0.68, x: 0.82, z: 0.7 };

export function isSolid(id) {
  return BLOCK[id] !== undefined && BLOCK[id].solid !== false && id !== AIR && id !== WATER;
}

export function isLiquid(id) {
  return id === WATER;
}
