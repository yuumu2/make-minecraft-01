// The stage: renderer, camera, lights and a dusk sky built from a canvas gradient and canvas-drawn
// stars, plus window resizing. It knows nothing about blocks, the crumble or the ending screens;
// main.js adds the isle, its falling chunks and the player's camera to the scene.

import * as THREE from 'three';
import { CAMERA } from './config.js';
import { createRandom } from './random.js';

/** A 2x256 canvas gradient for the sky dome, drawn top of the sky to bottom. */
function buildSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#070d24');
  gradient.addColorStop(0.3, '#1b2a55');
  gradient.addColorStop(0.46, '#5f5379');
  gradient.addColorStop(0.53, '#d08a68');
  gradient.addColorStop(0.6, '#7b4f62');
  gradient.addColorStop(1, '#191229');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 2, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** A soft round dot, drawn once, for every star. */
function buildStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(8, 8, 0, 8, 8, 8);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.35, 'rgba(255,255,255,0.9)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 16, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The stars: deterministic points on the upper half of a big sphere around the island. */
function buildStars(seed) {
  const random = createRandom((seed ^ 0xc0ffee) >>> 0);
  const positions = [];
  for (let star = 0; star < 500; star += 1) {
    const theta = random() * Math.PI * 2;
    const upward = 0.08 + random() * 0.9;
    const radius = 400;
    const ring = Math.sqrt(1 - upward * upward);
    positions.push(Math.cos(theta) * ring * radius, upward * radius, Math.sin(theta) * ring * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: buildStarTexture(),
    color: 0xdfe8ff,
    size: 2.6,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  return new THREE.Points(geometry, material);
}

/** Create the renderer, the scene's sky and lights, and the camera framing the island. */
export function createStage(canvas, seed) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1024);
  scene.fog = new THREE.Fog(0x8a6a72, 190, 470);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(450, 48, 24),
    new THREE.MeshBasicMaterial({ map: buildSkyTexture(), side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }),
  );
  sky.name = 'sky';
  sky.renderOrder = -2;
  scene.add(sky);
  scene.add(buildStars(seed));

  const hemisphere = new THREE.HemisphereLight(0xbcd4ff, 0x3c2b40, 1.5);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffdcae, 2.6);
  sun.position.set(85, 120, 55);
  scene.add(sun);

  const underGlow = new THREE.DirectionalLight(0x8fa0ff, 1.1);
  underGlow.position.set(-50, -70, -60);
  scene.add(underGlow);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, CAMERA.near, CAMERA.far);
  camera.position.fromArray(CAMERA.start);
  camera.rotation.order = 'YXZ';
  camera.lookAt(new THREE.Vector3().fromArray(CAMERA.target));

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return { renderer, scene, camera, sun, resize };
}
