/** Briques sonores : `tone` (une note), `noise` (un souffle), et quelques bruitages tout faits. */
import { clamp } from '../core/math.js';
import { mixer, mynthos, player, view } from '../core/state.js';
import { audioContext, masterBus, noiseBuffer, reverbBus } from './engine.js';

/** Volume et position gauche/droite d'un son venant de Mynthos. */
export const mynthosSpatial = () => {
  const dx = mynthos.x - player.x;
  const dz = mynthos.z - player.z;
  const distance = Math.hypot(dx, dz) || 1;
  return {
    volume: clamp(1.15 - distance / 60, 0.12, 1),
    pan: clamp((-dx * Math.cos(view.yaw) + dz * Math.sin(view.yaw)) / distance, -1, 1) * 0.75,
  };
};

/** Point d'entrée d'un son : volume, position (-1 à gauche, 1 à droite), écho. */
export function outputChain(volume, pan = 0, withReverb = true) {
  const gain = audioContext.createGain();
  const panner = audioContext.createStereoPanner
    ? audioContext.createStereoPanner()
    : audioContext.createGain();
  if (panner.pan) {
    panner.pan.value = pan;
  }
  gain.connect(panner);
  panner.connect(mixer.route || masterBus);
  if (withReverb && !mixer.route) {
    panner.connect(reverbBus);
  }
  gain.gain.value = volume;
  return gain;
}

/** Montée puis extinction du volume. */
export const envelope = (gain, start, attack, volume, decay) => {
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
};

/**
 * Joue une note, qui peut glisser vers une autre fréquence.
 * @param {number} frequency en Hz
 * @param {number} duration en secondes
 * @param {OscillatorType} [type] sine (doux), triangle, square (jeu rétro) ou sawtooth (rugueux)
 * @param {number} [volume]
 * @param {number} [endFrequency] fréquence à l'arrivée
 * @param {{ at?: number, pan?: number }} [options] at : attente en secondes
 */
export function tone(
  frequency,
  duration,
  type = 'sine',
  volume = 0.2,
  endFrequency = frequency,
  options = {},
) {
  if (!audioContext) {
    return;
  }
  const start = audioContext.currentTime + (options.at || 0);
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  envelope(gain, start, 0.008, volume, duration);
  oscillator.connect(gain);
  gain.connect(outputChain(1, options.pan));
  oscillator.start(start);
  oscillator.stop(start + duration + 0.1);
}

/**
 * Joue un souffle filtré : vent, choc, frottement.
 * @param {{ endFrequency?: number, filterType?: BiquadFilterType, pan?: number }} [options]
 */
export function noise(duration, frequency, volume, options = {}) {
  if (!audioContext) {
    return;
  }
  const start = audioContext.currentTime;
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = noiseBuffer;
  source.loop = true;
  filter.type = options.filterType || 'bandpass';
  filter.frequency.setValueAtTime(frequency, start);
  filter.frequency.exponentialRampToValueAtTime(
    options.endFrequency || frequency,
    start + duration,
  );
  envelope(gain, start, 0.012, volume, duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(outputChain(1, options.pan));
  source.start(start);
  source.stop(start + duration + 0.1);
}

/** Grand accord de cinéma. */
export const braam = () => {
  for (const frequency of [73.4, 110, 146.8, 220, 293.7]) {
    for (const detune of [1, 1.008]) {
      tone(frequency * detune, 2.8, 'sawtooth', 0.11, frequency * 0.97);
    }
  }
  noise(1.6, 700, 0.5, { filterType: 'lowpass' });
};

/** Choc sourd. */
export const boom = (volume = 1, pan = 0) => {
  tone(170, 0.35, 'triangle', 0.9 * volume, 48, { pan });
  noise(0.22, 850, 0.9 * volume, { filterType: 'lowpass', pan });
};

/** La honte, en quatre notes. */
export const womp = () => {
  noise(0.22, 3200, 0.8, { endFrequency: 300 });
  [311, 294, 277].forEach((frequency, i) =>
    tone(frequency, 0.26, 'sawtooth', 0.2, frequency * 0.97, { at: 0.3 + i * 0.3 }),
  );
  tone(262, 0.95, 'sawtooth', 0.24, 196, { at: 1.2 });
};

/** Position gauche/droite d'un point du décor. */
export const panOf = (x, z) => {
  const dx = x - player.x;
  const dz = z - player.z;
  const distance = Math.hypot(dx, dz) || 1;
  return clamp((-dx * Math.cos(view.yaw) + dz * Math.sin(view.yaw)) / distance, -1, 1) * 0.7;
};
