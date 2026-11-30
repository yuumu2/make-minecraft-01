// The fall: on an accelerating schedule the isle sheds its rim. Two seconds before each shed
// the doomed blocks are picked and start to tremble and glow red; when the timer hits zero they
// are torn out of the world and tumble into the sky as debris.
import * as THREE from '../vendor/three.module.min.js';
import { SHED, BLOCK_BY_ID } from './config.js';
import { World } from './world.js';

const CAPACITY = 160;

export class Crumble {
  constructor({ world, scene, audio, onShed, onArm }) {
    this.scene = scene;
    this.audio = audio;
    this.onShed = onShed;
    this.onArm = onArm;
    this.glow = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.04, 1.04, 1.04),
      new THREE.MeshBasicMaterial({
        color: 0xff2c14,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        toneMapped: false,
      }),
      CAPACITY,
    );
    this.glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glow.frustumCulled = false;
    this.glow.count = 0;
    scene.add(this.glow);

    this.dummy = new THREE.Object3D();
    this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    this.materials = new Map();
    this.debris = [];
    this.reset(world, 14.2);
  }

  reset(world, radius) {
    this.world = world;
    this.radius = radius;
    this.interval = SHED.first;
    this.timer = SHED.first;
    this.phase = 'calm';
    this.doomed = [];
    this.sheds = 0;
    this.glow.count = 0;
    for (const piece of this.debris) this.scene.remove(piece.mesh);
    this.debris = [];
  }

  materialFor(id) {
    let mat = this.materials.get(id);
    if (!mat) {
      const type = BLOCK_BY_ID.get(id);
      mat = new THREE.MeshLambertMaterial({ color: type?.swatch ?? '#888888' });
      this.materials.set(id, mat);
    }
    return mat;
  }

  /** The outer, exposed original-isle blocks, furthest from the centre. */
  pick() {
    const found = [];
    for (const [x, y, z] of this.world.entries()) {
      if (!this.world.island.has(World.key(x, y, z))) continue;
      const d = Math.hypot(x, z);
      if (d < this.radius) continue;
      if (!this.world.exposed(x, y, z)) continue;
      found.push({ x, y, z, d });
    }
    if (found.length === 0) return [];
    found.sort((a, b) => b.d - a.d || a.y - b.y);
    const limit = Math.min(found.length, SHED.base + this.sheds * SHED.growth);
    return found.slice(0, limit);
  }

  update(dt, time) {
    this.timer -= dt;

    if (this.phase === 'calm' && this.timer <= SHED.telegraph) {
      this.phase = 'warning';
      this.doomed = this.pick();
      this.onArm?.();
    }

    if (this.phase === 'warning') {
      this.updateGlow(time);
      if (this.timer <= 0) this.shed();
    }

    this.updateDebris(dt);
  }

  updateGlow(time) {
    const list = this.doomed;
    const n = Math.min(list.length, CAPACITY);
    this.glow.count = n;
    for (let i = 0; i < n; i++) {
      const b = list[i];
      const phase = time * 26 + i * 1.7;
      const jitter = 0.035 + 0.03 * Math.max(0, 1 - this.timer / SHED.telegraph);
      this.dummy.position.set(
        b.x + 0.5 + Math.sin(phase) * jitter,
        b.y + 0.5 + Math.cos(phase * 1.3) * jitter,
        b.z + 0.5 + Math.sin(phase * 0.7) * jitter,
      );
      const pulse = 1.005 + Math.sin(phase * 0.9) * 0.012;
      this.dummy.scale.setScalar(pulse);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.glow.setMatrixAt(i, this.dummy.matrix);
    }
    this.glow.instanceMatrix.needsUpdate = true;
    this.glow.material.opacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(time * 18));
  }

  shed() {
    const doomed = this.doomed;
    let debrisBudget = 22;
    doomed.forEach((b, i) => {
      const id = this.world.get(b.x, b.y, b.z);
      this.world.set(b.x, b.y, b.z, 0);
      if (id !== 0 && debrisBudget > 0 && i % 2 === 0) {
        this.spawnDebris(b, id);
        debrisBudget--;
      }
    });

    this.doomed = [];
    this.sheds++;
    this.phase = 'calm';
    this.glow.count = 0;
    this.radius = Math.max(SHED.minRadius, this.radius - SHED.radiusStep);
    this.interval = Math.max(SHED.min, this.interval * SHED.speedUp);
    this.timer = this.interval;

    this.audio.crumble();
    this.onShed?.({ count: doomed.length, sheds: this.sheds });
  }

  spawnDebris(b, id) {
    const mesh = new THREE.Mesh(this.boxGeometry, this.materialFor(id));
    mesh.scale.setScalar(0.5 + Math.random() * 0.45);
    mesh.position.set(b.x + 0.5, b.y + 0.5, b.z + 0.5);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    this.scene.add(mesh);
    this.debris.push({
      mesh,
      vy: 0.5 + Math.random() * 1.5,
      vx: (Math.random() - 0.5) * 3.2,
      vz: (Math.random() - 0.5) * 3.2,
      spin: (Math.random() - 0.5) * 6,
      life: 2.6,
      max: 2.6,
    });
  }

  updateDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const piece = this.debris[i];
      piece.life -= dt;
      piece.vy -= 20 * dt;
      piece.mesh.position.x += piece.vx * dt;
      piece.mesh.position.y += piece.vy * dt;
      piece.mesh.position.z += piece.vz * dt;
      piece.mesh.rotation.x += piece.spin * dt;
      piece.mesh.rotation.z += piece.spin * 0.6 * dt;
      const fade = Math.max(0, piece.life / piece.max);
      piece.mesh.scale.setScalar(piece.mesh.scale.x * 0.997);
      if (piece.life <= 0 || fade <= 0) {
        this.scene.remove(piece.mesh);
        this.debris.splice(i, 1);
      }
    }
  }
}
