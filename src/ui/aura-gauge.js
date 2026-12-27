/** La jauge d'aura et ses flammes. */
import { isTouch } from '../core/device.js';
import { byId } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { game } from '../core/state.js';
import { farmRate } from '../gameplay/aura.js';

const context = byId('aura-gauge').querySelector('canvas').getContext('2d');
const WIDTH = 96;
const HEIGHT = 40;
const heat = new Float32Array(WIDTH * HEIGHT);
const image = context.createImageData(WIDTH, HEIGHT);
let frameTimer = 0;
const TIERS = [
  [0, 'PNJ'],
  [15, 'Figurant'],
  [35, 'Respecté'],
  [55, 'Sigma'],
  [78, 'Giga sigma'],
];

// le feu de la jauge : propagation de chaleur, de plus en plus haute, et du rouge vers le bleu-blanc
export function updateAuraGauge(dt) {
  const panel = byId('aura-gauge');
  const shown = game.phase === 'flee';
  if (panel.hidden === shown) {
    panel.hidden = !shown;
  }
  if (!shown) {
    return;
  }
  const level = game.aura / 100;
  panel.querySelector('.bar i').style.width = level * 100 + '%';
  panel.classList.toggle('full', game.auraFull);
  panel.classList.toggle('melting', !!game.auraMelting);
  const color = game.auraFull
    ? '#8fd0ff'
    : level > 0.78
      ? '#ffe07a'
      : level > 0.5
        ? '#ff9a2e'
        : level > 0.25
          ? '#ff5a2e'
          : '#c9364a';
  if (panel.dataset.color !== color) {
    panel.dataset.color = color;
    panel.style.setProperty('--ac', color);
  }
  const text = game.auraFull
    ? isTouch
      ? 'Ulti prêt'
      : 'R : ulti prêt'
    : game.auraMelting
      ? 'Trop loin, elle fond !'
      : game.farming
        ? `67 : +${farmRate().toFixed(0)} par seconde`
        : TIERS.filter((tier) => game.aura >= tier[0]).pop()[1];
  const label = panel.querySelector('em');
  if (label.textContent !== text) {
    label.textContent = text;
  }
  byId('touch-ulti').hidden = !game.auraFull;
  if ((frameTimer += dt) < 0.03) {
    return;
  }
  frameTimer = 0;
  const startX = 3;
  const endX = startX + (WIDTH - 6) * level;
  const power = level < 0.04 ? 0 : game.auraFull ? 1.25 : 0.35 + level * 0.75;
  for (let x = 0; x < WIDTH; x++) {
    heat[(HEIGHT - 1) * WIDTH + x] =
      x >= startX && x < endX ? power * (0.62 + Math.random() * 0.5) : 0;
  }
  const cooling = game.auraFull ? 0.052 : 0.125 - 0.062 * level;
  for (let y = 0; y < HEIGHT - 1; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const drift = ((Math.random() * 3) | 0) - 1;
      const sourceX = clamp(x + drift, 0, WIDTH - 1);
      const rowBelow = (y + 1) * WIDTH;
      heat[y * WIDTH + x] = Math.max(
        0,
        (heat[rowBelow + sourceX] * 2 +
          heat[rowBelow + x] +
          heat[rowBelow + Math.min(WIDTH - 1, sourceX + 1)]) /
          4 -
          cooling * (0.35 + Math.random() * 1.1),
      );
    }
  }
  const pixels = image.data;
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const value = clamp(heat[i], 0, 1);
    const offset = i * 4;
    let red;
    let green;
    let blue;
    if (game.auraFull) {
      red = value * value * 330;
      green = value * 330 - 30;
      blue = 120 + value * 330;
    } else {
      red = value * 620;
      green = (value - 0.28) * 430;
      blue = (value - 0.68) * 640 * (level > 0.7 ? 1.3 : 0.7);
    }
    pixels[offset] = clamp(red, 0, 255);
    pixels[offset + 1] = clamp(green, 0, 255);
    pixels[offset + 2] = clamp(blue, 0, 255);
    pixels[offset + 3] = clamp(value * 2.6, 0, 1) * 235;
  }
  context.putImageData(image, 0, 0);
}
