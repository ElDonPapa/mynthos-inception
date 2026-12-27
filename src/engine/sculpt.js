/**
 * Sculpture : on décrit une forme avec des ellipsoïdes et des capsules, qui se fondent les uns dans
 * les autres comme de la pâte à modeler, puis on en tire un maillage (méthode « surface nets »).
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { linearColor } from './renderer.js';

/** Boule étirée, centrée en (x, y, z). */
export const ellipsoid = (x, y, z, radiusX, radiusY, radiusZ) => ({
  bounds: [[x, y, z, Math.max(radiusX, radiusY, radiusZ)]],
  distance(px, py, pz) {
    const u = (px - x) / radiusX;
    const v = (py - y) / radiusY;
    const w = (pz - z) / radiusZ;
    const length = Math.hypot(u, v, w);
    if (length < 0.01) return -Math.min(radiusX, radiusY, radiusZ);
    return (length * (length - 1)) / Math.hypot(u / radiusX, v / radiusY, w / radiusZ);
  },
});

/** Bâton arrondi d'un point à un autre, avec un rayon à chaque bout. */
export const capsule = (x, y, z, endX, endY, endZ, startRadius, endRadius) => {
  const vx = endX - x;
  const vy = endY - y;
  const vz = endZ - z;
  const lengthSquared = vx * vx + vy * vy + vz * vz;
  const radius = Math.max(startRadius, endRadius);
  return {
    bounds: [
      [x, y, z, radius],
      [endX, endY, endZ, radius],
    ],
    distance(px, py, pz) {
      const dx = px - x;
      const dy = py - y;
      const dz = pz - z;
      const t = clamp((dx * vx + dy * vy + dz * vz) / lengthSquared, 0, 1);
      const toAxis = Math.hypot(dx - t * vx, dy - t * vy, dz - t * vz);
      return toAxis - lerp(startRadius, endRadius, t);
    },
  };
};

const AXES = [0, 1, 2];

/** Boîte qui contient toutes les formes, avec un peu de marge. */
function boundingBox(shapes, mirror) {
  const low = [9, 9, 9];
  const high = [-9, -9, -9];
  for (const end of shapes.flatMap((shape) => shape.bounds)) {
    for (const axis of AXES) {
      low[axis] = Math.min(low[axis], end[axis] - end[3] - 0.2);
      high[axis] = Math.max(high[axis], end[axis] + end[3] + 0.2);
    }
  }
  if (mirror) low[0] = -high[0];
  return { low, high };
}

/** Distance à l'ensemble fondu : négative à l'intérieur, positive à l'extérieur. */
function createDistanceField(shapes, { blend, mirror, roughness }) {
  return (px, y, z) => {
    const x = mirror ? Math.abs(px) : px;
    let distance = 9;
    for (const shape of shapes) {
      const toShape = shape.distance(x, y, z);
      const overlap = Math.max(blend - Math.abs(distance - toShape), 0) / blend;
      distance = Math.min(distance, toShape) - overlap * overlap * blend * 0.25;
    }
    if (roughness) {
      const large =
        Math.sin(x * 9 + 1 + Math.sin(y * 5) * 2) *
        Math.sin(y * 7 + z * 3) *
        Math.sin(z * 9 + x * 4);
      const small = Math.sin(x * 21 + y * 6) * Math.sin(z * 19 + y * 9);
      distance += roughness * (large + 0.5 * small);
    }
    return distance;
  };
}

/** Les 8 coins d'un cube, et ses 12 arêtes en paires de coins. */
const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]);
const EDGES = CORNERS.flatMap((_, from) =>
  [1, 2, 4].filter((axis) => !(from & axis)).map((axis) => [from, from | axis]),
);

/** Demi-écart utilisé pour mesurer l'orientation de la surface. */
const EPSILON = 0.01;

/**
 * @param {object[]} shapes liste d'ellipsoid(...) et de capsule(...)
 * @param {object} [options]
 * @param {number} [options.resolution] taille des mailles : plus petit = plus détaillé et plus lent
 * @param {number} [options.blend] rayon de fusion entre les formes
 * @param {boolean} [options.mirror] symétrie gauche/droite
 * @param {number} [options.roughness] relief irrégulier de la surface
 * @param {string | ((x, y, z) => string)} [options.color] couleur, unique ou selon la position
 */
