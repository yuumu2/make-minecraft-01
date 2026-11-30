// FALLAWAY ISLE — boot, loop and glue. Stages the four screenshot scenes from ?shot=...&seed=7.
import * as THREE from '../vendor/three.module.min.js';
import { SEED, SHARDS_TO_WIN, PLAYER, SHED, BLOCK_BY_ID, START_INVENTORY } from './config.js';
import { generateWorld, buildBridge, surfaceY } from './island.js';
import { makeAtlas, makeGlowTexture } from './textures.js';
import { Mesher } from './mesher.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { raycast } from './targeting.js';
import { Crumble } from './crumble.js';
import { Hotbar } from './hotbar.js';
import { HUD } from './hud.js';
import { Warning } from './warning.js';
import { Audio } from './audio.js';

// ---------------------------------------------------------------- renderer and sky

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd97a55, 62, 180);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 600);
camera.rotation.order = 'YXZ';

const SUN_DIR = new THREE.Vector3(0.78, 0.26, -0.6).normalize();
const glowTexture = makeGlowTexture();

function addSky() {
  const radius = 300;
  const geometry = new THREE.SphereGeometry(radius, 32, 20);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const horizon = new THREE.Color(0xff8a4e);
  const mid = new THREE.Color(0x8c4270);
  const top = new THREE.Color(0x211238);
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / radius;
    color.copy(horizon).lerp(mid, THREE.MathUtils.smoothstep(h, -0.04, 0.24));
    color.lerp(top, THREE.MathUtils.smoothstep(h, 0.16, 0.8));
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xff9a5c, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  glow.scale.set(210, 210, 1);
  glow.position.copy(SUN_DIR).multiplyScalar(250);
  scene.add(glow);

  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xffe2b6, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sun.scale.set(48, 48, 1);
  sun.position.copy(SUN_DIR).multiplyScalar(252);
  scene.add(sun);

  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = 0.12 + Math.random() * 0.85;
    const r = Math.sqrt(1 - y * y);
    starPos[i * 3] = Math.cos(a) * r * 285;
    starPos[i * 3 + 1] = y * 285;
    starPos[i * 3 + 2] = Math.sin(a) * r * 285;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffe9d0, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false, depthWrite: false,
  })));
}

addSky();

scene.add(new THREE.HemisphereLight(0xffcfb0, 0x4a3266, 2.9));
scene.add(new THREE.AmbientLight(0x6a4a7a, 0.9));
const sunLight = new THREE.DirectionalLight(0xffd7ab, 3.4);
sunLight.position.copy(SUN_DIR).multiplyScalar(60);
scene.add(sunLight);

// ---------------------------------------------------------------- game state

const hud = new HUD();
const audio = new Audio();
const hotbar = new Hotbar(document.getElementById('hotbar'));
const input = new Input(renderer.domElement);
const warning = new Warning(audio, document.getElementById('vignette'));
const atlas = makeAtlas();

const shardGroup = new THREE.Group();
scene.add(shardGroup);
const shardGeometry = new THREE.OctahedronGeometry(0.3, 0);
const shardMaterial = new THREE.MeshStandardMaterial({
  color: 0xb6fff5, emissive: 0x2fd3dd, emissiveIntensity: 2.0, roughness: 0.2, metalness: 0.15,
});
const haloMaterial = new THREE.SpriteMaterial({
  map: glowTexture, color: 0x7df6ee, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
});

let world = null;
let player = null;
let mesher = null;
let crumble = null;
let shards = [];
let shake = 0;
let frames = 0;

