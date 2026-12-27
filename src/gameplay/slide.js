/** Cinématique d'esquive : le voleur glisse sous Mynthos. */
import * as THREE from 'three';
import { noise, tone } from '../audio/sounds.js';
import { animate } from '../characters/animation.js';
import { mynthosGroup, mynthosRig } from '../characters/mynthos-model.js';
import { resetArms, sideOf } from '../characters/thief-animation.js';
import { thiefGroup, thiefRig } from '../characters/thief-model.js';
import { CONFIG } from '../config.js';
import { reducedMotion } from '../core/device.js';
import { byId } from '../core/dom.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { game, mynthos, player, view } from '../core/state.js';
import { chargeLane } from '../effects/mynthos-attacks.js';
import { camera, vec3 } from '../engine/renderer.js';
import { sky } from '../engine/sky.js';
import { cameraTarget, isPortrait, setShot } from '../ui/camera.js';
import { updateHud } from '../ui/hud.js';
import { setLetterbox } from '../ui/letterbox.js';
import { hitsDoor } from '../world/collisions.js';
import { columns, relics } from '../world/decor.js';
import { fireLights } from '../world/fires.js';
import { jars } from '../world/jars.js';
import { paradise, seals } from '../world/landmarks.js';
import { puff } from '../world/particles.js';
import { wallDistance } from '../world/terrain.js';
import { updateWorld } from '../world/world-update.js';
import { gainAura } from './aura.js';
import { say, toast } from './messages.js';

/** Instants des changements de plan. */
const SHOTS = { closeUp: 0.85, shock: 3.35, end: 4.45 };

/** Angles essayés pour trouver un couloir dégagé, en partant de la direction de Mynthos. */
const YAW_OFFSETS = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, Math.PI];

const farFrom = ({ x, z }, other, distance) => Math.hypot(other.x - x, other.z - z) >= distance;

/** Vrai s'il n'y a aucun obstacle à cet endroit. */
function isClear(point, margin) {
  return (
    wallDistance(point.x, point.z) < -margin &&
    !hitsDoor(point.x, point.z, 0.4) &&
    Math.hypot(point.x, point.z) > 2.4 &&
    columns.every((column) => !column.alive || farFrom(point, column, 1.5)) &&
    relics.every((relic) => !relic.visible || farFrom(point, relic.position, relic.radius + 0.6)) &&
    jars.every((jar) => jar.broken || farFrom(point, jar, 1.1)) &&
    seals.every((seal) => farFrom(point, seal.position, 1.8))
  );
}

/** Repère de la scène : x sur le côté, z vers l'avant de Mynthos. */
const localFrame =
  (yaw, { x: originX, z: originZ }) =>
  (x, height, z) =>
    vec3(
      originX + Math.cos(yaw) * x + Math.sin(yaw) * z,
      height,
      originZ - Math.sin(yaw) * x + Math.cos(yaw) * z,
    );

/** Le côté où la caméra a le plus de recul. */
function findCameraSide(toWorld) {
  let best = { side: 1, room: 0 };
  for (const side of [1, -1]) {
    for (let room = 4.4; room > 1.7; room -= 0.3) {
      if (isClear(toWorld(side * room, 0, -1.9), 0.35)) {
        if (room > best.room) best = { side, room };
        break;
      }
    }
  }
  return best;
}

function isPathFree(toWorld) {
  for (let z = -3.6; z <= 3.6; z += 0.45) {
    if (!isClear(toWorld(0, 0, z), 0.8)) return false;
  }
  return true;
}

/** Lance la cinématique s'il y a la place. Renvoie faux sinon. */
export function startSlide() {
  for (const offset of YAW_OFFSETS) {
    const yaw = mynthos.yaw + offset;
    const toWorld = localFrame(yaw, mynthos);
    if (!isPathFree(toWorld)) continue;
    const { side, room } = findCameraSide(toWorld);
    if (room < 1.8) continue;
    game.slide = {
      time: 0,
      x: mynthos.x,
      z: mynthos.z,
      yaw,
      toWorld,
      side,
      cameraRoom: room,
      winkTime: null,
      done: {},
    };
    game.slideCooldown = CONFIG.slideCooldown;
    game.perfectDodges++;
    game.slowMotion = 0;
    game.shake = 0;
    player.rollTime = 0;
    player.vx = 0;
    player.vz = 0;
    chargeLane.visible = false;
    setLetterbox(true);
    byId('mynthos-line').textContent = '';
    noise(1.1, 2400, 0.4, { endFrequency: 240 });
    tone(420, 1, 'sine', 0.2, 70);
    return true;
  }
  return false;
}

