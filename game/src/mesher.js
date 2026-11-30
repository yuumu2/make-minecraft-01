// Builds one triangle mesh from every exposed block face, with face shading baked into vertex
// colours. Called once at boot and again whenever a block changes.
import * as THREE from '../vendor/three.module.min.js';
import { ATLAS_TILES } from './textures.js';
import { BLOCK } from './config.js';

const UV = [[0, 1], [0, 0], [1, 1], [1, 0]];

// Corners wind counter-clockwise as seen from outside the block.
const FACES = [
  { dir: [-1, 0, 0], shade: 0.82, corners: [[0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1]] },
  { dir: [1, 0, 0], shade: 0.82, corners: [[1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0]] },
  { dir: [0, -1, 0], shade: 0.5, corners: [[1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]] },
  { dir: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0]] },
  { dir: [0, 0, -1], shade: 0.9, corners: [[1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, 0, 1], shade: 0.9, corners: [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] },
];

const PAD = 0.02;

// Atlas tile per block: grass gets a green top and a dirt side, the rest one tile all round.
const TILES_OF = {
  [BLOCK.GRASS]: { top: 0, side: 1 },
  [BLOCK.DIRT]: { top: 2, side: 2 },
  [BLOCK.STONE]: { top: 3, side: 3 },
  [BLOCK.TIMBER]: { top: 4, side: 4 },
  [BLOCK.CRYSTAL]: { top: 5, side: 5 },
};

function blockTint(x, y, z) {
  let h = Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791, 0x9e3779b9);
  h = (h ^ (h >>> 13)) >>> 0;
  return 0.94 + (h / 4294967296) * 0.1;
}

export class Mesher {
  constructor(world, texture, scene) {
    this.world = world;
    this.material = new THREE.MeshLambertMaterial({ map: texture, vertexColors: true });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.build();
  }

  build() {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    let vi = 0;

    for (const [x, y, z, id] of this.world.entries()) {
      const tiles = TILES_OF[id];
      if (!tiles) continue;
      const tint = blockTint(x, y, z);
      for (const face of FACES) {
        const [dx, dy, dz] = face.dir;
        if (this.world.solid(x + dx, y + dy, z + dz)) continue;
        const tile = dy > 0 ? tiles.top : tiles.side;
        if (tile >= ATLAS_TILES) continue;
        for (let i = 0; i < 4; i++) {
          const c = face.corners[i];
          positions.push(x + c[0], y + c[1], z + c[2]);
          normals.push(dx, dy, dz);
          const [u, v] = UV[i];
          uvs.push((tile + PAD + u * (1 - PAD * 2)) / ATLAS_TILES, PAD + v * (1 - PAD * 2));
          const shade = face.shade * tint;
          colors.push(shade, shade, shade);
        }
        indices.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3);
        vi += 4;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();

    this.mesh.geometry.dispose();
    this.mesh.geometry = geometry;
  }
}