export function sculpt(
  shapes,
  { resolution = 0.08, blend = 0.18, mirror = false, roughness = 0, color = '#888' } = {},
) {
  const { low, high } = boundingBox(shapes, mirror);
  const distanceAt = createDistanceField(shapes, { blend, mirror, roughness });
  const [countX, countY, countZ] = AXES.map(
    (axis) => Math.ceil((high[axis] - low[axis]) / resolution) + 1,
  );
  const indexOf = (i, j, k) => i + countX * (j + countY * k);

  // 1. la distance en chaque point d'une grille
  const values = new Float32Array(countX * countY * countZ);
  for (let k = 0; k < countZ; k++) {
    for (let j = 0; j < countY; j++) {
      for (let i = 0; i < countX; i++) {
        values[indexOf(i, j, k)] = distanceAt(
          low[0] + i * resolution,
          low[1] + j * resolution,
          low[2] + k * resolution,
        );
      }
    }
  }

  // 2. un sommet dans chaque cube traversé par la surface
  const vertexIds = new Int32Array(values.length).fill(-1);
  const positions = [];
  const normals = [];
  const colors = [];
  const colorAt = typeof color === 'function' ? color : () => color;
  const colorCache = new Map();

  const addVertex = (x, y, z) => {
    positions.push(x, y, z);
    const nx = distanceAt(x + EPSILON, y, z) - distanceAt(x - EPSILON, y, z);
    const ny = distanceAt(x, y + EPSILON, z) - distanceAt(x, y - EPSILON, z);
    const nz = distanceAt(x, y, z + EPSILON) - distanceAt(x, y, z - EPSILON);
    const length = Math.hypot(nx, ny, nz) || 1;
    normals.push(nx / length, ny / length, nz / length);
    const hex = colorAt(x, y, z);
    if (!colorCache.has(hex)) colorCache.set(hex, linearColor(hex));
    const { r, g, b } = colorCache.get(hex);
    // légères taches, pour casser l'aplat
    const shade = 0.88 + 0.2 * Math.sin(x * 13 + y * 9) * Math.sin(z * 11 + y * 17);
    colors.push(r * shade, g * shade, b * shade);
  };

  for (let k = 0; k < countZ - 1; k++) {
    for (let j = 0; j < countY - 1; j++) {
      for (let i = 0; i < countX - 1; i++) {
        const cube = CORNERS.map(([dx, dy, dz]) => values[indexOf(i + dx, j + dy, k + dz)]);
        const sum = [0, 0, 0];
        let crossings = 0;
        for (const [from, to] of EDGES) {
          if (cube[from] < 0 === cube[to] < 0) continue;
          const ratio = cube[from] / (cube[from] - cube[to]);
          for (const axis of AXES) {
            sum[axis] += lerp(CORNERS[from][axis], CORNERS[to][axis], ratio);
          }
          crossings++;
        }
        if (!crossings) continue;
        vertexIds[indexOf(i, j, k)] = positions.length / 3;
        addVertex(
          low[0] + (i + sum[0] / crossings) * resolution,
          low[1] + (j + sum[1] / crossings) * resolution,
          low[2] + (k + sum[2] / crossings) * resolution,
        );
      }
    }
  }

  // 3. deux triangles autour de chaque arête traversée
  const indices = [];
  const strides = [1, countX, countX * countY];
  for (let k = 1; k < countZ - 1; k++) {
    for (let j = 1; j < countY - 1; j++) {
      for (let i = 1; i < countX - 1; i++) {
        const cell = indexOf(i, j, k);
        const isInside = values[cell] < 0;
        for (const axis of AXES) {
          if (isInside === values[cell + strides[axis]] < 0) continue;
          const u = strides[(axis + 1) % 3];
          const v = strides[(axis + 2) % 3];
          const a = vertexIds[cell];
          const b = vertexIds[cell - u];
          const c = vertexIds[cell - u - v];
          const d = vertexIds[cell - v];
          if (isInside) indices.push(a, b, c, a, c, d);
          else indices.push(a, c, b, a, d, c);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
