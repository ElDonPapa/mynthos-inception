/** Murs courbes, frise, sol, et le second complexe suspendu à l'envers. */
import * as THREE from 'three';
import { lerp } from '../core/math.js';
import { addToScene, emptyGeometry } from '../engine/builders.js';
import {
  bronze,
  floorMaterial,
  friezeMaterial,
  standardMaterial,
  wallMaterial,
} from '../engine/materials.js';
import { linearColor, scene } from '../engine/renderer.js';
import { floorTexture, wallTexture } from '../engine/textures.js';
import { CELL, ORIGIN, SIZE, distances, wallGradient, wallTop } from './terrain.js';

export const wallMesh = addToScene(new THREE.Mesh(emptyGeometry(), wallMaterial));
export const friezeMesh = addToScene(new THREE.Mesh(emptyGeometry(), friezeMaterial), false);
friezeMesh.frustumCulled = false;
wallMesh.frustumCulled = false;
const groundGeometry = new THREE.PlaneGeometry(600, 600);
groundGeometry.rotateX(-Math.PI / 2);

function tileGroundTexture() {
  const uv = groundGeometry.attributes.uv;
  for (let i = 0; i < 4; i++) {
    uv.setXY(i, uv.getX(i) * 75, uv.getY(i) * 75);
  }
}

tileGroundTexture();

addToScene(new THREE.Mesh(groundGeometry, floorMaterial), false);

// incrustations de bronze autour de l'autel
export const altarInlays = [];

for (const [inner, outer] of [
  [4.2, 4.4],
  [9, 9.15],
  [9.5, 9.9],
]) {
  const ring = addToScene(new THREE.Mesh(new THREE.RingGeometry(inner, outer, 90), bronze), false);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  altarInlays.push(ring);
}

// second complexe, suspendu à l'envers
export const invertedComplex = new THREE.Group();

const invertedWalls = new THREE.Mesh(
  emptyGeometry(),
  standardMaterial({ map: wallTexture.map, color: linearColor('#d8a79a') }),
);

function buildInvertedComplex() {
  invertedWalls.frustumCulled = false;
  invertedComplex.add(invertedWalls);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(88, 60),
    standardMaterial({ map: floorTexture.map, color: linearColor('#a86a66') }),
  );
  floor.rotation.x = -Math.PI / 2;
  invertedComplex.add(floor);
  invertedComplex.scale.set(1.25, -3, 1.25);
  scene.add(invertedComplex);
}

buildInvertedComplex();

/** Points du contour des murs, avec leur normale. Sert à poser les cornes et les torchères. */
export let wallRim = [];

/** Coins d'une case de la grille, dans le sens du parcours. */
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** Sommets d'une surface en construction. */
class Surface {
  positions = [];
  normals = [];
  uvs = [];
  indices = [];

  get vertexCount() {
    return this.positions.length / 3;
  }

  /** Ajoute un point en bas et un en haut, et les relie aux deux précédents si `connect` est vrai. */
  addPost([x, z], [normalX, normalZ], bottom, top, uvBottom, uvTop, connect) {
    const base = this.vertexCount;
    this.positions.push(x, bottom, z, x, top, z);
    this.normals.push(normalX, 0, normalZ, normalX, 0, normalZ);
    this.uvs.push(...uvBottom, ...uvTop);
    if (connect) {
      this.indices.push(base - 2, base - 1, base + 1, base - 2, base + 1, base);
    }
  }

