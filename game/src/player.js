// The person on the isle: a first-person body that walks under gravity and collides with blocks
// one axis at a time, plus the free-fly staging camera on F for looking the world over. The camera
// eye rides the body, and mouse movement (pointer-locked) turns the view. A fall is not corrected
// here: main.js turns a body below the isle into a lost round.

import * as THREE from 'three';
import { AIR, FLY_BOOST, FLY_SPEED, PLAYER } from './config.js';

const LOOK_SENSITIVITY = 0.0022;
const PITCH_LIMIT = Math.PI * 0.495;
const SKIN = 0.0001;
const MAX_STEP = 0.1;
const MAX_FALL = 48;

/**
 * Where the person starts: feet on the highest block of the island's middle column, or of the
 * nearest column with ground if the middle is a hole.
 */
export function findSpawn(world) {
  let spawnX = 0;
  let spawnZ = 0;
  let top = world.surfaceAt(spawnX, spawnZ);
  for (let radius = 1; top === null && radius <= 8; radius += 1) {
    for (let dz = -radius; dz <= radius && top === null; dz += 1) {
      for (let dx = -radius; dx <= radius && top === null; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        const candidate = world.surfaceAt(dx, dz);
        if (candidate !== null) {
          spawnX = dx;
          spawnZ = dz;
          top = candidate;
        }
      }
    }
  }
  return new THREE.Vector3(spawnX + 0.5, (top ?? 10) + 1 + SKIN, spawnZ + 0.5);
}

