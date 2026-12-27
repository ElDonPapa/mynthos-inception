/** Collisions des personnages avec le décor, et lignes de vue. */
import { clamp, lerp } from '../core/math.js';
import { game, level, mynthos, player } from '../core/state.js';
import { columns, relics } from './decor.js';
import { jars, smashJar } from './jars.js';
import { seals } from './landmarks.js';
import { wallDistance, wallGradient } from './terrain.js';

/** Vrai si le point (x, z) touche une herse fermée, à `margin` mètres près. */
export const hitsDoor = (x, z, margin) =>
  level.doors.some(
    (door) =>
      !door.open &&
      Math.hypot(door.x - x, door.z - z) < 11 &&
      door.stakes.some((stake) => Math.hypot(stake.x - x, stake.z - z) < 0.5 + margin),
  );

/**
 * Repousse un personnage hors du décor.
 * @returns le dernier obstacle touché : { type, circle, normalX, normalZ, door }, ou null.
 *   type : wall, door, column, jar, altar ou seal
 */
export function collide(body, radius) {
  let hit = null;

  // les murs, en trois passes pour bien se dégager des angles
  for (let pass = 0; pass < 3; pass++) {
    const distance = wallDistance(body.x, body.z);
    if (distance > -radius) {
      const [gradientX, gradientZ] = wallGradient(body.x, body.z);
      body.x -= gradientX * (distance + radius);
      body.z -= gradientZ * (distance + radius);
      hit = hit || { type: 'wall', normalX: -gradientX, normalZ: -gradientZ };
    }
  }

  const pushOut = (type, circle, door) => {
    const dx = body.x - circle.x;
    const dz = body.z - circle.z;
    const distance = Math.hypot(dx, dz);
    const reach = radius + circle.radius;
    if (distance >= reach || distance <= 1e-5) return;
    const normalX = dx / distance;
    const normalZ = dz / distance;
    body.x += normalX * (reach - distance);
    body.z += normalZ * (reach - distance);
    hit = { type, circle, normalX, normalZ, door };
  };

  for (const door of level.doors) {
    if (!door.open && Math.hypot(door.x - body.x, door.z - body.z) < 13) {
      for (const stake of door.stakes) pushOut('door', stake, door);
    }
  }
  for (const column of columns) {
    if (column.alive) pushOut('column', column);
  }

  // les jarres se brisent sous Mynthos, une roulade ou un vol plané
  const smashes = body === mynthos || player.rollTime > 0 || player.flight;
  for (const jar of jars) {
    if (jar.broken || Math.hypot(body.x - jar.x, body.z - jar.z) >= radius + jar.radius) continue;
    if (smashes) smashJar(jar, body);
    else pushOut('jar', jar);
  }

  for (const relic of relics) {
    if (relic.visible) {
      pushOut('wall', { x: relic.position.x, z: relic.position.z, radius: relic.radius });
    }
  }
  pushOut('altar', { x: 0, z: 0, radius: 1.6 });
  if (game.sealsLit < 3) {
    pushOut('wall', { x: level.map.gate.x, z: level.map.gate.z, radius: 1.8 });
  }
  if (body !== mynthos) {
    for (const seal of seals) {
      pushOut('seal', { x: seal.position.x, z: seal.position.z, radius: 1.1 });
    }
  }
  return hit;
}

/** Vrai si une bande de terrain est libre entre deux points, sans colonne ni autel au milieu. */
function isLaneClear(from, to) {
  const vx = to.x - from.x;
  const vz = to.z - from.z;
  const lengthSquared = vx * vx + vz * vz || 1;
  const blocks = (x, z, radius) => {
    const ratio = clamp(((x - from.x) * vx + (z - from.z) * vz) / lengthSquared, 0, 1);
    return Math.hypot(from.x + vx * ratio - x, from.z + vz * ratio - z) < radius;
  };
  return !(
    blocks(0, 0, 2.75) ||
    columns.some((column) => column.alive && blocks(column.x, column.z, 2)) ||
    relics.some(
      (relic) => relic.visible && blocks(relic.position.x, relic.position.z, relic.radius + 1.2),
    )
  );
}

/**
 * Vrai si aucun mur ni herse ne sépare deux points.
 * @param {number} [margin] distance à garder avec les murs
 * @param {boolean} [wide] vérifie aussi les colonnes, l'autel et les cornes géantes
 */
export function hasLineOfSight(from, to, margin = 0.9, wide = false) {
  if (wide && !isLaneClear(from, to)) return false;
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.8);
  for (let i = 1; i < steps; i++) {
    const x = lerp(from.x, to.x, i / steps);
    const z = lerp(from.z, to.z, i / steps);
    if (wallDistance(x, z) > -margin || hitsDoor(x, z, 0.3)) return false;
  }
  return true;
}
