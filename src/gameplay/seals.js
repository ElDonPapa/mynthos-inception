/** Les trois sceaux à éveiller, seul ou en martelant E. */
import { audioContext, masterBus, reverbBus } from '../audio/engine.js';
import { braam, noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { game, mynthos, player } from '../core/state.js';
import { shiftDoors } from '../world/doors.js';
import { seals } from '../world/landmarks.js';
import { puff } from '../world/particles.js';
import { startFinale } from './finale.js';
import { say, showLives, showObjective, toast } from './messages.js';
import { addScore } from './score.js';

/** Distance à laquelle on peut éveiller un sceau. */
const REACH = 2.75;

const isNear = (seal) => Math.hypot(player.x - seal.position.x, player.z - seal.position.z) < REACH;

const nearSeal = () =>
  game.phase === 'flee' && !game.slide && !game.ulti
    ? seals.find((seal) => !seal.lit && isNear(seal))
    : null;

/** Notes jouées à chaque dixième de progression, en demi-tons. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let hum = null;
let lastNote = -1;
let pressFlash = 0;

/** Un appui sur E près d'un sceau. */
export function pressSeal() {
  if (game.paused || player.staggerTime > 0 || game.farming) {
    return;
  }
  const seal = nearSeal();
  if (!seal) {
    return;
  }
  seal.progress = Math.min(1, seal.progress + CONFIG.seal.perPress);
  seal.pulse = 1;
  pressFlash = 0.09;
  const frequency = 262 * Math.pow(2, seal.progress * 1.6);
  tone(frequency, 0.11, 'square', 0.2, frequency * 1.25);
  tone(frequency * 2.01, 0.16, 'triangle', 0.18, frequency * 2.4);
  noise(0.05, 2400, 0.35);
  puff(
    seal.position.x + (Math.random() - 0.5) * 0.8,
    2 + Math.random() * 0.6,
    seal.position.z + (Math.random() - 0.5) * 0.8,
    0.45,
    1.3,
    '#7ff5e2',
  );
  game.shake = Math.max(game.shake, 0.08 + seal.progress * 0.12);
}

function createHum() {
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  const lfo = audioContext.createOscillator();
  const lfoGain = audioContext.createGain();
  gain.gain.value = 0;
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  filter.Q.value = 4;
  const oscillators = [1, 1.006, 2.01].map((ratio, i) => {
    const oscillator = audioContext.createOscillator();
    oscillator.type = i < 2 ? 'sawtooth' : 'triangle';
    oscillator.connect(filter);
    oscillator.start();
    oscillator.ratio = ratio;
    return oscillator;
  });
  lfo.frequency.value = 5;
  lfoGain.gain.value = 0.03;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  lfo.start();
  filter.connect(gain);
  gain.connect(masterBus);
  gain.connect(reverbBus);
  return { gain, filter, oscillators, lfo, lfoGain };
}

/** Bourdonnement continu dont la hauteur et la force suivent la jauge. */
function updateSealHum(seal) {
  if (!audioContext) {
    return;
  }
  hum ??= createHum();
  const now = audioContext.currentTime;
  const progress = seal ? seal.progress : 0;
  hum.gain.gain.setTargetAtTime(seal ? 0.09 + progress * 0.13 : 0, now, seal ? 0.08 : 0.12);
  hum.lfoGain.gain.setTargetAtTime(seal ? 0.03 + progress * 0.05 : 0, now, 0.08);
  if (seal) {
    const frequency = 147 * Math.pow(2, progress * 1.5);
    for (const oscillator of hum.oscillators) {
      oscillator.frequency.setTargetAtTime(frequency * oscillator.ratio, now, 0.06);
    }
    hum.filter.frequency.setTargetAtTime(500 + progress * 3200, now, 0.08);
    hum.lfo.frequency.setTargetAtTime(5 + progress * 13, now, 0.08);
  }
}

/** Les sceaux montent lentement tout seuls quand on reste à côté, et redescendent sinon. */
export function updateSeals(dt) {
  for (const seal of seals) {
    if (seal.lit) continue;
    const isRising = isNear(seal) && player.staggerTime <= 0;
    const change = isRising ? dt / CONFIG.seal.idleSeconds : -dt * CONFIG.seal.lossPerSecond;
    seal.progress = clamp(seal.progress + change, 0, 1);
    if (seal.progress >= 1) lightSeal(seal);
  }
}

function lightSeal(seal) {
  seal.lit = true;
  game.sealsLit++;
  addScore('Sceaux', CONFIG.score.seal, { raisesMultiplier: true });
  [...byId('seal-icons').children].forEach((icon, i) => {
    icon.className = i < game.sealsLit ? 'on' : '';
  });
  game.shake = 0.7;
  mynthos.cryTimer = 5;
  braam();
  say('seal');
  if (player.lives < CONFIG.maxLives) {
    player.lives++;
    showLives();
  }
  tone(660, 1.4, 'sine', 0.25, 1320);
  [523, 659, 784, 1047, 1319, 1568].forEach((frequency, i) =>
    tone(frequency, 0.9, 'triangle', 0.2, frequency, { at: i * 0.07 }),
  );
  noise(0.9, 900, 0.5, { endFrequency: 5000 });

  shiftDoors(0.6);
  if (game.sealsLit === 3) {
    showObjective('Fuis par la grande porte');
    startFinale();
  } else {
    toast(`Sceau ${game.sealsLit} sur 3. Une vie rendue, les murs bougent`);
    showObjective(`Éveille ${game.sealsLit === 2 ? 'le dernier sceau' : 'encore deux sceaux'}`);
  }
}

export function updateSealHud(dt) {
  const seal = nearSeal();
  const panel = byId('seal-prompt');
  if (panel.hidden === !!seal) {
    panel.hidden = !seal;
  }
  byId('touch-press').hidden = !seal;
  pressFlash -= dt;
  updateSealHum(seal);
  if (!seal) {
    lastNote = -1;
    return;
  }
  panel.querySelector('i').style.width = seal.progress * 100 + '%';
  panel.classList.toggle('hit', pressFlash > 0);
  const note = Math.floor(seal.progress * 10);
  if (note > lastNote && lastNote >= 0) {
    const frequency = 523 * Math.pow(2, SCALE[note] / 12);
    tone(frequency, 0.5, 'sine', 0.22, frequency);
    tone(frequency * 1.5, 0.4, 'sine', 0.1, frequency * 1.5, { at: 0.05 });
  }
  lastNote = note;
}