/** Fin normale ou passée avec Espace. */
export function endSlide() {
  const slide = game.slide;
  game.slide = null;
  setLetterbox(false);
  // ils se retrouvent dos à dos
  const mynthosPoint = slide.toWorld(0, 0, 1.9);
  mynthos.x = mynthosPoint.x;
  mynthos.z = mynthosPoint.z;
  mynthos.yaw = slide.yaw;
  mynthos.state = 'skid';
  mynthos.stateTime = 0.1;
  mynthos.chargeCooldown = CONFIG.mynthos.cooldown;
  const exitPoint = slide.toWorld(0, 0, -3.4);
  player.x = exitPoint.x;
  player.z = exitPoint.z;
  player.yaw = view.yaw = slide.yaw + Math.PI;
  view.pitch = 0.12;
  player.invincibleTime = 0.8;
  player.stamina = 100;
  player.speed = 0;
  player.rollCooldown = 0.2;
  cameraTarget.set(player.x, 1.5, player.z);
  view.distance = 3;
  mynthosRig.legs.forEach((leg) => {
    leg.rotation.z = 0;
  });
  mynthosRig.teats.forEach((teat) => teat.scale.setScalar(1));
  mynthosRig.tail.visible = true;
  mynthosRig.eyes.forEach((eye) => {
    eye.pupil.visible = false;
  });
  paradise.light.intensity = 2.2;
  resetArms();
  thiefRig.head.rotation.set(0, 0, 0);
  thiefRig.eyes.forEach((eye) => {
    eye.pupil.visible = true;
    eye.white.visible = true;
    eye.wink.visible = false;
  });
  thiefRig.smile.visible = false;
  thiefRig.star.material.opacity = 0;
  thiefGroup.rotation.set(0, player.yaw, 0);
  camera.up.set(0, 1, 0);
  toast('Esquive légendaire', 1.6);
  if (game.phase === 'flee') {
    gainAura(CONFIG.aura.slide, 'Glissade de sigma');
  }
}

const oncePerSlide = (key, action) => {
  const { done } = game.slide;
  if (done[key]) return;
  done[key] = true;
  action();
};

/** Mynthos, jambes écartées, emporté par son élan. */
function poseMynthos(isShocked) {
  const { torso, head, legs, arms, jaw, eyes, hips, tail, udder, teats } = mynthosRig;
  const time = game.slide.time;
  torso.rotation.set(isShocked ? 0.5 : 0.2, 0, Math.sin(time * 2) * 0.03);
  head.rotation.set(
    isShocked ? -0.38 : -0.3,
    isShocked ? Math.sin((performance.now() / 1000) * 30) * 0.03 : 0,
    0,
  );
  legs.forEach((leg, i) => {
    leg.rotation.set(-0.5, 0, sideOf(i) * 0.5);
    leg.lower.rotation.set(0.85, 0, 0);
  });
  arms.forEach((arm, i) => {
    arm.rotation.set(isShocked ? -0.9 : 0.5, 0, sideOf(i) * (isShocked ? 0.9 : 1.1));
    arm.lower.rotation.x = isShocked ? -1.7 : -0.7;
  });
  jaw.rotation.x = isShocked ? 0.75 : 0.35;
  eyes.forEach((eye) => {
    eye.ball.scale.setScalar(isShocked ? 1.75 : 1);
    eye.pupil.visible = isShocked;
    eye.glow.material.opacity = isShocked ? 0.35 : 0.8;
  });
  tail.visible = time < SHOTS.closeUp || isShocked;

  // les sabots exactement au sol
  hips.position.y = 2.1;
  mynthosGroup.updateMatrixWorld(true);
  hips.position.y -= legs[0].lower.localToWorld(vec3(0, -1.22, 0)).y;

  // le pis gonflé et rond, juste au-dessus du visage du voleur
  udder.scale.multiplyScalar(1.22);
  teats.forEach((teat) => teat.scale.set(0.8, 0.42, 0.8));
  mynthosGroup.updateMatrixWorld(true);
  udder.position.y += 1.17 - udder.localToWorld(vec3(0.3, -0.5, 0.1)).y;
  mynthosGroup.updateMatrixWorld(true);
}

