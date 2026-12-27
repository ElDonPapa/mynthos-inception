/** Mésaventures du voleur : projeté dans les airs, plaqué au mur comme une crêpe, tombé dans le vide. */
import { boom, noise, tone } from '../audio/sounds.js';
import { resetThiefPose, sideOf } from '../characters/thief-animation.js';
import { aimArm, thiefGroup, thiefRig } from '../characters/thief-model.js';
import { CONFIG } from '../config.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { game, messageTimers, player, view } from '../core/state.js';
import { wallCrack } from '../effects/thief-effects.js';
import { collide } from '../world/collisions.js';
import { paradise } from '../world/landmarks.js';
import { debris, puff } from '../world/particles.js';
import { wallDistance } from '../world/terrain.js';
import { say } from './messages.js';

const { hips, torso, head, arms, legs, eyes, scarf } = thiefRig;

/** Pendant une mésaventure, on ne contrôle plus rien et on ne risque plus rien. */
function loseControl() {
  player.staggerTime = 0.12;
  player.invincibleTime = Math.max(player.invincibleTime, 1);
  player.speed = 0;
  game.farming = false;
}

/** L'angle de caméra qui a le plus de recul derrière un point. */
export function yawWithMostRoom(yaws, { x, z }, maxDistance, step) {
  const roomBehind = (yaw) => {
    let distance = 0;
    while (
      distance < maxDistance &&
      wallDistance(x - Math.sin(yaw) * distance, z - Math.cos(yaw) * distance) < -0.4
    ) {
      distance += step;
    }
    return distance;
  };
  return yaws.sort((a, b) => roomBehind(b) - roomBehind(a))[0];
}

/* ---------- Vol plané ---------- */

export function updateFlight(dt) {
  const { flight } = player;
  loseControl();
  flight.time += dt;
  flight.verticalSpeed -= 11 * dt;
  flight.height = Math.max(0, flight.height + flight.verticalSpeed * dt);
  if (Math.random() < dt * 40) puff(player.x, flight.height + 0.8, player.z, 0.6, 0.6);

  // quatre petits pas par image, pour ne pas traverser un mur
  const dirX = Math.sin(flight.heading);
  const dirZ = Math.cos(flight.heading);
  for (let i = 0; i < 4 && player.flight; i++) {
    player.x += (dirX * flight.speed * dt) / 4;
    player.z += (dirZ * flight.speed * dt) / 4;
    const hit = collide(player, 0.42);
    if (!hit) continue;
    const headOn = -(hit.normalX * dirX + hit.normalZ * dirZ) > 0.3;
    if (headOn && ['wall', 'column', 'door'].includes(hit.type)) splat(hit);
    else flight.speed *= 0.6;
  }
  if (player.flight && flight.height <= 0 && flight.time > 0.25) slideOnGround(dt);
}

/** Il n'a rien touché : il finit sa course par terre. */
function slideOnGround(dt) {
  const { flight } = player;
  flight.speed *= Math.exp(-5 * dt);
  if (!flight.bounced) {
    flight.bounced = true;
    boom(0.6, 0);
    puff(player.x, 0.2, player.z, 1.6);
  }
  if (flight.speed < 3 || flight.time > 2.2) {
    player.flight = null;
    player.staggerTime = 0;
    player.invincibleTime = 2;
    game.shameTime = 0.9;
    resetThiefPose();
  }
}

