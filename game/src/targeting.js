// What the crosshair is on: a grid walk from the eye along the view direction to the first solid
// block within reach — turf, stone, crystal or a block the player set down — plus the wireframe
// box that marks that block in the scene.

import * as THREE from 'three';
import { AIR } from './config.js';

/**
 * The first solid block along a ray (Amanatides and Woo's grid walk). Returns the cell, the normal
 * of the face the ray entered through, and the distance; null when the ray only crosses air.
 */
export function raycastVoxel(world, origin, direction, maxDistance) {
  if (direction.x === 0 && direction.y === 0 && direction.z === 0) return null;

  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = Math.sign(direction.x);
  const stepY = Math.sign(direction.y);
  const stepZ = Math.sign(direction.z);
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = stepX === 0 ? Infinity : (stepX > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
  let maxY = stepY === 0 ? Infinity : (stepY > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
  let maxZ = stepZ === 0 ? Infinity : (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
  let normal = [0, 0, 0];
  let distance = 0;

  while (distance <= maxDistance) {
    if (world.getBlock(x, y, z) !== AIR) return { x, y, z, normal, distance };
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      normal = [-stepX, 0, 0];
    } else if (maxY < maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      normal = [0, -stepY, 0];
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      normal = [0, 0, -stepZ];
    }
  }
  return null;
}

/** The wireframe block marker: hidden until something is in reach. */
export function createBlockHighlight(scene) {
  const source = new THREE.BoxGeometry(1.004, 1.004, 1.004);
  const edges = new THREE.EdgesGeometry(source);
  source.dispose();

  const material = new THREE.LineBasicMaterial({
    color: 0xffe2a6,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    toneMapped: false,
  });
  const marker = new THREE.LineSegments(edges, material);
  marker.name = 'target';
  marker.visible = false;
  marker.renderOrder = 2;
  scene.add(marker);

  return {
    show(hit) {
      marker.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      marker.visible = true;
    },
    hide() {
      marker.visible = false;
    },
  };
}