/** Le voleur glisse sur la hanche, et fait un clin d'œil au passage. */
function poseThief(position, progress, isShocked) {
  const { hips, torso, head, legs, arms, eyes, smile } = thiefRig;
  thiefGroup.visible = true;
  thiefGroup.position.copy(position);
  thiefGroup.rotation.set(0, game.slide.yaw + Math.PI, 0);
  hips.position.y = 0.2;
  hips.rotation.set(-0.66, 0, 0.06);
  torso.rotation.set(0.1, 0, 0);
  legs[0].rotation.set(-1.4, 0, 0.12);
  legs[0].lower.rotation.x = 1.35;
  legs[1].rotation.set(-0.88, 0, -0.1);
  legs[1].lower.rotation.x = 0.12;
  arms[1].rotation.set(0.75, 0, -0.75);
  arms[1].lower.rotation.set(-0.5, 0, 0);

  const isWinking = progress > 0.36 && progress < 0.9 && !isShocked;
  head.rotation.set(0.5, -0.06, isWinking ? -0.2 : -0.03);
  eyes.forEach((eye, i) => {
    const isClosed = isWinking && i === 1;
    eye.white.visible = !isClosed;
    eye.pupil.visible = !isClosed;
    eye.wink.visible = isClosed;
  });
  smile.visible = progress > 0.2;
  if (progress > 0.36) {
    oncePerSlide('wink', () => {
      tone(1760, 0.5, 'sine', 0.22, 1770);
      tone(2637, 0.8, 'sine', 0.2, 2640, { at: 0.07 });
      game.slide.winkTime = game.slide.time;
    });
  }
}

/** Petite étoile au coin de l'œil. */
function animateWinkStar() {
  const { time, winkTime } = game.slide;
  if (winkTime === null) return;
  const progress = clamp((time - winkTime) / 0.55, 0, 1);
  const size = Math.sin(progress * Math.PI);
  thiefRig.star.material.opacity = size;
  thiefRig.star.scale.set(0.3 * size + 0.01, 0.3 * size + 0.01, 1);
  thiefRig.star.material.rotation = progress * 2;
}

/** Sa main effleure le pis au passage. */
function reachForUdder(realDt) {
  thiefGroup.updateMatrixWorld(true);
  const arm = thiefRig.arms[0];
  const udderPoint = mynthosRig.udder.localToWorld(vec3(0.12, -0.47, -0.24));
  const shoulder = arm.getWorldPosition(vec3(0, 0, 0));
  const reach = clamp(1 - (shoulder.distanceTo(udderPoint) - 0.66) / 0.7, 0, 1);
  const blend = smooth(reach);

  const torsoRotation = thiefRig.torso.getWorldQuaternion(new THREE.Quaternion());
  const direction = udderPoint.clone().sub(shoulder).normalize();
  direction.applyQuaternion(torsoRotation.invert());
  const pointing = new THREE.Quaternion().setFromUnitVectors(vec3(0, -1, 0), direction);
  arm.quaternion.setFromEuler(new THREE.Euler(-0.9, 0, 1.15)).slerp(pointing, blend);
  arm.lower.rotation.set(-0.55 * (1 - blend) - 0.08, 0, 0);

  if (reach <= 0.93) return;
  const { spring } = mynthosRig;
  spring.vy += realDt * 7;
  spring.vx += realDt * 5 * Math.sin(game.slide.time * 9);
  oncePerSlide('touch', () => {
    spring.vy += 2.4;
    spring.swingVx += 5;
    [523, 659, 784, 988, 1175, 1568].forEach((frequency, i) =>
      tone(frequency, 0.9, 'sine', 0.13, frequency, { at: i * 0.085 }),
    );
    for (let i = 0; i < 7; i++) {
      puff(udderPoint.x, udderPoint.y - 0.05, udderPoint.z, 0.28, 0.35, '#ffc3cb');
    }
  });
}