/** Plaqué au mur comme une crêpe. */
function splat({ normalX, normalZ, type }) {
  const startHeight = clamp(player.flight.height, 0.75, 2.3);
  player.flight = null;
  player.crepe = {
    time: 0,
    normalX,
    normalZ,
    startHeight,
    slidStarted: false,
    popped: false,
  };
  game.shake = 1.2;
  game.slowMotion = 0.18;
  messageTimers.toast = 0;
  noise(0.28, 900, 1.2, { filterType: 'lowpass', endFrequency: 200 });
  tone(240, 0.22, 'square', 0.4, 50);
  tone(120, 0.4, 'triangle', 0.7, 38);
  for (let i = 0; i < 9; i++) {
    puff(
      player.x - normalX * 0.2 + (Math.random() - 0.5) * 2,
      startHeight + Math.random() * 1.8,
      player.z - normalZ * 0.2 + (Math.random() - 0.5) * 2,
      1.3,
      2,
    );
  }
  debris(player.x, player.z, 7, 0.35);
  if (type === 'wall') {
    wallCrack.position.set(
      player.x - normalX * 0.36,
      startHeight + 0.95,
      player.z - normalZ * 0.36,
    );
    wallCrack.rotation.set(0, Math.atan2(normalX, normalZ), Math.random() * 6);
    wallCrack.life = 14;
    wallCrack.visible = true;
  }
  say('crepe');
}

/* ---------- La crêpe : collé, puis il glisse, puis il se regonfle ---------- */

export function updateCrepe(dt) {
  const { crepe } = player;
  const { stickTime, slideTime, popTime } = CONFIG.crepe;
  loseControl();
  player.vx = 0;
  player.vz = 0;
  crepe.time += dt;
  if (crepe.time > stickTime && !crepe.slidStarted) {
    crepe.slidStarted = true;
    tone(980, slideTime, 'sawtooth', 0.09, 310);
    tone(1010, slideTime, 'sine', 0.16, 330);
  }
  if (crepe.time > stickTime + slideTime && !crepe.popped) {
    crepe.popped = true;
    tone(240, 0.16, 'sine', 0.45, 900);
    noise(0.12, 2600, 0.3);
    puff(player.x, 0.6, player.z, 1.3);
  }
  if (crepe.time > stickTime + slideTime + popTime) recover();
}

function recover() {
  const { normalX, normalZ } = player.crepe;
  player.crepe = null;
  player.staggerTime = 0;
  player.invincibleTime = 2;
  player.yaw = Math.atan2(normalX, normalZ);
  const point = { x: player.x + normalX * 0.6, z: player.z + normalZ * 0.6 };
  const yaws = [2, -2, 2.5, -2.5].map((offset) => player.yaw + offset);
  view.yaw = yawWithMostRoom(yaws, point, 5, 0.3);
  resetThiefPose();
}

/* ---------- Animations ---------- */

const widenEyes = () => eyes.forEach((eye) => eye.white.scale.set(1.5, 1.5, 0.6));

/** Il tombe dans le vide en moulinant des bras. */
function animateVoidFall() {
  const { time } = player.voidFall;
  thiefGroup.visible = true;
  thiefGroup.position.y = -time * time * 13;
  thiefGroup.rotation.set(time * 2.2, player.yaw, time * 1.6);
  arms.forEach((_, i) => {
    const side = sideOf(i);
    aimArm(i, [side * 0.8, 0.7 + Math.sin(time * 30 + i) * 0.4, 0.1], [side * 0.5, 0.9, 0.2]);
  });
  widenEyes();
  paradise.position.set(player.x, thiefGroup.position.y + 2.4, player.z);
}

function animateFlight(now) {
  const { time, heading, height, bounced } = player.flight;
  thiefGroup.visible = true;
  thiefGroup.position.set(player.x, height, player.z);
  thiefGroup.rotation.set(0, heading + Math.PI, 0);
  hips.position.y = 0.95;
  hips.rotation.set(bounced ? -1.45 : -0.5 - time * 7, 0, Math.sin(time * 9) * 0.3);
  torso.rotation.set(-0.2, 0, 0);
  arms.forEach((_, i) => {
    const side = sideOf(i);
    aimArm(
      i,
      [0.8 * side, 0.5 + Math.sin(now * 26 + i * 2) * 0.6, 0.3],
      [0.6 * side, 0.7 * Math.cos(now * 24 + i), 0.4],
    );
    legs[i].rotation.set(-0.5 + Math.sin(now * 22 + i * 3) * 0.7, 0, 0.35 * side);
    legs[i].lower.rotation.set(0.7, 0, 0);
  });
  widenEyes();
  paradise.position.set(
    player.x - Math.sin(heading) * 0.2,
    height + 2.2 + Math.sin(now * 18) * 0.12,
    player.z - Math.cos(heading) * 0.2,
  );
}

