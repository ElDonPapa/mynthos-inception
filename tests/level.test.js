import { describe, expect, test } from 'vitest';
import { level } from '../src/core/state.js';
import { carvePlan, drawPlan, placeStartAndGate } from '../src/world/level-shape.js';
import { wallDistance } from '../src/world/terrain.js';

describe('labyrinthe', () => {
  // le tirage est aléatoire : on en vérifie plusieurs
  test.each(Array.from({ length: 15 }, (_, i) => i + 1))('tirage %i', () => {
    const plan = drawPlan();
    carvePlan(plan);
    placeStartAndGate(plan);
    const { start, gate } = level.map;

    expect(plan.ring.length).toBeGreaterThanOrEqual(6);
    // le hall, le départ et la salle de la porte sont creusés dans la roche
    expect(wallDistance(0, 0)).toBeLessThan(0);
    expect(wallDistance(start.x, start.z)).toBeLessThan(0);
    expect(wallDistance(plan.gateRoom.x, plan.gateRoom.z)).toBeLessThan(0);
    // le bord du complexe est plein
    expect(wallDistance(90, 0)).toBeGreaterThan(0);
    // le départ et la porte ne sont pas collés
    expect(Math.hypot(start.x - gate.x, start.z - gate.z)).toBeGreaterThan(40);
  });
});
