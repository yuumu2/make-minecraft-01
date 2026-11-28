// FALLAWAY ISLE's world generation, all from a seed: the 56x56 heightmap island sitting on a tapering
// stone core, crystal veins buried in that core with a few glinting on the underside, and three small
// floating islets that each hold crystal. Every volume is a flat Uint8Array of block ids; nothing here
// knows what a mesh or a renderer is, and the crumble clears cells straight on the volume it is given.

import { AIR, CRYSTAL, DIRT, ISLAND, STONE, TURF, WORLD } from './config.js';
import { createRandom, fbm2 } from './random.js';

const SPAN = WORLD.maxY - WORLD.minY + 1;
const EMPTY = -32768;

/**
 * One voxel volume: its cells, the world origin of its footprint, and each column's top and bottom.
 * Cells are indexed with world y (config's vertical bounds) and local x/z, so `offset` only shifts
 * the footprint across the sky.
 */
function createVolume(size, x0, z0) {
  const cells = new Uint8Array(size * size * SPAN);
  const tops = new Int16Array(size * size).fill(EMPTY);
  const bottoms = new Int16Array(size * size).fill(EMPTY);

  const index = (x, y, z) => ((y - WORLD.minY) * size + z) * size + x;
  const inside = (x, y, z) => x >= 0 && z >= 0 && x < size && z < size && y >= WORLD.minY && y <= WORLD.maxY;
  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);
  const set = (x, y, z, id) => {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
  };
  const column = (x, z) => z * size + x;
  const topAt = (x, z) => (x >= 0 && z >= 0 && x < size && z < size ? tops[column(x, z)] : EMPTY);
  const bottomAt = (x, z) => (x >= 0 && z >= 0 && x < size && z < size ? bottoms[column(x, z)] : EMPTY);

  return { size, cells, offset: [x0, 0, z0], get, set, topAt, bottomAt, tops, bottoms, column };
}

/** Grow a roughly spherical crystal vein through stone cells around (x, y, z). */
function growCrystal(volume, x, y, z, radius) {
  const reach = Math.ceil(radius);
  for (let dy = -reach; dy <= reach; dy += 1) {
    for (let dz = -reach; dz <= reach; dz += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        if (dx * dx + dy * dy + dz * dz > radius * radius + 0.4) continue;
        if (volume.get(x + dx, y + dy, z + dz) === STONE) volume.set(x + dx, y + dy, z + dz, CRYSTAL);
      }
    }
  }
}

/** Scatter crystal veins through the island's core, then let a few break the underside as glints. */
function seedCrystalVeins(volume, seed) {
  const random = createRandom((seed ^ 0x51ed270b) >>> 0);
  const size = volume.size;
  let clusters = 0;
  for (let attempt = 0; attempt < 900 && clusters < ISLAND.crystalClusters; attempt += 1) {
    const nx = random() * 2 - 1;
    const nz = random() * 2 - 1;
    if (nx * nx + nz * nz > 0.74 * 0.74) continue;
    const x = Math.floor((nx * 0.5 + 0.5) * size);
    const z = Math.floor((nz * 0.5 + 0.5) * size);
    const top = volume.topAt(x, z);
    const bottom = volume.bottomAt(x, z);
    if (top === EMPTY || bottom === EMPTY || top - bottom < 10) continue;
    const y = Math.round(bottom + 4 + random() * Math.max(1, top - bottom - 10));
    if (volume.get(x, y, z) !== STONE) continue;
    growCrystal(volume, x, y, z, 1 + Math.floor(random() * 2));
    clusters += 1;
  }
  // Glints: crystal knots low on the keel, breaking its surface so the core's treasure is visible.
  for (let glint = 0; glint < 10; glint += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 0.1 + random() * 0.6;
    const x = Math.floor((Math.cos(angle) * radius * 0.5 + 0.5) * size);
    const z = Math.floor((Math.sin(angle) * radius * 0.5 + 0.5) * size);
    const bottom = volume.bottomAt(x, z);
    const top = volume.topAt(x, z);
    if (bottom === EMPTY || top === EMPTY) continue;
    const rise = 1 + Math.floor(random() * Math.max(1, Math.min(6, top - bottom - 4)));
    growCrystal(volume, x, bottom + rise, z, 1.1 + random() * 0.7);
  }
  // Seams: crystal just under the turf at the rim, where the cliff face will show it.
  for (let seam = 0; seam < 5; seam += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 0.76 + random() * 0.18;
    const x = Math.floor((Math.cos(angle) * radius * 0.5 + 0.5) * size);
    const z = Math.floor((Math.sin(angle) * radius * 0.5 + 0.5) * size);
    const top = volume.topAt(x, z);
    if (top === EMPTY) continue;
    const atRim = volume.topAt(x + 1, z) === EMPTY || volume.topAt(x - 1, z) === EMPTY
      || volume.topAt(x, z + 1) === EMPTY || volume.topAt(x, z - 1) === EMPTY;
    if (!atRim) continue;
    volume.set(x, top - 1, z, CRYSTAL);
    volume.set(x, top - 2, z, CRYSTAL);
  }
  return clusters;
}

