/** Les objets importants : sceaux, grande porte, autel et Paradise. */
import * as THREE from 'three';
import { damp } from '../core/math.js';
import { game } from '../core/state.js';
import { addBeacon, addGlow, addGroup, addMesh, lathe } from '../engine/builders.js';
import {
  blackStone,
  bronze,
  clothMaterial,
  doorMaterial,
  redPaint,
  standardMaterial,
  wallMaterial,
} from '../engine/materials.js';
import { linearColor, scene } from '../engine/renderer.js';
import { capsule, ellipsoid, sculpt } from '../engine/sculpt.js';
import { hornGeometry } from './decor.js';

export const PARADISE_COLOR = '#5ff2dc';

export const seals = [0, 1, 2].map(() => {
  const seal = addGroup(scene);
  addMesh(
    seal,
    lathe(
      [
        [0, 0],
        [1.3, 0],
        [1.3, 0.2],
        [1, 0.25],
        [0.75, 1],
        [0.95, 1.15],
        [0, 1.15],
      ],
      8,
    ),
    blackStone,
  );
  const rings = (seal.rings = addGroup(seal, 0, 2.1, 0));
  for (let i = 0; i < 3; i++) {
    const ring = addMesh(rings, new THREE.TorusGeometry(0.75 - i * 0.2, 0.055, 10, 40), bronze);
    ring.rotation.set(i * 0.9, i * 1.3, 0);
  }
  seal.core = addMesh(
    rings,
    new THREE.OctahedronGeometry(0.2),
    new THREE.MeshBasicMaterial({ color: PARADISE_COLOR }),
  );
  seal.glow = addGlow(seal, PARADISE_COLOR, 2.4, 0, 2.1, 0, 0.7);
  seal.beam = addBeacon(0, 0, PARADISE_COLOR);
  scene.remove(seal.beam);
  seal.add(seal.beam);
  seal.progressRing = new THREE.Mesh(
    new THREE.RingGeometry(2.28, 2.52, 90, 1, Math.PI / 2, -Math.PI * 2),
    new THREE.MeshBasicMaterial({ color: '#d9fff8', side: THREE.DoubleSide }),
  );
  seal.progressRing.rotation.x = -Math.PI / 2;
  seal.progressRing.position.y = 0.04;
  seal.progressRing.geometry.setDrawRange(0, 0);
  seal.add(seal.progressRing);
  seal.zoneRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 2.75, 48),
    new THREE.MeshBasicMaterial({ color: PARADISE_COLOR, transparent: true, opacity: 0.7 }),
  );
  seal.zoneRing.rotation.x = -Math.PI / 2;
  seal.zoneRing.position.y = 0.03;
  seal.add(seal.zoneRing);
  return seal;
});

// porte nord
export const gate = addGroup(scene);

function buildGate() {
  for (const side of [-1, 1]) {
    const pillar = addMesh(
      gate,
      new THREE.BoxGeometry(1.6, 7, 1.4),
      wallMaterial,
      side * 3.1,
      3.5,
      0,
    );
    pillar.castShadow = true;
  }
  addMesh(gate, new THREE.BoxGeometry(9, 1.3, 1.8), redPaint, 0, 7.3, 0);
  const horns = addMesh(gate, hornGeometry, bronze, 0, 7.9, 0);
  horns.scale.setScalar(2.1);
  gate.leaves = [-1, 1].map((side) => {
    const leaf = addGroup(gate, side * 2.3, 0, 0.1);
    addMesh(leaf, new THREE.BoxGeometry(2.3, 6.6, 0.35), doorMaterial, -side * 1.15, 3.3, 0);
    for (const height of [1.2, 3.3, 5.4]) {
      addMesh(leaf, new THREE.BoxGeometry(2.1, 0.22, 0.45), bronze, -side * 1.15, height, 0);
    }
    return leaf;
  });
  gate.light = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 6.6),
    new THREE.MeshBasicMaterial({ color: '#eafffb', fog: false }),
  );
  gate.light.position.set(0, 3.3, -0.2);
  gate.add(gate.light);
  gate.glow = addGlow(gate, '#bffff4', 16, 0, 3.5, 1.5, 0);
  gate.beam = addBeacon(0, -68, '#eafffb', 2, 110);
}

buildGate();

// autel + Paradise
export const altar = addGroup(scene);

addMesh(
  altar,
  lathe(
    [
      [0, 0],
      [1.9, 0],
      [1.9, 0.25],
      [1.5, 0.3],
      [1.5, 0.5],
      [0.8, 0.6],
      [0.7, 1.1],
      [1, 1.3],
      [0, 1.3],
    ],
    28,
  ),
  blackStone,
);

