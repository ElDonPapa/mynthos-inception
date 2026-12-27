/** Textures dessinées par le code : pierre, frise, halos. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

function tileableNoise(size, cells, seed) {
  const values = new Float32Array(cells * cells);
  let state = seed;
  for (let i = 0; i < values.length; i++) {
    state = (state * 16807) % 2147483647;
    values[i] = state / 2147483647;
  }
  return (x, y) => {
    x = (x / size) * cells;
    y = (y / size) * cells;
    const i = Math.floor(x);
    const j = Math.floor(y);
    let u = x - i;
    let v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const at = (column, row) =>
      values[(((row % cells) + cells) % cells) * cells + (((column % cells) + cells) % cells)];
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
}

function stoneTexture(seed, color, joints) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = bumpCanvas.width = bumpCanvas.height = size;
  const colorContext = colorCanvas.getContext('2d');
  const bumpContext = bumpCanvas.getContext('2d');
  const colorPixels = colorContext.createImageData(size, size);
  const bumpPixels = bumpContext.createImageData(size, size);
  const noises = [4, 9, 23, 64, 160].map((cells, i) => tileableNoise(size, cells, seed + i * 77));
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const grain =
        noises[0](column, row) * 0.34 +
        noises[1](column, row) * 0.26 +
        noises[2](column, row) * 0.18 +
        noises[3](column, row) * 0.12 +
        noises[4](column, row) * 0.1;
      const vein =
        Math.max(
          0,
          1 - Math.abs(noises[1](column, row) + noises[2](column, row) * 0.3 - 0.65) * 26,
        ) * 0.09;
      const joint = joints(column / size, row / size);
      const pixel = (row * size + column) * 4;
      const light = (0.62 + grain * 0.62 - vein) * (1 - joint * 0.55);
      for (let i = 0; i < 3; i++) {
        colorPixels.data[pixel + i] = clamp(color[i] * light, 0, 255);
        bumpPixels.data[pixel + i] = clamp(
          (grain * 0.7 + 0.3 - vein * 0.6) * (1 - joint) * 255,
          0,
          255,
        );
      }
      bumpPixels.data[pixel + 3] = 255;
      colorPixels.data[pixel + 3] = 255;
    }
  }
  colorContext.putImageData(colorPixels, 0, 0);
  bumpContext.putImageData(bumpPixels, 0, 0);
  const toTexture = (canvas) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  };
  const map = toTexture(colorCanvas);
  map.encoding = THREE.sRGBEncoding;
  return { map, bumpMap: toTexture(bumpCanvas) };
}

const jointLine = (position, width) => Math.max(0, 1 - Math.min(position, 1 - position) / width);

export const wallTexture = stoneTexture(11, [226, 206, 182], (u, v) => {
  const row = Math.floor(v * 4);
  const column = (u * 2 + (row % 2) * 0.5) % 1;
  return Math.max(jointLine((v * 4) % 1, 0.022), jointLine(column, 0.011));
});

export const floorTexture = stoneTexture(5, [178, 150, 136], (u, v) =>
  Math.max(jointLine((u * 2) % 1, 0.012), jointLine((v * 2) % 1, 0.012)),
);

export const doorTexture = stoneTexture(29, [120, 34, 40], (u, v) =>
  Math.max(jointLine((u * 3) % 1, 0.03), jointLine((v * 2) % 1, 0.02)),
);

// frise : méandre et cornes
const friezeCanvas = document.createElement('canvas');

friezeCanvas.width = 256;
friezeCanvas.height = 64;

function drawFrieze() {
  const context = friezeCanvas.getContext('2d');
  context.fillStyle = '#8c1626';
  context.fillRect(0, 0, 256, 64);
  context.strokeStyle = '#f0dcc0';
  context.lineWidth = 5;
  for (const y of [5, 59]) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(256, y);
    context.stroke();
  }
  for (let i = 0; i < 4; i++) {
    context.beginPath();
    const offset = i * 64;
    [
      [0, 48],
      [0, 17],
      [48, 17],
      [48, 40],
      [20, 40],
      [20, 29],
      [34, 29],
    ].forEach(([a, b], k) =>
      k ? context.lineTo(offset + a + 4, b) : context.moveTo(offset + a + 4, b),
    );
    context.stroke();
    context.beginPath();
    context.moveTo(offset + 4, 48);
    context.lineTo(offset + 68, 48);
    context.stroke();
  }
}

drawFrieze();

export const friezeTexture = new THREE.CanvasTexture(friezeCanvas);
friezeTexture.wrapS = THREE.RepeatWrapping;
friezeTexture.encoding = THREE.sRGBEncoding;
friezeTexture.anisotropy = 8;

export const glowTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.height = 128;
  canvas.width = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.25, '#ffffff90');
  gradient.addColorStop(1, '#fff0');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();

// seul indice du coup de poing : un bref éclat en étoile sur son poing levé
export const glintTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.height = 128;
  canvas.width = 128;
  const context = canvas.getContext('2d');
  context.translate(64, 64);
  context.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    context.save();
    context.rotate((i * Math.PI) / 4);
    const length = i % 2 ? 26 : 62;
    const width = i % 2 ? 3 : 4.5;
    context.beginPath();
    context.moveTo(-length, 0);
    context.quadraticCurveTo(0, -width * 0.5, 0, -width);
    context.quadraticCurveTo(0, -width * 0.5, length, 0);
    context.quadraticCurveTo(0, width * 0.5, 0, width);
    context.quadraticCurveTo(0, width * 0.5, -length, 0);
    context.fill();
    context.restore();
  }
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 20);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(1, '#fff0');
  context.fillStyle = gradient;
  context.fillRect(-64, -64, 128, 128);
  return new THREE.CanvasTexture(canvas);
})();