/** Build the main island: a ragged elliptical heightmap over a cone of stone. */
function generateMainIsland(seed) {
  const size = ISLAND.size;
  const volume = createVolume(size, -size / 2, -size / 2);
  const half = size / 2;

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5) / half - 1;
      const nz = (z + 0.5) / half - 1;
      const distance = Math.hypot(nx, nz);
      const wobble = (fbm2(seed + 7, x * 0.085, z * 0.085, 3) - 0.5) * 0.3;
      if (distance + wobble >= 0.985) continue;

      const ridge = fbm2(seed, x * 0.06, z * 0.06, 4) - 0.5;
      const detail = fbm2(seed + 29, x * 0.17, z * 0.17, 3) - 0.5;
      const rim = Math.max(0, distance - 0.75);
      const top = Math.round(ISLAND.surfaceY + (1 - distance * distance) * 5 + ridge * 10 + detail * 2.5 - rim * 8);
      const core = fbm2(seed + 13, x * 0.1, z * 0.1, 3) - 0.5;
      const bottom = Math.round(-Math.pow(1 - distance, 1.45) * ISLAND.coreDepth + core * 4 + (1 - distance) * 2);
      if (top <= bottom) continue;

      for (let y = bottom; y <= top; y += 1) {
        const depth = top - y;
        volume.set(x, y, z, depth === 0 ? TURF : depth <= 2 ? DIRT : STONE);
      }
      volume.tops[volume.column(x, z)] = top;
      volume.bottoms[volume.column(x, z)] = bottom;
    }
  }

  seedCrystalVeins(volume, seed);
  return volume;
}

/** The three islets' placements around the island: angle, distance, height and radius in blocks. */
const ISLET_LAYOUT = [
  { angle: 1.35, distance: 52, y: -8, radius: 3.8 },
  { angle: 3.0, distance: 45, y: 21, radius: 4.0 },
  { angle: 5.1, distance: 47, y: 5, radius: 4.8 },
];

/** Build one small floating islet: turf over dirt over a little stone keel, with crystal in its heart. */
function generateIslet(seed, spec, index) {
  const size = Math.ceil(spec.radius) * 2 + 2;
  const center = Math.round(Math.cos(spec.angle) * spec.distance);
  const centerZ = Math.round(Math.sin(spec.angle) * spec.distance);
  const volume = createVolume(size, center - size / 2, centerZ - size / 2);
  const half = size / 2;

  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5) / half - 1;
      const nz = (z + 0.5) / half - 1;
      const distance = Math.hypot(nx, nz);
      const wobble = (fbm2(seed + 31 + index, x * 0.35, z * 0.35, 2) - 0.5) * 0.22;
      if (distance + wobble >= 0.95) continue;

      const top = Math.round(spec.y + (1 - distance * distance) * 2.2 + (fbm2(seed + 57 + index, x * 0.3, z * 0.3, 2) - 0.5) * 2);
      const bottom = Math.round(spec.y - Math.pow(1 - distance, 1.4) * 8 - 1);
      if (top <= bottom) continue;

      for (let y = bottom; y <= top; y += 1) {
        const depth = top - y;
        volume.set(x, y, z, depth === 0 ? TURF : depth <= 1 ? DIRT : STONE);
      }
      volume.tops[volume.column(x, z)] = top;
      volume.bottoms[volume.column(x, z)] = bottom;
    }
  }

  // Each islet keeps crystal in its heart and lets a short crystal spire break its crown, so the
  // goal is visible from the air before anyone mines.
  const random = createRandom((seed + 977 * (index + 1)) >>> 0);
  const heartX = Math.floor(half + (random() - 0.5) * 2);
  const heartZ = Math.floor(half + (random() - 0.5) * 2);
  const top = volume.topAt(heartX, heartZ);
  if (top !== EMPTY) {
    volume.set(heartX, top - 2, heartZ, CRYSTAL);
    volume.set(heartX + 1, top - 2, heartZ, CRYSTAL);
    volume.set(heartX, top + 1, heartZ, CRYSTAL);
    volume.set(heartX, top + 2, heartZ, CRYSTAL);
  }

  return volume;
}

/** Generate the whole sky scene from a seed: the main island, its islets and the crystal they hold. */
export function generateWorld(seed) {
  const island = generateMainIsland(seed);
  const islets = ISLET_LAYOUT.slice(0, ISLAND.isletCount).map((spec, index) => generateIslet(seed, spec, index));

  const volumes = [island, ...islets];
  let crystalBlocks = 0;
  // Every crystal cell the seed made, in world coordinates: each one pays out a shard once, so a
  // crystal mined from the hotbar and put back down can never be farmed for shards.
  const crystalCells = new Set();
  for (const volume of volumes) {
    const [ox, , oz] = volume.offset;
    for (let y = WORLD.minY; y <= WORLD.maxY; y += 1) {
      for (let z = 0; z < volume.size; z += 1) {
        for (let x = 0; x < volume.size; x += 1) {
          if (volume.get(x, y, z) !== CRYSTAL) continue;
          crystalBlocks += 1;
          crystalCells.add(`${ox + x},${y},${oz + z}`);
        }
      }
    }
  }

  return { seed, island, islets, volumes, crystalBlocks, crystalCells };
}
