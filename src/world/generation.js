/** Fabrique un niveau au hasard : plan, herses, décor, sceaux et torchères. */
import { level } from '../core/state.js';
import { MAX_COLUMNS, columnParts, columns, layHorns, placeColumn, relics } from './decor.js';
import { closeDoorsSafely, placeDoors } from './doors.js';
import { fires } from './fires.js';
import { jarMeshes, jars, juiceJars, placeJar } from './jars.js';
import { gate, seals } from './landmarks.js';
import { carvePlan, drawPlan, placeStartAndGate, randomBetween, shuffle } from './level-shape.js';
import { wallDistance } from './terrain.js';
import { buildWalls, wallRim } from './walls.js';

const MAX_ATTEMPTS = 30;

export function generateLevel() {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (tryLevel()) return;
  }
}

/** Faux si le tirage donne un niveau impossible à finir. */
function tryLevel() {
  const plan = drawPlan();
  carvePlan(plan);
  placeStartAndGate(plan);
  placeDoors(plan.galleries);
  furnishRooms(plan);
  const sealRooms = chooseSealRooms(plan);
  clearAround(sealRooms, plan.startRoom);
  if (sealRooms.some((room) => wallDistance(room.x, room.z) > -2.4)) return false;
  seals.forEach((seal, i) => seal.position.set(sealRooms[i].x, 0, sealRooms[i].z));
  if (!closeDoorsSafely(plan, sealRooms)) return false;
  buildLevelMeshes();
  return true;
}

const isNear = (x, z, list, distance) =>
  list.some((other) => Math.hypot(other.x - x, other.z - z) < distance);

/* ---------- Colonnes, jarres, cornes : chaque salle a son caractère ---------- */

function addColumn(x, z, margin = 2.1) {
  if (columns.length < MAX_COLUMNS && wallDistance(x, z) < -margin && !isNear(x, z, columns, 3.9)) {
    columns.push({ x, z, radius: 0.85, alive: true });
  }
}

function addColumnInRoom(room, angle, distance, margin) {
  addColumn(room.x + Math.cos(angle) * distance, room.z + Math.sin(angle) * distance, margin);
}

/** Aligne des jarres contre la paroi d'une salle. */
function addJars(room, count) {
  const startAngle = randomBetween(0, 6);
  for (let i = 0; i < count && jars.length < MAX_COLUMNS; i++) {
    const angle = startAngle + i * 0.21 * (10 / room.radius);
    const at = (distance) => [
      room.x + Math.cos(angle) * distance,
      room.z + Math.sin(angle) * distance,
    ];
    let distance = 0;
    while (wallDistance(...at(distance)) < -1.1 && distance < 30) distance += 0.3;
    const [x, z] = at(distance);
    if (!isNear(x, z, jars, 1.6)) jars.push({ x, z, radius: 0.75 });
  }
}

/** Une corne géante à demi enfouie, qui sert de repère. */
function placeRelic(room, relic) {
  const angle = randomBetween(0, 6.28);
  const distance = room.radius * 0.5;
  relic.position.set(
    room.x + Math.cos(angle) * distance,
    -0.7,
    room.z + Math.sin(angle) * distance,
  );
  relic.rotation.set(randomBetween(-0.25, 0.25), randomBetween(0, 6), randomBetween(-0.4, 0.4));
  relic.scale.setScalar(randomBetween(2.6, 3.6));
  relic.visible = true;
}

/** Les ambiances de salle possibles. */
const ROOM_STYLES = {
  forest(room) {
    for (let i = 0; i < 40; i++) {
      const angle = randomBetween(0, 6.28);
      addColumnInRoom(room, angle, randomBetween(4.2, room.radius), 1.6);
    }
  },
  circle(room) {
    for (let i = 0; i < 6; i++) addColumnInRoom(room, i * 1.047, room.radius * 0.62);
  },
  spiral(room) {
    for (let i = 0; i < 10; i++) addColumnInRoom(room, i * 0.95, 4 + i * 0.95);
  },
  jars(room) {
    addJars(room, 9);
  },
  relic(room) {
    const relic = relics.find((candidate) => !candidate.visible);
    if (relic && room.radius > 9) placeRelic(room, relic);
  },
};

function furnishHall() {
  const count = 9 + Math.floor(Math.random() * 4);
  const offset = randomBetween(0, 6);
  for (let i = 0; i < count; i++) {
    const angle = offset + (i / count) * 2 * Math.PI;
    const distance = randomBetween(15, 19);
    const hidesThrone = Math.sin(angle) < -0.55 && Math.abs(Math.cos(angle)) < 0.75;
    if (!hidesThrone) addColumn(Math.cos(angle) * distance, Math.sin(angle) * distance);
  }
}