/** Trois plans : large de côté, gros plan complice, tête de Mynthos. */
function filmSlide(thiefZ, progress, isShocked, realDt) {
  const { time, toWorld, side, cameraRoom, yaw } = game.slide;
  let position;
  let target;
  let fov;
  if (time < SHOTS.closeUp) {
    position = toWorld(side * cameraRoom * 0.92, 0.55, -1.9);
    target = toWorld(0, 1.55, 0.5);
    fov = isPortrait() ? 80 : 58;
  } else if (!isShocked) {
    position = toWorld(0.5 - progress * 0.1, 0.56, thiefZ - 1.35);
    target = toWorld(0.3, 0.83, thiefZ + 0.5);
    fov = isPortrait() ? 66 : 44;
  } else {
    const headPoint = mynthosRig.head.getWorldPosition(vec3(0, 0, 0));
    const offset = toWorld(0.55, 0, isPortrait() ? 5.2 : 3.9).sub(toWorld(0, 0, 0));
    position = headPoint.clone().add(offset);
    position.y = headPoint.y + 0.1;
    target = headPoint;
    target.y += 0.3;
    fov = 46 - (time - SHOTS.shock) * 8;
  }
  camera.up.set(isShocked || reducedMotion ? 0 : Math.sin(yaw) * 0.05, 1, 0);
  setShot(position, target, fov);
  camera.position.y += (Math.random() - 0.5) * game.shake * 0.1;
  sky.position.copy(camera.position);
  game.shake = Math.max(0, game.shake - realDt);

  // un éclairage dédié
  fireLights[0].position.copy(isShocked ? toWorld(1.6, 2.6, 3.4) : toWorld(1.1, 1.1, thiefZ - 1.1));
  fireLights[0].intensity = isShocked ? 3 : 2.4;
}

/** Position du voleur sur l'axe de la glissade : rapide, puis au ralenti sous Mynthos. */
function thiefPosition(progress) {
  const { time } = game.slide;
  if (time < SHOTS.closeUp) return lerp(4.4, 2, time / SHOTS.closeUp);
  const centered = 2 * progress - 1;
  const eased = 0.5 + 0.5 * Math.sign(centered) * Math.pow(Math.abs(centered), 1.7);
  return lerp(1.9, -1.1, eased);
}

/** Remplace toute la mise à jour du jeu pendant la cinématique. */
export function updateSlide(realDt) {
  const { slide } = game;
  slide.time += realDt;
  if (slide.time >= SHOTS.end) {
    endSlide();
    return;
  }
  mynthos.x = slide.x;
  mynthos.z = slide.z;
  mynthos.yaw = slide.yaw;
  mynthos.speed = 0;
  player.speed = 6;
  player.staggerTime = 0;
  player.invincibleTime = 0;
  updateWorld(realDt * 0.35);
  animate(realDt * 0.45);

  const progress = clamp((slide.time - SHOTS.closeUp) / (SHOTS.shock - SHOTS.closeUp), 0, 1);
  const isShocked = slide.time >= SHOTS.shock;
  const thiefZ = thiefPosition(progress);
  const thiefPoint = slide.toWorld(0.5, 0, thiefZ);
  poseMynthos(isShocked);
  poseThief(thiefPoint, progress, isShocked);
  animateWinkStar();
  reachForUdder(realDt);

  paradise.position.copy(slide.toWorld(1.02, 0.42 + 0.02 * Math.sin(slide.time * 5), thiefZ + 0.5));
  paradise.scale.setScalar(0.55);
  paradise.rotation.z = 0.15;
  paradise.light.intensity = 0.45;

  if (Math.random() < realDt * 26 && !isShocked) puff(thiefPoint.x, 0.08, thiefPoint.z, 0.5, 0.5);
  if (isShocked) {
    oncePerSlide('shock', () => {
      say('touch', 1.1);
      mynthosRig.spring.vy -= 5;
      game.shake = 0.5;
    });
  }
  filmSlide(thiefZ, progress, isShocked, realDt);
  updateHud(realDt);
}
