/** Colonnes, cornes sacrées, trône et tours lointaines. */
import * as THREE from 'three';
import { boom } from '../audio/sounds.js';
import { addToScene, dummy, lathe } from '../engine/builders.js';
import {
  blackStone,
  bronze,
  clothMaterial,
  redPaint,
  standardMaterial,
  wallMaterial,
} from '../engine/materials.js';
import { linearColor } from '../engine/renderer.js';
import { capsule, ellipsoid, sculpt } from '../engine/sculpt.js';
import { debris } from './particles.js';
import { wallTop } from './terrain.js';
import { wallRim } from './walls.js';

export const columns = [];
export const MAX_COLUMNS = 90;
const shaftGeometry = lathe([
  [0.62, 0.3],
  [0.66, 1.2],
  [0.82, 5.6],
]);
const baseGeometry = lathe([
  [0, 0],
  [0.95, 0],
  [0.95, 0.28],
  [0.6, 0.32],
  [0.6, 0.4],
]);
const capitalGeometry = lathe([
  [0.82, 5.55],
  [1.2, 5.8],
  [1.25, 6.1],
  [1, 6.35],
  [0, 6.35],
]);
const abacusGeometry = new THREE.BoxGeometry(2.5, 0.45, 2.5);
abacusGeometry.translate(0, 6.55, 0);

export const columnParts = [
  [shaftGeometry, redPaint],
  [baseGeometry, blackStone],
  [capitalGeometry, blackStone],
  [abacusGeometry, wallMaterial],
].map(([geometry, material]) => {
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_COLUMNS);
  mesh.frustumCulled = false;
  return addToScene(mesh);
});

export function placeColumn(i) {
  dummy.position.set(columns[i].x, 0, columns[i].z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  columnParts[1].setMatrixAt(i, dummy.matrix);
  if (!columns[i].alive) {
    dummy.scale.setScalar(0.0001);
  }
  dummy.updateMatrix();
  for (const k of [0, 2, 3]) {
    columnParts[k].setMatrixAt(i, dummy.matrix);
  }
  columnParts.forEach((part) => {
    part.instanceMatrix.needsUpdate = true;
  });
}

export const hornGeometry = sculpt(
  [ellipsoid(0, 0.12, 0, 0.9, 0.22, 0.3), capsule(0.75, 0.2, 0, 0.95, 1.15, 0, 0.26, 0.05)],
  { resolution: 0.11, blend: 0.35, mirror: true, color: '#efe0c8' },
);

export const wallHorns = addToScene(new THREE.InstancedMesh(hornGeometry, clothMaterial, 260));
wallHorns.frustumCulled = false;

// cornes colossales à demi enfouies, repères du labyrinthe
export const relics = [0, 1, 2].map(() => {
  const mesh = addToScene(
    new THREE.Mesh(
      hornGeometry,
      standardMaterial({
        color: linearColor('#b9803f'),
        metalness: 0.95,
        roughness: 0.38,
        envMapIntensity: 2,
      }),
    ),
  );
  mesh.radius = 2;
  return mesh;
});

// tours lointaines
function buildTowers() {
  const towers = addToScene(
    new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMaterial, 72),
    false,
  );
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2 + 0.1;
    const distance = 112 + ((i * 53) % 40);
    const width = 16 + ((i * 31) % 14);
    const height = 26 + ((i * 47) % 46);
    for (let floor = 0; floor < 3; floor++) {
      dummy.position.set(
        Math.cos(angle) * distance,
        height * (floor * 0.42 + 0.2),
        Math.sin(angle) * distance,
      );
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(width * (1 - floor * 0.27), height * 0.45, width * (1 - floor * 0.27));
      dummy.updateMatrix();
      towers.setMatrixAt(i * 3 + floor, dummy.matrix);
    }
  }
  towers.frustumCulled = false;
}

buildTowers();

// trône en cornes colossales, derrière Mynthos
export const throne = addToScene(new THREE.Mesh(hornGeometry, bronze.clone()));

function placeThrone() {
  const mesh = throne;
  mesh.material.vertexColors = false;
  mesh.position.set(0, 0, -22.5);
  mesh.scale.setScalar(6.2);
  mesh.rotation.y = 0;
}

placeThrone();

export function layHorns() {
  let count = 0;
  let lastDistance = -99;
  let lastLoop = null;
  for (const rimPoint of wallRim) {
    if (rimPoint.loop !== lastLoop) {
      lastLoop = rimPoint.loop;
      lastDistance = -99;
    }
    if (rimPoint.distance - lastDistance > 4.6 && count < 260) {
      lastDistance = rimPoint.distance;
      dummy.position.set(
        rimPoint.x - rimPoint.normalX * 0.7,
        wallTop(rimPoint.x - rimPoint.normalX * 0.7, rimPoint.z - rimPoint.normalZ * 0.7) - 0.12,
        rimPoint.z - rimPoint.normalZ * 0.7,
      );
      dummy.rotation.set(0, Math.atan2(rimPoint.normalX, rimPoint.normalZ), 0);
      dummy.scale.setScalar(1.05 + 0.35 * Math.random());
      dummy.updateMatrix();
      wallHorns.setMatrixAt(count++, dummy.matrix);
    }
  }
  wallHorns.count = count;
  wallHorns.instanceMatrix.needsUpdate = true;
}

export const breakColumn = (column) => {
  column.alive = false;
  placeColumn(columns.indexOf(column));
  debris(column.x, column.z, 12);
  boom(0.8, 0);
};