/** A first-person walking body and the debug fly view that shares its camera. */
export function createPlayer(world, camera, input) {
  const feet = findSpawn(world);
  const velocity = new THREE.Vector3();
  const savedFeet = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const wish = new THREE.Vector3();

  let yaw = 0;
  let pitch = -0.16;
  let grounded = false;
  let flying = false;

  camera.rotation.order = 'YXZ';

  /** Is the body's box overlapping any solid cell at this position? */
  function collides(px, py, pz) {
    const minX = Math.floor(px - PLAYER.halfWidth + SKIN);
    const maxX = Math.floor(px + PLAYER.halfWidth - SKIN);
    const minY = Math.floor(py + SKIN);
    const maxY = Math.floor(py + PLAYER.height - SKIN);
    const minZ = Math.floor(pz - PLAYER.halfWidth + SKIN);
    const maxZ = Math.floor(pz + PLAYER.halfWidth - SKIN);
    for (let y = minY; y <= maxY; y += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (world.getBlock(x, y, z) !== AIR) return true;
        }
      }
    }
    return false;
  }

  /** Would a block at this cell intersect the body's box where it stands now? */
  function overlapsBody(x, y, z) {
    return feet.x - PLAYER.halfWidth < x + 1 && feet.x + PLAYER.halfWidth > x
      && feet.y < y + 1 && feet.y + PLAYER.height > y
      && feet.z - PLAYER.halfWidth < z + 1 && feet.z + PLAYER.halfWidth > z;
  }

  /**
   * A one-block rise in the turf is something a person steps over rather than a wall: when a
   * horizontal step is blocked and the body is on the ground, try the same move lifted up to just
   * above a block. Returns true when the move fits at that height.
   */
  function tryStep(axis, step, canStep) {
    if (!canStep) return false;
    const startX = feet.x;
    const startY = feet.y;
    const startZ = feet.z;
    const LIFTS = 17; // up to 1.02 blocks; counted to avoid float drift stopping short of a full block
    for (let liftIndex = 1; liftIndex <= LIFTS; liftIndex += 1) {
      const lift = liftIndex * 0.06;
      feet.y = startY + lift;
      feet[axis] += step;
      if (!collides(feet.x, feet.y, feet.z)) {
        // Settle onto the step's top so the camera does not float a block above the view.
        while (feet.y - 0.02 > startY && !collides(feet.x, feet.y - 0.02, feet.z)) feet.y -= 0.02;
        return true;
      }
      feet[axis] -= step;
    }
    feet.set(startX, startY, startZ);
    return false;
  }

  /**
   * Move the body along one axis in small steps and, if a step lands in a block, put it back
   * against that block's face and stop that axis. Stepping keeps fast falls out of walls.
   */
  function moveAxis(axis, amount, canStep) {
    if (amount === 0) return;
    const steps = Math.ceil(Math.abs(amount) / MAX_STEP);
    const step = amount / steps;
    for (let index = 0; index < steps; index += 1) {
      feet[axis] += step;
      if (!collides(feet.x, feet.y, feet.z)) continue;

      if (axis !== 'y' && tryStep(axis, step, canStep)) continue;

      if (axis === 'x') {
        feet.x = step > 0
          ? Math.floor(feet.x + PLAYER.halfWidth) - PLAYER.halfWidth - SKIN
          : Math.floor(feet.x - PLAYER.halfWidth) + 1 + PLAYER.halfWidth + SKIN;
      } else if (axis === 'z') {
        feet.z = step > 0
          ? Math.floor(feet.z + PLAYER.halfWidth) - PLAYER.halfWidth - SKIN
          : Math.floor(feet.z - PLAYER.halfWidth) + 1 + PLAYER.halfWidth + SKIN;
      } else if (step < 0) {
        feet.y = Math.floor(feet.y) + 1 + SKIN;
        grounded = true;
      } else {
        feet.y = Math.floor(feet.y + PLAYER.height) - PLAYER.height - SKIN;
      }
      velocity[axis] = 0;
      return;
    }
  }

  function applyCamera() {
    camera.position.set(feet.x, feet.y + PLAYER.eye, feet.z);
    camera.rotation.set(pitch, yaw, 0);
  }

  function updateWalk(delta) {
    const sprinting = input.held.has('ShiftLeft') || input.held.has('ShiftRight');
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;

    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    wish.set(0, 0, 0);
    if (input.held.has('KeyW')) wish.add(forward);
    if (input.held.has('KeyS')) wish.sub(forward);
    if (input.held.has('KeyD')) wish.add(right);
    if (input.held.has('KeyA')) wish.sub(right);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar(speed);

    velocity.x = wish.x;
    velocity.z = wish.z;
    if (input.held.has('Space') && grounded) velocity.y = PLAYER.jumpSpeed;
    velocity.y = Math.max(velocity.y - PLAYER.gravity * delta, -MAX_FALL);

    const canStep = grounded;
    grounded = false;
    moveAxis('x', velocity.x * delta, canStep);
    moveAxis('z', velocity.z * delta, canStep);
    moveAxis('y', velocity.y * delta, canStep);
  }

  function updateFly(delta) {
    const sprinting = input.held.has('ShiftLeft') || input.held.has('ShiftRight');
    const speed = sprinting ? FLY_BOOST : FLY_SPEED;

    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    wish.set(0, 0, 0);
    if (input.held.has('KeyW')) wish.add(forward);
    if (input.held.has('KeyS')) wish.sub(forward);
    if (input.held.has('KeyD')) wish.add(right);
    if (input.held.has('KeyA')) wish.sub(right);
    if (input.held.has('Space')) wish.y += 1;
    if (input.held.has('KeyC') || input.held.has('ControlLeft')) wish.y -= 1;
    if (wish.lengthSq() > 0) feet.addScaledVector(wish.normalize(), speed * delta);
  }

  /** Leave and return to the walking body; the staging view never moves the person. */
  function setFlying(next) {
    if (next === flying) return;
    if (next) {
      savedFeet.copy(feet);
      velocity.set(0, 0, 0);
    } else {
      feet.copy(savedFeet);
      velocity.set(0, 0, 0);
      grounded = false;
    }
    flying = next;
  }

  /** Put the body back on the current isle's surface, for a restart or the console. */
  function respawn() {
    feet.copy(findSpawn(world));
    velocity.set(0, 0, 0);
    grounded = false;
    flying = false;
  }

  function update(delta) {
    const look = input.takeLook();
    if (look.x !== 0 || look.y !== 0) {
      yaw -= look.x * LOOK_SENSITIVITY;
      pitch -= look.y * LOOK_SENSITIVITY;
      pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));
    }

    applyCamera();
    if (flying) updateFly(delta);
    else updateWalk(delta);
    applyCamera();
  }

  applyCamera();

  return {
    update,
    toggleFly: () => setFlying(!flying),
    isFlying: () => flying,
    isGrounded: () => grounded,
    overlapsBody,
    respawn,
    feet,
    /** Stand the body at a world position (feet), for the console and staged screenshots. */
    moveTo(x, y, z) {
      feet.set(x, y, z);
      velocity.set(0, 0, 0);
      grounded = false;
      applyCamera();
    },
    /** Point the view directly, for the console and staged screenshots. */
    setLook(nextYaw, nextPitch) {
      yaw = nextYaw;
      pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, nextPitch));
      applyCamera();
    },
    look: () => ({ yaw, pitch }),
  };
}
