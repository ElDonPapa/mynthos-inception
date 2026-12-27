/** Score d'aura, multiplicateur, rangs et écran de fin. */
import { tone, womp } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { reducedMotion } from '../core/device.js';
import { byId } from '../core/dom.js';
import { game, player } from '../core/state.js';
import { STORAGE_KEYS, readNumber, saveNumber } from '../core/storage.js';

/** Score minimum de chaque rang. */
const RANKS = [
  [-Infinity, 'Aura négative'],
  [0, 'PNJ'],
  [10000, 'Figurant'],
  [25000, 'Respecté'],
  [45000, 'Sigma'],
  [75000, 'Giga sigma'],
  [120000, 'Légende de Mynthos'],
];

export const formatScore = (value) =>
  (value < 0 ? '−' : '') +
  String(Math.round(Math.abs(value))).replace(/\B(?=(\d{3})+$)/g, '\u202F');

export let bestScore = readNumber(STORAGE_KEYS.bestScore, null);

/**
 * Ajoute des points. `reason` est la ligne du tableau de fin.
 * @param {object} [options]
 * @param {number} [options.count] quantité à compter (1 par défaut)
 * @param {boolean} [options.raisesMultiplier] fait monter le multiplicateur
 * @param {boolean} [options.ignoreMultiplier]
 * @param {boolean} [options.atEnd] accepté même après la fuite
 */
export function addScore(reason, points, options = {}) {
  if (game.phase !== 'flee' && !options.atEnd) {
    return;
  }
  const config = CONFIG.score;
  const gained = points * (options.ignoreMultiplier ? 1 : game.multiplier);
  game.score += gained;
  const line =
    game.scoreBreakdown[reason] || (game.scoreBreakdown[reason] = { count: 0, points: 0 });
  line.count += options.count ?? 1;
  line.points += gained;
  if (options.raisesMultiplier && game.multiplier < config.multiplierMax) {
    game.multiplier = Math.min(config.multiplierMax, game.multiplier + config.multiplierStep);
    game.multiplierFlash = 0.2;
  }
}

export const resetMultiplier = () => {
  if (game.multiplier > 1) {
    game.multiplier = 1;
    game.multiplierFlash = 0.2;
  }
};

/** Bonus accordés seulement si l'on s'échappe. */
function addEscapeBonuses() {
  const config = CONFIG.score;
  const bonus = { ignoreMultiplier: true, atEnd: true };
  addScore('Évasion', config.escape, bonus);
  addScore('Vies restantes', config.perLife * player.lives, { ...bonus, count: player.lives });
  const secondsSaved = Math.max(0, config.parTime - game.fleeTime);
  if (secondsSaved > 0) addScore('Rapidité', secondsSaved * config.perSecondUnderPar, bonus);
}

/** Ce qui s'affiche entre le nom d'une ligne et ses points : « × 3 », « 12 s » ou rien. */
function describeCount(reason, count) {
  if (reason === 'Évasion' || reason === 'Rapidité') return '';
  if (reason === '67') return `${count.toFixed(0)} s`;
  return `× ${Math.round(count)}`;
}

/** Remplit l'écran de fin. */
export function showScore(won) {
  if (won) addEscapeBonuses();
  const total = Math.round(game.score / 10) * 10;
  const isRecord = bestScore === null || total > bestScore;
  if (isRecord) {
    bestScore = total;
    saveNumber(STORAGE_KEYS.bestScore, total);
  }
  game.finalScore = total;

  const panel = byId('end-total');
  const [, rank] = RANKS.findLast(([minimum]) => total >= minimum);
  panel.classList.toggle('negative', total < 0);
  panel.querySelector('b').textContent = formatScore(reducedMotion ? total : 0);
  panel.querySelector('span').textContent = rank;
  panel.querySelector('mark').hidden = !isRecord || total <= 0;

  const lines = Object.entries(game.scoreBreakdown)
    .filter(([, line]) => Math.abs(line.points) >= 5)
    .sort(([, a], [, b]) => b.points - a.points);
  const cells = lines.flatMap(([reason, { count, points }]) => [
    createCell(reason),
    createCell(describeCount(reason, count)),
    createCell(formatScore(points), points < 0),
  ]);
  byId('end-breakdown').replaceChildren(...cells);
}

function createCell(text, isNegative = false) {
  const cell = document.createElement('span');
  cell.textContent = text;
  if (isNegative) cell.className = 'negative';
  return cell;
}

/** Le total défile quand l'écran de fin s'affiche. */
export function animateFinalScore() {
  const total = game.finalScore;
  const element = byId('end-total').querySelector('b');
  if (reducedMotion) {
    element.textContent = formatScore(total);
    return;
  }
  let progress = 0;
  let lastTick = -1;
  const frame = () => {
    if (byId('end-screen').hidden) {
      return;
    }
    progress = Math.min(1, progress + 0.022);
    element.textContent = formatScore(total * (1 - Math.pow(1 - progress, 3)));
    const tick = Math.floor(progress * 14);
    if (tick !== lastTick) {
      lastTick = tick;
      tone(total < 0 ? 300 - tick * 12 : 440 + tick * 45, 0.06, 'square', 0.12);
    }
    if (progress < 1) {
      requestAnimationFrame(frame);
    } else if (total >= 0) {
      [659, 831, 988, 1319].forEach((frequency, i) =>
        tone(frequency, 0.5, 'triangle', 0.2, frequency, { at: i * 0.07 }),
      );
    } else {
      womp();
    }
  };
  frame();
}
