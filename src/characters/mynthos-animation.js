/** Animation de Mynthos : applique la pose de l'état en cours, puis ses effets. */
import { audioContext } from '../audio/engine.js';
import { boom, mynthosSpatial, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/math.js';
import { game, mynthos, player } from '../core/state.js';
import { punchGlint, updateGroundRing } from '../effects/mynthos-attacks.js';
import { camera, vec3 } from '../engine/renderer.js';
import { puff } from '../world/particles.js';
import { mynthosGroup, mynthosRig } from './mynthos-model.js';
import { currentPose, isAsleep } from './mynthos-poses.js';
import { holdParadiseAloft } from './paradise-animation.js';
import { updateBeamEffects, updateRageEffects } from './rage-effects.js';
import { easeRotation } from './thief-animation.js';
import { kickUdder, shakeUdder, updateUdder } from './udder-physics.js';

const { hips, torso, head, jaw, arms, legs, eyes, tail } = mynthosRig;

/** Fait avancer le cycle des pas. */
function advanceStride(dt) {
  const isMoving =
    game.phase === 'flee' && ['chase', 'charge', 'skid', 'swipe'].includes(mynthos.state);
  mynthos.stridePhase +=
    (isMoving ? mynthos.speed * 0.62 : 0) * dt +
    (game.phase === 'win' ? 8 * dt : 0) +
    (game.phase === 'lose' ? 3 * dt : 0);
}

function applyPose(pose, gait, now, dt) {
  const { state, stateTime, stridePhase, yell } = mynthos;
  const asleep = isAsleep();
  const isStriking = state === 'swipe' && stateTime > mynthos.punchDelay;
  const speed = isStriking ? 26 : game.phase === 'win' ? 18 : 11;

  hips.position.y = damp(hips.position.y, pose.hips, speed, dt);
  easeRotation(torso, [pose.torsoX, Math.sin(stridePhase) * 0.14 * gait, pose.torsoZ], speed, dt);
  easeRotation(
    head,
    [
      pose.headX - yell * 0.3 - (asleep ? 0 : pose.torsoX * 0.35),
      pose.headY,
      asleep ? 0.12 : Math.sin(now * 21) * yell * 0.07,
    ],
    12,
    dt,
  );
  arms.forEach((arm, i) => {
    easeRotation(arm, pose.arms[i], speed, dt);
    arm.lower.rotation.x = damp(arm.lower.rotation.x, pose.elbows[i], speed, dt);
  });
  legs.forEach((leg, i) => {
    leg.rotation.x = damp(leg.rotation.x, pose.legs[i], 18, dt);
    leg.lower.rotation.x = damp(leg.lower.rotation.x, pose.knees[i], 18, dt);
  });
  const jawOpening = asleep ? 0.05 : 0.12 + yell * 0.75 * (0.85 + 0.15 * Math.sin(now * 40));
  jaw.rotation.x = damp(jaw.rotation.x, jawOpening, 16, dt);
  eyes.forEach((eye) => {
    eye.ball.scale.set(1, asleep ? 0.12 : state === 'stun' ? 0.4 : 1, 1);
    eye.glow.material.opacity = asleep ? 0.05 : 0.7 + yell * 0.3;
    eye.glow.scale.setScalar(0.8 + yell * 0.9);
  });
  tail.rotation.z = Math.sin(now * 3 + stridePhase) * 0.4;
  tail.rotation.x = -gait * 0.5;
}

/** De combien un point projeté déborde de la zone confortable de l'écran. */
const overflow = (point) =>
  point.z < 1
    ? Math.hypot(Math.max(0, Math.abs(point.x) - 0.8), Math.max(0, Math.abs(point.y) - 0.72))
    : 99;

/**
 * Seul indice du coup de poing : un éclat sur le poing le plus visible, ramené au bord de l'image
 * s'il en sort. Rien si Mynthos est dans ton dos : il reste le son.
 */
function updatePunchGlint() {
  punchGlint.visible = false;
  if (mynthos.state !== 'swipe' || game.phase !== 'flee' || game.slide) return;
  const startsAt = mynthos.punchDelay - CONFIG.mynthos.glintLead;
  const progress = (mynthos.stateTime - startsAt) / 0.17;
  if (progress <= 0 || progress >= 1) return;

  const [right, left] = arms.map((arm) =>
    arm.lower.localToWorld(vec3(0, -1.3, 0.1)).project(camera),
  );
  let point = overflow(right) <= overflow(left) ? right : left;
  if (point.z >= 1) {
    // les deux poings sont hors champ : on vise au-dessus de lui
    point = vec3(
      mynthos.x + Math.sin(mynthos.yaw) * 0.6,
      3.7,
      mynthos.z + Math.cos(mynthos.yaw) * 0.6,
    ).project(camera);
  }
  if (point.z >= 1) return;

  point.set(clamp(point.x, -0.8, 0.8), clamp(point.y, -0.6, 0.72), 0.97).unproject(camera);
  const intensity = Math.sin(progress * Math.PI);
  punchGlint.visible = true;
  punchGlint.position.copy(point);
  punchGlint.material.opacity = intensity * 0.95;
  punchGlint.material.rotation = progress * 0.7;
  // même taille à l'écran, quelle que soit la distance
  punchGlint.scale.setScalar(point.distanceTo(camera.position) * (0.03 + intensity * 0.2));
}

/** Un sabot touche le sol : bruit, secousse, poussière et ballottement. */
function stomp(stepNumber, gait) {
  const side = stepNumber % 2 ? 1 : -1;
  kickUdder(side * (2.4 + gait * 2.2), -(3.2 + gait * 2.4));
  if (game.phase === 'flee') {
    const { volume, pan } = mynthosSpatial();
    const distance = Math.hypot(mynthos.x - player.x, mynthos.z - player.z);
    boom(volume * 0.55, pan);
    // la cloche à son cou
    if (audioContext) tone(690, 0.35, 'triangle', 0.2 * volume, 655, { pan });
    game.shake = Math.max(game.shake, clamp(0.42 - distance * 0.025, 0, 0.4));
    puff(
      mynthos.x + Math.cos(mynthos.yaw) * side * 0.5,
      0.2,
      mynthos.z - Math.sin(mynthos.yaw) * side * 0.5,
      1.2,
    );
  }
  if (game.phase === 'win') {
    boom(0.8, 0);
    game.shake = Math.max(game.shake, 0.3);
  }
}

export function animateMynthos(dt) {
  const now = performance.now() / 1000;
  const previousStep = Math.floor(mynthos.stridePhase / Math.PI);
  advanceStride(dt);
  mynthos.yell = Math.max(0, mynthos.yell - dt * 0.55);
  mynthosGroup.position.set(mynthos.x, 0, mynthos.z);
  mynthosGroup.rotation.y = mynthos.yaw;

  const gait = clamp(mynthos.speed / 9, 0, 1.3);
  applyPose(currentPose(now, gait), gait, now, dt);
  updatePunchGlint();
  updateRageEffects(now, dt);
  updateBeamEffects(now, dt);
  updateGroundRing(dt);

  const step = Math.floor(mynthos.stridePhase / Math.PI);
  if (step !== previousStep && !isAsleep() && !mynthos.fall) stomp(step, gait);
  if (mynthos.lastState !== mynthos.state) {
    kickUdder((Math.random() - 0.5) * 6, -6);
    mynthos.lastState = mynthos.state;
  }
  if (mynthos.yell > 0.35) shakeUdder(dt);
  updateUdder(dt);

  if (game.phase === 'lose') holdParadiseAloft();
  if (!isAsleep() && mynthos.yell > 0.5 && Math.random() < dt * 22) {
    // son souffle, quand il hurle
    const mouth = head.localToWorld(vec3(0, 0, 1.3));
    puff(mouth.x, mouth.y, mouth.z, 0.7, 1.4, '#fff1e6');
  }
}
