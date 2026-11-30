// Tuning constants for FALLAWAY ISLE. Everything that changes how the game feels lives here.

export const SEED = 7;
export const SHARDS_TO_WIN = 10;

export const PLAYER = {
  height: 1.8,
  eye: 1.6,
  radius: 0.3,
  walk: 4.3,
  sprint: 7.0,
  jump: 7.4,
  gravity: 23,
  reach: 6,
};

export const SHED = {
  first: 8.5,        // seconds before the first rim falls
  min: 3.0,          // the fastest the schedule gets
  speedUp: 0.93,     // each shed shortens the next interval by this much
  telegraph: 2.0,    // seconds of trembling red warning before a shed
  radiusStep: 0.62,  // how much the safe radius shrinks each shed
  base: 26,          // blocks torn away in the first shed
  growth: 2,         // extra blocks per later shed
  minRadius: 0.8,
};

export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  TIMBER: 4,
  CRYSTAL: 5,
};

// The five hotbar blocks, in hotbar order. `top` and `side` colours feed the mesher's
// shading and the hotbar swatches.
export const BLOCK_TYPES = [
  { id: BLOCK.GRASS, key: 'grass', name: 'Turf', top: '#79b84c', side: '#5c8c3a', swatch: '#6fae46' },
  { id: BLOCK.DIRT, key: 'dirt', name: 'Loam', top: '#8a5a34', side: '#71472a', swatch: '#7d5130' },
  { id: BLOCK.STONE, key: 'stone', name: 'Stone', top: '#8f9099', side: '#74757e', swatch: '#85868f' },
  { id: BLOCK.TIMBER, key: 'timber', name: 'Timber', top: '#b07a45', side: '#8d5d33', swatch: '#a06c3c' },
  { id: BLOCK.CRYSTAL, key: 'crystal', name: 'Crystal', top: '#7df0e0', side: '#4bc4c9', swatch: '#63ddd8' },
];

export const BLOCK_BY_ID = new Map(BLOCK_TYPES.map((t) => [t.id, t]));
export const BLOCK_BY_KEY = new Map(BLOCK_TYPES.map((t) => [t.key, t]));

export const START_INVENTORY = { grass: 14, dirt: 14, stone: 10, timber: 18, crystal: 2 };

export const COLORS = {
  sun: 0xffc078,
  horizon: 0xff8a4e,
  skyMid: 0x8a4470,
  skyTop: 0x241340,
  fog: 0xf08a5c,
};

export const LOOK_SENSITIVITY = 0.0022;