const state = {
  phase: 'title',
  shards: 0,
  sheds: 0,
  elapsed: 0,
  hadLock: false,
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

// ---------------------------------------------------------------- run lifecycle

function newRun() {
  const gen = generateWorld(SEED);
  world = gen.world;

  if (mesher) {
    scene.remove(mesher.mesh);
    mesher.mesh.geometry.dispose();
  }
  mesher = new Mesher(world, atlas, scene);

  shardGroup.clear();
  shards = gen.shards.map((p, i) => {
    const mesh = new THREE.Mesh(shardGeometry, shardMaterial);
    mesh.position.set(p.x, p.y, p.z);
    const halo = new THREE.Sprite(haloMaterial);
    halo.scale.set(1.7, 1.7, 1);
    mesh.add(halo);
    shardGroup.add(mesh);
    return { mesh, y: p.y, taken: false, bob: i * 1.73 };
  });

  player = new Player(world, gen.spawn);

  if (!crumble) {
    crumble = new Crumble({ world, scene, audio, onShed: handleShed, onArm: () => warning.begin() });
  } else {
    crumble.reset(world, 14.2);
  }

  state.shards = 0;
  state.sheds = 0;
  state.elapsed = 0;
  shake = 0;
  hud.setShards(0, SHARDS_TO_WIN);
  hud.setIntegrity(1);
  hud.setCountdown(SHED.first, false);
  hotbar.setCounts({ ...START_INVENTORY });
  warning.end();
  return gen;
}

function handleShed() {
  state.sheds = crumble.sheds;
  warning.end();
  mesher.build();
  hud.setIntegrity(world.integrity());
  shake = 0.5;
  if (world.integrity() <= 0.001) finish('lost', 'Isle integrity reached zero');
}

function beginPlay() {
  audio.unlock();
  hud.hideOverlay();
  hud.setGameVisible(true);
  state.phase = 'playing';
  state.hadLock = false;
  syncCamera();
  input.requestLock();
}

function finish(kind, cause = '') {
  if (state.phase !== 'playing') return;
  state.phase = kind;
  warning.end();
  shake = 0;
  if (document.pointerLockElement) document.exitPointerLock?.();
  if (kind === 'won') {
    audio.win();
    hud.showWin({ sheds: state.sheds, seconds: Math.round(state.elapsed) });
  } else {
    audio.lose();
    hud.showLose({
      shards: state.shards,
      sheds: state.sheds,
      cause,
      seconds: Math.round(state.elapsed),
    });
  }
}

hud.onAction = (action) => {
  if (action === 'play') {
    if (state.phase === 'won' || state.phase === 'lost') newRun();
    beginPlay();
  }
  if (action === 'resume') beginPlay();
};

input.onLockChange = (locked) => {
  if (locked) {
    state.hadLock = true;
    if (state.phase === 'paused') {
      state.phase = 'playing';
      hud.hideOverlay();
    }
    return;
  }
  if (state.phase === 'playing' && state.hadLock) {
    state.phase = 'paused';
    hud.showPause();
  }
};

// ---------------------------------------------------------------- actions

function mineBlock() {
  const hit = raycast(world, player.eye(), player.forward(), PLAYER.reach);
  if (!hit) return;
  const id = world.get(hit.x, hit.y, hit.z);
  if (id === 0) return;
  const type = BLOCK_BY_ID.get(id);
  world.set(hit.x, hit.y, hit.z, 0);
  mesher.build();
  if (type) hotbar.add(type.key, 1);
  audio.mine();
  hud.setIntegrity(world.integrity());
  if (world.integrity() <= 0.001) finish('lost', 'Isle integrity reached zero');
}

function placeBlock() {
  const hit = raycast(world, player.eye(), player.forward(), PLAYER.reach);
  if (!hit) return;
  const x = hit.x + hit.normal[0];
  const y = hit.y + hit.normal[1];
  const z = hit.z + hit.normal[2];
  if (world.solid(x, y, z)) return;
  if (player.intersectsBlock(x, y, z)) return;
  const type = hotbar.type;
  if (!hotbar.spend(type.key)) return;
  world.set(x, y, z, type.id, false);
  mesher.build();
  audio.place();
}

function collectShards() {
  const eye = player.eye();
  for (const shard of shards) {
    if (shard.taken) continue;
    const p = shard.mesh.position;
    if (Math.hypot(eye.x - p.x, eye.y - p.y, eye.z - p.z) < 1.55) {
      shard.taken = true;
      shard.mesh.visible = false;
      state.shards++;
      hud.setShards(state.shards, SHARDS_TO_WIN);
      audio.pickup();
      if (state.shards >= SHARDS_TO_WIN) {
        finish('won');
        return;
      }
    }
  }
}

function animateShards(dt, time) {
  for (const shard of shards) {
    if (shard.taken) continue;
    if (state.phase === 'playing') {
      const below = world.solid(
        Math.floor(shard.mesh.position.x),
        Math.floor(shard.y - 0.8),
        Math.floor(shard.mesh.position.z),
      );
      if (!below) shard.y -= dt * 4.5;
      if (shard.y < -26) {
        shard.taken = true;
        shard.mesh.visible = false;
        continue;
      }
    }
    shard.mesh.position.y = shard.y + Math.sin(time * 2 + shard.bob) * 0.11;
    shard.mesh.rotation.y = time * 1.4 + shard.bob;
    shard.mesh.rotation.x = Math.sin(time * 0.8 + shard.bob) * 0.18;
  }
}

// ---------------------------------------------------------------- camera

function syncCamera() {
  if (!player) return;
  const eye = player.eye();
  camera.position.set(eye.x, eye.y, eye.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake * 0.22;
    camera.position.y += (Math.random() - 0.5) * shake * 0.22;
    camera.position.z += (Math.random() - 0.5) * shake * 0.22;
  }
}

// ---------------------------------------------------------------- staged screenshot scenes

function clearRim(radius) {
  for (const [x, y, z] of world.entries()) {
    if (!world.island.has(`${x},${y},${z}`)) continue;
    if (Math.hypot(x, z) > radius) world.set(x, y, z, 0);
  }
}

function stageShot(which) {
  const gen = newRun();
  state.phase = 'staged';
  camera.fov = 60;
  camera.updateProjectionMatrix();

  if (which === 'start') {
    hud.showTitle();
    hud.setGameVisible(false);
    camera.position.set(31, 13.5, 26);
    camera.lookAt(-2, 0.5, 0);
    return gen;
  }

  clearRim(13.2);
  mesher.build();

  const plankY = surfaceY(world, 13, 3) ?? 2;
  buildBridge(world, 13, 3, 21, 3, plankY, 10, 2);
  mesher.build();

  player.pos = { x: 13.5, y: plankY + 1, z: 3.5 };
  player.vel = { x: 0, y: 0, z: 0 };
  player.yaw = -Math.PI / 2;
  player.pitch = -0.02;

  hud.setIntegrity(world.integrity());
  hud.setCountdown(SHED.first - 1.4, false);
  hud.setGameVisible(true);

  if (which === 'saved') {
    state.shards = SHARDS_TO_WIN;
    hud.setShards(SHARDS_TO_WIN, SHARDS_TO_WIN);
    hud.showWin({ sheds: 9, seconds: 104 });
  } else if (which === 'fell') {
    clearRim(8.4);
    mesher.build();
    hud.setIntegrity(world.integrity());
    state.shards = 4;
    hud.showLose({
      shards: 4,
      sheds: 13,
      cause: 'The rim gave way beneath you',
      seconds: 97,
    });
    camera.fov = 62;
    camera.updateProjectionMatrix();
    camera.position.set(24, 14, 27);
    camera.lookAt(-1, -2, 0);
  } else {
    state.shards = 3;
    hud.setShards(3, SHARDS_TO_WIN);
    syncCamera();
  }
  return gen;
}

// ---------------------------------------------------------------- loop

function tick(dt, time) {
  animateShards(dt, time);

  if (state.phase === 'playing' && player) {
    player.update(dt, input);
    state.elapsed += dt;

    crumble.update(dt, time);
    warning.update(dt, Math.max(0, crumble.timer));
    hud.setCountdown(crumble.timer, crumble.phase === 'warning');

    const actions = input.consumeActions();
    if (actions.wheel !== 0) hotbar.cycle(actions.wheel);
    for (let i = 0; i < 5; i++) {
      if (input.justPressed(`Digit${i + 1}`)) hotbar.select(i);
    }
    if (actions.mine) mineBlock();
    if (actions.place) placeBlock();

    collectShards();
    if (state.phase === 'playing' && player.pos.y < -28) finish('lost', 'You stepped into the sky');
    if (state.phase === 'playing' && world.integrity() <= 0.001) finish('lost', 'Isle integrity reached zero');

    if (shake > 0) shake = Math.max(0, shake - dt * 1.6);
    syncCamera();
    hud.setIntegrity(world.integrity());
  } else if (state.phase === 'paused' && player) {
    syncCamera();
  } else if (state.phase === 'title' && !shot) {
    const a = 0.72 + Math.sin(time * 0.07) * 0.18;
    camera.position.set(Math.cos(a) * 34, 13 + Math.sin(time * 0.13) * 1.4, Math.sin(a) * 34);
    camera.lookAt(-1, 0.5, 0);
  }

  input.endFrame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const time = now / 1000;
  tick(dt, time);
  renderer.render(scene, camera);
  frames++;
  if (shot && frames === 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.domElement.addEventListener('click', () => {
  if (state.phase === 'playing' && !input.locked) input.requestLock();
});

if (shot) {
  stageShot(shot);
} else {
  newRun();
  hud.showTitle();
  hud.setGameVisible(false);
}

// A tiny handle the headless verifier and the screenshot tool can read.
window.__fallaway = {
  state,
  hud,
  input,
  newRun,
  start: beginPlay,
  forceWin: () => {
    state.shards = SHARDS_TO_WIN;
    finish('won');
  },
  forceLose: (cause = 'You stepped into the sky') => finish('lost', cause),
  snapshot: () => ({
    phase: state.phase,
    shards: state.shards,
    sheds: state.sheds,
    integrity: world ? world.integrity() : 0,
    blocks: world ? world.cells.size : 0,
    playerY: player ? player.pos.y : 0,
    pointerLocked: Boolean(document.pointerLockElement),
    overlay: hud.overlay.classList.contains('hidden') ? null : hud.overlay.textContent.trim().slice(0, 40),
  }),
};

requestAnimationFrame(frame);
