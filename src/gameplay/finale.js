/** Le grand final : le complexe s'effondre et il faut atteindre la porte. */
import { boom, braam, mynthosSpatial, noise, tone } from '../audio/sounds.js';
import { speak } from '../audio/voice.js';
import { mynthosGroup, mynthosRig } from '../characters/mynthos-model.js';
import { resetThiefPose } from '../characters/thief-animation.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { clamp, damp, lerp } from '../core/math.js';
import { game, level, messageTimers, mynthos, player, view } from '../core/state.js';
import { DIALOGUES } from '../dialogues.js';
import { tileGone } from '../effects/collapse-effects.js';
import { chargeLane, startGroundRing } from '../effects/mynthos-attacks.js';
import { collapseUniforms, isGroundGone } from '../engine/collapse.js';
import { cameraTarget } from '../ui/camera.js';
import { GRID, fillDistances, nextCell } from '../world/navigation.js';
import { debris, puff } from '../world/particles.js';
import { wallDistance } from '../world/terrain.js';
import { clearMeteors } from './attacks.js';
import { gainAura } from './aura.js';
import { finishGame } from './game-flow.js';
import { say, showLives, toast } from './messages.js';
import { transform } from './rage.js';
import { resetMultiplier } from './score.js';

const gateField = new Int16Array(GRID * GRID);

const pointInsideGate = (distance) => {
  const gatePlace = level.map.gate;
  return {
    x: gatePlace.x + Math.sin(gatePlace.yaw) * distance,
    z: gatePlace.z + Math.cos(gatePlace.yaw) * distance,
  };
};

export const distanceToGate = (x, z) => Math.hypot(x - level.map.gate.x, z - level.map.gate.z);

export function pathToGate(x, z) {
  const target = pointInsideGate(3);
  fillDistances(target.x, target.z, gateField);
  const path = [{ x, z, distance: 0 }];
  let position = { x, z };
  let distance = 0;
  for (let step = 0; step < 160; step++) {
    const next = nextCell(position.x, position.z, gateField);
    if (!next) {
      break;
    }
    distance += Math.hypot(next.x - position.x, next.z - position.z);
    path.push({ x: next.x, z: next.z, distance });
    position = next;
  }
  return path;
}

export function startFinale() {
  const config = CONFIG.finale;
  const path = pathToGate(player.x, player.z);
  const farthest = [];
  let maximum = 0;
  for (let i = path.length; i--;) {
    maximum = Math.max(maximum, distanceToGate(path[i].x, path[i].z));
    farthest[i] = maximum;
  }
  const length = path[path.length - 1].distance;
  collapseUniforms.uGate.value.set(level.map.gate.x, level.map.gate.z);
  tileGone.fill(0);
  // le front suit le chemin le plus court : il ne passe jamais devant quelqu'un qui tient l'allure
  game.finale = {
    time: 0,
    path,
    farthest,
    duration: config.headStart + length / config.pace + config.spareTime,
    radius: 185,
    playerPath: null,
    nearFront: null,
    holdTime: 0,
    rumbleTimer: 0,
    pathTimer: 0,
  };
  collapseUniforms.uRadius.value = 185;
  player.stamina = 100;
  player.exhausted = false;
  braam();
  boom(1.4, 0);
  game.shake = 1.5;
  game.rage = 0;
  clearMeteors();
  if (mynthos.form < 4) {
    transform();
  } else {
    mynthos.state = 'power';
    mynthos.stateTime = 0;
    startGroundRing();
  }
  say('finale', 1.2);
  toast("Le complexe s'effondre ! Suis les lumières", 3.4);
}

function collapseFrontAt(time) {
  const finale = game.finale;
  const config = CONFIG.finale;
  const reached = Math.max(0, (time - config.headStart) * config.pace);
  let i = 0;
  while (i < finale.path.length - 1 && finale.path[i + 1].distance < reached) {
    i++;
  }
  let distance = finale.farthest[i];
  if (i < finale.path.length - 1) {
    const from = finale.path[i];
    const to = finale.path[i + 1];
    distance = lerp(
      distance,
      finale.farthest[i + 1],
      clamp((reached - from.distance) / (to.distance - from.distance || 1), 0, 1),
    );
  }
  return Math.max(distance + 8, 185 - time * 36);
}

