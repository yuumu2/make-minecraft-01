// The block look: one 8-tile atlas painted pixel by pixel on a canvas, never an image file, then
// handed to three.js as a nearest-filtered texture. Tiles, in order: turf top, turf side, dirt,
// stone, timber side, timber rings, crystal, and a dark stone variant kept for later block art.

import * as THREE from 'three';
import { ATLAS_TILE_PIXELS, ATLAS_TILES } from './config.js';
import { createRandom } from './random.js';

const PIXELS = ATLAS_TILE_PIXELS;

/** Paint one pixel of a tile with a fill style. */
function speckle(context, tile, x, y, color) {
  context.fillStyle = color;
  context.fillRect(tile * PIXELS + x, y, 1, 1);
}

/** Paint a turf top: grass with blades of lighter and darker green. */
function drawTurfTop(context, tile, random) {
  const greens = ['#5c9c45', '#579640', '#68aa4e', '#4f8b3a', '#72b357'];
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      const pick = random();
      speckle(context, tile, x, y, greens[Math.floor(pick * greens.length)]);
    }
  }
  for (let blade = 0; blade < 16; blade += 1) {
    const x = Math.floor(random() * PIXELS);
    const y = Math.floor(random() * PIXELS);
    speckle(context, tile, x, y, random() > 0.5 ? '#8cc56a' : '#3f7230');
  }
}

/** Paint a turf side: dirt below a ragged green fringe that hangs over the top edge. */
function drawTurfSide(context, tile, random) {
  drawDirt(context, tile, random);
  for (let x = 0; x < PIXELS; x += 1) {
    const hang = 3 + (random() > 0.55 ? 1 : 0) + (random() > 0.85 ? 1 : 0);
    for (let y = 0; y < hang; y += 1) {
      speckle(context, tile, x, y, random() > 0.35 ? '#5a9a43' : '#4b8637');
    }
    speckle(context, tile, x, hang, '#3f7230');
  }
}

/** Paint dirt: warm brown with pebbles and darker hollows. */
function drawDirt(context, tile, random) {
  const browns = ['#7b5333', '#734c2e', '#86603c', '#6b4629', '#8f6942'];
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      speckle(context, tile, x, y, browns[Math.floor(random() * browns.length)]);
    }
  }
  for (let pebble = 0; pebble < 9; pebble += 1) {
    const x = Math.floor(random() * (PIXELS - 1));
    const y = Math.floor(random() * (PIXELS - 1));
    speckle(context, tile, x, y, '#a57b52');
    speckle(context, tile, x + 1, y, '#5a3a22');
    speckle(context, tile, x, y + 1, '#5a3a22');
  }
}

/** Paint stone: cool grey with a few cracks and lighter chips. */
function drawStone(context, tile, random) {
  const greys = ['#7b7f8b', '#747885', '#848895', '#6c707c', '#8d919d'];
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      speckle(context, tile, x, y, greys[Math.floor(random() * greys.length)]);
    }
  }
  for (let crack = 0; crack < 3; crack += 1) {
    let x = Math.floor(random() * PIXELS);
    let y = Math.floor(random() * PIXELS);
    for (let step = 0; step < 5; step += 1) {
      speckle(context, tile, x, y, '#5c606d');
      x = Math.min(PIXELS - 1, Math.max(0, x + (random() > 0.5 ? 1 : -1)));
      y = Math.min(PIXELS - 1, y + (random() > 0.6 ? 1 : 0));
    }
  }
}

/** Paint a timber side: vertical bark ridges with a knot or two. */
function drawTimberSide(context, tile, random) {
  const barks = ['#7a522f', '#6d4728', '#885e38', '#5f3d22'];
  for (let x = 0; x < PIXELS; x += 1) {
    const base = barks[Math.floor(random() * barks.length)];
    for (let y = 0; y < PIXELS; y += 1) {
      speckle(context, tile, x, y, random() > 0.9 ? '#a1734a' : base);
    }
  }
  for (let knot = 0; knot < 3; knot += 1) {
    const x = Math.floor(random() * PIXELS);
    const y = 2 + Math.floor(random() * (PIXELS - 4));
    speckle(context, tile, x, y, '#4a2d18');
    speckle(context, tile, x, y + 1, '#4a2d18');
    speckle(context, tile, x + 1, y, '#5d3b21');
    speckle(context, tile, x - 1 < 0 ? 0 : x - 1, y, '#5d3b21');
  }
}

/** Paint timber rings: concentric growth rings around a darker heart. */
function drawTimberRings(context, tile, random) {
  const center = (PIXELS - 1) / 2;
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      const distance = Math.hypot(x - center, y - center);
      const ring = Math.floor(distance + random() * 0.7) % 3;
      speckle(context, tile, x, y, ring === 0 ? '#b28654' : ring === 1 ? '#8a6339' : '#9c7245');
    }
  }
  speckle(context, tile, 7, 7, '#5f4124');
  speckle(context, tile, 8, 8, '#5f4124');
  speckle(context, tile, 8, 7, '#5f4124');
  speckle(context, tile, 7, 8, '#5f4124');
}

/** Paint crystal: turquoise facets crossed by bright veins, with violet edges. */
function drawCrystal(context, tile, random) {
  const facets = ['#3fa9b8', '#48c4cd', '#57dbe0', '#6ef0ea', '#378c9e'];
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      const diagonal = (x + y) % 7;
      const color = diagonal < 2 ? facets[3] : facets[Math.floor(random() * facets.length)];
      speckle(context, tile, x, y, color);
    }
  }
  for (let vein = 0; vein < 4; vein += 1) {
    let x = Math.floor(random() * PIXELS);
    let y = Math.floor(random() * PIXELS);
    for (let step = 0; step < 6; step += 1) {
      speckle(context, tile, x, y, step % 3 === 0 ? '#eaffff' : '#a6fbf5');
      x = Math.min(PIXELS - 1, x + 1);
      y = Math.max(0, Math.min(PIXELS - 1, y + (random() > 0.5 ? 1 : -1)));
    }
  }
  for (let corner = 0; corner < 5; corner += 1) {
    speckle(context, tile, Math.floor(random() * PIXELS), Math.floor(random() * PIXELS), '#9c8bff');
  }
}

/** Paint the unused eighth tile: dark stone with a crystal fleck, the base for later block art. */
function drawDarkStone(context, tile, random) {
  drawStone(context, tile, random);
  context.fillStyle = 'rgba(20, 24, 34, 0.35)';
  context.fillRect(tile * PIXELS, 0, PIXELS, PIXELS);
  speckle(context, tile, 5, 4, '#57dbe0');
  speckle(context, tile, 11, 12, '#57dbe0');
}

const PAINTERS = [drawTurfTop, drawTurfSide, drawDirt, drawStone, drawTimberSide, drawTimberRings, drawCrystal, drawDarkStone];

/** Build the block atlas once: a canvas strip of tiles, nearest-filtered, with no mipmaps. */
export function buildBlockAtlas(seed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = PIXELS * ATLAS_TILES;
  canvas.height = PIXELS;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  for (let tile = 0; tile < PAINTERS.length; tile += 1) {
    PAINTERS[tile](context, tile, createRandom((seed + 1) * 7919 + tile * 104729));
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
