/** L'ulti : le voleur prend la pose, lévite et libère une onde de choc. */
import { playCustomMusic } from '../audio/custom-music.js';
import { playPhonk, stopMusic } from '../audio/music.js';
import { boom, noise, tone, womp } from '../audio/sounds.js';
import { animate } from '../characters/animation.js';
import { animateAuraOutfit } from '../characters/aura-outfit.js';
import { mynthosRig } from '../characters/mynthos-model.js';
import { resetArms } from '../characters/thief-animation.js';
import { aimArm, thiefGroup, thiefRig } from '../characters/thief-model.js';
import { CONFIG } from '../config.js';
import { reducedMotion } from '../core/device.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { game, mixer, mynthos, player, view } from '../core/state.js';
import { updateCollapse } from '../effects/collapse-effects.js';
import { chargeLane, groundRing, orbs } from '../effects/mynthos-attacks.js';
import { shockDome } from '../effects/thief-effects.js';
import { camera, vec3 } from '../engine/renderer.js';
import { sky } from '../engine/sky.js';
import { cameraTarget, isPortrait, setShot, updateCamera } from '../ui/camera.js';
import { updateHud } from '../ui/hud.js';
import { setLetterbox } from '../ui/letterbox.js';
import { collide, hitsDoor } from '../world/collisions.js';
import { columns } from '../world/decor.js';
import { fireLights } from '../world/fires.js';
import { jars, smashJar } from '../world/jars.js';
import { paradise } from '../world/landmarks.js';
import { debris, puff } from '../world/particles.js';
import { wallDistance } from '../world/terrain.js';
import { updateWorld } from '../world/world-update.js';
import { burstOrb, clearMeteors, updateProjectiles } from './attacks.js';
import { yawWithMostRoom } from './crepe.js';
import { say, toast } from './messages.js';
import { updateMynthos } from './mynthos-ai.js';
import { updateRage } from './rage.js';
import { addScore, resetMultiplier } from './score.js';

/** Instants clés de la séquence, en secondes. `wave` : l'onde de choc part. */
export const ULTI_SHOTS = { closeUp: 1.35, wideShot: 3, wave: 3.45, end: 4.5 };

/** Durée d'un temps de la phonk (132 BPM, en croches). */
const PHONK_STEP = 60 / 132 / 2;

/** Angles essayés pour trouver un côté dégagé pour la caméra, en partant du dos à Mynthos. */
const YAW_OFFSETS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, Math.PI];

/** Place libre autour du joueur dans une direction, 5 m au maximum. */
function freeDistance(angle) {
  let distance = 0;
  const isFree = () => {
    const x = player.x + Math.sin(angle) * distance;
    const z = player.z + Math.cos(angle) * distance;
    return (
      wallDistance(x, z) < -0.45 &&
      !hitsDoor(x, z, 0.3) &&
      !columns.some((column) => column.alive && Math.hypot(column.x - x, column.z - z) < 1.15)
    );
  };
  while (distance < 5 && isFree()) distance += 0.25;
  return distance;
}

/** Un vrai sigma tourne le dos à Mynthos : on ne s'écarte de cet angle que si la caméra ne passe pas. */
function choosePosture() {
  const backTurned = Math.atan2(player.x - mynthos.x, player.z - mynthos.z);
  let best = { yaw: backTurned, room: -1 };
  for (const offset of YAW_OFFSETS) {
    const yaw = backTurned + offset;
    const room = freeDistance(yaw);
    if (room >= 4.4) return { yaw, room };
    if (room > best.room) best = { yaw, room };
  }
  return best;
}

export function startUlti() {
  if (
    game.phase !== 'flee' ||
    game.paused ||
    game.slide ||
    game.ulti ||
    !game.auraFull ||
    player.staggerTime > 0 ||
    game.shameTime > 0
  ) {
    return;
  }
  const distance = Math.hypot(mynthos.x - player.x, mynthos.z - player.z);
  const hitsMynthos = distance <= CONFIG.aura.ultiRange;
  const { yaw } = choosePosture();
  game.ulti = { time: 0, hitsMynthos, yaw, lift: 0, done: {} };
  game.farming = false;
  game.slowMotion = 0;
  Object.assign(player, { rollTime: 0, vx: 0, vz: 0, speed: 0, yaw, invincibleTime: 0 });
  chargeLane.visible = false;
  if (hitsMynthos) {
    // à portée, Mynthos se fige et plus rien ne peut interrompre la pose
    mynthos.state = 'awe';
    mynthos.stateTime = 0;
    mynthos.speed = 0;
    orbs.filter((orb) => orb.life > 0).forEach(burstOrb);
    clearMeteors();
    say('awe', 0.7);
    player.invincibleTime = 9;
  }
  setLetterbox(true);
  playPhonk();
}

