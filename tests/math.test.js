import { describe, expect, test } from 'vitest';
import { angleDelta, clamp, damp, smooth } from '../src/core/math.js';

describe('math', () => {
  test('clamp garde la valeur entre les bornes', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });

  test('angleDelta prend toujours le chemin le plus court', () => {
    expect(angleDelta(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(-0.2);
    expect(angleDelta(-3, 3)).toBeCloseTo(6 - 2 * Math.PI);
  });

  test('damp avance autant en une grande étape qu’en deux petites', () => {
    const once = damp(0, 10, 4, 0.2);
    const twice = damp(damp(0, 10, 4, 0.1), 10, 4, 0.1);
    expect(once).toBeCloseTo(twice);
  });

  test('smooth part de 0 et arrive à 1', () => {
    expect([smooth(0), smooth(0.5), smooth(1)]).toEqual([0, 0.5, 1]);
  });
});