function furnishRooms({ ring, nooks, startRoom }) {
  columns.length = 0;
  jars.length = 0;
  relics.forEach((relic) => {
    relic.visible = false;
  });
  furnishHall();
  const styles = shuffle(['forest', 'circle', 'relic', 'jars', 'forest', 'relic', 'spiral']);
  ring.forEach((room, i) => {
    if (room.hasIslands) addJars(room, 3);
    else ROOM_STYLES[styles[i % styles.length]](room);
  });
  nooks.forEach((nook) => addJars(nook, 5));
  addJars(startRoom, 4);
  // deux colonnes encadrent la grande porte
  const { x, z, yaw } = level.map.gate;
  for (const side of [-1, 1]) {
    addColumn(
      x + (Math.cos(yaw) * side * 6.5 + Math.sin(yaw) * 9),
      z + (-Math.sin(yaw) * side * 6.5 + Math.cos(yaw) * 9),
      1.4,
    );
  }
}

/* ---------- Sceaux ---------- */

/** Trois salles, les plus éloignées possible les unes des autres. */
function chooseSealRooms({ ring, nooks, gateIndex }) {
  const candidates = shuffle([...ring.filter((_, i) => i !== gateIndex), ...nooks]);
  const chosen = [];
  for (const minimumGap of [50, 34, 0]) {
    for (const room of candidates) {
      if (
        chosen.length < 3 &&
        !chosen.includes(room) &&
        !isNear(room.x, room.z, chosen, minimumGap)
      ) {
        chosen.push(room);
      }
    }
  }
  return chosen;
}

/** Dégage la place autour des sceaux et du départ. */
function clearAround(sealRooms, startRoom) {
  for (let i = columns.length - 1; i >= 0; i--) {
    const { x, z } = columns[i];
    if (isNear(x, z, sealRooms, 3.6) || Math.hypot(x - startRoom.x, z - startRoom.z) < 3) {
      columns.splice(i, 1);
    }
  }
  for (const relic of relics) {
    if (
      relic.visible &&
      isNear(relic.position.x, relic.position.z, sealRooms, relic.radius + 2.4)
    ) {
      relic.visible = false;
    }
  }
}

/* ---------- Mise en place des objets 3D ---------- */

function buildLevelMeshes() {
  buildWalls();
  columns.forEach((_, i) => placeColumn(i));
  columnParts.forEach((part) => {
    part.count = columns.length;
  });
  chooseJuiceJars();
  jars.forEach(placeJar);
  jarMeshes.count = jars.length;
  layHorns();
  placeGate();
  placeFires();
}

/** Deux ou trois jarres contiennent du jus mystique. */
function chooseJuiceJars() {
  juiceJars.forEach((model) => {
    model.visible = false;
  });
  const chosen = [];
  const wanted = 2 + Math.floor(Math.random() * 2);
  const { start } = level.map;
  for (const minimumGap of [38, 24]) {
    for (const jar of jars.slice().sort(() => Math.random() - 0.5)) {
      if (
        chosen.length < wanted &&
        !jar.hasJuice &&
        wallDistance(jar.x, jar.z) < -0.7 &&
        Math.hypot(jar.x - start.x, jar.z - start.z) > 14 &&
        !isNear(jar.x, jar.z, chosen, minimumGap)
      ) {
        jar.hasJuice = true;
        jar.model = juiceJars[chosen.length];
        chosen.push(jar);
      }
    }
  }
}

function placeGate() {
  const { x, z, yaw } = level.map.gate;
  gate.position.set(x, 0, z);
  gate.rotation.y = yaw;
  gate.beam.position.x = x + Math.sin(yaw) * 1.4;
  gate.beam.position.z = z + Math.cos(yaw) * 1.4;
}

/** Torchères le long des parois, espacées, plus deux près du trône. */
function placeFires() {
  const places = [
    { x: -8, z: -20 },
    { x: 8, z: -20 },
  ];
  const doorStakes = level.doors.flatMap((door) => door.stakes);
  for (const point of wallRim.slice().sort(() => Math.random() - 0.5)) {
    const x = point.x + point.normalX * 1.1;
    const z = point.z + point.normalZ * 1.1;
    if (
      places.length < fires.length &&
      !isNear(x, z, places, 13) &&
      wallDistance(x, z) < -0.7 &&
      !isNear(x, z, jars, 1.7) &&
      !isNear(x, z, columns, 2) &&
      !isNear(x, z, doorStakes, 1.4)
    ) {
      places.push({ x, z });
    }
  }
  fires.forEach((fire, i) => {
    fire.visible = i < places.length;
    fire.position.set(places[i]?.x ?? 999, 0, places[i]?.z ?? 999);
  });
}
