/** Apparence des formes enragées : couleurs, crinière, flammes, éclairs et rayon. */
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/math.js';
import { game, mynthos } from '../core/state.js';
import { chargeOrb, orbMaterial, orbs, ray } from '../effects/mynthos-attacks.js';
import { hideMaterial } from '../engine/materials.js';
import { linearColor } from '../engine/renderer.js';
import { puff } from '../world/particles.js';
import {
  boltGeometry,
  bolts,
  darkAuraMaterial,
  goldMaterial,
  mynthosGroup,
  mynthosRig,
  rageAura,
  rageAuraMaterial,
  rageGlow,
  rageLight,
} from './mynthos-model.js';

const GOLDEN_THEME = {
  auraMaterial: rageAuraMaterial,
  mane: { color: '#ffc62e', emissive: '#ff9d0a', emissiveIntensity: 1.6, roughness: 0.35 },
  light: '#ffb52e',
  glow: '#ff9a1f',
  bolts: '#d8fbff',
  hide: '#ffffff',
  orbCore: '#ff8010',
  orbGlow: '#ffa41c',
  ray: { middle: '#ffd45a', outside: '#ff6a12', muzzle: '#ffd37a', tip: '#ffb03a' },
  eyes: { glow: '#ff7a2e', ball: '#fff3c9' },
};

const BLACK_THEME = {
  auraMaterial: darkAuraMaterial,
  mane: { color: '#08050a', emissive: '#c01048', emissiveIntensity: 0.34, roughness: 0.25 },
  light: '#ff2f6e',
  glow: '#b01045',
  bolts: '#ff5a90',
  hide: '#5a4a58',
  orbCore: '#e0104a',
  orbGlow: '#ff2f6a',
  ray: { middle: '#ff4f8a', outside: '#a00a3c', muzzle: '#ff7aa4', tip: '#ff2f6a' },
  eyes: { glow: '#ff2060', ball: '#ffd0dd' },
};

/** Selon la forme (0 à 4) : longueur de la crinière et fréquence des éclairs. */
const MANE_LENGTH = [1, 1, 1.35, 1.6, 1.85];
const BOLT_CHANCE = [0, 0.4, 0.8, 0.95, 1];

const isBlack = () => mynthos.form > 3;

function applyTheme(theme) {
  rageAura.material = theme.auraMaterial;
  goldMaterial.color.copy(linearColor(theme.mane.color));
  goldMaterial.emissive.copy(linearColor(theme.mane.emissive));
  goldMaterial.emissiveIntensity = theme.mane.emissiveIntensity;
  goldMaterial.roughness = theme.mane.roughness;
  rageLight.color.copy(linearColor(theme.light));
  rageGlow.material.color.set(theme.glow);
  bolts.material.color.set(theme.bolts);
  hideMaterial.color.copy(linearColor(theme.hide));
  orbMaterial.uniforms.uColor.value.set(theme.orbCore);
  for (const glow of [...orbs.map((orb) => orb.children[1]), chargeOrb.glow]) {
    glow.material.color.set(theme.orbGlow);
  }
  ray.shells[1].material.uniforms.uColor.value.set(theme.ray.middle);
  ray.shells[2].material.uniforms.uColor.value.set(theme.ray.outside);
  ray.muzzleGlow.material.color.set(theme.ray.muzzle);
  ray.tipGlow.material.color.set(theme.ray.tip);
  mynthosRig.eyes.forEach((eye) => {
    eye.glow.material.color.set(theme.eyes.glow);
    eye.ball.material.color.set(theme.eyes.ball);
  });
}

function updateManes(blend, isVisible, now, dt) {
  const length = MANE_LENGTH[mynthos.form || 1];
  const width = blend * (0.8 + length * 0.2);
  mynthosRig.mane.forEach((spike, i) => {
    spike.visible = isVisible;
    const wave = 1 + 0.1 * Math.sin(now * 23 + i * 2);
    spike.scale.set(width, spike.length * length * blend * wave, width);
  });
  // longue crinière dans le dos à partir du SSJ3
  mynthosRig.longManeBlend = damp(
    mynthosRig.longManeBlend || 0,
    isVisible && mynthos.form > 2 ? 1 : 0,
    4,
    dt,
  );
  const long = mynthosRig.longManeBlend;
  mynthosRig.longMane.forEach((spike, i) => {
    spike.visible = long > 0.02;
    spike.scale.set(long, spike.length * long * (1 + 0.06 * Math.sin(now * 17 + i)), long);
  });
}

/** Redessine six éclairs au hasard autour de lui. */
function drawBolts(blend) {
  bolts.material.opacity = Math.random() < BOLT_CHANCE[mynthos.form || 1] ? blend : 0;
  const positions = boltGeometry.attributes.position;
  let vertex = 0;
  for (let i = 0; i < 6; i++) {
    const angle = Math.random() * 6.28;
    let x = Math.cos(angle) * 1.3;
    let y = 0.6 + Math.random() * 4.6;
    let z = Math.sin(angle) * 1.3;
    for (let j = 0; j < 8; j++) {
      positions.setXYZ(vertex++, x, y, z);
      x += (Math.random() - 0.5) * 0.75 + Math.cos(angle) * 0.08;
      y += (Math.random() - 0.4) * 0.7;
      z += (Math.random() - 0.5) * 0.75 + Math.sin(angle) * 0.08;
      positions.setXYZ(vertex++, x, y, z);
    }
  }
  positions.needsUpdate = true;
}

