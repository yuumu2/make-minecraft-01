// Procedural pixel-art block atlas drawn into one canvas, so the game needs no image files:
// grass has its own top and side tiles, and each block reads at a glance.
import * as THREE from '../vendor/three.module.min.js';

export const TILE = 16;

// Atlas order. Grass uses 0 on top and 1 on its sides; the rest share one tile everywhere.
export const TILES = ['grass-top', 'grass-side', 'dirt', 'stone', 'timber', 'crystal'];
export const ATLAS_TILES = TILES.length;

function rngFor(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2545f491) + 1) >>> 0;
    return s / 4294967296;
  };
}

function speckle(ctx, x, size, color, rng, count, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const px = x + Math.floor(rng() * size);
    const py = Math.floor(rng() * size);
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawTile(ctx, x, key) {
  const rng = rngFor(TILES.indexOf(key) * 7919 + 13);

  if (key === 'grass-top') {
    ctx.fillStyle = '#6fae46';
    ctx.fillRect(x, 0, TILE, TILE);
    speckle(ctx, x, TILE, '#7dbd50', rng, 18);
    speckle(ctx, x, TILE, '#5b9639', rng, 16);
    speckle(ctx, x, TILE, '#9ad264', rng, 10, 0.85);
  } else if (key === 'grass-side') {
    ctx.fillStyle = '#7d5130';
    ctx.fillRect(x, 0, TILE, TILE);
    speckle(ctx, x, TILE, '#6a4327', rng, 20);
    speckle(ctx, x, TILE, '#96613a', rng, 10);
    ctx.fillStyle = '#6fae46';
    ctx.fillRect(x, 0, TILE, 5);
    ctx.fillStyle = '#7dbd50';
    ctx.fillRect(x, 0, TILE, 2);
    ctx.fillStyle = '#5b9639';
    for (let i = 0; i < 8; i++) {
      const px = x + Math.floor(rng() * TILE);
      ctx.fillRect(px, 4 + Math.floor(rng() * 3), 2, 2 + Math.floor(rng() * 2));
    }
  } else if (key === 'dirt') {
    ctx.fillStyle = '#7d5130';
    ctx.fillRect(x, 0, TILE, TILE);
    speckle(ctx, x, TILE, '#6a4327', rng, 26);
    speckle(ctx, x, TILE, '#96613a', rng, 16);
    speckle(ctx, x, TILE, '#4f321d', rng, 8);
  } else if (key === 'stone') {
    ctx.fillStyle = '#82838c';
    ctx.fillRect(x, 0, TILE, TILE);
    speckle(ctx, x, TILE, '#74757e', rng, 22);
    speckle(ctx, x, TILE, '#9a9ba4', rng, 14);
    ctx.strokeStyle = '#5f6068';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, 2); ctx.lineTo(x + 7, 7); ctx.lineTo(x + 5, 12);
    ctx.moveTo(x + 11, 4); ctx.lineTo(x + 13, 9);
    ctx.stroke();
  } else if (key === 'timber') {
    ctx.fillStyle = '#8d5d33';
    ctx.fillRect(x, 0, TILE, TILE);
    for (let i = 0; i < TILE; i += 5) {
      ctx.fillStyle = '#6d4526';
      ctx.fillRect(x + i, 0, 1, TILE);
      ctx.fillStyle = '#a5713f';
      ctx.fillRect(x + i + 1, 0, 1, TILE);
    }
    ctx.fillStyle = '#5c3a20';
    ctx.fillRect(x, 5, TILE, 1);
    ctx.fillRect(x, 11, TILE, 1);
    ctx.fillStyle = '#c48a52';
    ctx.fillRect(x + 2, 7, 3, 1);
    ctx.fillRect(x + 9, 2, 4, 1);
  } else {
    // crystal: faceted, bright, with a hot core
    ctx.fillStyle = '#45b9c4';
    ctx.fillRect(x, 0, TILE, TILE);
    ctx.fillStyle = '#63ddd8';
    ctx.beginPath();
    ctx.moveTo(x + 8, 0); ctx.lineTo(x + 16, 7); ctx.lineTo(x + 8, 16); ctx.lineTo(x, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8fff2';
    ctx.beginPath();
    ctx.moveTo(x + 8, 2); ctx.lineTo(x + 12, 7); ctx.lineTo(x + 8, 12); ctx.lineTo(x + 4, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 8, 4, 3, 3);
    ctx.fillStyle = '#2b8ea8';
    ctx.fillRect(x + 2, 2, 2, 5);
    ctx.fillRect(x + 12, 10, 2, 4);
  }

  // a faint inner vignette keeps the tiles from looking flat
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(x, 0, 1, TILE);
  ctx.fillRect(x, TILE - 1, TILE, 1);
  ctx.fillRect(x + TILE - 1, 0, 1, TILE);
}

export function makeAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * ATLAS_TILES;
  canvas.height = TILE;
  const ctx = canvas.getContext('2d');
  TILES.forEach((key, i) => drawTile(ctx, i * TILE, key));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A soft radial dot, used for the sun and the crystal halos so they are not hard squares. */
export function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  gradient.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
