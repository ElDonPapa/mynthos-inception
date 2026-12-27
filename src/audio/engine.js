/**
 * Mise en route du son. Rien n'est joué tant que le joueur n'a pas cliqué : les navigateurs l'imposent.
 */
import { game, settings } from '../core/state.js';
import { decodeCustomMusic } from './custom-music.js';

export const MASTER_VOLUME = 1;

// volume général
export let audioContext;

export let masterBus;
export let reverbBus;
export let noiseBuffer;
export let distortionCurve;

// certains navigateurs coupent l'audio en cours de route : le moindre geste le relance
for (const eventName of ['pointerdown', 'keydown', 'touchend']) {
  addEventListener(eventName, () => {
    if (audioContext && audioContext.state !== 'running' && !game.paused) {
      audioContext.resume();
    }
  });
}

export function startAudio() {
  // iPhone : joue même en mode silencieux
  if (navigator.audioSession) {
    navigator.audioSession.type = 'playback';
  }
  if (audioContext) {
    audioContext.resume();
    return;
  }
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  masterBus = audioContext.createGain();
  masterBus.gain.value = settings.muted ? 0 : MASTER_VOLUME;
  const highPass = audioContext.createBiquadFilter();
  const compressor = audioContext.createDynamicsCompressor();
  const makeUp = audioContext.createGain();
  highPass.type = 'highpass';
  highPass.frequency.value = 70;
  compressor.threshold.value = -16;
  compressor.ratio.value = 8;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;
  makeUp.gain.value = 0.6;
  const limiter = audioContext.createWaveShaper();
  const limiterCurve = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) {
    limiterCurve[i] = 0.92 * Math.tanh((i / 512 - 1) * 2.2);
  }
  limiter.curve = limiterCurve;
  masterBus.connect(highPass);
  highPass.connect(compressor);
  compressor.connect(makeUp);
  makeUp.connect(limiter);
  limiter.connect(audioContext.destination);
  const sampleRate = audioContext.sampleRate;
  const impulse = audioContext.createBuffer(2, sampleRate * 2.6, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
    }
  }
  const convolver = audioContext.createConvolver();
  convolver.buffer = impulse;
  reverbBus = audioContext.createGain();
  reverbBus.gain.value = 0.5;
  reverbBus.connect(convolver);
  convolver.connect(masterBus);
  noiseBuffer = audioContext.createBuffer(1, sampleRate, sampleRate);
  const noiseSamples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < sampleRate; i++) {
    noiseSamples[i] = Math.random() * 2 - 1;
  }
  distortionCurve = new Float32Array(512);
  for (let i = 0; i < 512; i++) {
    distortionCurve[i] = Math.tanh((i / 256 - 1) * 5);
  }
  decodeCustomMusic().catch(() => {});
  // bourdon du complexe
  for (const [frequency, volume] of [
    [82.4, 0.05],
    [123.5, 0.035],
    [164.8, 0.028],
    [247, 0.012],
  ]) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const lfo = audioContext.createOscillator();
    const lfoGain = audioContext.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = frequency;
    filter.frequency.value = 520;
    gain.gain.value = volume;
    lfo.frequency.value = 0.07 + frequency / 900;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(masterBus);
    gain.connect(reverbBus);
    oscillator.start();
    lfo.start();
  }
}
