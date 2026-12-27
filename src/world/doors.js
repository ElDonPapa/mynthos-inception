import { damp, pick } from '../core/math.js';
import { level, mynthos, player } from '../core/state.js';
import { addGroup, addMesh, lathe } from '../engine/builders.js';
import { collapsing } from '../engine/collapse.js';
import { blackStone, redPaint } from '../engine/materials.js';
import { scene } from '../engine/renderer.js';
import { seals } from './landmarks.js';
import {
  buildNavGrid,
  canReach,
  fillDistances,
  reachField,
  refreshNavigation,
} from './navigation.js';
import { puff } from './particles.js';
import { wallDistance } from './terrain.js';

/** Herses mobiles : elles barrent les galeries et changent de position quand le complexe se replie. */

/** Hauteur d'une herse enfoncée dans le sol. */
export const DOOR_DOWN = -7.5;

// prettier-ignore
const ROUND_PROFILE = [[0.5, 0], [0.5, 5.6], [0.56, 5.7], [0.56, 6], [0, 7.2]];
// prettier-ignore
const FLAT_PROFILE = [[0.5, 0], [0.5, 6.3], [0.58, 6.4], [0.58, 6.7], [0, 6.8]];
const roundStake = lathe(ROUND_PROFILE, 10);
const flatStake = lathe(FLAT_PROFILE, 10);

export function setDoor(door, open) {
  door.open = open;
  door.height = open ? DOOR_DOWN : 0;
}

/** Place libre entre (x, z) et le mur dans une direction, 7,5 m au maximum. */
function roomTowards(x, z, dirX, dirZ) {
  let distance = 0;
  while (distance < 7.5 && wallDistance(x + dirX * distance, z + dirZ * distance) < 0.4) {
    distance += 0.3;
  }
  return distance;
}

function createDoor(gallery) {
  const [x, z] = gallery.points[6];
  const [nextX, nextZ] = gallery.points[7];
  const length = Math.hypot(nextX - x, nextZ - z);
  const sideX = -(nextZ - z) / length;
  const sideZ = (nextX - x) / length;
  const right = roomTowards(x, z, sideX, sideZ);
  const left = roomTowards(x, z, -sideX, -sideZ);
  if (right >= 7.5 || left >= 7.5 || Math.hypot(x, z) < 29) return null;

  const door = { x, z, stakes: [], open: Math.random() < 0.62, height: 0, mesh: addGroup(scene) };
  const count = Math.ceil((right + left) / 0.9);
  for (let i = 0; i <= count; i++) {
    const offset = -left + ((right + left) * i) / count;
    const stake = { x: x + sideX * offset, z: z + sideZ * offset, radius: 0.5 };
    door.stakes.push(stake);
    const mesh = addMesh(
      door.mesh,
      i % 2 ? roundStake : flatStake,
      collapsing(i % 2 ? redPaint : blackStone),
      stake.x,
      0,
      stake.z,
    );
    mesh.rotation.y = i;
  }
  door.initiallyOpen = door.open;
  return door;
}

export function placeDoors(galleries) {
  level.doors.forEach((door) => scene.remove(door.mesh));
  level.doors = galleries
    .filter((gallery) => gallery.door)
    .map(createDoor)
    .filter(Boolean);
}

/** Vrai si tout le niveau reste accessible depuis le départ. */
function everythingReachable({ startRoom, gateRoom }, sealRooms) {
  buildNavGrid();
  fillDistances(startRoom.x, startRoom.z, reachField);
  return (
    canReach(reachField, 0, 5) &&
    canReach(reachField, gateRoom.x, gateRoom.z) &&
    sealRooms.every((room) => canReach(reachField, room.x, room.z))
  );
}

/** Ferme les herses prévues, sauf celles qui couperaient le chemin. Faux si le niveau est impossible. */
export function closeDoorsSafely(plan, sealRooms) {
  level.doors.forEach((door) => {
    door.open = true;
  });
  if (!everythingReachable(plan, sealRooms)) return false;
  for (const door of level.doors) {
    if (door.initiallyOpen) continue;
    door.open = false;
    if (!everythingReachable(plan, sealRooms)) door.open = true;
    door.initiallyOpen = door.open;
  }
  level.doors.forEach((door) => setDoor(door, door.open));
  buildNavGrid();
  return true;
}

/** Vrai si Mynthos, la porte et les sceaux restants sont tous accessibles pour le joueur. */
function nobodyTrapped() {
  buildNavGrid();
  fillDistances(player.x, player.z, reachField);
  const { gate } = level.map;
  return (
    canReach(reachField, mynthos.x, mynthos.z) &&
    canReach(reachField, gate.x + Math.sin(gate.yaw) * 3, gate.z + Math.cos(gate.yaw) * 3) &&
    seals.every((seal) => seal.lit || canReach(reachField, seal.position.x, seal.position.z))
  );
}

/**
 * Le complexe se replie : des herses montent, d'autres s'enfoncent, sans jamais enfermer personne.
 * @param {number} chance probabilité que chaque herse bouge
 * @param {boolean} [firstTime] au réveil, la herse la plus proche du départ bouge à coup sûr
 */
export function shiftDoors(chance, firstTime) {
  // les herses ouvertes passent en premier
  const candidates = level.doors
    .slice()
    .sort((a, b) => (b.open ? 0 : 1) - (a.open ? 0 : 1) || Math.random() - 0.5);
  if (firstTime) {
    const { start } = level.map;
    const fromStart = (door) => Math.hypot(door.x - start.x, door.z - start.z);
    candidates.sort((a, b) => fromStart(a) - fromStart(b));
  }
  candidates.forEach((door, i) => {
    if (Math.random() > chance && !(firstTime && i === 0)) return;
    const someoneIsNear = door.stakes.some(
      (stake) =>
        Math.hypot(stake.x - player.x, stake.z - player.z) < 4 ||
        Math.hypot(stake.x - mynthos.x, stake.z - mynthos.z) < 4.5,
    );
    if (someoneIsNear) return;
    door.open = !door.open;
    if (!door.open && !nobodyTrapped()) door.open = true;
  });
  refreshNavigation();
  mynthos.pathTimer = 0;
}

/** Fait monter et descendre les herses. */
export function updateDoors(dt) {
  for (const door of level.doors) {
    const previous = door.height;
    door.height = damp(door.height, door.open ? DOOR_DOWN : 0, 2.6, dt);
    door.mesh.position.y = door.height;
    door.mesh.visible = door.height > -7.4;
    if (Math.abs(door.height - previous) > 0.03 && Math.random() < 0.3) {
      const stake = pick(door.stakes);
      puff(stake.x, 0.3, stake.z, 2, 0.6);
    }
  }
}
