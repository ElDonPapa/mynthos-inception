/** La tenue d'aura-maxxing : cape nuit à liseré d'or, col haut, couronne à cornes, bracelets. */
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { game, player } from '../core/state.js';
import { addGlow, addMesh } from '../engine/builders.js';
import { standardMaterial } from '../engine/materials.js';
import { linearColor } from '../engine/renderer.js';
import { capsule, sculpt } from '../engine/sculpt.js';
import { paradise } from '../world/landmarks.js';
import { puff } from '../world/particles.js';
import { thiefRig } from './thief-model.js';

// tenue d'aura-maxxing : cape nuit à liseré d'or, col haut, couronne à cornes, bracelets
const outfitParts = [];

function buildOutfit() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, 384);
  gradient.addColorStop(0, '#0d1533');
  gradient.addColorStop(0.7, '#152a63');
  gradient.addColorStop(1, '#1d4a9c');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 384);
  context.fillStyle = '#e0a83e';
  context.fillRect(0, 0, 10, 384);
  context.fillRect(246, 0, 10, 384);
  context.fillRect(0, 372, 256, 12);
  context.fillRect(0, 326, 256, 5);
  context.strokeStyle = '#e0a83e';
  context.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    context.beginPath();
    [
      [2, 366],
      [2, 338],
      [26, 338],
      [26, 357],
      [12, 357],
      [12, 348],
    ].forEach(([x, y], point) =>
      point ? context.lineTo(i * 32 + x, y) : context.moveTo(i * 32 + x, y),
    );
    context.stroke();
  }
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(88, 128);
  context.quadraticCurveTo(80, 196, 128, 204);
  context.quadraticCurveTo(176, 196, 168, 128);
  context.stroke();
  context.beginPath();
  context.moveTo(128, 204);
  context.lineTo(128, 238);
  context.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 8;
  const capeGeometry = new THREE.PlaneGeometry(1, 1, 8, 12);
  thiefRig.cape = addMesh(
    thiefRig.torso,
    capeGeometry,
    standardMaterial({
      map: texture,
      side: THREE.DoubleSide,
      roughness: 0.6,
      emissive: linearColor('#ffffff'),
      emissiveMap: texture,
      emissiveIntensity: 0.16,
    }),
  );
  thiefRig.cape.frustumCulled = false;
  outfitParts.push(thiefRig.cape);
  const gold = standardMaterial({
    color: linearColor('#e6ac45'),
    metalness: 0.9,
    roughness: 0.25,
    envMapIntensity: 2.4,
    emissive: linearColor('#7a4a08'),
    emissiveIntensity: 0.5,
  });
  const collar = addMesh(
    thiefRig.torso,
    new THREE.CylinderGeometry(0.27, 0.185, 0.2, 22, 1, true, 0.95, Math.PI * 2 - 1.9),
    standardMaterial({ color: linearColor('#142450'), side: THREE.DoubleSide, roughness: 0.6 }),
    0,
    0.62,
    -0.01,
  );
  const collarRim = addMesh(
    thiefRig.torso,
    new THREE.TorusGeometry(0.27, 0.011, 6, 40, Math.PI * 2 - 1.9),
    gold,
    0,
    0.72,
    -0.01,
  );
  collarRim.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.95 + Math.PI);
  outfitParts.push(collar, collarRim);
  for (const side of [-1, 1]) {
    const clasp = addMesh(
      thiefRig.torso,
      new THREE.SphereGeometry(0.055, 14, 10),
      gold,
      side * 0.2,
      0.5,
      0.1,
    );
    clasp.scale.set(1, 1, 0.5);
    outfitParts.push(clasp);
  }
  const crown = addMesh(
    thiefRig.head,
    new THREE.TorusGeometry(0.176, 0.02, 8, 34),
    gold,
    0,
    0.215,
    -0.045,
  );
  crown.rotation.x = Math.PI / 2 - 0.12;
  outfitParts.push(crown);
  const hornsGeometry = sculpt(
    [
      capsule(0.13, 0, 0, 0.215, 0.07, 0, 0.03, 0.024),
      capsule(0.215, 0.07, 0, 0.2, 0.2, 0.03, 0.024, 0.006),
    ],
    { resolution: 0.018, blend: 0.02, mirror: true, color: '#ffffff' },
  );
  outfitParts.push(addMesh(thiefRig.head, hornsGeometry, gold, 0, 0.225, -0.035));
  const gem = addMesh(
    thiefRig.head,
    new THREE.OctahedronGeometry(0.03),
    new THREE.MeshBasicMaterial({ color: '#bfe6ff' }),
    0,
    0.235,
    0.13,
  );
  outfitParts.push(gem);
  thiefRig.arms.forEach((arm) =>
    outfitParts.push(
      addMesh(
        arm.lower,
        new THREE.CylinderGeometry(0.066, 0.056, 0.13, 16, 1, true),
        gold,
        0,
        -0.14,
        0,
      ),
    ),
  );
  thiefRig.eyes.forEach((eye) => {
    const sprite = addGlow(eye, '#6fc0ff', 0.17, 0, 0, 0.03, 0.95);
    outfitParts.push(sprite);
  });
  outfitParts.forEach((part) => {
    part.visible = false;
  });
}

