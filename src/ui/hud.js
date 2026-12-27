/** Tout l'affichage pendant la partie. Appelé une fois par image. */
import { tone } from '../audio/sounds.js';
import { isAuraMaxxing } from '../characters/aura-outfit.js';
import { CONFIG } from '../config.js';
import { isTouch } from '../core/device.js';
import { byId } from '../core/dom.js';
import { angleDelta, clamp, damp } from '../core/math.js';
import { game, messageTimers, mynthos, player, view } from '../core/state.js';
import { formatScore } from '../gameplay/score.js';
import { updateSealHud } from '../gameplay/seals.js';
import { updateAuraGauge } from './aura-gauge.js';

// On ne touche à la page que si la valeur change : le navigateur évite des recalculs inutiles.
function setVisible(element, isVisible) {
  if (element.hidden === isVisible) element.hidden = !isVisible;
}
function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

/* ---------- Score ---------- */

let shownScore = 0;

function updateScore(dt) {
  const panel = byId('score');
  setVisible(panel, game.phase === 'flee');
  if (game.phase !== 'flee') {
    shownScore = game.score;
    return;
  }
  // le total défile jusqu'à sa vraie valeur
  shownScore =
    Math.abs(game.score - shownScore) < 8 ? game.score : damp(shownScore, game.score, 9, dt);
  const [, value, multiplier] = panel.children;
  setText(value, formatScore(Math.round(shownScore / 10) * 10));
  setText(multiplier, game.multiplier > 1 ? `×${String(game.multiplier).replace('.', ',')}` : '');
  value.style.color = game.score < 0 ? '#ff8a75' : '';
  game.multiplierFlash = Math.max(0, game.multiplierFlash - dt);
  panel.classList.toggle('bump', game.multiplierFlash > 0);
}

/* ---------- Compte à rebours du grand final ---------- */

let lastSecond = -1;

function updateCountdown() {
  const panel = byId('countdown');
  const isRunning = game.finale !== null && game.phase === 'flee';
  setVisible(panel, isRunning);
  if (!isRunning) return;
  const timeLeft = Math.max(0, game.finale.duration - game.finale.time);
  const second = Math.ceil(timeLeft);
  setText(
    panel.querySelector('b'),
    timeLeft > 10 ? String(second) : timeLeft.toFixed(1).replace('.', ','),
  );
  panel.classList.toggle('hot', timeLeft < 10);
  if (second !== lastSecond) {
    lastSecond = second;
    if (second <= 10 && second > 0) tone(second < 4 ? 1175 : 880, 0.1, 'square', 0.2);
  }
}

/* ---------- Jauges ---------- */

function updateMaxxTimer() {
  const panel = byId('maxx-timer');
  const isActive = isAuraMaxxing() && !game.ulti;
  if (panel.hidden === isActive) {
    panel.hidden = !isActive;
    byId('hud').classList.toggle('maxx', isActive);
  }
  if (isActive) {
    const percent = clamp((player.maxxTime / CONFIG.auraMaxxing.time) * 100, 0, 100);
    panel.querySelector('i').style.width = `${percent}%`;
  }
}

function updateStamina(dt) {
  const bar = byId('stamina');
  player.staminaFlash = Math.max(0, player.staminaFlash - dt);
  bar.firstElementChild.style.width = `${player.stamina}%`;
  bar.classList.toggle('low', player.exhausted);
  bar.classList.toggle('juicy', player.juiceTime > 0);
  bar.classList.toggle('flash', player.staminaFlash > 0);
}

function updateJuice(dt) {
  player.screenJuiceTime = Math.max(0, player.screenJuiceTime - dt);
  byId('juice-label').hidden = player.juiceTime <= 0;
  byId('juice-label').style.opacity = clamp(player.juiceTime, 0, 1);
  byId('juice-splash').style.opacity = clamp(player.screenJuiceTime / 0.9, 0, 1);
}

const FORM_NAMES = ['Rage', 'SSJ', 'SSJ2', 'SSJ3', 'SSJ Black'];

function updateRage() {
  const panel = byId('rage');
  setText(panel.firstElementChild, FORM_NAMES[mynthos.form]);
  panel.querySelector('i').style.width = `${game.rage}%`;
  panel.classList.toggle('hot', game.rage > 72 || mynthos.form > 0);
  panel.classList.toggle('trembling', mynthos.form > 2 || game.rage > 85);
  panel.classList.toggle('black-form', mynthos.form > 3);
}

/* ---------- Messages et danger ---------- */

function updateMessages(dt) {
  game.flash = Math.max(0, game.flash - dt * 0.8);
  byId('flash').style.opacity = game.flash;
  if ((messageTimers.cry -= dt) < 0) byId('mynthos-line').textContent = '';
  if ((messageTimers.toast -= dt) < 0) byId('toast').textContent = '';
}

let heartbeat = 0;

/** Plus Mynthos est près, plus l'écran rougit et plus le cœur bat vite. */
function updateDanger(distance, dt) {
  const danger = game.phase === 'flee' ? clamp((17 - distance) / 14, 0, 1) : 0;
  byId('danger').style.opacity =
    danger * (0.55 + 0.2 * Math.sin(game.phaseTime * 9)) + (player.staggerTime > 0 ? 0.4 : 0);
  if (danger > 0.1 && (heartbeat -= dt) < 0) {
    heartbeat = 0.95 - danger * 0.5;
    tone(130, 0.13, 'triangle', 0.4 * danger, 60);
    tone(112, 0.13, 'triangle', 0.3 * danger, 55, { at: 0.16 });
  }
}

/** Flèche vers Mynthos quand il est hors champ. */
function updateDangerArrow(distance) {
  const arrow = byId('danger-arrow');
  const cameraYaw = view.yaw + view.lookBack * Math.PI;
  const angle = angleDelta(cameraYaw, Math.atan2(mynthos.x - player.x, mynthos.z - player.z));
  const isVisible = game.phase === 'flee' && Math.abs(angle) > 0.75 && distance < 45;
  arrow.hidden = !isVisible;
  if (isVisible) {
    arrow.style.transform = `rotate(${-angle}rad)`;
    arrow.style.opacity = clamp(1.3 - distance / 45, 0.25, 1);
  }
}

function updateStealHint() {
  const hint = byId('action-hint');
  const canSteal = game.phase === 'sneak' && Math.hypot(player.x, player.z) < 3.4;
  hint.hidden = !canSteal || isTouch;
  byId('touch-steal').hidden = !canSteal;
}

export function updateHud(dt) {
  const distance = Math.hypot(mynthos.x - player.x, mynthos.z - player.z);
  updateCountdown();
  updateMaxxTimer();
  updateScore(dt);
  updateAuraGauge(dt);
  updateSealHud(dt);
  updateMessages(dt);
  updateDanger(distance, dt);
  updateStamina(dt);
  updateJuice(dt);
  updateRage();
  updateStealHint();
  updateDangerArrow(distance);
}