export function endUlti() {
  game.ulti = null;
  game.aura = 0;
  game.auraFull = false;
  game.auraGrace = 0;
  setLetterbox(false);
  resetArms();
  thiefRig.arms.forEach((arm) => {
    arm.lower.scale.y = 1;
  });
  thiefRig.eyes.forEach((eye) => eye.white.scale.set(1.1, 0.8, 0.5));
  thiefRig.scarf[0].scale.set(1, 1, 1);
  thiefRig.frown.visible = false;
  mixer.phonkBus = null;
  player.invincibleTime = Math.min(player.invincibleTime, 1);
  view.yaw = player.yaw;
  view.pitch = 0.12;
  view.distance = 3.5;
  cameraTarget.set(player.x, 1.6, player.z);
}

/** Le voleur est projeté loin de Mynthos ; la suite se passe dans crepe.js. */
function throwPlayer(liftHeight) {
  const heading = Math.atan2(player.x - mynthos.x, player.z - mynthos.z);
  player.flight = {
    time: 0,
    heading,
    height: 0.3 + liftHeight,
    verticalSpeed: CONFIG.crepe.upSpeed,
    speed: CONFIG.crepe.speed,
    bounced: false,
  };
  player.yaw = heading + Math.PI;
  player.invincibleTime = 6;
  view.yaw = yawWithMostRoom([heading + 1.15, heading - 1.15], player, 6, 0.4);
  view.pitch = 0.12;
  tone(1500, 1, 'sine', 0.2, 320);
  noise(0.8, 1800, 0.6, { endFrequency: 400 });
  boom(1.2, 0);
}

/**
 * L'ulti échoue : toute l'aura s'envole, et le malaise s'installe.
 * @param {boolean} interrupted vrai si Mynthos l'a interrompu, faux si personne n'était à portée
 */
export function failUlti(interrupted) {
  const liftHeight = game.ulti?.lift || 0;
  stopMusic();
  endUlti();
  womp();
  resetMultiplier();
  addScore('Humiliation', CONFIG.score.humiliation, { ignoreMultiplier: true });
  game.shameTime = interrupted ? 0 : 1.7;
  if (interrupted && player.lives > 0) throwPlayer(liftHeight);
  toast(interrupted ? "Moins 10 000 d'aura" : "Personne n'a vu ça… moins 10 000 d'aura", 2.8);
  if (!interrupted) say('shame', 0.7);
}

function succeedUlti() {
  endUlti();
  addScore('Ulti réussi', CONFIG.score.ulti, { raisesMultiplier: true });
  player.maxxTime = CONFIG.auraMaxxing.time;
  player.stamina = 100;
  player.exhausted = false;
  player.staminaFlash = 1.2;
  toast('Aura-maxxing !', 2);
  if (!playCustomMusic()) playPhonk(Math.floor(CONFIG.auraMaxxing.time / PHONK_STEP));
}

/* ---------- Déroulé ---------- */

/** Exécute une action une seule fois pendant l'ulti. */
function oncePerUlti(key, action) {
  const { done } = game.ulti;
  if (done[key]) return;
  done[key] = true;
  action();
}

function puffRing(count, radius, height, size, force) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * 6.28;
    const x = player.x + Math.sin(angle) * radius;
    const z = player.z + Math.cos(angle) * radius;
    puff(x, height, z, size, force, '#a9d4ff');
  }
}

/** Un point au hasard à moins de 50 cm du voleur. */
const around = (coordinate) => coordinate + (Math.random() - 0.5);

function releaseWave() {
  shockDome.radius = 0.5;
  shockDome.position.set(player.x, 0, player.z);
  groundRing.radius = 0;
  groundRing.position.x = player.x;
  groundRing.position.z = player.z;
  game.shake = 1.3;
  game.flash = 0.55;
  boom(1.5, 0);
  boom(1.2, 0);
  noise(1.4, 300, 1, { endFrequency: 3500 });
  puffRing(14, 1.5, 0.4, 2.2, 3.4);
  debris(player.x, player.z, 8, 0.5);
  for (const jar of jars) {
    const isNear = Math.hypot(jar.x - player.x, jar.z - player.z) < 9;
    if (!jar.broken && !jar.hasJuice && isNear) smashJar(jar, mynthos);
  }
  if (game.ulti.hitsMynthos) stunMynthos();
}

