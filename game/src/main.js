// Boot and the frame loop: pick the seed, generate the island and its islets, build one mesh per
// volume, add them to the stage and fly the camera over the sky island. The first two painted frames
// set window.__crumbleReady so a screenshot tool knows the render is real.

import * as THREE from 'three';
import { CAMERA } from './config.js';
import { generateWorld } from './island.js';
import { buildBlockAtlas } from './textures.js';
import { buildVolumeGeometry } from './mesher.js';
import { createStage } from './scene.js';
import { createFlyControls } from './controls.js';
import { seedFromParam } from './random.js';

const params = new URLSearchParams(window.location.search);
const seed = seedFromParam(params.get('seed'));
const canvas = document.getElementById('game');
const boot = document.getElementById('boot');
const seedLabel = document.getElementById('seed-label');

let stage;
try {
  stage = createStage(canvas, seed);
} catch (error) {
  if (boot) boot.textContent = `This island needs WebGL, which the browser could not start. (${error.message})`;
  throw error;
}

const world = generateWorld(seed);
const atlas = buildBlockAtlas(seed);
const material = new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true });

for (const volume of world.volumes) {
  const geometry = buildVolumeGeometry(volume, volume.offset);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = volume === world.island ? 'island' : 'islet';
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  stage.scene.add(mesh);
}

const controls = createFlyControls(stage.camera, canvas);

if (seedLabel) seedLabel.textContent = String(seed);
if (boot) boot.remove();

const clock = new THREE.Clock();
let painted = 0;

function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  controls.update(delta);
  stage.renderer.render(stage.scene, stage.camera);
  painted += 1;
  if (painted === 2) window.__crumbleReady = true;
  requestAnimationFrame(frame);
}

stage.camera.position.fromArray(CAMERA.start);
requestAnimationFrame(frame);

// A small handle for checking the generated world from the console or a test page.
window.__crumble = {
  seed,
  sizes: world.volumes.map((volume) => volume.size),
  crystalBlocks: world.crystalBlocks,
  camera: stage.camera,
};
