/**
 * Forme du labyrinthe : des salles rondes reliées par des galeries courbes, fondues en un seul vide.
 * Le résultat est écrit dans `distances` (voir terrain.js), d'où viennent les murs, les collisions et les chemins.
 */
import { clamp, lerp } from '../core/math.js';
import { level } from '../core/state.js';
import { CELL, ORIGIN, SIZE, distances, wallDistance } from './terrain.js';

export const randomBetween = (low, high) => low + Math.random() * (high - low);
export const shuffle = (list) => list.sort(() => Math.random() - 0.5);

/** Nombre de tronçons par galerie. */
const GALLERY_STEPS = 12;
/** Rayon de l'enceinte extérieure. */
const OUTER_RADIUS = 89;

function createRoom(angle, distance, radius) {
  return {
    x: Math.cos(angle) * distance,
    z: Math.sin(angle) * distance,
    radius,
    angle,
    // ondulation du contour
    wobblePhase: randomBetween(0, 6),
    wobble: randomBetween(0.1, 0.2),
    hasIslands: false,
  };
}

function createGallery(from, to, { door = false, bend } = {}) {
  return {
    from,
    to,
    radius: randomBetween(2.9, 4.6),
    bend: bend ?? randomBetween(-9, 9),
    wiggle: randomBetween(-3, 3),
    door,
    points: [],
  };
}

/** Tire les salles et les galeries au sort. */
export function drawPlan() {
  level.terrainSeed = randomBetween(0, 9);
  const roomCount = 6 + (Math.random() < 0.5 ? 1 : 0);
  const baseAngle = randomBetween(0, 6.28);
  const hall = { x: 0, z: 0, radius: 25, wobblePhase: randomBetween(0, 6), wobble: 0.07 };

  // un anneau de salles autour du hall
  const ring = Array.from({ length: roomCount }, (_, i) =>
    createRoom(
      baseAngle + (i * 2 * Math.PI) / roomCount + randomBetween(-0.2, 0.2),
      randomBetween(44, 57),
      randomBetween(8, 14),
    ),
  );
  const startIndex = Math.floor(Math.random() * roomCount);
  const gateIndex = (startIndex + 2 + Math.floor(Math.random() * (roomCount - 3))) % roomCount;
  const startRoom = createRoom(ring[startIndex].angle + randomBetween(-0.35, 0.35), 72, 8.5);
  const gateRoom = createRoom(ring[gateIndex].angle + randomBetween(-0.35, 0.35), 71, 11.5);

  const galleries = [];
  const link = (from, to, options) => galleries.push(createGallery(from, to, options));
  const after = (index) => (index + 1) % roomCount;

  // l'anneau est ouvert à un endroit, pour casser la symétrie
  const gap = Math.floor(Math.random() * roomCount);
  for (let i = 0; i < roomCount; i++) {
    if (i !== gap) link(ring[i], ring[after(i)], { door: true });
  }

  const spokes = shuffle([...ring.keys()]).slice(0, 4);
  if (!spokes.includes(startIndex) && !spokes.includes(after(startIndex))) {
    spokes[0] = startIndex;
  }
  for (const i of spokes) link(hall, ring[i], { door: true, bend: randomBetween(-6, 6) });

  link(startRoom, ring[startIndex], { bend: randomBetween(-5, 5) });
  link(gateRoom, ring[gateIndex], { bend: randomBetween(-5, 5) });

  // recoins au bord du complexe
  const nooks = [];
  const free = shuffle([...ring.keys()].filter((i) => i !== startIndex && i !== gateIndex));
  for (const i of free.slice(0, 2)) {
    const nook = createRoom(
      ring[i].angle + randomBetween(0.25, 0.5),
      randomBetween(68, 74),
      randomBetween(6, 8.5),
    );
    nooks.push(nook);
    link(nook, ring[i], { bend: randomBetween(-4, 4) });
    if (Math.random() < 0.65) {
      link(nook, ring[after(i)], { door: true, bend: randomBetween(-4, 4) });
    }
  }

  galleries.forEach(traceGallery);
  return {
    hall,
    ring,
    nooks,
    startRoom,
    gateRoom,
    gateIndex,
    galleries,
    rooms: [hall, ...ring, startRoom, gateRoom, ...nooks],
  };
}