/** Sous ce temps restant, le sol se referme sur la porte. */
const LAST_SECONDS = 5;

/** Rayon encore debout autour de la porte. */
function collapseRadius(dt) {
  const { finale } = game;
  let radius = collapseFrontAt(finale.time);
  // le gouffre reste toujours visible derrière le joueur, même s'il a de l'avance
  if (finale.playerPath && finale.time > 2.2) {
    const farthest = Math.max(...finale.playerPath.map(({ x, z }) => distanceToGate(x, z)));
    finale.nearFront =
      finale.nearFront === null
        ? radius
        : Math.min(finale.nearFront, damp(finale.nearFront, farthest + 15, 1.5, dt));
    radius = Math.min(radius, Math.max(finale.nearFront, farthest + 11));
  }
  const timeLeft = finale.duration - finale.time;
  if (timeLeft < LAST_SECONDS) {
    radius = Math.min(radius, 8.5 * clamp(timeLeft / LAST_SECONDS, 0, 1) + 1.2);
  }
  // après une chute juste devant la porte, le sol tient encore un instant
  if (finale.holdTime > 0) {
    finale.holdTime -= dt;
    radius = Math.max(radius, 1.2 + finale.holdTime * 2.3);
  }
  return radius;
}

/** Grondements et chutes de pierres autour du joueur. */
function rumble(dt) {
  const { finale } = game;
  if ((finale.rumbleTimer -= dt) >= 0) return;
  finale.rumbleTimer = 0.35 + Math.random() * 0.5;
  tone(95 + Math.random() * 50, 0.5, 'triangle', 0.3, 40);
  noise(0.5, 260 + Math.random() * 400, 0.45, { filterType: 'lowpass' });
  const angle = Math.random() * 6.28;
  const distance = 5 + Math.random() * 14;
  const x = player.x + Math.sin(angle) * distance;
  const z = player.z + Math.cos(angle) * distance;
  if (wallDistance(x, z) < -0.5) {
    debris(x, z, 2, 0.8);
    puff(x, 0.4, z, 1.8, 1.2);
  }
}

function canFall() {
  const isBusy = player.voidFall || player.flight || player.crepe || game.slide;
  return !isBusy && player.rollTime <= 0 && isGroundGone(player.x, player.z);
}

/** Mynthos ne tombe pas encore : il bondit devant le gouffre, vers la porte. */
function leapAhead(radius) {
  let landing = { x: mynthos.x, z: mynthos.z };
  const target = pointInsideGate(3);
  fillDistances(target.x, target.z, gateField);
  for (let i = 0; i < 40; i++) {
    const next = nextCell(landing.x, landing.z, gateField);
    if (!next) break;
    landing = next;
    if (distanceToGate(landing.x, landing.z) < radius - 5) break;
  }
  if (distanceToGate(landing.x, landing.z) > radius - 2) {
    landing = pointInsideGate(Math.min(4, radius));
  }
  mynthos.state = 'leap';
  mynthos.stateTime = 0;
  mynthos.leapFrom = { x: mynthos.x, z: mynthos.z };
  mynthos.leapTo = landing;
  chargeLane.visible = false;
  boom(0.9, mynthosSpatial().pan);
  if (Math.random() < 0.5) say('run');
}

export function updateFinale(dt) {
  const { finale } = game;
  finale.time += dt;
  finale.radius = collapseRadius(dt);
  collapseUniforms.uRadius.value = finale.radius;
  const timeLeft = finale.duration - finale.time;
  game.shake = Math.max(game.shake, 0.1 + 0.12 * clamp(1 - timeLeft / finale.duration, 0, 1));
  rumble(dt);
  if ((finale.pathTimer -= dt) < 0) {
    finale.pathTimer = 0.4;
    finale.playerPath = pathToGate(player.x, player.z);
  }
  if (canFall()) {
    player.voidFall = { time: 0 };
    tone(1300, 1.1, 'sine', 0.24, 160);
    noise(1, 1500, 0.5, { endFrequency: 200 });
  }
  if (!['leap', 'power', 'awe'].includes(mynthos.state) && isGroundGone(mynthos.x, mynthos.z)) {
    leapAhead(finale.radius);
  }
}

