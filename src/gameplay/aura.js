/** La jauge d'aura et le 67. */
import { noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { isTouch } from '../core/device.js';
import { byId } from '../core/dom.js';
import { angleDelta, clamp } from '../core/math.js';
import { game, mynthos, player } from '../core/state.js';
import { showDigit } from '../effects/thief-effects.js';
import { say, toast } from './messages.js';
import { addScore } from './score.js';

/**
 * Ajoute ou retire de l'aura.
 * @param {string} [reason] affichée au-dessus de la jauge, et comptée dans le score
 */
export function gainAura(amount, reason) {
  if (game.phase !== 'flee') {
    return;
  }
  if (amount > 0 && reason) {
    addScore(reason, amount * CONFIG.score.perAura, { raisesMultiplier: true });
  }
  const previous = game.aura;
  if (game.auraFull && amount < 0) {
    return;
  }
  game.aura = clamp(game.aura + amount, 0, 100);
  if (amount > 0) {
    game.auraGrace = CONFIG.aura.graceTime;
  }
  if (reason && Math.abs(game.aura - previous) > 0.5) {
    const bubble = document.createElement('u');
    bubble.textContent = `${amount > 0 ? '+' : '−'}${Math.round(Math.abs(game.aura - previous))} ${reason}`;
    const panel = byId('aura-gauge');
    panel.querySelectorAll('u').forEach((old) => old.remove());
    panel.append(bubble);
    setTimeout(() => bubble.remove(), 1300);
    if (amount > 0) {
      tone(700 + game.aura * 5, 0.22, 'triangle', 0.2, 1000 + game.aura * 8);
    }
  }
  if (game.aura >= 100 && !game.auraFull) {
    game.auraFull = true;
    toast(isTouch ? 'Aura max : lâche ton ulti !' : "Aura max : R pour lâcher l'ulti", 2.6);
    [440, 554, 659, 880, 1109].forEach((frequency, i) =>
      tone(frequency, 0.5, 'sawtooth', 0.13, frequency * 1.01, { at: i * 0.06 }),
    );
    noise(0.8, 600, 0.5, { endFrequency: 4000 });
  }
}

export const farmRate = () => {
  const config = CONFIG.aura;
  const distance = Math.hypot(mynthos.x - player.x, mynthos.z - player.z);
  const closeness = clamp((config.farmFar - distance) / (config.farmFar - config.farmNear), 0, 1);
  return (
    (config.farmMin + (config.farmMax - config.farmMin) * closeness * closeness) *
    (mynthos.state === 'stun' ? 0.35 : 1) *
    (1 + mynthos.form * 0.12)
  );
};

export function updateAura(dt) {
  game.shameTime = Math.max(0, game.shameTime - dt);
  game.auraGrace -= dt;
  if (game.farming) {
    const gain = farmRate();
    const previousBeat = Math.floor(game.farmPhase / Math.PI);
    game.farmPhase = game.farmPhase + dt * 8.5;
    gainAura(gain * dt);
    addScore('67', gain * dt * CONFIG.score.perFarmSecond, { count: dt });
    game.auraGrace = CONFIG.aura.graceTime * 0.6;
    const beat = Math.floor(game.farmPhase / Math.PI);
    player.yaw +=
      angleDelta(player.yaw, Math.atan2(mynthos.x - player.x, mynthos.z - player.z)) *
      (1 - Math.exp(-8 * dt));
    if (beat !== previousBeat) {
      const which = beat % 2;
      const side = which ? -1 : 1;
      showDigit(
        which,
        player.x + Math.cos(player.yaw) * 0.62 * side + Math.sin(player.yaw) * 0.3,
        1.75,
        player.z - Math.sin(player.yaw) * 0.62 * side + Math.cos(player.yaw) * 0.3,
      );
      tone(which ? 587 : 494, 0.13, 'square', 0.15, which ? 560 : 520);
      if (
        Math.hypot(mynthos.x - player.x, mynthos.z - player.z) < 18 &&
        mynthos.cryTimer > 1.2 &&
        Math.random() < 0.09
      ) {
        say('six', 0.8);
      }
    }
  } else if (!game.auraFull) {
    const config = CONFIG.aura;
    const distance = Math.hypot(mynthos.x - player.x, mynthos.z - player.z);
    game.auraMelting = distance > config.farDistance && game.aura > 0 && game.auraGrace < 0;
    if (distance < config.safeDistance) {
      game.auraGrace = Math.max(game.auraGrace, 0);
    } else if (game.auraGrace < 0) {
      game.aura = Math.max(
        0,
        game.aura -
          config.decayPerSecond *
            dt *
            (1 + Math.min(1.5, -game.auraGrace * 0.12)) *
            (distance > config.farDistance ? config.farDecayFactor : 1),
      );
    }
  }
  if (game.auraFull || game.farming) {
    game.auraMelting = false;
  }
}
