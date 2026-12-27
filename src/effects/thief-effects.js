/** Effets autour du voleur : aura, onde de choc, chiffres du 67, cailloux, fissure au mur. */
import * as THREE from 'three';
import { FLAME_VERTEX, flameFragment, rageAura } from '../characters/mynthos-model.js';
import { thiefRig } from '../characters/thief-model.js';
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/math.js';
import { game, player } from '../core/state.js';
import { addGlow, addMesh, addToScene } from '../engine/builders.js';
import { redPaint, wallMaterial } from '../engine/materials.js';
import { scene } from '../engine/renderer.js';
import { GLOW_VARYINGS, GLOW_VERTEX } from '../engine/shaders.js';
import { ULTI_SHOTS } from '../gameplay/ulti.js';
import { chunkGeometry } from '../world/particles.js';

// aura du voleur, onde de choc, cercle de portée, chiffres du 67
const thiefAuraMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
  vertexShader: FLAME_VERTEX,
  fragmentShader: flameFragment(
    'gl_FragColor = vec4(mix(vec3(.12, .38, 1.), vec3(.86, .96, 1.), heat) * flame * uOpacity, 1.);',
  ),
});

export const thiefAura = new THREE.Mesh(rageAura.geometry, thiefAuraMaterial);
thiefAura.visible = false;
scene.add(thiefAura);
export const thiefGlow = addGlow(scene, '#5aa8ff', 6, 0, -9, 0, 0);

const shockDomeMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: { uOpacity: { value: 0 } },
  vertexShader: GLOW_VERTEX,
  fragmentShader: /* glsl */ `
    ${GLOW_VARYINGS}
    uniform float uOpacity;
    void main() {
      float edge = pow(1. - abs(facing()), 2.2);
      gl_FragColor = vec4(vec3(.45, .75, 1.) * edge * uOpacity + vec3(1.) * pow(edge, 4.) * uOpacity, 1.);
    }
  `,
});

export const shockDome = new THREE.Mesh(
  new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
  shockDomeMaterial,
);
shockDome.visible = false;
shockDome.radius = 99;
scene.add(shockDome);

const digitTextures = ['6', '7'].map((digit) => {
  const canvas = document.createElement('canvas');
  canvas.height = 128;
  canvas.width = 128;
  const context = canvas.getContext('2d');
  context.font = 'bold 112px Georgia,serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 14;
  context.lineJoin = 'round';
  context.strokeStyle = '#0b2a5a';
  context.strokeText(digit, 64, 68);
  context.fillStyle = '#fff';
  context.fillText(digit, 64, 68);
  return new THREE.CanvasTexture(canvas);
});

export const digits = [...Array(10)].map((_, i) => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: digitTextures[i % 2],
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  sprite.visible = false;
  sprite.life = 0;
  scene.add(sprite);
  return sprite;
});

const nextDigit = [0, 1];

export const showDigit = (which, x, y, z) => {
  const sprite = digits[nextDigit[which]];
  nextDigit[which] = (nextDigit[which] + 2) % 10;
  sprite.position.set(x, y, z);
  sprite.life = 1;
  sprite.visible = true;
};

// cailloux arrachés du sol qui flottent autour du voleur pendant l'ulti
export const pebbles = [...Array(14)].map((_, i) => {
  const pebble = addToScene(new THREE.Mesh(chunkGeometry, i % 3 ? wallMaterial : redPaint));
  pebble.visible = false;
  pebble.angle = i * 2.4;
  pebble.distance = 0.95 + ((i * 37) % 10) / 8;
  pebble.height = 0.25 + ((i * 53) % 10) / 5.2;
  pebble.size = 0.09 + ((i * 29) % 10) / 75;
  return pebble;
});

export const wallCrack = (() => {
  const canvas = document.createElement('canvas');
  canvas.height = 256;
  canvas.width = 256;
  const context = canvas.getContext('2d');
  context.strokeStyle = '#1c0a0c';
  context.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    let angle = (i / 15) * 6.28 + Math.random() * 0.25;
    let px = 128 + Math.cos(angle) * 14;
    let pz = 128 + Math.sin(angle) * 14;
    const segments = (4 + Math.random() * 4) | 0;
    for (let k = 0; k < segments; k++) {
      context.lineWidth = Math.max(1, 7 - k * 1.2);
      context.beginPath();
      context.moveTo(px, pz);
      angle += (Math.random() - 0.5) * 0.8;
      px += Math.cos(angle) * (11 + Math.random() * 9);
      pz += Math.sin(angle) * (11 + Math.random() * 9);
      context.lineTo(px, pz);
      context.stroke();
    }
  }
  for (const radius of [34, 62]) {
    context.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + radius;
      context.beginPath();
      context.arc(128, 128, radius, angle, angle + 0.4);
      context.stroke();
    }
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.visible = false;
  mesh.life = 0;
  scene.add(mesh);
  return mesh;
})();

