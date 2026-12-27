import { beforeEach, describe, expect, test } from 'vitest';
import { CONFIG } from '../src/config.js';
import { game } from '../src/core/state.js';
import { addScore, formatScore, resetMultiplier } from '../src/gameplay/score.js';

describe('score', () => {
  beforeEach(() => {
    Object.assign(game, { phase: 'flee', score: 0, multiplier: 1, scoreBreakdown: {} });
  });

  test('le multiplicateur monte à chaque action et s’applique à la suivante', () => {
    addScore('Test', 100, { raisesMultiplier: true });
    addScore('Test', 100, { raisesMultiplier: true });
    expect(game.score).toBe(100 + 100 * (1 + CONFIG.score.multiplierStep));
    expect(game.scoreBreakdown.Test.count).toBe(2);
  });

  test('le multiplicateur est plafonné, et repart à 1 si l’on est touché', () => {
    for (let i = 0; i < 100; i++) addScore('Test', 1, { raisesMultiplier: true });
    expect(game.multiplier).toBe(CONFIG.score.multiplierMax);
    resetMultiplier();
    expect(game.multiplier).toBe(1);
  });

  test('on ne marque rien hors de la fuite, sauf les bonus de fin', () => {
    game.phase = 'sneak';
    addScore('Test', 100);
    expect(game.score).toBe(0);
    addScore('Test', 100, { atEnd: true });
    expect(game.score).toBe(100);
  });

  test('formatScore sépare les milliers', () => {
    expect(formatScore(1234567)).toBe('1\u202f234\u202f567');
    expect(formatScore(-10000)).toBe('−10\u202f000');
  });
});
