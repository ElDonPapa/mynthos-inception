/** La caméra : menu, réveil de Mynthos, poursuite et écran de fin. */
import { CONFIG } from '../config.js';
import { reducedMotion } from '../core/device.js';
import { angleDelta, clamp, damp, lerp, smooth } from '../core/math.js';
import { game, keys, level, mynthos, player, view } from '../core/state.js';
import { camera, vec3 } from '../engine/renderer.js';
import { sky } from '../engine/sky.js';
import { hitsDoor } from '../world/collisions.js';
import { columns } from '../world/decor.js';
import { wallDistance } from '../world/terrain.js';

/** Point regardé pendant la poursuite. */
export const cameraTarget = vec3(0, 0, 0);

export const isPortrait = () => view.aspect < 1;

/** Applique une position, un point visé et un angle de vue ; utilisé aussi par les cinématiques. */
export function setShot(position, target, fov) {
  camera.position.copy(position);
  camera.lookAt(target);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
}

/** Tourne lentement autour de Mynthos endormi. */
function menuCamera() {
  const angle = reducedMotion ? 0.55 : 0.55 + Math.sin((performance.now() / 1000) * 0.12) * 0.35;
  if (isPortrait()) {
    camera.position.set(Math.sin(angle) * 13, 2.2, -11 + Math.cos(angle) * 13);
    camera.lookAt(0, 1.6, -11);
  } else {
    // décalé, pour laisser la place au texte
    camera.position.set(Math.sin(angle) * 9.2 - 1, 2.2, -11 + Math.cos(angle) * 9.2);
    camera.lookAt(-2.2 * Math.cos(angle), 2.7, -11 + 2.2 * Math.sin(angle));
  }
}

function wakeCamera() {
  const progress = smooth(clamp((game.phaseTime - 0.35) / 0.5, 0, 1));
  cameraTarget.set(mynthos.x, lerp(2, 4.1, progress), mynthos.z + 0.8);
  camera.position.set(
    lerp(3.4, 2.3, progress),
    lerp(2.4, 1.3, progress),
    lerp(4.2, -4.6, progress),
  );
  if (game.phaseTime < 0.35) camera.lookAt(0, 1.6, 0);
  else camera.lookAt(cameraTarget);
}

/** Recule d'un point dans une direction, sans traverser les murs. */
function distanceBeforeWall(center, angle, wanted) {
  let distance = wanted;
  while (
    distance > 3.5 &&
    wallDistance(center.x + Math.sin(angle) * distance, center.z + Math.cos(angle) * distance) >
      -0.4
  ) {
    distance -= 0.3;
  }
  return distance;
}

/** Fin de partie : renvoie l'angle de vue. */
function endCamera(fov) {
  const won = game.phase === 'win';
  const { gate } = level.map;
  const center = won
    ? { x: gate.x + Math.sin(gate.yaw) * 9.4, z: gate.z + Math.cos(gate.yaw) * 9.4 }
    : mynthos;
  const angle = won
    ? gate.yaw + Math.PI + 0.5 + Math.sin(game.phaseTime * 0.25) * 0.3
    : mynthos.yaw + 0.45 + Math.sin(game.phaseTime * 0.3) * 0.25;
  const distance = distanceBeforeWall(center, angle, won ? 6.4 : isPortrait() ? 11 : 8.6);
  camera.position.set(
    center.x + Math.sin(angle) * distance,
    won ? 1.5 : 1.7,
    center.z + Math.cos(angle) * distance,
  );
  // en paysage, le sujet est décalé pour laisser la place au texte
  const sideX = isPortrait() ? 0 : Math.cos(angle) * -1.8;
  const sideZ = isPortrait() ? 0 : Math.sin(angle) * 1.8;
  // pendant la victoire, on suit un moment la chute de Mynthos
  const focus = won
    ? smooth(clamp((game.phaseTime - 2) / 1.1, 0, 1)) *
      (1 - smooth(clamp((game.phaseTime - 6.2) / 1.4, 0, 1)))
    : 0;
  const fallHeight = mynthos.fall ? Math.max(-9, mynthos.fall.height * 0.55) : 0;
  camera.lookAt(
    lerp(center.x + sideX, mynthos.x * 0.62 + player.x * 0.38, focus),
    lerp(won ? 2.2 : 3.3, 1.9 + fallHeight, focus),
    lerp(center.z + sideZ, mynthos.z * 0.62 + player.z * 0.38, focus),
  );
  return focus > 0 ? lerp(fov, isPortrait() ? 82 : 70, focus) : fov;
}

