// The voxel store: a sparse map of integer cell -> block id, plus the set of cells that are
// original isle (the integrity denominator ignores anything the player builds).

export class World {
  constructor() {
    this.cells = new Map();
    this.island = new Set();
    this.initialIsland = 0;
  }

  static key(x, y, z) {
    return x + ',' + y + ',' + z;
  }

  get(x, y, z) {
    return this.cells.get(World.key(x, y, z)) ?? 0;
  }

  solid(x, y, z) {
    return this.get(x, y, z) !== 0;
  }

  set(x, y, z, id, isIsland = false) {
    const k = World.key(x, y, z);
    if (id === 0) {
      this.cells.delete(k);
      this.island.delete(k);
      return;
    }
    this.cells.set(k, id);
    if (isIsland) this.island.add(k);
    else this.island.delete(k);
  }

  exposed(x, y, z) {
    return (
      !this.solid(x + 1, y, z) || !this.solid(x - 1, y, z) ||
      !this.solid(x, y + 1, z) || !this.solid(x, y - 1, z) ||
      !this.solid(x, y, z + 1) || !this.solid(x, y, z - 1)
    );
  }

  integrity() {
    return this.initialIsland === 0 ? 0 : this.island.size / this.initialIsland;
  }

  *entries() {
    for (const [key, id] of this.cells) {
      const [x, y, z] = key.split(',');
      yield [Number(x), Number(y), Number(z), id];
    }
  }
}
