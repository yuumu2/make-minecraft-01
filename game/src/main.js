// Boot and the frame loop: pick the seed, generate the island and its islets, build one mesh per
// volume, stand a person on the island and let them walk, mine and build. Every edit rebuilds just
// the volume it touched. The first two painted frames set window.__fallawayReady so a screenshot
// tool knows the render is real.

import * as THREE from 'three';
import { AIR, PLAYER } from './config.js';
import { generateWorld } from './island.js';
import { buildBlockAtlas } from './textures.js';
import { buildVolumeGeometry } from './mesher.js';
import { createStage } from './scene.js';
import { createBlockWorld } from './world.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createBlockHighlight, raycastVoxel } from './targeting.js';
import { createHotbar } from './hotbar.js';
import { seedFromParam } from './random.js';

const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

const params = new URLSearchParams(window.location.search);
const seed = seedFromParam(params.get('seed'));
const canvas = document.getElementById('game');
const boot = document.getElementById('boot');
const seedLabel = document.getElementById('seed-label');
const modeBadge = document.getElementById('mode');
const lockHint = document.getElementById('lookhint');

let stage;
try {
  stage = createStage(canvas, seed);
} catch (error) {
  if (boot) boot.textContent = `This island needs WebGL, which the browser could not start. (${error.message})`;
  throw error;
}

const generated = generateWorld(seed);
const world = createBlockWorld(generated);
const atlas = buildBlockAtlas(seed);
const material = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });
const meshes = new Map();

/** Build geometry for one volume and hang it in the scene. */
function addVolumeMesh(volume) {
  const geometry = buildVolumeGeometry(volume, volume.offset);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = volume === world.island ? 'island' : 'islet';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  stage.scene.add(mesh);
  meshes.set(volume, mesh);
}

/** Re-mesh one volume after a block was mined or placed in it. */
function rebuildVolume(volume) {
  const mesh = meshes.get(volume);
  if (!mesh) return;
  const geometry = buildVolumeGeometry(volume, volume.offset);
  mesh.geometry.dispose();
  mesh.geometry = geometry;
}

for (const volume of world.volumes) addVolumeMesh(volume);

const input = createInput(canvas);
const player = createPlayer(world, stage.camera, input);
const hotbar = createHotbar(atlas.image);
const highlight = createBlockHighlight(stage.scene);

input.onLockChange((locked) => {
  lockHint.hidden = locked;
});

if (seedLabel) seedLabel.textContent = String(seed);

/**
 * `?shot=play` stages a first-person play view for a screenshot: stand on the island and look out
 * across the turf toward the low islet, with a block in reach and a slot in hand.
 */
const staging = params.get('shot') === 'play';
if (staging) {
  player.setLook(-0.42, -0.38);
  hotbar.select(4);
  lockHint.hidden = true;
}

if (boot) boot.remove();

/** Mine the targeted block: bank it and re-mesh its volume. */
function mine(hit) {
  const id = world.getBlock(hit.x, hit.y, hit.z);
  if (id === AIR) return;
  const volume = world.setBlock(hit.x, hit.y, hit.z, AIR);
  if (!volume) return;
  hotbar.add(id);
  rebuildVolume(volume);
}

/** Place the selected block against the targeted face, if it is carried and the cell is clear. */
function place(hit) {
  const x = hit.x + hit.normal[0];
  const y = hit.y + hit.normal[1];
  const z = hit.z + hit.normal[2];
  if (!world.isInside(x, y, z) || world.getBlock(x, y, z) !== AIR) return;
  if (player.overlapsBody(x, y, z)) return;

  const id = hotbar.selectedId();
  if (!hotbar.take(id)) return;
  const volume = world.setBlock(x, y, z, id);
  if (volume) rebuildVolume(volume);
  else hotbar.add(id);
}

const direction = new THREE.Vector3();
const clock = new THREE.Clock();
let aimed = null;
let painted = 0;

function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);

  for (const code of input.takePressed()) {
    if (code === 'KeyF') player.toggleFly();
    const slot = DIGITS.indexOf(code);
    if (slot !== -1) hotbar.select(slot);
  }
  const wheel = input.takeWheel();
  if (wheel !== 0) hotbar.step(wheel);

  player.update(delta);

  stage.camera.getWorldDirection(direction);
  aimed = raycastVoxel(world, stage.camera.position, direction, PLAYER.reach);
  if (aimed) highlight.show(aimed);
  else highlight.hide();

  for (const button of input.takeClicks()) {
    if (player.isFlying()) break;
    if (!aimed) continue;
    if (button === 0) mine(aimed);
    else if (button === 2) place(aimed);
  }

  modeBadge.hidden = !player.isFlying();
  if (!staging) lockHint.hidden = input.isLocked();

  stage.renderer.render(stage.scene, stage.camera);
  painted += 1;
  if (painted === 2) {
    window.__fallawayReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// A small handle for checking the world from the console or a staging tool.
window.__fallaway = {
  seed,
  input,
  world,
  player,
  hotbar,
  meshes,
  camera: stage.camera,
  sizes: world.volumes.map((volume) => volume.size),
  crystalBlocks: generated.crystalBlocks,
  target: () => aimed,
  mine,
  place,
  geometryVertices: () => meshes.get(world.island)?.geometry.attributes.position.count ?? 0,
  rebuildAll: () => world.volumes.forEach(rebuildVolume),
};
