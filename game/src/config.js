// The one place CRUMBLE ISLE's numbers and block kinds live: the island's size and core depth,
// the vertical world bounds, the atlas tile for each block face and the seed of the fixed camera.
// Units are blocks; the camera's start is in blocks too.

/** The island's footprint, in blocks, across the sky. */
export const ISLAND = {
  size: 56,
  surfaceY: 9,
  coreDepth: 28,
  crystalClusters: 14,
  isletCount: 3,
};

/** The vertical extent every voxel volume shares. */
export const WORLD = {
  minY: -34,
  maxY: 26,
};

/** Air stands for every empty cell, and for everything outside a volume. */
export const AIR = 0;
export const TURF = 1;
export const DIRT = 2;
export const STONE = 3;
export const TIMBER = 4;
export const CRYSTAL = 5;

/**
 * Each block kind: its name and the atlas tile its top, side and bottom faces use.
 * Turf's sides show the grass fringe; timber's ends show rings; crystal is the same on every face.
 */
export const BLOCKS = [
  null,
  { name: 'Turf', top: 0, side: 1, bottom: 2 },
  { name: 'Dirt', top: 2, side: 2, bottom: 2 },
  { name: 'Stone', top: 3, side: 3, bottom: 3 },
  { name: 'Timber', top: 5, side: 4, bottom: 5 },
  { name: 'Crystal', top: 6, side: 6, bottom: 6 },
];

/** The blocks the hotbar will hold, in order: turf, dirt, stone, timber, crystal. */
export const HOTBAR = [TURF, DIRT, STONE, TIMBER, CRYSTAL];

/** How many atlas tiles wide the texture strip is; every tile is TILE x TILE pixels. */
export const ATLAS_TILES = 8;
export const ATLAS_TILE_PIXELS = 16;

/** Where the free camera starts and what it first frames. */
export const CAMERA = {
  start: [64, 13, 60],
  target: [0, -5, 0],
  fov: 58,
  near: 0.1,
  far: 700,
};

/** The fly camera's speed in blocks per second, and the multiplier while Shift is held. */
export const FLY_SPEED = 16;
export const FLY_BOOST = 34;