function animateCrepe() {
  const { time, normalX, normalZ, startHeight } = player.crepe;
  const { stickTime, slideTime, popTime } = CONFIG.crepe;
  const slid = smooth(clamp((time - stickTime) / slideTime, 0, 1));
  const inflated = clamp((time - stickTime - slideTime) / popTime, 0, 1);
  const flat = 1 - inflated;
  const isFlat = inflated < 1;

  // aplati contre le mur, il glisse puis reprend son volume avec un rebond
  const impact = time < 0.22 ? 1 + Math.sin((time / 0.22) * Math.PI) * 0.28 : 1;
  const bounce = inflated > 0 ? 1 + Math.sin(inflated * Math.PI * 2.5) * 0.3 * flat : 1;
  const wobble = Math.sin(time * 34) * 0.035 * Math.max(0, 1 - time * 2.2);
  const offset = lerp(0.24, 0, smooth(inflated));
  thiefGroup.visible = true;
  thiefGroup.position.set(
    player.x - normalX * offset,
    startHeight * (1 - slid * slid),
    player.z - normalZ * offset,
  );
  thiefGroup.rotation.set(0, Math.atan2(normalX, normalZ), wobble + slid * 0.12 * flat);
  thiefGroup.scale.set(
    lerp(1.42 * impact, 1, inflated) * (2 - bounce),
    lerp((1.06 / impact) * (1 + slid * 0.1), 1, inflated) * bounce,
    lerp(0.075, 1, smooth(inflated)),
  );

  hips.position.y = 0.95;
  hips.rotation.set(0, 0, 0);
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0.22 * flat);
  head.scale.set(1.12, 1, 1);
  const droop = slid * 0.9;
  arms.forEach((_, i) => {
    const side = sideOf(i);
    const reach = side * (1 - inflated * 0.8);
    aimArm(
      i,
      [reach, 0.55 - droop - inflated, 0.02],
      [0.8 * reach, 0.9 - droop * 1.5 - inflated, 0.02],
    );
    legs[i].rotation.set(0, 0, (0.62 - slid * 0.2) * side * flat);
    legs[i].lower.rotation.set(0, 0, -0.25 * side * flat);
  });
  // un œil plus gros que l'autre
  eyes.forEach((eye, i) => {
    if (isFlat) eye.white.scale.set(1.85, i ? 1.25 : 1.75, 0.5);
    else eye.white.scale.set(1.1, 0.8, 0.5);
    eye.pupil.scale.setScalar(isFlat ? 0.7 : 1);
  });
  thiefRig.frown.visible = isFlat;
  scarf.forEach((segment, i) => segment.rotation.set(i ? 0.05 : -1.3, 0, i ? 0.15 : 0.4));

  // le Paradise rebondit à côté
  const hop = Math.abs(Math.sin(Math.min(time, 1.2) * 7)) * 0.7 * Math.max(0, 1 - time / 1.2);
  paradise.position.set(
    player.x + normalX * 0.75 + normalZ * 0.55,
    0.42 + hop,
    player.z + normalZ * 0.75 - normalX * 0.55,
  );
}

/** À appeler après l'animation normale : ces poses la remplacent. */
export function animateMishaps() {
  wallCrack.material.opacity = clamp(wallCrack.life / 3, 0, 0.85);
  if (player.voidFall) animateVoidFall();
  if (player.flight) animateFlight(performance.now() / 1000);
  if (player.crepe) animateCrepe();
}