/** Points [x, z, rayon] le long d'une galerie courbe, ondulante et de largeur variable. */
function traceGallery(gallery) {
  const { from, to, bend, wiggle, radius } = gallery;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz) || 1;
  for (let i = 0; i <= GALLERY_STEPS; i++) {
    const t = i / GALLERY_STEPS;
    const offset = Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * 2) * wiggle;
    gallery.points.push([
      from.x + dx * t + (-dz / length) * offset,
      from.z + dz * t + (dx / length) * offset,
      radius * (1 + 0.22 * Math.sin(t * 9 + wiggle * 3)),
    ]);
  }
}

/** Murets courbes dans certaines grandes salles : une liste de disques [x, z, rayon]. */
function placeIslands(ring) {
  const islands = [];
  for (const room of ring) {
    if (room.radius <= 10 || Math.random() >= 0.6) continue;
    room.hasIslands = true;
    const startAngle = randomBetween(0, 6.28);
    const arcRadius = room.radius * 0.56;
    const span = randomBetween(1.2, 2.2);
    for (const half of Math.random() < 0.5 ? [0] : [0, Math.PI]) {
      for (let i = 0; i < 8; i++) {
        const angle = startAngle + half + (i / 7) * span;
        islands.push([
          room.x + Math.cos(angle) * arcRadius,
          room.z + Math.sin(angle) * arcRadius,
          0.95,
        ]);
      }
    }
  }
  return islands;
}

/** Distance au bord d'une salle au contour ondulé (négative à l'intérieur). */
function distanceToRoom(room, dx, dz, length) {
  const angle = Math.atan2(dz, dx);
  const contour =
    1 +
    room.wobble * Math.sin(angle * 3 + room.wobblePhase) +
    room.wobble * 0.6 * Math.sin(angle * 5 - room.wobblePhase * 2);
  return length - room.radius * contour;
}

function distanceToSegment([ax, az, aRadius], [bx, bz, bRadius], x, z) {
  const vx = bx - ax;
  const vz = bz - az;
  const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return Math.hypot(x - ax - vx * t, z - az - vz * t) - lerp(aRadius, bRadius, t);
}

/** Fusionne deux formes avec un raccord arrondi. */
function blend(a, b) {
  const h = Math.max(3 - Math.abs(a - b), 0) / 3;
  return Math.min(a, b) - h * h * 0.75;
}

/** Remplit la grille `distances` à partir du plan. */
export function carvePlan(plan) {
  const islands = placeIslands(plan.ring);
  const segments = plan.galleries.flatMap(({ points }) =>
    points.slice(1).map((point, i) => [points[i], point]),
  );
  const seed = level.terrainSeed;
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      const x = ORIGIN + column * CELL;
      const z = ORIGIN + row * CELL;
      let distance = 60;
      for (const room of plan.rooms) {
        const dx = x - room.x;
        const dz = z - room.z;
        const length = Math.hypot(dx, dz);
        if (length <= room.radius + 20) {
          distance = blend(distance, distanceToRoom(room, dx, dz, length));
        }
      }
      for (const [a, b] of segments) {
        const toSegment = distanceToSegment(a, b, x, z);
        if (toSegment < distance + 3) distance = blend(distance, toSegment);
      }
      // parois irrégulières
      distance += 0.55 * Math.sin(x * 0.31 + seed) * Math.sin(z * 0.27 - seed);
      for (const [ix, iz, radius] of islands) {
        distance = Math.max(distance, radius - Math.hypot(x - ix, z - iz));
      }
      distances[row * SIZE + column] = Math.max(distance, Math.hypot(x, z) - OUTER_RADIUS);
    }
  }
}

/** Place le départ et la porte de sortie, collée à la paroi extérieure. */
export function placeStartAndGate({ startRoom, gateRoom }) {
  const length = Math.hypot(gateRoom.x, gateRoom.z);
  const outX = gateRoom.x / length;
  const outZ = gateRoom.z / length;
  let depth = 0;
  while (wallDistance(gateRoom.x + outX * depth, gateRoom.z + outZ * depth) < -0.9 && depth < 25) {
    depth += 0.25;
  }
  level.map = {
    start: { x: startRoom.x, z: startRoom.z },
    gate: {
      x: gateRoom.x + outX * depth,
      z: gateRoom.z + outZ * depth,
      yaw: Math.atan2(-outX, -outZ),
    },
  };
}
