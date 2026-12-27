/** Jarres, jus mystique de la MynthosTV, éclaboussures et flaques. */
import * as THREE from 'three';
import { noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { clamp, damp } from '../core/math.js';
import { player } from '../core/state.js';
import { addGlow, addGroup, addMesh, addToScene, dummy, lathe } from '../engine/builders.js';
import { bronze, clothMaterial, standardMaterial } from '../engine/materials.js';
import { linearColor, scene } from '../engine/renderer.js';
import { gainAura } from '../gameplay/aura.js';
import { toast } from '../gameplay/messages.js';
import { MAX_COLUMNS } from './decor.js';
import { debris, puff } from './particles.js';

export const jars = [];

export const jarMeshes = addToScene(
  new THREE.InstancedMesh(
    lathe([
      [0, 0],
      [0.42, 0],
      [0.8, 1],
      [0.86, 1.5],
      [0.6, 2.1],
      [0.42, 2.25],
      [0.55, 2.45],
      [0.4, 2.45],
      [0.35, 2.2],
    ]),
    standardMaterial({ color: linearColor('#b5532f'), roughness: 0.7 }),
    MAX_COLUMNS,
  ),
);

jarMeshes.frustumCulled = false;

// sceaux
// jarres de jus mystique de la MynthosTV

const labelCanvas = document.createElement('canvas');
labelCanvas.width = 512;
labelCanvas.height = 128;

function drawJuiceLabel() {
  const context = labelCanvas.getContext('2d');
  context.fillStyle = '#173006';
  context.fillRect(0, 0, 512, 128);
  context.strokeStyle = '#dcff8a';
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(0, 6);
  context.lineTo(512, 6);
  context.moveTo(0, 122);
  context.lineTo(512, 122);
  context.stroke();
  for (const offset of [0, 256]) {
    context.fillStyle = '#dcff8a';
    context.strokeStyle = '#dcff8a';
    context.lineWidth = 6;
    context.strokeRect(offset + 16, 48, 58, 44);
    context.beginPath();
    context.moveTo(offset + 38, 46);
    context.quadraticCurveTo(offset + 20, 40, offset + 22, 20);
    context.moveTo(offset + 52, 46);
    context.quadraticCurveTo(offset + 70, 40, offset + 68, 20);
    context.stroke();
    context.beginPath();
    context.moveTo(offset + 38, 58);
    context.lineTo(offset + 38, 82);
    context.lineTo(offset + 58, 70);
    context.fill();
    context.font = 'bold 30px Georgia,serif';
    context.fillText('MYNTHOS', offset + 86, 64);
    context.font = 'bold 36px Georgia,serif';
    context.fillText('TV', offset + 130, 102);
  }
}

drawJuiceLabel();

const labelTexture = new THREE.CanvasTexture(labelCanvas);
labelTexture.encoding = THREE.sRGBEncoding;
labelTexture.wrapS = THREE.RepeatWrapping;
labelTexture.anisotropy = 8;

const juiceMaterial = standardMaterial({
  color: linearColor('#5cb800'),
  emissive: linearColor('#55c000'),
  emissiveIntensity: 0.5,
  roughness: 0.16,
  envMapIntensity: 2,
});

export const juiceJars = [0, 1, 2, 3].map(() => {
  const jar = addGroup(scene);
  addMesh(
    jar,
    lathe(
      [
        [0, 0],
        [0.42, 0],
        [0.8, 1],
        [0.86, 1.5],
        [0.6, 2.1],
        [0.42, 2.25],
        [0.55, 2.45],
        [0.4, 2.45],
        [0.35, 2.2],
      ],
      28,
    ),
    juiceMaterial,
  );
  addMesh(
    jar,
    new THREE.CylinderGeometry(0.885, 0.835, 0.5, 28, 1, true),
    standardMaterial({
      map: labelTexture,
      emissive: linearColor('#ffffff'),
      emissiveMap: labelTexture,
      emissiveIntensity: 0.5,
      roughness: 0.5,
    }),
    0,
    1.22,
    0,
  );
  const collar = addMesh(jar, new THREE.TorusGeometry(0.48, 0.06, 8, 28), bronze, 0, 2.42, 0);
  collar.rotation.x = Math.PI / 2;
  jar.glow = addGlow(jar, '#a5ff20', 4.6, 0, 1.4, 0, 0.5);
  jar.visible = false;
  return jar;
});

// gouttes et flaques
export const drops = [...Array(70)].map(() => ({
  life: 0,
  x: 0,
  y: -9,
  z: 0,
  velocity: [0, 0, 0],
  size: 0.1,
}));

export const dropMeshes = new THREE.InstancedMesh(
  new THREE.SphereGeometry(1, 10, 8),
  standardMaterial({
    color: linearColor('#4fa800'),
    emissive: linearColor('#59c400'),
    emissiveIntensity: 0.42,
    roughness: 0.2,
    envMapIntensity: 0.8,
  }),
  70,
);

dropMeshes.frustumCulled = false;
scene.add(dropMeshes);
let nextDrop = 0;

export const addDrop = (x, y, z, vx, vy, vz, size) =>
  Object.assign(drops[nextDrop++ % 70], { life: 1.6, x, y, z, velocity: [vx, vy, vz], size });

const puddleTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.height = 256;
  canvas.width = 256;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  const blob = (centerX, centerY, radius) => {
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, 7);
    context.fill();
  };
  blob(128, 128, 62);
  for (let i = 0; i < 15; i++) {
    const angle = i * 0.42 + Math.sin(i * 7) * 0.2;
    const distance = 58 + 26 * Math.abs(Math.sin(i * 3.7));
    blob(
      128 + Math.cos(angle) * distance,
      128 + Math.sin(angle) * distance,
      8 + 17 * Math.abs(Math.sin(i * 2.3)),
    );
  }
  return new THREE.CanvasTexture(canvas);
})();