function decorateAltar() {
  const ring = addMesh(altar, new THREE.TorusGeometry(1.5, 0.05, 8, 48), bronze, 0, 0.5, 0);
  ring.rotation.x = Math.PI / 2;
}

decorateAltar();

export const paradise = addGroup(scene);

function buildParadise() {
  addMesh(
    paradise,
    lathe([
      [0, -0.52],
      [0.36, -0.52],
      [0.4, -0.42],
      [0.26, -0.36],
      [0.3, -0.24],
      [0, -0.2],
    ]),
    bronze,
  );
  const island = sculpt(
    [ellipsoid(0, -0.2, 0, 0.3, 0.1, 0.27), ellipsoid(0.1, -0.14, 0.04, 0.12, 0.08, 0.1)],
    { resolution: 0.04, blend: 0.08, color: (x, y) => (y > -0.13 ? '#7fd08a' : '#f2dca6') },
  );
  addMesh(paradise, island, clothMaterial);
  addMesh(
    paradise,
    new THREE.CylinderGeometry(0.38, 0.36, 0.05, 24),
    standardMaterial({
      color: linearColor('#19c9c0'),
      roughness: 0.1,
      emissive: linearColor('#0c8f8a'),
      emissiveIntensity: 1.2,
    }),
    0,
    -0.24,
    0,
  );
  addMesh(
    paradise,
    sculpt([capsule(0, -0.15, 0, 0.07, 0.18, 0.02, 0.03, 0.02)], {
      resolution: 0.025,
      blend: 0.02,
      color: '#8a5a36',
    }),
    clothMaterial,
  );
  for (let i = 0; i < 7; i++) {
    const angle = i * 0.9;
    addMesh(
      paradise,
      sculpt(
        [
          capsule(
            0.07,
            0.18,
            0.02,
            0.07 + Math.cos(angle) * 0.17,
            0.17,
            0.02 + Math.sin(angle) * 0.17,
            0.028,
            0.012,
          ),
        ],
        { resolution: 0.022, blend: 0.02, color: '#2fae74' },
      ),
      clothMaterial,
    );
  }
  const globe = addMesh(
    paradise,
    new THREE.SphereGeometry(0.44, 32, 24),
    new THREE.MeshPhysicalMaterial({
      color: linearColor('#bffff2'),
      transparent: true,
      opacity: 0.2,
      roughness: 0.03,
      envMapIntensity: 3,
      depthWrite: false,
    }),
  );
  globe.castShadow = false;
  addGlow(paradise, PARADISE_COLOR, 2.6, 0, 0, 0, 0.55);
  paradise.light = new THREE.PointLight(linearColor(PARADISE_COLOR), 2.2, 13, 1.8);
  paradise.add(paradise.light);
  paradise.beam = addBeacon(0, 0, PARADISE_COLOR, 0.6);
}

buildParadise();

/** Anime les sceaux : plus ils sont près de s'éveiller, plus ils tournent et brillent. */
export function animateSeals(dt) {
  const now = performance.now() / 1000;
  const fleeing = game.phase === 'flee';
  for (const seal of seals) {
    const { progress, lit, rings } = seal;
    seal.pulse = Math.max(0, (seal.pulse || 0) - dt * 5);
    rings.rotation.y += dt * (1 + progress * 9) + dt * seal.pulse * 22;
    rings.rotation.x += dt * (0.4 + progress * 4);
    rings.scale.setScalar(1 + seal.pulse * 0.22);
    seal.core.scale.setScalar(1 + progress * 1.6);
    seal.glow.material.opacity = lit ? 1 : 0.35 + progress * 0.6;
    seal.glow.scale.setScalar(lit ? 4.5 : 2.2 + progress * 2);
    seal.beam.material.uniforms.uOpacity.value =
      fleeing && !lit ? 0.75 + 0.2 * Math.sin(now * 3) : 0;
    seal.progressRing.visible = !lit && fleeing;
    seal.progressRing.geometry.setDrawRange(0, Math.floor(90 * progress) * 6);
    seal.zoneRing.material.opacity = lit || !fleeing ? 0 : 0.35 + progress * 0.65;
  }
}

/** La grande porte s'ouvre quand les trois sceaux sont éveillés. */
export function updateGate(dt) {
  gate.open = damp(gate.open, game.sealsLit === 3 ? 1 : 0, 1.6, dt);
  gate.leaves[0].rotation.y = -gate.open * 1.75;
  gate.leaves[1].rotation.y = gate.open * 1.75;
  gate.glow.material.opacity = gate.open * 0.9;
  gate.beam.material.uniforms.uOpacity.value = gate.open * 0.9;
  gate.light.visible = gate.open > 0.02;
}
