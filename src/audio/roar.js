/** Le grognement qui accompagne les répliques de Mynthos. */
import { audioContext, distortionCurve } from './engine.js';
import { envelope, mynthosSpatial, noise, outputChain } from './sounds.js';

// la voix : gorge saturée, voyelle « eu » qui s'ouvre en « a », tremblement de rage ou sanglot
export function roar(kind, volume = 1) {
  if (!audioContext) {
    return;
  }
  const spatial = mynthosSpatial();
  const start = audioContext.currentTime;
  const isSad = kind === 'miss' || kind === 'stun' || kind === 'win';
  const isBig =
    kind === 'wake' || kind === 'meteor' || kind.startsWith('power') || kind === 'beam3';
  const duration = isBig ? 2.3 : isSad ? 1.5 : 1 + Math.random() * 0.4;
  const basePitch = (isSad ? 185 : 128) * (0.92 + Math.random() * 0.2);
  const gain = audioContext.createGain();
  const distortion = audioContext.createWaveShaper();
  const tremolo = audioContext.createOscillator();
  const tremoloGain = audioContext.createGain();
  distortion.curve = distortionCurve;
  tremolo.frequency.value = isSad ? 8 : 24;
  tremoloGain.gain.value = isSad ? 20 : 17;
  tremolo.connect(tremoloGain);
  const oscillators = [1, 1.012, 0.5].map((ratio, i) => {
    const oscillator = audioContext.createOscillator();
    oscillator.type = i < 2 ? 'sawtooth' : 'square';
    oscillator.frequency.setValueAtTime(basePitch * ratio * 0.7, start);
    oscillator.frequency.linearRampToValueAtTime(
      basePitch * ratio * (isSad ? 1.6 : 1.9),
      start + duration * 0.3,
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      basePitch * ratio * (isSad ? 0.45 : 0.75),
      start + duration,
    );
    tremoloGain.connect(oscillator.frequency);
    oscillator.connect(distortion);
    return oscillator;
  });
  for (const [startFrequency, endFrequency, resonance, level] of [
    [340, 760, 5, 1.1],
    [850, 1180, 6, 0.7],
    [2300, 2600, 7, 0.28],
    [1500, 1750, 5, 0.4],
  ]) {
    const filter = audioContext.createBiquadFilter();
    const filterGain = audioContext.createGain();
    filter.type = 'bandpass';
    filter.Q.value = resonance;
    filter.frequency.setValueAtTime(startFrequency, start);
    filter.frequency.linearRampToValueAtTime(endFrequency, start + duration * 0.4);
    filter.frequency.linearRampToValueAtTime(
      isSad ? startFrequency : endFrequency * 0.88,
      start + duration,
    );
    filterGain.gain.value = level;
    distortion.connect(filter);
    filter.connect(filterGain);
    filterGain.connect(gain);
  }
  envelope(gain, start, 0.06, spatial.volume * volume, duration);
  gain.connect(outputChain(3.4, spatial.pan));
  for (const oscillator of [...oscillators, tremolo]) {
    oscillator.start(start);
    oscillator.stop(start + duration + 0.1);
  }
  noise(duration * 0.8, 1300, 0.5 * spatial.volume, { pan: spatial.pan });
}