  toGeometry() {
    const geometry = emptyGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** Nom unique d'une arête de la grille, partagé par les deux cases qui la touchent. */
const edgeKey = (column, row, side) =>
  [`h${column},${row}`, `v${column + 1},${row}`, `h${column},${row + 1}`, `v${column},${row}`][
    side
  ];

/**
 * Parcourt la grille (méthode des « marching squares ») : pose le dessus des murs
 * et relève les segments du contour entre roche et vide.
 */
function traceOutline(walls) {
  const segments = new Map();
  const toWorld = (index) => ORIGIN + index * CELL;
  for (let row = 0; row < SIZE - 1; row++) {
    for (let column = 0; column < SIZE - 1; column++) {
      const values = CORNERS.map(([dx, dz]) => distances[(row + dz) * SIZE + column + dx]);
      if (Math.min(...values) > 13 || Math.max(...values) <= 0) continue;
      const polygon = [];
      const crossings = [];
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        const inRock = values[k] > 0;
        if (inRock) polygon.push([toWorld(column + CORNERS[k][0]), toWorld(row + CORNERS[k][1])]);
        if (inRock !== values[next] > 0) {
          const ratio = values[k] / (values[k] - values[next]);
          const point = [
            toWorld(column + lerp(CORNERS[k][0], CORNERS[next][0], ratio)),
            toWorld(row + lerp(CORNERS[k][1], CORNERS[next][1], ratio)),
          ];
          polygon.push(point);
          crossings.push({ point, key: edgeKey(column, row, k), leavesRock: inRock });
        }
      }
      crossings.forEach(({ point, key, leavesRock }, i) => {
        if (leavesRock) {
          segments.set(key, { point, nextKey: crossings[(i + 1) % crossings.length].key });
        }
      });
      addWallTop(walls, polygon);
    }
  }
  return segments;
}

function addWallTop(walls, polygon) {
  const base = walls.vertexCount;
  for (const [x, z] of polygon) {
    walls.positions.push(x, wallTop(x, z), z);
    walls.normals.push(0, 1, 0);
    walls.uvs.push(x / 8, -z / 8);
  }
  for (let k = 1; k < polygon.length - 1; k++) walls.indices.push(base, base + k + 1, base + k);
}

/** Met les segments bout à bout pour obtenir des contours fermés. */
function joinSegments(segments) {
  const loops = [];
  while (segments.size) {
    let key = segments.keys().next().value;
    let segment = segments.get(key);
    const loop = [];
    while (segment) {
      loop.push(segment.point);
      segments.delete(key);
      key = segment.nextKey;
      segment = segments.get(key);
    }
    if (loop.length >= 4) loops.push([...loop, loop[0]]);
  }
  return loops;
}

/** Dresse un mur et sa frise le long d'un contour fermé. */
function raiseWall(loop, walls, frieze) {
  const stepLength = (i) => Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]);
  let perimeter = 0;
  for (let i = 1; i < loop.length; i++) perimeter += stepLength(i);
  // la texture fait un nombre entier de tours : pas de raccord visible
  const uvScale = (Math.round(perimeter / 8) * 8) / perimeter || 1;
  let distance = 0;
  loop.forEach(([x, z], i) => {
    if (i) distance += stepLength(i);
    const gradient = wallGradient(x, z);
    const normalX = -gradient[0];
    const normalZ = -gradient[1];
    const height = wallTop(x, z);
    const u = distance * uvScale;
    const normal = [normalX, normalZ];
    walls.addPost([x, z], normal, 0, height, [u / 8, 0], [u / 8, height / 8], i > 0);
    // la frise est un peu en avant du mur
    const front = [x + normalX * 0.04, z + normalZ * 0.04];
    frieze.addPost(front, normal, 4.9, 5.9, [u / 4, 0], [u / 4, 1], i > 0);
    wallRim.push({ x, z, normalX, normalZ, distance, loop });
  });
}

/** Reconstruit tous les murs à partir de la grille `distances`. */
export function buildWalls() {
  const walls = new Surface();
  const frieze = new Surface();
  wallRim = [];
  for (const loop of joinSegments(traceOutline(walls))) raiseWall(loop, walls, frieze);
  wallMesh.geometry.dispose();
  friezeMesh.geometry.dispose();
  wallMesh.geometry = walls.toGeometry();
  invertedWalls.geometry = wallMesh.geometry;
  friezeMesh.geometry = frieze.toGeometry();
}
