import { clamp } from '../core/math.js';
import { mynthos } from '../core/state.js';
import { hasLineOfSight, hitsDoor } from './collisions.js';
import { columns, relics } from './decor.js';
import { wallDistance } from './terrain.js';

/**
 * Recherche de chemin sur une grille de 93 × 93 cases de 2 m.
 * On calcule la distance de chaque case à une cible (fillDistances), puis chacun descend vers les
 * petites valeurs (nextCell, nextWaypoint).
 */
export const GRID = 93;
export const GRID_STEP = 2;
/** 1 : case bouchée par un mur, une herse, une colonne ou une corne géante. */
const blocked = new Uint8Array(GRID * GRID);

export const cellToWorld = (cell) => (cell - 46) * GRID_STEP;

const worldToCell = (position) => clamp(Math.round(position / GRID_STEP) + 46, 0, GRID - 1);

const cellIndex = (column, row) => row * GRID + column;

function isCellBlocked(x, z) {
  return (
    wallDistance(x, z) > -1.4 ||
    Math.hypot(x, z) < 2.6 ||
    hitsDoor(x, z, 1.1) ||
    columns.some((column) => column.alive && Math.hypot(column.x - x, column.z - z) < 1.9) ||
    relics.some(
      (relic) =>
        relic.visible &&
        Math.hypot(relic.position.x - x, relic.position.z - z) < relic.radius + 1.2,
    )
  );
}

export function buildNavGrid() {
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const isBlocked = isCellBlocked(cellToWorld(column), cellToWorld(row));
      blocked[cellIndex(column, row)] = isBlocked ? 1 : 0;
    }
  }
}

const reachableField = new Int16Array(GRID * GRID);

/** À appeler dès que la carte change. Les cases que Mynthos ne peut pas atteindre sont bouchées. */
export function refreshNavigation(x = mynthos.x, z = mynthos.z) {
  buildNavGrid();
  fillDistances(x, z, reachableField);
  for (let i = 0; i < GRID * GRID; i++) {
    if (reachableField[i] < 0) {
      blocked[i] = 1;
    }
  }
}

/** Distances jusqu'au joueur, pour la poursuite. */
export const chaseField = new Int16Array(GRID * GRID);
/** Distances de travail, pour vérifier que tout reste accessible. */
export const reachField = new Int16Array(GRID * GRID);
const queue = new Int32Array(GRID * GRID);

export const nearestFreeCell = (x, z) => {
  const i = worldToCell(x);
  const j = worldToCell(z);
  let best = cellIndex(i, j);
  let bestDistance = 99;
  for (let row = Math.max(0, j - 3); row <= Math.min(GRID - 1, j + 3); row++) {
    for (let column = Math.max(0, i - 3); column <= Math.min(GRID - 1, i + 3); column++) {
      if (!blocked[cellIndex(column, row)]) {
        const distance = Math.hypot(cellToWorld(column) - x, cellToWorld(row) - z);
        if (
          distance < bestDistance &&
          (distance < 1.5 ||
            wallDistance((cellToWorld(column) + x) / 2, (cellToWorld(row) + z) / 2) < -0.05)
        ) {
          bestDistance = distance;
          best = cellIndex(column, row);
        }
      }
    }
  }
  return best;
};

/** Remplit `distances` avec le nombre de cases jusqu'à (x, z), ou -1 si c'est inaccessible. */
export function fillDistances(x, z, distances = chaseField) {
  distances.fill(-1);
  let head = 0;
  let tail = 0;
  const source = nearestFreeCell(x, z);
  distances[source] = 0;
  queue[tail++] = source;
  while (head < tail) {
    const cell = queue[head++];
    for (const offset of [1, -1, GRID, -GRID]) {
      const neighbour = cell + offset;
      if (
        neighbour >= 0 &&
        neighbour < GRID * GRID &&
        !blocked[neighbour] &&
        distances[neighbour] < 0
      ) {
        distances[neighbour] = distances[cell] + 1;
        queue[tail++] = neighbour;
      }
    }
  }
}

// prettier-ignore
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Case voisine la plus proche de la cible, ou null si l'on y est déjà. */
export function nextCell(x, z, distances) {
  const cell = nearestFreeCell(x, z);
  const i = cell % GRID;
  const j = (cell / GRID) | 0;
  let best = null;
  let bestValue = distances[cell] < 0 ? 9999 : distances[cell];
  const isOpen = (column, row) =>
    column >= 0 && row >= 0 && column < GRID && row < GRID && !blocked[cellIndex(column, row)];
  for (const [stepX, stepZ] of NEIGHBOURS) {
    if (
      !isOpen(i + stepX, j + stepZ) ||
      (stepX && stepZ && (!isOpen(i + stepX, j) || !isOpen(i, j + stepZ)))
    ) {
      continue;
    }
    const value = distances[cellIndex(i + stepX, j + stepZ)];
    if (value >= 0 && value + (stepX && stepZ ? 0.1 : 0) < bestValue) {
      bestValue = value + (stepX && stepZ ? 0.1 : 0);
      best = [i + stepX, j + stepZ];
    }
  }
  return best ? { x: cellToWorld(best[0]), z: cellToWorld(best[1]) } : null;
}

/** Vise le point du chemin le plus loin encore en vue : trajectoire souple dans les courbes. */
export function nextWaypoint(body, distances = chaseField) {
  let candidate = nextCell(body.x, body.z, distances);
  let best = candidate;
  for (let k = 0; k < 5 && candidate; k++) {
    candidate = nextCell(candidate.x, candidate.z, distances);
    if (candidate && hasLineOfSight(body, candidate, 1.15, true)) {
      best = candidate;
    } else {
      break;
    }
  }
  return best;
}

export const canReach = (distances, x, z) => distances[nearestFreeCell(x, z)] >= 0;
