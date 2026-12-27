/** Animation du voleur : course, roulade, 67, malaise, victoire et défaite. */
import { CONFIG } from '../config.js';
import { clamp, damp, smooth } from '../core/math.js';
import { game, player } from '../core/state.js';
import { aimArm, thiefGroup, thiefRig } from './thief-model.js';

const { hips, torso, head, arms, legs, eyes, scarf } = thiefRig;

/** 1 à droite, -1 à gauche. */
export const sideOf = (index) => (index ? -1 : 1);

export function resetArms() {
  arms.forEach((arm) => {
    arm.rotation.set(0, 0, 0);
    arm.lower.rotation.set(0, 0, 0);
  });
}

/** Remet le personnage droit après une séquence qui l'a tordu. */
export function resetThiefPose() {
  thiefGroup.scale.set(1, 1, 1);
  thiefGroup.rotation.set(0, player.yaw, 0);
  hips.rotation.set(0, 0, 0);
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  head.scale.set(1, 1, 1);
  legs.forEach((leg) => {
    leg.rotation.set(0, 0, 0);
    leg.lower.rotation.set(0, 0, 0);
  });
  resetArms();
  eyes.forEach((eye) => {
    eye.white.scale.set(1.1, 0.8, 0.5);
    eye.pupil.scale.setScalar(1);
  });
  thiefRig.frown.visible = false;
}

/** Il clignote tant qu'il est protégé après un coup, sauf au début de l'aura-maxxing. */
function isBlinkedOut() {
  return (
    player.invincibleTime > 0 &&
    game.phase === 'flee' &&
    player.staggerTime <= 0 &&
    player.maxxTime <= CONFIG.auraMaxxing.time - 1.6 &&
    Math.floor(player.invincibleTime * 12) % 2 === 1
  );
}

function poseRunning(runAmount) {
  const phase = player.stridePhase;
  hips.position.y =
    0.95 -
    (runAmount > 0.1 ? 0.05 : 0) +
    Math.abs(Math.sin(phase)) * 0.07 * runAmount +
    Math.sin(game.phaseTime * 2) * 0.006;
  hips.rotation.x = 0;
  torso.rotation.x = 0.05 + runAmount * 0.38;
  legs.forEach((leg, i) => {
    const swing = phase + i * Math.PI;
    leg.rotation.x = -Math.sin(swing) * 1.05 * runAmount;
    leg.lower.rotation.x = Math.max(0, -Math.cos(swing)) * 1.6 * runAmount + 0.12 * runAmount;
  });
  arms.forEach((arm, i) => {
    arm.rotation.x = Math.sin(phase + i * Math.PI) * runAmount;
    arm.lower.rotation.x = -0.2 - runAmount * 1.2;
  });
}

function poseRolling() {
  const progress = 1 - player.rollTime / CONFIG.rollTime;
  hips.position.y = 0.55;
  hips.rotation.x = smooth(progress) * Math.PI * 2;
  torso.rotation.x = 0.9;
  legs.forEach((leg) => {
    leg.rotation.x = -1.7;
    leg.lower.rotation.x = 2;
  });
  arms.forEach((arm) => {
    arm.rotation.x = -1.2;
    arm.lower.rotation.x = -1.6;
  });
}

/** Les mains montent et descendent en alternance : le 67. */
function poseFarming() {
  const phase = game.farmPhase;
  hips.position.y = 0.92 + Math.abs(Math.sin(phase)) * 0.03;
  torso.rotation.set(-0.05, Math.sin(phase) * 0.07, Math.sin(phase) * 0.05);
  head.rotation.set(-0.05, 0, Math.sin(phase) * 0.12);
  legs.forEach((leg, i) => {
    leg.rotation.set(-0.08, 0, sideOf(i) * 0.14);
    leg.lower.rotation.x = 0.12;
  });
  arms.forEach((_, i) => {
    const side = sideOf(i);
    const height = Math.sin(phase + i * Math.PI);
    aimArm(i, [0.32 * side, -0.9, 0.22], [0.28 * side, height * 0.62 + 0.08, 0.9]);
  });
}

/** Tête basse après un ulti raté. */
function poseAshamed() {
  torso.rotation.set(0.3, 0, 0);
  head.rotation.set(0.45, Math.sin(game.phaseTime * 2.5) * 0.25, 0);
  arms.forEach((arm, i) => {
    arm.rotation.set(-0.32, 0, sideOf(i) * 0.04);
    arm.lower.rotation.set(-0.1, 0, 0);
  });
}

function waveScarf(runAmount) {
  const time = performance.now();
  scarf.forEach((segment, i) => {
    segment.rotation.set(
      (i ? 0.06 : -1.1 + runAmount * 1.05) +
        Math.sin(time / 90 - i * 0.9) * (0.05 + runAmount * 0.2),
      Math.sin(time / 140 - i * 0.7) * 0.15 * runAmount,
      0,
    );
  });
}

export function animateThief() {
  const runAmount = clamp(player.speed / CONFIG.sprint, 0, 1);
  thiefGroup.position.set(player.x, 0, player.z);
  thiefGroup.rotation.y = player.yaw;
  thiefGroup.visible = game.phase !== 'menu' && !isBlinkedOut();

  if (player.rollTime > 0) poseRolling();
  else poseRunning(runAmount);
  torso.rotation.y = Math.sin(player.stridePhase) * 0.2 * runAmount;
  head.rotation.x = -runAmount * 0.25;
  arms.forEach((arm, i) => {
    arm.rotation.z = sideOf(i) * 0.12;
  });

  if (game.phase === 'lose') {
    hips.position.y = 0.25;
    hips.rotation.x = -1.35;
  }
  if (game.phase === 'win') {
    arms.forEach((arm) => {
      arm.rotation.x = -2.9;
      arm.lower.rotation.x = -0.25;
    });
  }

  if (game.farming && !game.slide && !game.ulti) {
    poseFarming();
    player.wasFarming = true;
  } else if (player.wasFarming) {
    player.wasFarming = false;
    resetArms();
    torso.rotation.z = 0;
    head.rotation.set(0, 0, 0);
  }
  if (game.shameTime > 0 && !game.ulti && game.phase === 'flee') {
    poseAshamed();
    player.wasAshamed = true;
  } else if (player.wasAshamed) {
    player.wasAshamed = false;
    head.rotation.set(0, 0, 0);
  }
  waveScarf(runAmount);
}

/** Fait tourner un os vers [x, y, z] en douceur. */
export function easeRotation(object, [x, y = 0, z = 0], speed, dt) {
  object.rotation.x = damp(object.rotation.x, x, speed, dt);
  object.rotation.y = damp(object.rotation.y, y, speed, dt);
  object.rotation.z = damp(object.rotation.z, z, speed, dt);
}