/** Le joueur tombe, perd une vie et repart un peu plus près de la porte. */
export function updateVoidFall(dt) {
  const voidFall = player.voidFall;
  voidFall.time += dt;
  player.staggerTime = 0.12;
  player.invincibleTime = Math.max(player.invincibleTime, 1);
  player.speed = 0;
  player.vz = 0;
  player.vx = 0;
  game.farming = false;
  if (voidFall.time < 1.15) {
    return;
  }
  player.voidFall = null;
  player.lives--;
  game.hitsTaken++;
  resetMultiplier();
  showLives();
  boom(0.8, 0);
  game.flash = 0.5;
  gainAura(CONFIG.aura.hitLoss, 'Tombé');
  const finale = game.finale;
  const radius = finale ? finale.radius : 20;
  const path = pathToGate(player.x, player.z);
  let landing = path.find(
    (point) =>
      distanceToGate(point.x, point.z) < radius - 6 &&
      !isGroundGone(point.x, point.z) &&
      wallDistance(point.x, point.z) < -1,
  );
  if (!landing) {
    landing = pointInsideGate(4.5);
    if (finale) {
      finale.holdTime = 4;
    }
  }
  player.x = landing.x;
  player.z = landing.z;
  player.staggerTime = 0;
  player.invincibleTime = 3;
  player.stamina = Math.max(player.stamina, 60);
  const next = nextCell(player.x, player.z, gateField);
  if (next) {
    player.yaw = Math.atan2(next.x - player.x, next.z - player.z);
  } else {
    player.yaw = level.map.gate.yaw + Math.PI;
  }
  view.yaw = player.yaw;
  resetThiefPose();
  cameraTarget.set(player.x, 1.6, player.z);
  if (player.lives <= 0) {
    mynthos.x = landing.x - Math.sin(player.yaw) * 2;
    mynthos.z = landing.z - Math.cos(player.yaw) * 2;
    finishGame(false);
  } else {
    toast("Le vide t'a pris une vie", 1.8);
  }
}

// Mynthos emporté par son propre gouffre
export function updateMynthosFall(dt) {
  if (game.phaseTime > 2.6 && !mynthos.finaleCut) {
    mynthos.finaleCut = true;
    boom(1.5, 0);
    game.shake = 1.2;
    braam();
  }
  if (game.phaseTime > 2.6) {
    collapseUniforms.uRadius.value = damp(collapseUniforms.uRadius.value, 9.3, 1.9, dt);
  }
  if (!mynthos.fall && game.phaseTime > 2.6 && isGroundGone(mynthos.x, mynthos.z)) {
    mynthos.fall = { speed: 0, height: 0, landed: false, answered: false, waited: 0 };
    say('abyss', 1.3);
    messageTimers.cry = 3;
  }
  if (mynthos.fall) {
    const abyss = mynthos.fall;
    abyss.speed += 9 * dt;
    abyss.height -= abyss.speed * dt;
    mynthosGroup.position.y = abyss.height;
    mynthosGroup.rotation.x = -Math.min(1.1, -abyss.height * 0.05);
    mynthosGroup.rotation.z = Math.sin(game.phaseTime * 3) * 0.12;
    mynthosGroup.visible = abyss.height > -75;
    mynthosRig.arms.forEach((arm, i) =>
      arm.rotation.set(-2.6 + Math.sin(game.phaseTime * 17 + i * 2) * 0.5, 0, (i ? -1 : 1) * 0.7),
    );
    if (abyss.height < -75 && !abyss.landed) {
      abyss.landed = true;
      boom(1.1, 0);
    }
    if (abyss.landed && !abyss.answered && (abyss.waited += dt) > 2.6) {
      abyss.answered = true;
      const cry = byId('end-cry');
      cry.textContent = DIALOGUES.back[0];
      cry.hidden = false;
      speak(DIALOGUES.back[0], 'back');
      tone(95, 1.4, 'sawtooth', 0.12, 52);
    }
  }
}