buildOutfit();

export const isAuraMaxxing = () => player.maxxTime > 0 && game.phase === 'flee';

// la cape est recalculée à chaque image : elle s'évase, ondule et se soulève avec la vitesse
export function animateAuraOutfit() {
  const shown = isAuraMaxxing();
  if (shown !== thiefRig.outfitShown) {
    thiefRig.outfitShown = shown;
    outfitParts.forEach((part) => {
      part.visible = shown;
    });
    thiefRig.scarf[0].visible = !shown;
  }
  if (!shown) {
    return;
  }
  const now = performance.now() / 1000;
  const runAmount = clamp(player.speed / 12, 0, 1);
  const ulti = game.ulti;
  const airAmount = ulti ? 0.55 : 0;
  const rollFactor = player.rollTime > 0 ? 0.45 : 1;
  const capeLength = 1.24 * rollFactor;
  const positions = thiefRig.cape.geometry.attributes.position;
  thiefRig.cape.visible = !game.slide && !player.crepe;
  for (let j = 0; j <= 12; j++) {
    for (let i = 0; i <= 8; i++) {
      const down = j / 12;
      const across = i / 8 - 0.5;
      const angle = 0.1 + runAmount * 0.62 + airAmount * 0.75;
      const wave =
        Math.sin(now * (6 + runAmount * 7) - down * 5.2 + across * 3.4) *
          (0.045 + runAmount * 0.09 + airAmount * 0.1) *
          down +
        Math.sin(now * 4.1 + across * 9 - down * 3) * 0.035 * down;
      positions.setXYZ(
        j * 9 + i,
        across * (0.52 + down * (0.72 + airAmount * 0.8)),
        0.565 - capeLength * down * Math.cos(angle * down ** 0.6),
        -0.2 -
          0.075 * Math.sin((Math.min(1, down * 3.2) * Math.PI) / 2) +
          across * across * 0.75 * (1 - down) -
          capeLength * down * Math.sin(angle * down ** 0.6) -
          wave,
      );
    }
  }
  positions.needsUpdate = true;
  thiefRig.cape.geometry.computeVertexNormals();
  if (!ulti && !game.slide && !player.flight && !player.crepe) {
    const yaw = player.yaw;
    paradise.position.set(
      player.x - Math.cos(yaw) * 0.78 - Math.sin(yaw) * 0.12,
      1.72 + Math.sin(now * 2.6) * 0.07,
      player.z + Math.sin(yaw) * 0.78 - Math.cos(yaw) * 0.12,
    );
    if (player.speed > 3 && Math.random() < 0.5) {
      puff(
        player.x - Math.sin(yaw) * 0.4 + (Math.random() - 0.5) * 0.5,
        0.2 + Math.random() * 1.4,
        player.z - Math.cos(yaw) * 0.4 + (Math.random() - 0.5) * 0.5,
        0.55,
        0.35,
        '#7fb8ff',
      );
    }
  }
}
