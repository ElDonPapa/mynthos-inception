/** Poussière, fumée et débris. */
import * as THREE from 'three';
import { addToScene } from '../engine/builders.js';
import { redPaint, wallMaterial } from '../engine/materials.js';
import { camera, scene } from '../engine/renderer.js';
import { ellipsoid, sculpt } from '../engine/sculpt.js';
import { glowTexture } from '../engine/textures.js';

// poussière dans l'air
export const DUST_COUNT = 260;

export const dustPositions = new Float32Array(DUST_COUNT * 3);

for (let i = 0; i < DUST_COUNT * 3; i++) {
  dustPositions[i] = Math.random() * 36;
}

export const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

export const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    map: glowTexture,
    color: '#ffcaa0',
    size: 0.13,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }),
);

dust.frustumCulled = false;
scene.add(dust);

export const smoke = [...Array(30)].map(() => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: '#e2b9a4',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  sprite.life = 0;
  sprite.visible = false;
  scene.add(sprite);
  return sprite;
});

let nextPuff = 0;

export const puff = (x, y, z, size = 1, force = 1, color = '#e2b9a4') => {
  const sprite = smoke[nextPuff++ % 30];
  sprite.position.set(x, y, z);
  sprite.velocity = [
    (Math.random() - 0.5) * 4 * force,
    (0.5 + Math.random()) * force,
    (Math.random() - 0.5) * 4 * force,
  ];
  sprite.size = size;
  sprite.life = 1;
  sprite.material.color.set(color);
  sprite.visible = true;
};

export const chunkGeometry = sculpt(
  [ellipsoid(0, 0, 0, 0.42, 0.34, 0.38), ellipsoid(0.2, 0.15, 0.1, 0.25, 0.25, 0.2)],
  { resolution: 0.13, blend: 0.1, roughness: 0.09, color: '#fff' },
);

export const chunks = [...Array(36)].map((_, i) => {
  const chunk = addToScene(new THREE.Mesh(chunkGeometry, i % 3 ? redPaint : wallMaterial));
  chunk.visible = false;
  chunk.life = 0;
  return chunk;
});

let nextChunk = 0;

export const debris = (x, z, count, size = 1) => {
  for (let i = 0; i < count; i++) {
    const chunk = chunks[nextChunk++ % 36];
    chunk.position.set(x + Math.random() - 0.5, 0.5 + Math.random() * 5, z + Math.random() - 0.5);
    chunk.velocity = [(Math.random() - 0.5) * 13, Math.random() * 7, (Math.random() - 0.5) * 13];
    chunk.life = 5;
    chunk.scale.setScalar((0.5 + Math.random()) * size);
    chunk.visible = true;
  }
};

function updateSmoke(dt) {
  for (const cloud of smoke) {
    if (cloud.life <= 0) continue;
    cloud.life -= dt * 1.1;
    cloud.position.x += cloud.velocity[0] * dt;
    cloud.position.y += cloud.velocity[1] * dt;
    cloud.position.z += cloud.velocity[2] * dt;
    cloud.scale.setScalar(cloud.size * (2.2 - cloud.life));
    cloud.material.opacity = Math.max(0, cloud.life * 0.32);
    cloud.visible = cloud.life > 0;
  }
}

/** Les débris tombent, rebondissent et rétrécissent avant de disparaître. */
function updateChunks(dt) {
  for (const chunk of chunks) {
    if (chunk.life <= 0) continue;
    const { position, rotation, velocity } = chunk;
    chunk.life -= dt;
    velocity[1] -= 22 * dt;
    position.x += velocity[0] * dt;
    position.y += velocity[1] * dt;
    position.z += velocity[2] * dt;
    if (position.y < 0.2) {
      position.y = 0.2;
      velocity[0] *= 0.7;
      velocity[1] *= -0.3;
      velocity[2] *= 0.7;
    } else {
      rotation.x += velocity[2] * dt;
      rotation.z -= velocity[0] * dt;
    }
    if (chunk.life < 1) chunk.scale.multiplyScalar(1 - dt * 3);
    chunk.visible = chunk.life > 0;
  }
}

export function updateParticles(dt) {
  updateSmoke(dt);
  updateChunks(dt);
}

/** La poussière flotte dans un cube de 36 m qui suit la caméra. */
export function updateDust(dt) {
  dust.position.set(
    Math.floor((camera.position.x - 18) / 36) * 36,
    0,
    Math.floor((camera.position.z - 18) / 36) * 36,
  );
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPositions[i * 3] = (dustPositions[i * 3] + dt * 0.35) % 36;
    dustPositions[i * 3 + 1] = (dustPositions[i * 3 + 1] + dt * 0.12 * (1 + (i % 3))) % 9;
  }
  dustGeometry.attributes.position.needsUpdate = true;
}
