// A block-world view over the generated volumes: world-space reads and writes, a lookup from a
// world cell back to the volume that owns it (so an edit rebuilds just that volume's mesh), and
// the top of a column for spawning. Everything outside every volume is air.

import { AIR, WORLD } from './config.js';

/** Wrap the generated island and islets in one world-space block API. */
export function createBlockWorld(generated) {
  const { volumes, island, islets } = generated;

  /** The volume whose footprint holds this world cell, or null out in the sky. */
  function volumeAt(x, y, z) {
    if (y < WORLD.minY || y > WORLD.maxY) return null;
    for (const volume of volumes) {
      const [ox, , oz] = volume.offset;
      if (x >= ox && x < ox + volume.size && z >= oz && z < oz + volume.size) return volume;
    }
    return null;
  }

  function getBlock(x, y, z) {
    const volume = volumeAt(x, y, z);
    if (!volume) return AIR;
    const [ox, , oz] = volume.offset;
    return volume.get(x - ox, y, z - oz);
  }

  /** Write one cell; returns the volume that changed, or null when the cell is out in the sky. */
  function setBlock(x, y, z, id) {
    const volume = volumeAt(x, y, z);
    if (!volume) return null;
    const [ox, , oz] = volume.offset;
    volume.set(x - ox, y, z - oz, id);
    return volume;
  }

  /** The y of the highest solid block in a column, or null when the column is empty. */
  function surfaceAt(x, z) {
    for (let y = WORLD.maxY; y >= WORLD.minY; y -= 1) {
      if (getBlock(x, y, z) !== AIR) return y;
    }
    return null;
  }

  /** Is this world cell inside one of the volumes (so it could take a block)? */
  const isInside = (x, y, z) => volumeAt(x, y, z) !== null;

  return { volumes, island, islets, getBlock, setBlock, surfaceAt, isInside };
}