export const puddles = [0, 1, 2, 3].map(() => {
  const puddle = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshLambertMaterial({
      color: linearColor('#3a8a00'),
      emissive: linearColor('#3f9a00'),
      emissiveIntensity: 0.35,
      alphaMap: puddleTexture,
      transparent: true,
      depthWrite: false,
    }),
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.035;
  puddle.visible = false;
  puddle.life = 0;
  scene.add(puddle);
  return puddle;
});

let nextPuddle = 0;

export const placeJar = (jar, index) => {
  dummy.position.set(jar.x, 0, jar.z);
  dummy.rotation.set(0, index, 0);
  dummy.scale.setScalar(jar.broken || jar.hasJuice ? 0.0001 : 0.8 + ((index * 37) % 10) / 28);
  dummy.updateMatrix();
  jarMeshes.setMatrixAt(index, dummy.matrix);
  jarMeshes.instanceMatrix.needsUpdate = true;
  if (jar.hasJuice) {
    jar.model.visible = !jar.broken;
    jar.model.position.set(jar.x, 0, jar.z);
  }
};

function splash(jar, breaker) {
  const count = breaker === player ? 46 : 30;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * 6.28;
    const speed = 1.5 + Math.random() * 5;
    addDrop(
      jar.x + Math.cos(angle) * 0.4,
      0.5 + Math.random() * 1.6,
      jar.z + Math.sin(angle) * 0.4,
      Math.cos(angle) * speed,
      3 + Math.random() * 6,
      Math.sin(angle) * speed,
      0.05 + Math.random() * Math.random() * 0.17,
    );
  }
  const puddle = puddles[nextPuddle++ % 4];
  puddle.position.x = jar.x;
  puddle.position.z = jar.z;
  puddle.rotation.z = Math.random() * 6;
  puddle.life = 14;
  puddle.visible = true;
  puddle.scale.setScalar(0.1);
  for (let i = 0; i < 5; i++) {
    puff(jar.x, 0.8 + Math.random(), jar.z, 1.5, 1.4, '#b9ff55');
  }
  noise(0.5, 1500, 0.8, { endFrequency: 350 });
  for (let i = 0; i < 6; i++) {
    tone(320 + Math.random() * 500, 0.12, 'sine', 0.2, 900 + Math.random() * 500, {
      at: 0.05 + i * 0.06,
    });
  }
}