export function updateRageEffects(now, dt) {
  if (mynthos.form !== mynthosRig.shownForm) {
    mynthosRig.shownForm = mynthos.form;
    applyTheme(isBlack() ? BLACK_THEME : GOLDEN_THEME);
  }

  const isRaging = mynthos.enraged && ['flee', 'win', 'lose'].includes(game.phase);
  const blend = damp(mynthosRig.rageBlend || 0, isRaging ? 1 : 0, mynthos.enraged ? 5 : 3, dt);
  mynthosRig.rageBlend = blend;
  const isVisible = blend > 0.02;
  const level = mynthos.form || 1;

  rageAura.visible = isVisible;
  bolts.visible = isVisible;
  rageAuraMaterial.uniforms.uTime.value = now;
  rageAuraMaterial.uniforms.uOpacity.value = blend * (mynthos.state === 'power' ? 1.5 : 0.8);
  rageAura.scale.set(1 + 0.09 * (level - 1), 1 + 0.12 * (level - 1), 1 + 0.09 * (level - 1));
  rageGlow.material.opacity = blend * (isBlack() ? 0.5 : 1) * (0.5 + 0.08 * Math.sin(now * 27));
  rageLight.intensity = blend * (isBlack() ? 0.38 : 1) * (5 + Math.sin(now * 31) * 1.2);
  mynthosGroup.scale.setScalar(1 + blend * (0.06 + 0.07 * level));
  if (isBlack()) hideMaterial.emissive.setRGB(0.05 * blend, 0, 0.02 * blend);
  else hideMaterial.emissive.setRGB(0.22 * blend, 0.09 * blend, 0.005 * blend);

  updateManes(blend, isVisible, now, dt);
  // avant le premier SSJ, seuls ses yeux trahissent la rage qui monte
  if (!mynthos.enraged && game.phase === 'flee') {
    mynthosRig.eyes.forEach((eye) => eye.glow.scale.multiplyScalar(1 + game.rage / 110));
  }
  if (isVisible) {
    drawBolts(blend);
    if (Math.random() < dt * 14) {
      puff(
        mynthos.x + (Math.random() - 0.5) * 3,
        Math.random() * 2,
        mynthos.z + (Math.random() - 0.5) * 3,
        1.1,
        1.6,
        '#ffc44d',
      );
    }
  }
}

/** Boule d'énergie entre ses mains, puis rayon. */
export function updateBeamEffects(now, dt) {
  const { chargeTime, fireTime } = CONFIG.beam;
  const time = mynthos.stateTime;
  const isActive = game.phase === 'flee' && !game.slide && mynthos.state === 'beam';
  const isFiring = isActive && time >= chargeTime && time < chargeTime + fireTime;
  const frontX = Math.sin(mynthos.yaw);
  const frontZ = Math.cos(mynthos.yaw);

  chargeOrb.visible = isActive && time < chargeTime + fireTime;
  if (chargeOrb.visible) {
    const charge = clamp(time / chargeTime, 0, 1);
    const size = isFiring
      ? 0.75 + 0.08 * Math.sin(now * 60)
      : (0.08 + 0.62 * charge) * (1 + 0.12 * Math.sin(now * 45));
    const reach = isFiring ? 2.5 : 1.75;
    chargeOrb.position.set(mynthos.x + frontX * reach, 2.05, mynthos.z + frontZ * reach);
    chargeOrb.children[0].scale.setScalar(size);
    chargeOrb.glow.scale.setScalar(size * 7);
    if (!isFiring && Math.random() < dt * 30) {
      puff(
        chargeOrb.position.x + (Math.random() - 0.5) * 3,
        1 + Math.random() * 3,
        chargeOrb.position.z + (Math.random() - 0.5) * 3,
        0.5,
        0.6,
        '#ffd06a',
      );
    }
  }

  ray.visible = isFiring;
  if (isFiring) {
    const elapsed = time - chargeTime;
    const width =
      Math.min(1, elapsed * 9) *
      clamp((fireTime - elapsed) * 6, 0, 1) *
      (1 + 0.07 * Math.sin(now * 70));
    const length = Math.min(ray.length || 20, elapsed * 110);
    ray.position.set(mynthos.x + frontX * 2.2, 2.05, mynthos.z + frontZ * 2.2);
    ray.rotation.y = mynthos.yaw;
    ray.shells.forEach((shell) => {
      shell.scale.set(width, width, length);
      shell.material.uniforms.uTime.value = now;
      shell.material.uniforms.uLength.value = length;
    });
    ray.tipGlow.position.set(0, 0, length);
    ray.muzzleGlow.scale.setScalar(6 * width + 0.01);
    ray.tipGlow.scale.setScalar((8 + Math.sin(now * 50)) * width + 0.01);
  }
  if (isActive) rageLight.intensity += isFiring ? 9 : 5 * clamp(time / chargeTime, 0, 1);
}
