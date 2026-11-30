// Voxel raycasting (Amanatides & Woo): the block under the crosshair and the face it was hit on.

export function raycast(world, origin, dir, maxDist) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : -1;
  const stepY = dir.y > 0 ? 1 : -1;
  const stepZ = dir.z > 0 ? 1 : -1;

  const tDeltaX = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
  const tDeltaY = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
  const tDeltaZ = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);

  let tMaxX = dir.x === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX;
  let tMaxY = dir.y === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY;
  let tMaxZ = dir.z === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ;

  let normal = [0, 0, 0];
  if (world.solid(x, y, z)) return { x, y, z, normal };

  let guard = 0;
  while (guard++ < 256) {
    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        x += stepX; normal = [-stepX, 0, 0]; tMaxX += tDeltaX;
      } else {
        z += stepZ; normal = [0, 0, -stepZ]; tMaxZ += tDeltaZ;
      }
    } else if (tMaxY < tMaxZ) {
      y += stepY; normal = [0, -stepY, 0]; tMaxY += tDeltaY;
    } else {
      z += stepZ; normal = [0, 0, -stepZ]; tMaxZ += tDeltaZ;
    }
    if (tMaxX > maxDist && tMaxY > maxDist && tMaxZ > maxDist) break;
    if (world.solid(x, y, z)) return { x, y, z, normal };
  }
  return null;
}