thiefRig.frown = addMesh(
  thiefRig.head,
  new THREE.BoxGeometry(0.05, 0.0065, 0.008),
  new THREE.MeshBasicMaterial({ color: '#5a1a18' }),
  0,
  0.058,
  0.122,
);

thiefRig.frown.visible = false;

/** Force de l'aura autour du voleur, de 0 à 1 environ. */
function auraStrength() {
  const { ulti } = game;
  if (ulti) {
    const isCloseUp = ulti.time > ULTI_SHOTS.closeUp && ulti.time < ULTI_SHOTS.wideShot;
    return isCloseUp ? 0.6 : 1.05;
  }
  if (game.phase !== 'flee') return 0;
  if (player.maxxTime > 0) return 0.55;
  if (game.slide) return 0;
  return clamp((game.aura - 45) / 55, 0, 1) * (game.auraFull ? 0.62 : 0.38);
}

function updateAura(lift, now, dt) {
  const { uniforms } = thiefAuraMaterial;
  uniforms.uTime.value = now;
  uniforms.uOpacity.value = damp(uniforms.uOpacity.value, auraStrength(), 5, dt);
  const size = game.ulti ? 0.36 + 0.03 * Math.sin(now * 20) : 0.31;
  thiefAura.visible = uniforms.uOpacity.value > 0.02;
  thiefAura.position.set(player.x, lift * 0.55, player.z);
  thiefAura.scale.set(size, size * 1.08, size);
  thiefGlow.position.set(player.x, 1.2 + lift, player.z);
  thiefGlow.material.opacity = uniforms.uOpacity.value * 0.34;
  thiefGlow.scale.setScalar(game.ulti ? 6.5 : 4);
}

/** Pendant la lévitation, des cailloux tournent autour de lui. */
function updatePebbles(lift, now, dt) {
  const isLifting = lift / CONFIG.ultiLift > 0.05;
  for (const pebble of pebbles) {
    pebble.rise = damp(pebble.rise || 0, isLifting ? 1 : 0, isLifting ? 3 : 9, dt);
    pebble.visible = pebble.rise > 0.03;
    if (!pebble.visible) continue;
    const angle = pebble.angle + now * (0.7 + pebble.size * 4);
    const distance = pebble.distance * (1 + 0.12 * Math.sin(now * 2 + pebble.angle));
    pebble.position.set(
      player.x + Math.sin(angle) * distance,
      pebble.rise * (pebble.height + 0.12 * Math.sin(now * 2.6 + pebble.angle)),
      player.z + Math.cos(angle) * distance,
    );
    pebble.rotation.set(now + pebble.angle, now * 1.3, 0);
    pebble.scale.setScalar(pebble.size);
  }
}

function updateShockDome(dt) {
  if (shockDome.radius >= 30) return;
  shockDome.radius += dt * 24;
  shockDome.scale.setScalar(shockDome.radius);
  shockDome.visible = shockDome.radius < 30;
  shockDomeMaterial.uniforms.uOpacity.value = clamp(1.5 - shockDome.radius / 18, 0, 1.3);
}

/** Les chiffres 6 et 7 s'envolent. */
function updateDigits(dt) {
  for (const digit of digits) {
    if (digit.life <= 0) continue;
    digit.life -= dt * 1.25;
    digit.position.y += dt * 1.1;
    const size = 0.5 + 0.18 * (1 - digit.life);
    digit.scale.set(size, size, 1);
    digit.material.opacity = clamp(digit.life * 2.2, 0, 1);
    digit.visible = digit.life > 0;
  }
}

export function updateThiefEffects(dt) {
  const now = performance.now() / 1000;
  const lift = game.ulti?.lift || 0;
  updateAura(lift, now, dt);
  updatePebbles(lift, now, dt);
  updateShockDome(dt);
  updateDigits(dt);
  if (wallCrack.life > 0) {
    wallCrack.life -= dt;
    wallCrack.visible = wallCrack.life > 0;
  }
}
