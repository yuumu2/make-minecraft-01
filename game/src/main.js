// Boot and the frame loop: pick the seed, generate the isle and its islets, build one mesh per
// volume, and run the round — a title, first-person play while the crumble clock sheds the rim,
// and a win or a loss that offers a fresh isle. Every edit and every crumble slice re-meshes just
// the volume it touched. `?shot=start|play|end` stages a scene and sets window.__shotReady.

import * as THREE from 'three';
import { AIR, CRYSTAL, PLAYER, RUN } from './config.js';
import { generateWorld } from './island.js';
import { buildBlockAtlas } from './textures.js';
import { buildVolumeGeometry } from './mesher.js';
import { createStage } from './scene.js';
import { countSolid, createBlockWorld } from './world.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createBlockHighlight, raycastVoxel } from './targeting.js';
import { createHotbar } from './hotbar.js';
import { createCrumble } from './crumble.js';
import { createHud } from './hud.js';
import { randomSeed, seedFromParam } from './random.js';

const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
const TITLE_ORBIT = { radius: 62, height: 16, lookY: -4, speed: 0.045 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const staged = shot !== null;
const canvas = document.getElementById('game');
const boot = document.getElementById('boot');
const seedLabel = document.getElementById('seed-label');
const modeBadge = document.getElementById('mode');
const lockHint = document.getElementById('lookhint');

let seed = seedFromParam(params.get('seed'));
let stage;
try {
  stage = createStage(canvas, seed);
} catch (error) {
  if (boot) boot.textContent = `This isle needs WebGL, which the browser could not start. (${error.message})`;
  throw error;
}

let generated = generateWorld(seed);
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

/** Re-mesh one volume after a block was mined, placed or shed. */
function rebuildVolume(volume) {
  const mesh = meshes.get(volume);
  if (!mesh) return;
  const geometry = buildVolumeGeometry(volume, volume.offset);
  mesh.geometry.dispose();
  mesh.geometry = geometry;
}

/** Drop every mesh and build the freshly generated volumes in their place. */
function rebuildAllMeshes() {
  for (const mesh of meshes.values()) {
    stage.scene.remove(mesh);
    mesh.geometry.dispose();
  }
  meshes.clear();
  for (const volume of world.volumes) addVolumeMesh(volume);
}

for (const volume of world.volumes) addVolumeMesh(volume);

const input = createInput(canvas);
const player = createPlayer(world, stage.camera, input);
const hotbar = createHotbar(atlas.image);
const highlight = createBlockHighlight(stage.scene);
const crumble = createCrumble(stage.scene);

/** The state of the round: the title, play, and the two ways it ends. */
const run = {
  mode: 'title',
  shards: 0,
  integrity: 100,
  seconds: 0,
  collected: new Set(),
};

let startSolid = countSolid(world.island);
let titleAngle = 0.7;
let aimed = null;
let painted = 0;

const hud = createHud((kind) => {
  if (kind === 'title') beginPlay();
  else restart();
});

input.onLockChange((locked) => {
  lockHint.hidden = locked || run.mode !== 'playing';
});

/** The isle's remaining body as a percent of what the seed generated. */
function updateIntegrity() {
  const solid = countSolid(world.island);
  run.integrity = startSolid > 0 ? Math.max(0, Math.min(100, Math.round((solid / startSolid) * 100))) : 0;
  hud.setIntegrity(run.integrity);
  return run.integrity;
}

function setSeed(nextSeed) {
  seed = nextSeed;
  if (seedLabel) seedLabel.textContent = String(seed);
}

/** Begin a whole new round: fresh seed, fresh isle, a whole clock and an empty pack. */
function startRound(nextSeed, { lock = true } = {}) {
  setSeed(nextSeed);
  generated = generateWorld(seed);
  world.load(generated);
  rebuildAllMeshes();
  startSolid = countSolid(world.island);

  run.mode = 'playing';
  run.shards = 0;
  run.integrity = 100;
  run.seconds = 0;
  run.collected.clear();
  aimed = null;

  hotbar.reset();
  player.respawn();
  crumble.reset();
  highlight.hide();

  hud.setShards(0);
  hud.setIntegrity(100);
  hud.setNext(crumble.nextIn());
  hud.hide();

  if (lock) input.requestLock();
}

/** Take the isle from the title into play; the crumble clock starts with the first frame. */
function beginPlay({ lock = true } = {}) {
  if (run.mode === 'playing') return;
  run.mode = 'playing';
  run.seconds = 0;
  crumble.reset();
  hud.setNext(crumble.nextIn());
  hud.setShards(run.shards);
  hud.setIntegrity(run.integrity);
  hud.hide();
  if (lock) input.requestLock();
}

/** A fresh seed from either end screen. */
function restart() {
  startRound(randomSeed());
}

function releaseMouse() {
  if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
}

/** End the round on its screen; both screens offer a fresh isle. */
function finish(mode, texts) {
  run.mode = mode;
  aimed = null;
  highlight.hide();
  releaseMouse();
  hud.showEnd(mode, texts);
}

function win() {
  finish('won', {
    eyebrow: 'THE ISLE HOLDS',
    heading: 'ISLE SAVED',
    line: 'Ten crystal shards, and still a heart of stone beneath your feet.',
    detail: `Shards ${run.shards} / ${RUN.shardGoal} · isle integrity ${run.integrity}% · ${Math.round(run.seconds)}s adrift`,
    action: 'FALL AWAY TO A FRESH ISLE',
  });
}

function lose(reason) {
  finish('lost', {
    eyebrow: 'THE SKY TAKES IT',
    heading: 'THE ISLE FELL',
    line: reason,
    detail: `Shards ${run.shards} / ${RUN.shardGoal} · isle integrity ${run.integrity}% · ${Math.round(run.seconds)}s adrift`,
    action: 'TRY A FRESH ISLE',
  });
}

/** Mine the targeted block: bank it and re-mesh its volume. A natural crystal pays one shard. */
function mine(hit) {
  const id = world.getBlock(hit.x, hit.y, hit.z);
  if (id === AIR) return;
  const volume = world.setBlock(hit.x, hit.y, hit.z, AIR);
  if (!volume) return;
  hotbar.add(id);
  rebuildVolume(volume);

  const key = `${hit.x},${hit.y},${hit.z}`;
  if (id === CRYSTAL && generated.crystalCells.has(key) && !run.collected.has(key)) {
    run.collected.add(key);
    run.shards += 1;
    hud.setShards(run.shards);
    if (run.shards >= RUN.shardGoal) {
      updateIntegrity();
      win();
      return;
    }
  }
  updateIntegrity();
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
  if (volume) {
    rebuildVolume(volume);
    updateIntegrity();
  } else {
    hotbar.add(id);
  }
}

/** A slow turn over the isle while the title is up; the player's own view takes over on play. */
function orbitTitle(delta) {
  titleAngle += delta * TITLE_ORBIT.speed;
  const camera = stage.camera;
  camera.position.set(
    Math.cos(titleAngle) * TITLE_ORBIT.radius,
    TITLE_ORBIT.height,
    Math.sin(titleAngle) * TITLE_ORBIT.radius,
  );
  camera.lookAt(0, TITLE_ORBIT.lookY, 0);
}

/** The crumble's slice: re-mesh the island, re-tally integrity and check the loss it can cause. */
function applyCrumble(result) {
  if (!result.ticked) return;
  rebuildVolume(world.island);
  updateIntegrity();
  if (run.integrity <= 0) lose('The last stone let go, and the isle went down into the sky.');
}

const direction = new THREE.Vector3();
const clock = new THREE.Clock();

function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const pressed = input.takePressed();

  if (run.mode === 'title') {
    input.takeClicks();
    input.takeWheel();
    for (const code of pressed) {
      if (code === 'Enter' || code === 'Space') {
        beginPlay();
        break;
      }
    }
    if (run.mode === 'title') orbitTitle(delta);
  } else if (run.mode === 'playing') {
    for (const code of pressed) {
      if (code === 'KeyF') player.toggleFly();
      const slot = DIGITS.indexOf(code);
      if (slot !== -1) hotbar.select(slot);
    }
    const wheel = input.takeWheel();
    if (wheel !== 0) hotbar.step(wheel);

    run.seconds += delta;
    player.update(delta);
    applyCrumble(crumble.update(delta, world));
    hud.setNext(crumble.nextIn());

    if (run.mode === 'playing' && player.feet.y < RUN.fallY) {
      lose('You stepped off the last block and the sky took you.');
    }

    stage.camera.getWorldDirection(direction);
    aimed = run.mode === 'playing'
      ? raycastVoxel(world, stage.camera.position, direction, PLAYER.reach)
      : null;
    if (aimed) highlight.show(aimed);
    else highlight.hide();

    if (run.mode === 'playing') {
      for (const button of input.takeClicks()) {
        if (player.isFlying()) break;
        if (!aimed) continue;
        if (button === 0) mine(aimed);
        else if (button === 2) place(aimed);
      }
    } else {
      input.takeClicks();
    }

    modeBadge.hidden = staged || !player.isFlying();
    lockHint.hidden = staged || input.isLocked();
  } else {
    input.takeClicks();
    input.takeWheel();
    for (const code of pressed) {
      if (code === 'KeyR') {
        restart();
        break;
      }
    }
    modeBadge.hidden = true;
  }

  stage.renderer.render(stage.scene, stage.camera);
  painted += 1;
  if (painted === 3) {
    window.__fallawayReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

// The title is the first screen, so its clock has not started yet.
hud.showTitle(seed);

/** The staged fly view: off the isle's corner, looking back across the whole crumble. */
function stageFlyView() {
  player.toggleFly();
  player.moveTo(27, 22, 27);
  player.setLook(Math.PI / 4, -0.495);
}

/**
 * Staged screenshots: `start` is the title over a turning isle, `play` is first-person play with a
 * few slices already shed and shards banked, and `end` is the win screen. All are the real game.
 */
if (shot === 'play') {
  beginPlay({ lock: false });
  for (let index = 0; index < 6; index += 1) crumble.forceTick(world);
  rebuildVolume(world.island);
  updateIntegrity();
  run.shards = 6;
  hud.setShards(run.shards);
  hud.setNext(crumble.nextIn());
  hotbar.select(4);
  stageFlyView();
  crumble.settle(0.35);
} else if (shot === 'end') {
  beginPlay({ lock: false });
  for (let index = 0; index < 8; index += 1) crumble.forceTick(world);
  rebuildVolume(world.island);
  updateIntegrity();
  run.shards = RUN.shardGoal;
  run.seconds = 83;
  hud.setShards(run.shards);
  hud.setNext(crumble.nextIn());
  stageFlyView();
  crumble.settle(0.2);
  win();
}

if (boot) boot.remove();

requestAnimationFrame(frame);

// A small handle for checking the round from the console or a staging tool.
window.__fallaway = {
  get seed() {
    return seed;
  },
  input,
  world,
  player,
  hotbar,
  crumble,
  run,
  meshes,
  camera: stage.camera,
  sizes: world.volumes.map((volume) => volume.size),
  crystalBlocks: generated.crystalBlocks,
  target: () => aimed,
  mine,
  place,
  beginPlay,
  restart,
  integrity: updateIntegrity,
  geometryVertices: () => meshes.get(world.island)?.geometry.attributes.position.count ?? 0,
  rebuildAll: () => world.volumes.forEach(rebuildVolume),
};
