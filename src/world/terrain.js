/**
 * La forme du labyrinthe : pour chaque point, la distance au mur le plus proche.
 * Négative dans le vide, positive dans la roche. Murs, collisions et chemins viennent tous de là.
 */
import { clamp, lerp } from '../core/math.js';
import { level } from '../core/state.js';

export const CELL = 1.25;
export const SIZE = 149;
export const ORIGIN = (-CELL * (SIZE - 1)) / 2;
export const distances = new Float32Array(SIZE * SIZE);

export const wallDistance = (x, z) => {
  const gridX = clamp((x - ORIGIN) / CELL, 0, SIZE - 1.001);
  const gridZ = clamp((z - ORIGIN) / CELL, 0, SIZE - 1.001);
  const i = gridX | 0;
  const j = gridZ | 0;
  const fx = gridX - i;
  const fz = gridZ - j;
  const index = j * SIZE + i;
  return lerp(
    lerp(distances[index], distances[index + 1], fx),
    lerp(distances[index + SIZE], distances[index + SIZE + 1], fx),
    fz,
  );
};

export const wallGradient = (x, z) => {
  const gradX = wallDistance(x + 0.4, z) - wallDistance(x - 0.4, z);
  const gradZ = wallDistance(x, z + 0.4) - wallDistance(x, z - 0.4);
  const length = Math.hypot(gradX, gradZ) || 1;
  return [gradX / length, gradZ / length];
};

export const wallTop = (x, z) =>
  8 +
  1.5 * Math.sin(x * 0.075 + level.terrainSeed) * Math.cos(z * 0.066 - level.terrainSeed * 2) +
  0.5 * Math.sin(x * 0.19 - z * 0.16 + level.terrainSeed);