function stunMynthos() {
  player.maxxTime = 99; // la tenue apparaît dès maintenant, la vraie durée commence à la fin
  for (let i = 0; i < 10; i++) {
    puff(around(player.x), 1 + Math.random() * 1.6, around(player.z), 1.3, 1.2, '#cfe6ff');
  }
  mynthos.state = 'stun';
  mynthos.stateTime = (mynthos.enraged ? 1.4 : CONFIG.mynthos.stun) - CONFIG.aura.ultiStun;
  mynthos.chargeCooldown = CONFIG.mynthos.cooldown;
  say('aura', 1.1);
  mynthosRig.spring.vy -= 9;
  mynthosRig.spring.swingVx += 12;
}

/** L'onde le repousse. */
function pushMynthosBack(realDt) {
  const push = Math.max(0, 1 - (game.ulti.time - ULTI_SHOTS.wave) * 2.4) * 9 * realDt;
  const angle = Math.atan2(mynthos.x - player.x, mynthos.z - player.z);
  mynthos.x += Math.sin(angle) * push;
  mynthos.z += Math.cos(angle) * push;
  collide(mynthos, 1.25);
}

/** Le voleur s'élève, flotte, puis se repose. Renvoie l'élévation, de 0 à 1. */
function levitate() {
  const { ulti } = game;
  const rise = smooth(clamp((ulti.time - 0.55) / 1.05, 0, 1));
  const fall = smooth(clamp((ulti.time - ULTI_SHOTS.wave - 0.45) / 0.5, 0, 1));
  const floating = rise * (1 - fall);
  ulti.lift = CONFIG.ultiLift * floating + Math.sin(ulti.time * 3.1) * 0.045 * floating;
  if (ulti.time > 0.55) {
    oncePerUlti('takeOff', () => {
      tone(110, 1.3, 'sine', 0.3, 330);
      noise(1.2, 300, 0.35, { endFrequency: 1500 });
      puffRing(8, 0.7, 0.12, 1.1, 1.5);
    });
  }
  if (fall >= 1) {
    oncePerUlti('landing', () => {
      boom(0.6, 0);
      game.shake = Math.max(game.shake, 0.35);
      for (let i = 0; i < 5; i++) puff(around(player.x), 0.12, around(player.z), 1, 1.6);
    });
  }
  return { rise, floating };
}

/** La pose : bras croisés, menton rentré, regard de travers, écharpe au vent. */
function poseSigma(floating) {
  const { time, yaw, lift } = game.ulti;
  const { hips, torso, head, legs, arms, eyes, scarf, frown, smile } = thiefRig;
  const amount = smooth(clamp((time - 0.15) / 0.55, 0, 1));
  const breath = Math.sin(time * 2.2) * 0.012;

  thiefGroup.visible = true;
  thiefGroup.position.set(player.x, lift, player.z);
  thiefGroup.rotation.set(0, yaw, 0);
  hips.position.y = 0.945;
  hips.rotation.set(0, 0.22 * amount, 0);
  torso.rotation.set(-0.04 + breath, -0.1 * amount, 0);
  head.rotation.set(0.13 * amount, -0.34 * amount, -0.05 * amount);

  // jambes écartées au sol, une repliée en l'air
  const spread = 1 - 0.55 * floating;
  legs[0].rotation.set(-0.06 + floating * 0.1, 0, 0.2 * amount * spread);
  legs[1].rotation.set(0.05 - floating * 0.34, 0, -0.22 * amount * spread);
  legs[0].lower.rotation.set(0.04 + floating * 0.2, 0, 0);
  legs[1].lower.rotation.set(0.04 + floating * 0.75, 0, 0);

  const blend = (from, to) => from.map((value, i) => lerp(value, to[i], amount));
  aimArm(
    0,
    blend([0.1, -1, 0.05], [-0.02, -0.74, 0.67]),
    blend([0.1, -1, 0.15], [-0.97, 0.2 + breath, 0.12]),
  );
  aimArm(
    1,
    blend([-0.1, -1, 0.05], [0.1, -0.86, 0.42]),
    blend([-0.1, -1, 0.15], [0.93, 0.3 + breath, 0.2]),
  );
  arms.forEach((arm) => {
    arm.lower.scale.y = 1 + 0.22 * amount;
  });

  eyes.forEach((eye) => eye.white.scale.set(1.15, 0.42, 0.5));
  frown.visible = true;
  smile.visible = false;
  scarf[0].scale.set(2.1, 1, 1.5);
  scarf.forEach((segment, i) => {
    segment.rotation.set(
      i ? 0.05 + Math.sin(time * 7 - i * 0.9) * 0.2 : 0.35 + Math.sin(time * 7) * 0.08,
      i ? 0.1 + Math.sin(time * 5 - i * 0.7) * 0.13 : 0.95,
      Math.sin(time * 6 - i) * 0.08,
    );
  });
  paradise.position.set(
    player.x - Math.sin(yaw) * 0.42 - Math.cos(yaw) * 0.1,
    1.35 + lift,
    player.z - Math.cos(yaw) * 0.42 + Math.sin(yaw) * 0.1,
  );
}

