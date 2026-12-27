/**
 * Le grand final à l'écran : dalles qui tombent, objets engloutis et lumières qui guident vers la porte.
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import { game, level } from '../core/state.js';
import { addGlow, dummy } from '../engine/builders.js';
import { collapseUniforms, isCollapsing, isGroundGone, isTileGone } from '../engine/collapse.js';
import { standardMaterial } from '../engine/materials.js';
import { camera, linearColor, scene } from '../engine/renderer.js';
import { floorTexture } from '../engine/textures.js';
import { distanceToGate } from '../gameplay/finale.js';
import { throne } from '../world/decor.js';
import { fires } from '../world/fires.js';
import { juiceJars } from '../world/jars.js';
import { PARADISE_COLOR, altar, seals } from '../world/landmarks.js';
import { puff } from '../world/particles.js';
import { wallDistance } from '../world/terrain.js';
import { altarInlays } from '../world/walls.js';

// dalles en chute et fil lumineux vers la porte
const MAX_FALLING_TILES = 70;

const fallingTileMeshes = new THREE.InstancedMesh(
  new THREE.BoxGeometry(3.96, 0.7, 3.96),
  standardMaterial({ color: linearColor('#8a6a66'), map: floorTexture.map, roughness: 0.8 }),
  MAX_FALLING_TILES,
);

fallingTileMeshes.frustumCulled = false;
scene.add(fallingTileMeshes);

export const fallingTiles = [...Array(MAX_FALLING_TILES)].map(() => ({
  life: 0,
  position: [0, -99, 0],
  rotation: [0, 0, 0],
  spin: [0, 0, 0],
  speed: 0,
}));

let nextFallingTile = 0;
export const tileGone = new Uint8Array(3600);

const guideLights = [...Array(16)].map(() => {
  const light = addGlow(scene, PARADISE_COLOR, 1, 0, -9, 0, 0);
  light.visible = false;
  return light;
});

/** Les dalles sont rangées dans une grille de 60 × 60, centrée sur le hall. */
const HALF_GRID = 30;

/** Appelle `action(numéro, i, j)` pour chaque dalle. */
function forEachTile(action) {
  for (let j = -HALF_GRID; j < HALF_GRID; j++) {
    for (let i = -HALF_GRID; i < HALF_GRID; i++) {
      action((j + HALF_GRID) * HALF_GRID * 2 + i + HALF_GRID, i, j);
    }
  }
}

/** Note les dalles déjà tombées, sans les faire tomber à l'écran. */
export function markGoneTiles() {
  forEachTile((index, i, j) => {
    tileGone[index] = isTileGone(i, j) ? 1 : 0;
  });
  fallingTiles.forEach((tile) => {
    tile.life = 0;
  });
}

/** Une dalle qui vient de disparaître du sol se met à tomber, si elle est assez près pour être vue. */
function dropTile(index, i, j) {
  if (tileGone[index] || !isTileGone(i, j)) return;
  tileGone[index] = 1;
  const x = (i + 0.5) * 4;
  const z = (j + 0.5) * 4;
  const distance = Math.hypot(x - camera.position.x, z - camera.position.z);
  if (distance >= 48 || wallDistance(x, z) >= 1) return;
  const tile = fallingTiles[nextFallingTile++ % MAX_FALLING_TILES];
  tile.life = 3.2;
  tile.speed = 0;
  tile.position = [x, -0.36, z];
  tile.rotation = [0, 0, 0];
  tile.spin = [
    (Math.random() - 0.5) * 1.6,
    (Math.random() - 0.5) * 0.6,
    (Math.random() - 0.5) * 1.6,
  ];
  if (Math.random() < 0.35) puff(x, 0.2, z, 2.4, 1.3);
}

/** Cache ou ouvre ce qui n'a plus de sol sous lui. */
function removeFallenObjects() {
  const hasFallen = ({ position }) => isGroundGone(position.x, position.z);
  for (const fire of fires.filter(hasFallen)) {
    fire.flames.forEach((flame) => {
      flame.visible = false;
    });
  }
  for (const seal of seals) seal.visible = !hasFallen(seal);
  for (const jar of juiceJars) {
    if (jar.visible && hasFallen(jar)) jar.visible = false;
  }
  const isAltarStanding = !isGroundGone(0, 0);
  const areInlaysStanding =
    isAltarStanding && distanceToGate(0, 0) < collapseUniforms.uRadius.value - 8;
  altar.visible = isAltarStanding;
  throne.visible = isAltarStanding;
  altarInlays.forEach((ring) => {
    ring.visible = areInlaysStanding;
  });
  for (const door of level.doors) {
    if (isGroundGone(door.x, door.z)) door.open = true;
  }
}

function moveFallingTiles(dt) {
  fallingTileMeshes.visible = fallingTiles.some((tile) => tile.life > 0);
  fallingTiles.forEach((tile, i) => {
    if (tile.life > 0) {
      tile.life -= dt;
      tile.speed += 17 * dt;
      tile.position[1] -= tile.speed * dt;
      tile.rotation = tile.rotation.map((angle, axis) => angle + tile.spin[axis] * dt);
    }
    const [x, y, z] = tile.position;
    dummy.position.set(x, tile.life > 0 ? y : -999, z);
    dummy.rotation.set(...tile.rotation);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fallingTileMeshes.setMatrixAt(i, dummy.matrix);
  });
  fallingTileMeshes.instanceMatrix.needsUpdate = true;
}

/** Des lucioles turquoise filent devant le joueur, vers la porte. */
function moveGuideLights() {
  const path = game.finale?.playerPath;
  const isGuiding = path && game.phase === 'flee' && !game.slide && !game.ulti;
  const now = performance.now() / 1000;
  guideLights.forEach((light, i) => {
    const distance = (i + ((now * 1.4) % 1)) * 2.6 + 1.5;
    const next = isGuiding ? path.findIndex((point) => point.distance >= distance) : -1;
    light.visible = next > 0;
    if (!light.visible) return;
    const from = path[next - 1];
    const to = path[next];
    const ratio = (distance - from.distance) / (to.distance - from.distance || 1);
    light.position.set(
      lerp(from.x, to.x, ratio),
      0.5 + 0.16 * Math.sin(now * 4 + i),
      lerp(from.z, to.z, ratio),
    );
    light.material.opacity =
      0.85 * clamp((44 - distance) / 14, 0, 1) * clamp((distance - 1) / 2, 0, 1);
    light.scale.setScalar(0.8 + 0.25 * Math.sin(now * 6 + i * 1.3));
  });
}

export function updateCollapse(dt) {
  if (isCollapsing()) {
    forEachTile(dropTile);
    removeFallenObjects();
  }
  moveFallingTiles(dt);
  moveGuideLights();
}
