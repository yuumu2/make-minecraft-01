// Seeded isle generation: the main disc, three floating islets (one high, with a crystal on
// top), embedded crystal seams and the ten collectable shards.
import { BLOCK, SEED } from './config.js';
import { World } from './world.js';
import { mulberry32, noise2 } from './random.js';

const MAIN_RADIUS = 15.5;

const ISLETS = [
  { x: 23, z: 3, top: 6, radius: 3.4, crystal: true },
  { x: -20, z: -8, top: 4, radius: 2.8, crystal: false },
  { x: 5, z: -23, top: 5, radius: 2.6, crystal: false },
];

/** The y of the first empty cell above the column's highest block, or null when empty. */
export function surfaceY(world, x, z, from = 16, to = -16) {
  for (let y = from; y >= to; y--) {
    if (world.solid(x, y, z)) return y + 1;
  }
  return null;
}

function fillDisc(world, cx, cz, radius, top, depth) {
  const r0 = Math.ceil(radius) + 1;
  for (let x = Math.floor(cx) - r0; x <= Math.floor(cx) + r0; x++) {
    for (let z = Math.floor(cz) - r0; z <= Math.floor(cz) + r0; z++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d > radius + (noise2(x * 0.7, z * 0.7, 9) * 2 - 1) * 0.7) continue;
      const cellsDeep = Math.max(1, Math.round(depth * (1 - (d / (radius + 1)) * 0.55)));
      for (let i = 0; i < cellsDeep; i++) {
        const y = top - i;
        const id = i === 0 ? BLOCK.GRASS : i < 3 ? BLOCK.DIRT : BLOCK.STONE;
        world.set(x, y, z, id, true);
      }
    }
  }
}

export function generateWorld(seed = SEED) {
  const world = new World();
  const rng = mulberry32(seed);

  // --- the main disc: a noisy rim, domed surface, lens-shaped underside
  for (let x = -19; x <= 19; x++) {
    for (let z = -19; z <= 19; z++) {
      const d = Math.hypot(x, z);
      const edge = MAIN_RADIUS + (noise2(x * 0.17 + 11, z * 0.17 + 3, seed) * 2 - 1) * 2.5;
      if (d > edge) continue;
      const bump = noise2(x * 0.11 + 4, z * 0.11 + 7, seed);
      const top = Math.round(1.7 * bump - 0.4 + Math.cos(d * 0.37) * 0.7);
      const depth = Math.max(1, Math.round(2 + (1 - d / edge) * 5 + noise2(x * 0.3, z * 0.3, seed + 2) * 2));
      for (let y = top; y > top - depth; y--) {
        const id = y === top ? BLOCK.GRASS : y > top - 3 ? BLOCK.DIRT : BLOCK.STONE;
        world.set(x, y, z, id, true);
      }
    }
  }

  // --- crystal seams just under the turf, worth digging for
  const seams = [[-4, 3], [5, -2], [2, 8], [-8, -5]];
  for (const [sx, sz] of seams) {
    const y = surfaceY(world, sx, sz);
    if (y !== null && y - 1 > -12) world.set(sx, y - 1, sz, BLOCK.CRYSTAL, true);
  }

  // --- islets
  for (const isle of ISLETS) {
    fillDisc(world, isle.x, isle.z, isle.radius, isle.top, 3);
    if (isle.crystal) world.set(isle.x, isle.top + 1, isle.z, BLOCK.CRYSTAL, true);
  }

  // --- spawn on the crown of the main isle
  const spawnY = surfaceY(world, 0, 0) ?? 2;
  const spawn = { x: 0.5, y: spawnY, z: 0.5 };

  // --- thirteen shards: ten scattered on the main isle, one on each islet. Ten wins, so a
  // shard lost to the sky does not end the run.
  const shards = [];
  const spots = [];
  let guard = 0;
  while (spots.length < 10 && guard++ < 400) {
    const a = rng() * Math.PI * 2;
    const r = 3.5 + rng() * 8.5;
    const x = Math.round(Math.cos(a) * r);
    const z = Math.round(Math.sin(a) * r);
    const y = surfaceY(world, x, z);
    if (y === null || y < -6) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.4)) continue;
    if (Math.hypot(x, z) < 2.5) continue;
    spots.push({ x, z, y });
  }
  for (const s of spots) {
    shards.push({ x: s.x + 0.5, y: s.y + 0.95, z: s.z + 0.5 });
  }
  for (const isle of ISLETS) {
    shards.push({ x: isle.x + 0.5, y: isle.top + 2.0, z: isle.z + 0.5 });
  }

  world.initialIsland = world.island.size;
  return { world, spawn, shards, islets: ISLETS, radius: MAIN_RADIUS, seed };
}

/**
 * A row of timber planks from the isle's rim outward, climbing gently toward a floating islet.
 * Used by the staged "play" screenshot scene.
 */
export function buildBridge(world, fromX, fromZ, toX, toZ, level, steps = 12, width = 2) {
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 0 : i / (steps - 1);
    const x = Math.round(fromX + (toX - fromX) * t);
    const z = Math.round(fromZ + (toZ - fromZ) * t);
    const y = level + Math.floor(i / 3);
    for (let w = 0; w < width; w++) {
      world.set(x, y, z + w, BLOCK.TIMBER, false);
    }
  }
}
