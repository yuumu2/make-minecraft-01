// Turns a voxel volume into one three.js BufferGeometry: a quad for every block face that touches
// air, with the atlas tile that face uses and a baked ambient-occlusion tint at each corner. The
// neighbour lookups treat everything outside the volume as air, so the isle's rim and underside
// are solid faces — the same code re-meshes it every time the crumble sheds a slice. The doomed
// rim's shiver and red glow are not geometry: warning.js changes the shared material's shader, so
// no re-mesh is needed for the two seconds before a slice.

import * as THREE from 'three';
import { AIR, BLOCKS, WORLD } from './config.js';

const ATLAS_WIDTH = 8;
const UV_INSET_X = 0.002;
const UV_INSET_Y = 0.03;

/**
 * The six faces, each with its outward direction, its texture axes and four corners in
 * counter-clockwise order seen from outside. Corners start bottom-left along (u, v), so their UVs
 * are (0,0) (1,0) (1,1) (0,1) and a corner's texture-side neighbours follow from its index.
 */
const FACES = [
  { dir: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { dir: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const CORNER_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const CORNER_SIDE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** The atlas tile a block shows on a face whose outward normal is `dir`. */
function tileFor(id, dir) {
  const block = BLOCKS[id];
  if (dir[1] > 0) return block.top;
  if (dir[1] < 0) return block.bottom;
  return block.side;
}

/**
 * How dark a face corner is, from 1 (unoccluded) to about 0.62 (pinned by two blocking neighbours).
 * The neighbours are read one cell out from the face along its outward normal, offset by the
 * corner's position along the face's own u and v axes.
 */
function cornerShade(volume, x, y, z, face, cornerIndex) {
  const [du, dv] = CORNER_SIDE[cornerIndex];
  const [nx, ny, nz] = face.dir;
  const [ux, uy, uz] = face.u;
  const [vx, vy, vz] = face.v;
  const sideU = volume.get(x + nx + ux * du, y + ny + uy * du, z + nz + uz * du) !== AIR ? 1 : 0;
  const sideV = volume.get(x + nx + vx * dv, y + ny + vy * dv, z + nz + vz * dv) !== AIR ? 1 : 0;
  const inner = volume.get(x + nx + ux * du + vx * dv, y + ny + uy * du + vy * dv, z + nz + uz * du + vz * dv) !== AIR ? 1 : 0;
  const open = sideU && sideV ? 0 : 3 - sideU - sideV - inner;
  return 0.62 + open * 0.1267;
}

/**
 * Build a volume's geometry. `offset` is the volume's world position added to every vertex, so the
 * returned mesh can sit at the scene origin.
 */
export function buildVolumeGeometry(volume, offset = [0, 0, 0]) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const tileWidth = 1 / ATLAS_WIDTH;

  for (let y = WORLD.minY; y <= WORLD.maxY; y += 1) {
    for (let z = 0; z < volume.size; z += 1) {
      for (let x = 0; x < volume.size; x += 1) {
        const id = volume.get(x, y, z);
        if (id === AIR) continue;

        for (const face of FACES) {
          if (volume.get(x + face.dir[0], y + face.dir[1], z + face.dir[2]) !== AIR) continue;

          const tile = tileFor(id, face.dir);
          const u0 = tile * tileWidth + UV_INSET_X;
          const u1 = (tile + 1) * tileWidth - UV_INSET_X;
          const base = positions.length / 3;

          for (let corner = 0; corner < 4; corner += 1) {
            const [cx, cy, cz] = face.corners[corner];
            positions.push(x + cx + offset[0], y + cy + offset[1], z + cz + offset[2]);
            normals.push(face.dir[0], face.dir[1], face.dir[2]);
            uvs.push(
              u0 + (u1 - u0) * CORNER_UV[corner][0],
              UV_INSET_Y + (1 - UV_INSET_Y * 2) * CORNER_UV[corner][1],
            );
            const shade = cornerShade(volume, x, y, z, face, corner);
            colors.push(shade, shade, shade);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}
