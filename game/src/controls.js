// A free-fly camera for looking over the island: click the canvas for pointer lock, then mouse look,
// WASD to fly, Space and C to rise and sink, Shift to move faster. Dragging looks around too, so the
// scene is still explorable when pointer lock is unavailable.

import * as THREE from 'three';
import { FLY_BOOST, FLY_SPEED } from './config.js';

const LOOK_SENSITIVITY = 0.0022;
const PITCH_LIMIT = Math.PI * 0.495;

/** Wire look and movement to the camera and return its per-frame update. */
export function createFlyControls(camera, domElement) {
  camera.rotation.order = 'YXZ';

  const held = new Set();
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const look = (dx, dy) => {
    camera.rotation.y -= dx * LOOK_SENSITIVITY;
    camera.rotation.x = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, camera.rotation.x - dy * LOOK_SENSITIVITY));
  };

  domElement.addEventListener('click', () => {
    if (document.pointerLockElement !== domElement && domElement.requestPointerLock) {
      domElement.requestPointerLock();
    }
  });

  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement === domElement) {
      look(event.movementX, event.movementY);
      return;
    }
    if (!dragging) return;
    look(event.clientX - lastX, event.clientY - lastY);
    lastX = event.clientX;
    lastY = event.clientY;
  });

  domElement.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || document.pointerLockElement === domElement) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });

  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  function update(delta) {
    const speed = held.has('ShiftLeft') || held.has('ShiftRight') ? FLY_BOOST : FLY_SPEED;
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    move.set(0, 0, 0);
    if (held.has('KeyW')) move.add(forward);
    if (held.has('KeyS')) move.sub(forward);
    if (held.has('KeyD')) move.add(right);
    if (held.has('KeyA')) move.sub(right);
    if (held.has('Space')) move.y += 1;
    if (held.has('KeyC') || held.has('ControlLeft')) move.y -= 1;
    if (move.lengthSq() > 0) camera.position.addScaledVector(move.normalize(), speed * delta);
  }

  return { update, isLocked: () => document.pointerLockElement === domElement };
}
