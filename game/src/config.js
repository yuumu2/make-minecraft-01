// The one place FALLAWAY ISLE's numbers and block kinds live: the island's size and core depth,
// the vertical world bounds, the atlas tile for each block face, the player's body and reach,
// the staging camera, the crumble clock and the two seconds of premonition before each slice.
// Units are blocks; positions are in blocks too.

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

/** The blocks the hotbar holds, in order: turf, dirt, stone, timber, crystal. */
export const HOTBAR = [TURF, DIRT, STONE, TIMBER, CRYSTAL];

/**
 * What the player starts carrying. The island itself has no timber, so the hotbar must hand out a
 * starter stack of each kind: building is part of play from the first click, and every slot can be
 * spent and refilled by mining.
 */
export const START_COUNTS = {
  [TURF]: 24,
  [DIRT]: 24,
  [STONE]: 24,
  [TIMBER]: 12,
  [CRYSTAL]: 6,
};

/** How many atlas tiles wide the texture strip is; every tile is TILE x TILE pixels. */
export const ATLAS_TILES = 8;
export const ATLAS_TILE_PIXELS = 16;

/** The player: a 0.6-wide, 1.8-tall body with its eyes at 1.62 blocks, and a 5.5-block reach. */
export const PLAYER = {
  halfWidth: 0.3,
  height: 1.8,
  eye: 1.62,
  walkSpeed: 4.6,
  sprintSpeed: 7.4,
  jumpSpeed: 8.2,
  gravity: 26,
  reach: 5.5,
};

/** Where the staging camera starts and what it frames; the player spawns on the island's surface. */
export const CAMERA = {
  start: [64, 13, 60],
  target: [0, -5, 0],
  fov: 58,
  near: 0.1,
  far: 700,
};

/** The run: how many crystal shards save the isle, and the height a fall becomes a loss. */
export const RUN = {
  shardGoal: 10,
  fallY: -22,
};

/**
 * The crumble: the island's safe radius (blocks from its centre) starts wide, then every tick of
 * the clock it loses a slice, and the wait between ticks shortens. Twenty ticks take the radius
 * from the rim to nothing in about 110 seconds.
 *
 * The last `warnSeconds` before a slice, the doomed rim shivers and glows red: `warnSpan` is how
 * far past the safe radius that premonition reaches, so a bridge built out over the sky is warned
 * too, but the crystal islets far out are not.
 */
export const CRUMBLE = {
  startRadius: 26,
  step: 1.3,
  firstDelay: 8,
  delayFactor: 0.95,
  minDelay: 2.6,
  warnSeconds: 2,
  warnSpan: 18,
};

/** The falling chunks the crumble sheds: how many can fly at once, and how they fall. */
export const DEBRIS = {
  capacity: 240,
  gravity: 17,
  life: 3.2,
};

/** Each block kind's average colour, for the tint of a falling crumble chunk. */
export const BLOCK_TINTS = {
  [TURF]: 0x5c9c45,
  [DIRT]: 0x7b5333,
  [STONE]: 0x7b7f8b,
  [TIMBER]: 0x7a522f,
  [CRYSTAL]: 0x48c4cd,
};