/** Hauteur visée, selon ce qui arrive au voleur. */
function targetHeight() {
  const { crepe, flight } = player;
  if (crepe) {
    const { stickTime, slideTime } = CONFIG.crepe;
    const slid = clamp((crepe.time - stickTime) / slideTime, 0, 1);
    return 1 + crepe.startHeight * 0.75 * (1 - slid);
  }
  if (flight) return flight.height + 1.2;
  return player.rollTime > 0 ? 1.3 : 1.62;
}

/** Avance depuis le voleur jusqu'au premier obstacle. */
function freeCameraDistance(dirX, dirZ, wanted) {
  let distance = 0.4;
  for (; distance < wanted; distance += 0.15) {
    const x = cameraTarget.x - dirX * distance;
    const z = cameraTarget.z - dirZ * distance;
    if (
      wallDistance(x, z) > -0.35 ||
      hitsDoor(x, z, 0.25) ||
      columns.some((column) => column.alive && Math.hypot(column.x - x, column.z - z) < 1.05)
    ) {
      break;
    }
  }
  return Math.max(0.6, distance - 0.15);
}

/** Caméra à l'épaule, pendant le jeu. */
function followCamera(dt) {
  view.lookBack = damp(view.lookBack, keys.lookBack ? 1 : 0, 14, dt);
  if (player.crepe) {
    const facingWall = Math.atan2(-player.crepe.normalX, -player.crepe.normalZ);
    view.yaw += angleDelta(view.yaw, facingWall) * (1 - Math.exp(-7 * dt));
  }
  const yaw = view.yaw + view.lookBack * Math.PI;

  const shoulderX = player.x - Math.cos(yaw) * 0.45;
  const shoulderZ = player.z + Math.sin(yaw) * 0.45;
  cameraTarget.set(
    damp(cameraTarget.x, shoulderX, 18, dt),
    damp(cameraTarget.y, targetHeight(), 10, dt),
    damp(cameraTarget.z, shoulderZ, 18, dt),
  );
  // après une téléportation, on ne traverse pas tout le niveau
  if (Math.hypot(cameraTarget.x - shoulderX, cameraTarget.z - shoulderZ) > 4) {
    cameraTarget.set(shoulderX, 1.6, shoulderZ);
  }

  const dirX = Math.sin(yaw) * Math.cos(view.pitch);
  const dirY = -Math.sin(view.pitch);
  const dirZ = Math.cos(yaw) * Math.cos(view.pitch);
  const wanted = (isPortrait() ? 1.15 : 1) * (player.crepe ? 3.7 : player.flight ? 6.2 : 4.9);
  const free = freeCameraDistance(dirX, dirZ, wanted);
  // elle se rapproche vite d'un mur et s'en éloigne doucement
  view.distance = damp(view.distance, free, free < view.distance ? 30 : 5, dt);
  camera.position.set(
    cameraTarget.x - dirX * view.distance,
    Math.max(0.35, cameraTarget.y - dirY * view.distance),
    cameraTarget.z - dirZ * view.distance,
  );
  camera.lookAt(
    cameraTarget.x + dirX * 4,
    cameraTarget.y + dirY * 4 + 0.15,
    cameraTarget.z + dirZ * 4,
  );
}

export function updateCamera(dt) {
  let fov = isPortrait() ? 76 : 62;
  if (game.phase === 'menu') {
    menuCamera();
  } else if (game.phase === 'wake') {
    wakeCamera();
  } else if (game.phase === 'win' || game.phase === 'lose') {
    fov = endCamera(fov);
  } else {
    followCamera(dt);
    // l'image s'élargit avec la vitesse
    fov += clamp((player.speed - 5.5) / 4, 0, 1) * 9 + (player.maxxTime > 0 ? 5 : 0);
  }
  if (!reducedMotion) {
    const shake = game.shake * 0.16;
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    camera.rotation.z += (Math.random() - 0.5) * shake * 0.12;
  }
  game.shake = Math.max(0, game.shake - dt * 1.7);
  camera.fov = damp(camera.fov, fov, 6, dt);
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
}
