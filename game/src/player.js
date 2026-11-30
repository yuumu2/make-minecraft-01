// First-person walker: gravity, jumping, sprinting and axis-separated AABB collision against
// the voxel grid. No flight — the only way up is a jump or a block you placed yourself.
import { PLAYER, LOOK_SENSITIVITY } from './config.js';
import { clamp } from './random.js';

export class Player {
  constructor(world, spawn) {
    this.world = world;
    this.spawn = { ...spawn };
    this.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.grounded = false;
    this.walkPhase = 0;
  }

  reset(spawn = this.spawn) {
    this.spawn = { ...spawn };
    this.pos = { x: spawn.x, y: spawn.y, z: spawn.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.grounded = false;
  }

  eye() {
    return { x: this.pos.x, y: this.pos.y + PLAYER.eye, z: this.pos.z };
  }

  forward() {
    const cp = Math.cos(this.pitch);
    return {
      x: -Math.sin(this.yaw) * cp,
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp,
    };
  }

  collides(px, py, pz) {
    const r = PLAYER.radius;
    const x0 = Math.floor(px - r);
    const x1 = Math.floor(px + r);
    const z0 = Math.floor(pz - r);
    const z1 = Math.floor(pz + r);
    const y0 = Math.floor(py + 0.001);
    const y1 = Math.floor(py + PLAYER.height - 0.001);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (this.world.solid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  update(dt, input) {
    const look = input.consumeMouse();
    this.yaw -= look.dx * LOOK_SENSITIVITY;
    this.pitch = clamp(this.pitch - look.dy * LOOK_SENSITIVITY, -1.45, 1.45);

    const forward = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
    const strafe = (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let wx = -sin * forward + cos * strafe;
    let wz = -cos * forward - sin * strafe;
    const len = Math.hypot(wx, wz);
    if (len > 0) {
      wx /= len;
      wz /= len;
    }

    const sprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const speed = sprint ? PLAYER.sprint : PLAYER.walk;
    const accel = this.grounded ? 16 : 4;
    const blend = Math.min(1, accel * dt);
    this.vel.x += (wx * speed - this.vel.x) * blend;
    this.vel.z += (wz * speed - this.vel.z) * blend;

    if (this.grounded && input.isDown('Space')) {
      this.vel.y = PLAYER.jump;
      this.grounded = false;
    }
    this.vel.y -= PLAYER.gravity * dt;
    if (this.vel.y < -42) this.vel.y = -42;

    this.grounded = false;
    const steps = Math.max(1, Math.ceil(dt / 0.014));
    const step = dt / steps;
    for (let i = 0; i < steps; i++) {
      const nx = this.pos.x + this.vel.x * step;
      if (!this.collides(nx, this.pos.y, this.pos.z)) this.pos.x = nx;
      else this.vel.x = 0;

      const nz = this.pos.z + this.vel.z * step;
      if (!this.collides(this.pos.x, this.pos.y, nz)) this.pos.z = nz;
      else this.vel.z = 0;

      const ny = this.pos.y + this.vel.y * step;
      if (!this.collides(this.pos.x, ny, this.pos.z)) {
        this.pos.y = ny;
      } else {
        if (this.vel.y < 0) this.grounded = true;
        this.vel.y = 0;
      }
    }

    if (this.grounded && Math.hypot(this.vel.x, this.vel.z) > 0.5) {
      this.walkPhase += dt * (sprint ? 13 : 9);
    }
  }

  /** Would a 1x1x1 block at this cell intersect the player's body? */
  intersectsBlock(bx, by, bz) {
    const r = PLAYER.radius;
    return (
      this.pos.x + r > bx && this.pos.x - r < bx + 1 &&
      this.pos.y + PLAYER.height > by && this.pos.y < by + 1 &&
      this.pos.z + r > bz && this.pos.z - r < bz + 1
    );
  }
}
