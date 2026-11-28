// The crumble: the clock that eats FALLAWAY ISLE. Every tick the safe radius loses a slice, and
// every island column outside it is let go — its blocks are cleared from the volume and a few
// chunks are thrown into the sky, where they fall under gravity until they drop out of sight.
// The last two seconds before a slice, warn() describes the doomed band so the rim can shiver and
// glow red before it goes. Nothing here draws the island itself; main.js re-meshes the volume a
// tick touched and feeds warn() to the material's warning effect.

import * as THREE from 'three';
import { AIR, BLOCK_TINTS, CRUMBLE, DEBRIS, WORLD } from './config.js';
import { createRandom, randomSeed } from './random.js';

/** Below this height a falling chunk has left the sky the player can see, so it is dropped. */
const GONE_Y = WORLD.minY - 26;

const SPIN = new THREE.Quaternion();

/** The crumble's clock, its falling chunks and the numbers the HUD reads. */
export function createCrumble(scene) {
  const chunks = [];
  const random = createRandom(randomSeed());
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  const debris = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ toneMapped: false }),
    DEBRIS.capacity,
  );
  debris.name = 'crumble-debris';
  debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debris.frustumCulled = false;
  debris.count = 0;
  scene.add(debris);

  const state = { radius: CRUMBLE.startRadius, timer: CRUMBLE.firstDelay, ticks: 0, held: false };

  /** The wait after `ticks` slices have fallen: each tick shortens the next, down to a floor. */
  function delayAfter(ticks) {
    return Math.max(CRUMBLE.minDelay, CRUMBLE.firstDelay * Math.pow(CRUMBLE.delayFactor, ticks));
  }

  /** Throw one block-sized chunk into the sky from a cell that just let go. */
  function spawn(x, y, z, id) {
    if (chunks.length >= DEBRIS.capacity) chunks.shift();
    const angle = random() * Math.PI * 2;
    const outward = 0.8 + random() * 2.4;
    chunks.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * outward,
      vy: -0.6 - random() * 1.8,
      vz: Math.sin(angle) * outward,
      size: 0.45 + random() * 0.5,
      life: DEBRIS.life * (0.7 + random() * 0.6),
      spin: (random() - 0.5) * 6,
      axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      quaternion: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(random() * 6.283, random() * 6.283, random() * 6.283),
      ),
      color: BLOCK_TINTS[id] ?? 0x8a8378,
    });
  }

  /**
   * Let go of every island column whose centre lies outside the safe radius: all of its blocks are
   * cleared and one or two chunks fall from it. Returns how many blocks were shed.
   */
  function shedColumns(world) {
    const island = world.island;
    if (!island) return 0;
    const [ox, , oz] = island.offset;
    const radius = state.radius;
    let removed = 0;

    for (let z = 0; z < island.size; z += 1) {
      for (let x = 0; x < island.size; x += 1) {
        const worldX = ox + x + 0.5;
        const worldZ = oz + z + 0.5;
        if (Math.hypot(worldX, worldZ) < radius) continue;

        let topY = -Infinity;
        let topId = AIR;
        let solid = 0;
        for (let y = WORLD.maxY; y >= WORLD.minY; y -= 1) {
          const id = island.get(x, y, z);
          if (id === AIR) continue;
          if (solid === 0) {
            topY = y;
            topId = id;
          }
          island.set(x, y, z, AIR);
          solid += 1;
        }
        if (solid === 0) continue;

        removed += solid;
        spawn(worldX, topY + 0.5, worldZ, topId);
        if (solid > 5) {
          spawn(worldX, topY - (1 + random() * Math.min(solid - 1, 12)), worldZ, topId);
        }
      }
    }
    return removed;
  }

  /** Drop one slice of the safe radius and shed everything outside it. */
  function tickSlice(world) {
    if (state.radius <= 0) return { removed: 0, gone: true };
    state.radius = Math.max(0, state.radius - CRUMBLE.step);
    state.ticks += 1;
    const removed = shedColumns(world);
    state.timer = state.radius > 0 ? delayAfter(state.ticks) : Infinity;
    return { removed, gone: state.radius <= 0 };
  }

  /** Move every falling chunk one frame and write the live ones into the instanced mesh. */
  function updateDebris(delta) {
    let live = 0;
    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index];
      chunk.life -= delta;
      if (chunk.life <= 0 || chunk.y < GONE_Y) continue;

      chunk.vy -= DEBRIS.gravity * delta;
      chunk.x += chunk.vx * delta;
      chunk.y += chunk.vy * delta;
      chunk.z += chunk.vz * delta;
      chunk.quaternion.multiply(SPIN.setFromAxisAngle(chunk.axis, chunk.spin * delta));

      dummy.position.set(chunk.x, chunk.y, chunk.z);
      dummy.quaternion.copy(chunk.quaternion);
      dummy.scale.setScalar(chunk.size);
      dummy.updateMatrix();
      debris.setMatrixAt(live, dummy.matrix);
      debris.setColorAt(live, tint.setHex(chunk.color));
      chunks[live] = chunk;
      live += 1;
    }
    chunks.length = live;
    debris.count = live;
    debris.instanceMatrix.needsUpdate = true;
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
  }

  /** Back to a whole isle with a full clock, for a fresh run. */
  function reset() {
    state.radius = CRUMBLE.startRadius;
    state.timer = CRUMBLE.firstDelay;
    state.ticks = 0;
    state.held = false;
    chunks.length = 0;
    debris.count = 0;
    debris.instanceMatrix.needsUpdate = true;
  }

  return {
    reset,
    /**
     * Advance the clock by a frame: tick as many slices as the elapsed wait has earned, then move
     * the chunks. `ticked` tells main.js to re-mesh the island and re-tally its integrity.
     */
    update(delta, world) {
      const result = { ticked: false, removed: 0, gone: false };
      if (!state.held) state.timer -= delta;
      let guard = 0;
      while (!state.held && state.timer <= 0 && state.radius > 0 && guard < 3) {
        const slice = tickSlice(world);
        result.ticked = true;
        result.removed += slice.removed;
        result.gone = slice.gone;
        guard += 1;
        if (slice.gone) break;
      }
      updateDebris(delta);
      return result;
    },
    /**
     * The premonition: while the next slice is within warnSeconds, the band from the radius that
     * will survive to a little past the current rim is doomed. `strength` climbs as the slice nears.
     */
    warn() {
      if (state.radius <= 0 || state.held && state.timer > CRUMBLE.warnSeconds) {
        return { active: false, inner: 0, outer: -1, strength: 0 };
      }
      if (!Number.isFinite(state.timer) || state.timer > CRUMBLE.warnSeconds) {
        return { active: false, inner: 0, outer: -1, strength: 0 };
      }
      return {
        active: true,
        inner: Math.max(0, state.radius - CRUMBLE.step),
        outer: state.radius + CRUMBLE.warnSpan,
        strength: 0.35 + 0.65 * (1 - Math.max(0, state.timer) / CRUMBLE.warnSeconds),
      };
    },
    /** Tick once from outside the clock, for staged screenshots. */
    forceTick(world) {
      return tickSlice(world);
    },
    /** Freeze the clock with `seconds` left, so a staged warning can be photographed. */
    hold(seconds) {
      state.timer = seconds;
      state.held = true;
    },
    /** Seconds until the next slice; zero once the isle has shed its last. */
    nextIn: () => (Number.isFinite(state.timer) ? Math.max(0, state.timer) : 0),
    radius: () => state.radius,
    ticks: () => state.ticks,
    /** Let the staged chunks drift a little without touching the clock. */
    settle(delta) {
      updateDebris(delta);
    },
    chunks,
  };
}