function drinkJuice() {
  const juice = CONFIG.juice;
  player.stamina = Math.min(100, player.stamina + juice.stamina);
  player.exhausted = false;
  player.juiceTime = juice.time;
  player.screenJuiceTime = 2;
  toast('Jus mystique de la MynthosTV !', 1.7);
  [392, 523, 659, 784, 1047].forEach((frequency, i) =>
    tone(frequency, 0.45, 'triangle', 0.2, frequency * 1.01, { at: 0.12 + i * 0.07 }),
  );
  // éclaboussures sur l'écran : taches irrégulières au bord de l'image, qui coulent
  const width = innerWidth;
  const height = innerHeight;
  const unit = Math.min(width, height) / 100;
  let markup = '';
  for (let i = 0; i < 13; i++) {
    const edge = i % 4;
    const x =
      (edge === 0
        ? Math.random() * 0.13
        : edge === 1
          ? 0.87 + Math.random() * 0.13
          : Math.random()) * width;
    const y =
      (edge === 2
        ? Math.random() * 0.12
        : edge === 3
          ? 0.88 + Math.random() * 0.12
          : Math.random()) * height;
    const radius = (3 + Math.random() * Math.random() * 10) * unit;
    const points = 15;
    const outline = [...Array(points)].map((_, k) => {
      const angle = (k / points) * 2 * Math.PI;
      const length =
        radius * (Math.random() < 0.22 ? 1.25 + Math.random() * 0.35 : 0.78 + Math.random() * 0.22);
      return [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
    });
    let path = '';
    for (let k = 0; k < points; k++) {
      const corner = outline[k];
      const nextCorner = outline[(k + 1) % points];
      const middle = [(corner[0] + nextCorner[0]) / 2, (corner[1] + nextCorner[1]) / 2];
      path +=
        (k
          ? ''
          : `M${(outline[points - 1][0] + corner[0]) / 2} ${(outline[points - 1][1] + corner[1]) / 2}`) +
        `Q${corner[0]} ${corner[1]} ${middle[0]} ${middle[1]}`;
    }
    markup += `<path d="${path}Z"/>`;
    for (let k = 0; k < 2; k++) {
      const dripWidth = radius * (0.13 + Math.random() * 0.14);
      const dripX = x + (Math.random() - 0.5) * radius;
      markup += `<rect class="drip" x="${dripX - dripWidth}" y="${y}" width="${dripWidth * 2}" height="${radius * (1.6 + Math.random() * 2.6)}" rx="${dripWidth}"/>`;
    }
    for (let k = 0; k < 4; k++) {
      const angle = Math.random() * 6.28;
      const length = radius * (1.5 + Math.random() * 0.8);
      markup += `<circle cx="${x + Math.cos(angle) * length}" cy="${y + Math.sin(angle) * length}" r="${radius * (0.07 + Math.random() * 0.13)}"/>`;
    }
    markup += `<ellipse cx="${x - radius * 0.25}" cy="${y - radius * 0.3}" rx="${radius * 0.24}" ry="${radius * 0.12}" fill="#efffb8" transform="rotate(-28 ${x - radius * 0.25} ${y - radius * 0.3})"/>`;
  }
  byId('juice-splash').innerHTML = `<svg fill="#86d916" opacity=".92">${markup}</svg>`;
}

export function smashJar(jar, breaker) {
  jar.broken = true;
  if (jar.hasJuice) {
    splash(jar, breaker);
    if (breaker === player && player.rollTime > 0) {
      drinkJuice();
      gainAura(CONFIG.aura.juice, 'Jus mystique');
    }
  }
  placeJar(jar, jars.indexOf(jar));
  debris(jar.x, jar.z, 6, 0.32);
  puff(jar.x, 1, jar.z, 1.3);
  noise(0.25, 2600, 0.45, { endFrequency: 900 });
  tone(520, 0.12, 'triangle', 0.25, 210);
}

/** Les jarres de jus scintillent et laissent échapper des bulles. */
function updateJuiceJars(dt) {
  const now = performance.now() / 1000;
  for (const jar of juiceJars) {
    if (!jar.visible) continue;
    jar.glow.material.opacity = 0.42 + 0.14 * Math.sin(now * 3 + jar.position.x);
    if (Math.random() < dt * 2.5) {
      puff(jar.position.x, 2.4, jar.position.z, 0.28, 0.25, '#c4ff66');
    }
  }
}

function updateDrops(dt) {
  drops.forEach((drop, i) => {
    if (drop.life > 0) {
      drop.life -= dt;
      drop.velocity[1] -= 15 * dt;
      drop.x += drop.velocity[0] * dt;
      drop.y += drop.velocity[1] * dt;
      drop.z += drop.velocity[2] * dt;
      if (drop.y < 0.03) {
        drop.y = 0.03;
        drop.velocity = [0, 0, 0];
      }
    }
    // ronde en l'air, étirée par la vitesse, aplatie au sol
    const size = drop.size * clamp(drop.life * 3, 0.001, 1);
    const isFlat = drop.y <= 0.03;
    const width = isFlat ? size * 1.7 : size;
    const stretch = 1 + Math.min(1, Math.abs(drop.velocity[1]) * 0.09);
    dummy.position.set(drop.x, drop.life > 0 ? drop.y : -9, drop.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(width, isFlat ? size * 0.3 : size * stretch, width);
    dummy.updateMatrix();
    dropMeshes.setMatrixAt(i, dummy.matrix);
  });
  dropMeshes.instanceMatrix.needsUpdate = true;
}

function updatePuddles(dt) {
  for (const puddle of puddles) {
    if (puddle.life <= 0) continue;
    puddle.life -= dt;
    puddle.scale.setScalar(damp(puddle.scale.x, 5.2, 7, dt));
    puddle.material.opacity = clamp(puddle.life / 3, 0, 0.9);
    puddle.visible = puddle.life > 0;
  }
}

export function updateJuice(dt) {
  updateJuiceJars(dt);
  updateDrops(dt);
  updatePuddles(dt);
  // les vêtements du voleur verdissent tant que le jus fait effet
  const strength = Math.min(1, player.juiceTime);
  clothMaterial.emissive.setRGB(0.06 * strength, 0.11 * strength, 0);
}