/** Trois plans : contre-plongée qui monte, gros plan, plan large de l'onde. */
function filmUlti(rise, realDt) {
  const { time, yaw, lift } = game.ulti;
  // un point autour du voleur, rapproché si un mur gêne
  const orbit = (angle, distance, height) => {
    const room = Math.max(1.3, freeDistance(yaw + angle) - 0.35);
    return pointAround(yaw + angle, Math.min(distance, room), height);
  };
  let position;
  let target;
  let fov;
  if (time < ULTI_SHOTS.closeUp) {
    const progress = smooth(time / ULTI_SHOTS.closeUp);
    position = orbit(0.42 - progress * 0.2, 3.3, 0.28 + progress * 0.35);
    target = vec3(player.x, lerp(0.5, 1.35, progress) + lift * 0.3, player.z);
    fov = 46 + 13 * rise;
  } else if (time < ULTI_SHOTS.wideShot) {
    const progress = (time - ULTI_SHOTS.closeUp) / (ULTI_SHOTS.wideShot - ULTI_SHOTS.closeUp);
    position = orbit(-0.42 + progress * 0.2, 2.05 - progress * 0.35, 1.42 + lift * 0.8);
    target = vec3(player.x + Math.cos(yaw) * 0.14, 1.55 + lift, player.z - Math.sin(yaw) * 0.14);
    fov = isPortrait() ? 46 : 34;
  } else {
    const progress = smooth(clamp(time - ULTI_SHOTS.wideShot, 0, 1));
    position = orbit(0.5, 3.4 + progress * 1.8, 1 + progress * 1.5);
    target = vec3(player.x, 1.5 + lift * 0.5, player.z);
    fov = 62 + progress * 8;
  }
  if (isPortrait()) fov = Math.min(84, fov * 1.25);
  camera.up.set(time < ULTI_SHOTS.wideShot && !reducedMotion ? 0.05 : 0, 1, 0);
  setShot(position, target, fov);
  const shake = reducedMotion ? 0 : game.shake * 0.12;
  camera.position.x += (Math.random() - 0.5) * shake;
  camera.position.y += (Math.random() - 0.5) * shake;
  sky.position.copy(camera.position);
  game.shake = Math.max(0, game.shake - realDt * 1.4);

  // un éclairage dédié
  fireLights[0].position.copy(pointAround(yaw + 0.8, 2.2, 2.4));
  fireLights[0].intensity = 1.6;
}

const pointAround = (angle, distance, height) =>
  vec3(player.x + Math.sin(angle) * distance, height, player.z + Math.cos(angle) * distance);

/** Hors de portée, Mynthos continue de jouer et peut tout gâcher. Faux si l'ulti est interrompu. */
function keepMynthosPlaying(realDt) {
  const { ulti } = game;
  const isStillPosing = () => game.ulti === ulti && game.phase === 'flee';
  player.invincibleTime -= realDt;
  updateRage(realDt);
  updateMynthos(realDt);
  if (isStillPosing()) updateProjectiles(realDt);
  return isStillPosing();
}

/** Remplace toute la mise à jour du jeu pendant l'ulti. */
export function updateUlti(realDt) {
  const { ulti } = game;
  ulti.time += realDt;
  game.fleeTime += realDt;
  player.staggerTime = 0;
  if (ulti.hitsMynthos) {
    mynthos.stateTime += realDt;
  } else if (!keepMynthosPlaying(realDt)) {
    updateHud(realDt);
    return;
  }

  if (ulti.time >= ULTI_SHOTS.wave) oncePerUlti('wave', releaseWave);
  if (ulti.hitsMynthos && mynthos.state === 'stun') pushMynthosBack(realDt);

  const isOver = ulti.time >= ULTI_SHOTS.end;
  if (isOver) {
    if (ulti.hitsMynthos) succeedUlti();
    else failUlti(false);
  }
  updateWorld(realDt);
  animate(realDt);
  if (isOver) {
    updateCamera(realDt);
  } else {
    const { rise, floating } = levitate();
    poseSigma(floating);
    animateAuraOutfit();
    updateCollapse(realDt);
    filmUlti(rise, realDt);
    if (Math.random() < realDt * 20) {
      const x = player.x + (Math.random() - 0.5) * 2;
      const z = player.z + (Math.random() - 0.5) * 2;
      puff(x, 0.1, z, 0.35, 0.9, '#9cccff');
    }
  }
  updateHud(realDt);
}
