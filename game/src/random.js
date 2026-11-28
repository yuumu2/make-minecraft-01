// Seeded randomness for FALLAWAY ISLE: one small deterministic generator for every random choice
// the world and its textures make, and smooth 2D value noise (plus fBm) so the same seed always
// builds the same island. Generation never calls Math.random; only a restart asks for a fresh seed.

/** A mulberry32 generator: call it for the next float in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable hash of one lattice point, in [0, 1). */
function lattice(seed, x, y) {
  let h = seed ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Smoothly interpolated value noise in [0, 1) at a continuous 2D point. */
export function noise2(seed, x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const a = lattice(seed, xi, yi);
  const b = lattice(seed, xi + 1, yi);
  const c = lattice(seed, xi, yi + 1);
  const d = lattice(seed, xi + 1, yi + 1);
  const top = a + (b - a) * u;
  const bottom = c + (d - c) * u;
  return top + (bottom - top) * v;
}

/** Fractal value noise in [0, 1): octaves of noise2 at doubling frequency, each half the weight. */
export function fbm2(seed, x, y, octaves = 4) {
  let total = 0;
  let amplitude = 1;
  let frequency = 1;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += noise2(seed + octave * 1013, x * frequency, y * frequency) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / weight;
}

/** A fresh 32-bit seed for a restart. */
export function randomSeed() {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

/** An integer seed from a URL value, or a fresh one when it is missing or not a whole number. */
export function seedFromParam(value) {
  const parsed = Number.parseInt(value ?? '', 10);
  if (Number.isInteger(parsed)) return parsed >>> 0;
  return Math.floor(Math.random() * 4294967296) >>> 0;
}
