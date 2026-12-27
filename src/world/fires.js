/** Torchères. */
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { addGlow, addGroup, addMesh, lathe } from '../engine/builders.js';
import { bronze } from '../engine/materials.js';
import { camera, linearColor, scene } from '../engine/renderer.js';

export const fires = [];
const bowlGeometry = lathe([
  [0, 0],
  [0.5, 0],
  [0.18, 0.25],
  [0.15, 1.1],
  [0.75, 1.5],
  [0.7, 1.55],
  [0, 1.3],
]);

for (let k = 0; k < 30; k++) {
  const fire = addGroup(scene);
  addMesh(fire, bowlGeometry, bronze);
  fire.flames = [
    addGlow(fire, '#ffb36b', 1.7, 0, 1.9, 0),
    addGlow(fire, '#ffe3b0', 1, 0, 1.75, 0),
    addGlow(fire, '#ff5a2a', 6, 0, 2.2, 0, 0.35),
  ];
  fire.seed = Math.random() * 9;
  fires.push(fire);
}

export const fireLights = [0, 1, 2].map(() => {
  const light = new THREE.PointLight(linearColor('#ff9a4d'), 0, 20, 2);
  scene.add(light);
  return light;
});

/** Fait danser les flammes ; les trois feux les plus proches de la caméra éclairent vraiment. */
export function updateFires() {
  const now = performance.now() / 1000;
  const byDistance = fires
    .map((fire) => ({
      fire,
      distance: Math.hypot(
        fire.position.x - camera.position.x,
        fire.position.z - camera.position.z,
      ),
    }))
    .sort((a, b) => a.distance - b.distance);
  fireLights.forEach((light, i) => {
    const { fire, distance } = byDistance[i];
    light.position.set(fire.position.x, 2.6, fire.position.z);
    light.intensity =
      (3.4 + Math.sin(now * 13 + fire.seed) * 0.6 + Math.sin(now * 29 + fire.seed * 3) * 0.5) *
      clamp((34 - distance) / 12, 0, 1);
  });
  for (const fire of fires) {
    const flicker =
      1 + 0.13 * Math.sin(now * 17 + fire.seed) + 0.1 * Math.sin(now * 31 + fire.seed * 2);
    fire.flames[0].scale.set(1.3 * flicker, 2.1 * flicker, 1);
    fire.flames[1].scale.set(0.7, 1.2 * flicker, 1);
    fire.flames[2].scale.setScalar(5.6 * flicker);
  }
}
