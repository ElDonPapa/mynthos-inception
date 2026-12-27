/**
 * La voix de Mynthos : un petit synthétiseur, sans aucun fichier audio.
 * Le texte devient une suite de sons (phonetics.js) ; ici, deux oscillateurs jouent le rôle des cordes
 * vocales, du bruit celui du souffle, et des filtres (« formants ») celui de la gorge.
 */
import { CONFIG } from '../config.js';
import { clamp } from '../core/math.js';
import { mixer, mynthos, settings } from '../core/state.js';
import { audioContext } from './engine.js';
import { CONSONANTS, PAUSE, VOWELS, textToSounds } from './phonetics.js';
import { mynthosSpatial, outputChain } from './sounds.js';

/**
 * Pour créer une voix, ajouter une entrée ici : le bouton du menu la proposera tout seul.
 *  - pitch : hauteur en Hz ; size : taille de la gorge (plus petit = créature plus énorme)
 *  - speed : débit ; glide : temps pour passer d'une voyelle à l'autre ; jitter : hauteur irrégulière
 *  - growl : grondement ; breath : souffle ; voicing : force de la voix par rapport au souffle
 *  - double : seconde voix, plus grave de ce facteur ; clipped : syllabes courtes et égales
 *  - rolledR : R roulé ; stretchUp : les voyelles longues montent ; wobble : vibrato
 */
export const VOICES = [
  {
    name: 'Titan',
    pitch: 70,
    size: 0.79,
    speed: 0.72,
    glide: 0.007,
    jitter: 0.05,
    growl: 0.16,
    breath: 0.03,
    volume: 1.7,
  },
  {
    name: 'Démon',
    pitch: 60,
    size: 0.74,
    speed: 0.68,
    glide: 0.007,
    jitter: 0.05,
    growl: 0.5,
    breath: 0.22,
    double: 0.67,
    volume: 1.35,
  },
  {
    name: 'Animal Crossing',
    pitch: 118,
    size: 0.86,
    speed: 1.18,
    glide: 0.004,
    jitter: 0.42,
    growl: 0.06,
    breath: 0.02,
    clipped: true,
    volume: 1.6,
  },
  {
    name: 'Spectre',
    pitch: 64,
    size: 0.8,
    speed: 0.62,
    glide: 0.012,
    jitter: 0.03,
    growl: 0.1,
    breath: 1.5,
    voicing: 0.16,
    volume: 3.8,
  },
  {
    name: 'Canadien',
    pitch: 86,
    size: 0.84,
    speed: 0.76,
    glide: 0.018,
    jitter: 0.13,
    growl: 0.2,
    breath: 0.03,
    rolledR: true,
    stretchUp: true,
    wobble: true,
    volume: 1.5,
  },
];

const noiseByContext = new WeakMap();

/** Une seconde de bruit blanc, fabriquée une seule fois par contexte audio. */
function noiseFor(context) {
  if (!noiseByContext.has(context)) {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noiseByContext.set(context, buffer);
  }
  return noiseByContext.get(context);
}

/** Gain et finesse des trois résonances de la gorge. */
const FORMANT_FILTERS = [
  { gain: 1.45, sharpness: 5 },
  { gain: 2.1, sharpness: 7.5 },
  { gain: 1.45, sharpness: 8.5 },
];

/** Assemble les éléments de la gorge. Renvoie ce que la phrase va piloter. */
function buildThroat(context, destination, { preset, rage, volume, throatSize }) {
  const createGain = (value) => {
    const node = context.createGain();
    node.gain.value = value;
    return node;
  };
  const createFilter = (type, frequency) => {
    const node = context.createBiquadFilter();
    node.type = type;
    if (frequency) node.frequency.value = frequency;
    return node;
  };
  const createOscillator = (type, frequency) => {
    const node = context.createOscillator();
    node.type = type;
    if (frequency) node.frequency.value = frequency;
    return node;
  };
  const master = createGain(volume);
  const voiced = createGain(0);
  const breath = createGain(0);
  master.connect(destination);

  // cordes vocales : deux oscillateurs légèrement désaccordés, avec un vibrato
  const cords = [createOscillator('sawtooth'), createOscillator('sawtooth')];
  const vibrato = createOscillator('sine', 6.5);
  const vibratoDepth = createGain(preset.wobble ? 2.2 + rage : 0.5);
  vibrato.connect(vibratoDepth);
  cords.forEach((cord) => vibratoDepth.connect(cord.frequency));

  // grondement : le volume tremble 31 fois par seconde
  const growl = createGain(1 - preset.growl * 0.35);
  const growlOscillator = createOscillator('sine', 31);
  growlOscillator.connect(createGain(preset.growl * 0.8 + rage * 0.06)).connect(growl.gain);
  cords[0].connect(growl);
  cords[1].connect(createGain(0.55)).connect(growl);
  growl.connect(voiced);

  // gorge
  const formants = FORMANT_FILTERS.map(({ gain, sharpness }) => {
    const filter = createFilter('bandpass');
    filter.Q.value = sharpness;
    voiced
      .connect(filter)
      .connect(createGain(gain * 2.6))
      .connect(master);
    return filter;
  });
  voiced.connect(createFilter('lowpass', 240)).connect(createGain(0.4)).connect(master);

  // souffle
  const noise = context.createBufferSource();
  noise.buffer = noiseFor(context);
  noise.loop = true;
  const breathFilter = createFilter('bandpass');
  breathFilter.Q.value = 1.6;
  noise.connect(breathFilter).connect(breath).connect(master);

  return {
    master,
    voiced: voiced.gain,
    breath: breath.gain,
    breathFrequency: breathFilter.frequency,
    sources: [...cords, vibrato, growlOscillator, noise],
    setFormants(frequencies, time, glide = preset.glide) {
      formants.forEach((filter, i) => {
        const size = i < 2 ? throatSize : throatSize * 1.03;
        filter.frequency.setTargetAtTime(frequencies[i] * size, time, glide);
      });
    },
    setPitch(frequency, time) {
      cords[0].frequency.setTargetAtTime(frequency, time, 0.025);
      cords[1].frequency.setTargetAtTime(frequency * 1.006, time, 0.025);
    },
    setBreath(frequency, gain, time, smoothing = 0.004) {
      breathFilter.frequency.setValueAtTime(frequency, time);
      breath.gain.setTargetAtTime(gain, time, smoothing);
    },
  };
}

/** Joue une voyelle et renvoie sa durée. */
function sayVowel(
  throat,
  formants,
  time,
  { preset, stretch, pitch, speed, voicing, rage, throatSize },
) {
  const extra = stretch - 1;
  const duration = preset.clipped
    ? (0.074 * (1 + Math.min(6, extra) * 0.8)) / speed
    : (0.098 * (1 + Math.min(7, extra) * 0.62)) / speed;

  // les longs cris montent puis redescendent
  let curve = [[1, 0]];
  if (stretch > 2) {
    curve = preset.stretchUp
      ? [
          [1.05, 0],
          [1.45, 0.3],
          [0.95, 0.75],
        ]
      : [
          [1, 0],
          [1.12, 0.35],
          [0.86, 0.85],
        ];
  }
  for (const [factor, moment] of curve) throat.setPitch(pitch * factor, time + duration * moment);

  throat.setFormants(formants, time);
  throat.voiced.setTargetAtTime(voicing, time, preset.clipped ? 0.004 : 0.01);
  if (preset.clipped) throat.voiced.setTargetAtTime(0.12, time + duration * 0.72, 0.01);
  throat.breath.setTargetAtTime(preset.breath + rage * 0.015, time, 0.01);
  const breathFrequency = preset.breath > 0.1 ? formants[1] * throatSize : 1400;
  throat.breathFrequency.setTargetAtTime(breathFrequency, time, 0.015);
  return duration;
}

/**
 * Une fonction par famille de consonnes : elle joue le son et renvoie sa durée.
 * `values` vient de CONSONANTS : fréquence du souffle, ou trois formants.
 */
const CONSONANT_PLAYERS = {
  /** p, t, k : un silence puis une explosion d'air. */
  voicelessStop(throat, [burst], time, { speed }) {
    throat.voiced.setTargetAtTime(0, time, 0.006);
    throat.breath.setTargetAtTime(0, time, 0.005);
    throat.setBreath(burst, 1.5, time + 0.042);
    throat.breath.setTargetAtTime(0, time + 0.06, 0.007);
    return 0.076 / speed;
  },
  /** b, d, g */
  voicedStop(throat, [burst], time, { speed, voicing }) {
    throat.voiced.setTargetAtTime(0.3 * voicing, time, 0.006);
    throat.setFormants([230, 900, 2200], time, 0.008);
    throat.setBreath(burst, 0.7, time + 0.036);
    throat.breath.setTargetAtTime(0, time + 0.05, 0.006);
    return 0.058 / speed;
  },
  /** f, s, ch, h */
  voicelessHiss(throat, [frequency], time, { speed, stretch }) {
    throat.voiced.setTargetAtTime(0, time, 0.008);
    throat.setBreath(frequency, 1.15, time + 0.004, 0.012);
    throat.breath.setTargetAtTime(0, time + 0.075 / speed, 0.01);
    return (0.088 * (1 + Math.min(3, stretch - 1) * 0.4)) / speed;
  },
  /** v, z, j */
  voicedHiss(throat, [frequency], time, { speed, voicing }) {
    throat.voiced.setTargetAtTime(0.42 * voicing, time, 0.01);
    throat.setFormants([260, 1300, 2400], time, 0.012);
    throat.setBreath(frequency, 0.6, time, 0.01);
    throat.breath.setTargetAtTime(0, time + 0.05, 0.01);
    return 0.066 / speed;
  },
  /** m, n, gn */
  nasal(throat, formants, time, { speed, voicing, stretch }) {
    throat.voiced.setTargetAtTime(0.55 * voicing, time, 0.01);
    throat.setFormants(formants, time, 0.01);
    return (0.07 * (1 + Math.min(8, stretch - 1) * 0.5)) / speed;
  },
  /** l, w, y */
  liquid(throat, formants, time, { speed, voicing }) {
    throat.voiced.setTargetAtTime(0.68 * voicing, time, 0.012);
    throat.setFormants(formants, time, 0.014);
    return 0.052 / speed;
  },
  /** r, du fond de la gorge, ou roulé selon la voix */
  r(throat, formants, time, { preset, speed, voicing, stretch }) {
    if (preset.rolledR) {
      const beats = clamp(2 + stretch, 3, 9);
      throat.setFormants(formants, time, 0.01);
      throat.breathFrequency.setValueAtTime(1150, time);
      for (let i = 0; i < beats; i++) {
        throat.voiced.setTargetAtTime(i % 2 ? 0.25 : 0.75, time + i * 0.021, 0.004);
        throat.breath.setTargetAtTime(i % 2 ? 0.15 : 0.7, time + i * 0.021, 0.004);
      }
      return (beats * 0.021) / speed;
    }
    const duration = (0.07 * (1 + Math.min(6, stretch - 1) * 0.45)) / speed;
    throat.setFormants([480, 1080, 2350], time, 0.008);
    throat.voiced.setTargetAtTime(0.42 * voicing, time, 0.008);
    throat.setBreath(1050, 0.75, time, 0.008);
    throat.breath.setTargetAtTime(0, time + duration * 0.8, 0.01);
    return duration;
  },
};

/**
 * Dit une phrase dans n'importe quel contexte audio.
 * @param {object} [options]
 * @param {object} [options.preset] voix à utiliser, sinon celle choisie dans le menu
 * @param {number} [options.delay] attente avant de parler, en secondes
 * @param {number} [options.volume]
 * @param {number} [options.rage] forme de Mynthos (0 à 4) : plus grave et plus rugueux
 * @param {boolean} [options.sad] plus lent et plus grave
 * @returns {{ duration: number, stop: () => void }}
 */
export function synthesizeVoice(context, destination, text, options = {}) {
  const {
    preset = VOICES[Math.min(settings.voice, VOICES.length - 1)],
    delay = 0.02,
    volume = 1,
    rage = 0,
    sad = false,
    pitchFactor,
  } = options;
  const speed = preset.speed * (sad ? 0.82 : 1 + rage * 0.03);
  const throatSize = preset.size * (1 - rage * 0.012);
  const basePitch = preset.pitch * (pitchFactor ?? 1) * (1 - rage * 0.05) * (sad ? 0.92 : 1);
  const voicing = preset.voicing ?? 1;
  const throat = buildThroat(context, destination, { preset, rage, volume, throatSize });

  const sounds = textToSounds(text);
  const vowelCount = sounds.filter(([sound]) => VOWELS[sound]).length;
  const isQuestion = text.includes('?');
  const startTime = context.currentTime + delay;
  let time = startTime;
  let vowelIndex = 0;

  /** La voix descend au fil de la phrase, et remonte à la fin d'une question. */
  const nextPitch = () => {
    const progress = vowelCount > 1 ? vowelIndex / (vowelCount - 1) : 1;
    const isLast = vowelIndex === vowelCount - 1;
    vowelIndex++;
    // deux tirages pour les voix hachées : la mélodie est alors entièrement au hasard
    let pitch = basePitch * (1.16 - 0.24 * progress) * (1 + (Math.random() - 0.5) * preset.jitter);
    if (preset.clipped) pitch = basePitch * (1 + (Math.random() - 0.5) * preset.jitter);
    return isQuestion && isLast ? pitch * 1.4 : pitch;
  };

  throat.setPitch(basePitch, startTime);
  throat.setFormants(VOWELS.a, startTime, 0.001);
  for (const [sound, stretch] of sounds) {
    const manner = { preset, stretch, speed, voicing, rage, throatSize };
    if (sound === PAUSE) {
      throat.voiced.setTargetAtTime(0, time, 0.012);
      throat.breath.setTargetAtTime(0, time, 0.01);
      time += stretch / speed;
    } else if (VOWELS[sound]) {
      time += sayVowel(throat, VOWELS[sound], time, { ...manner, pitch: nextPitch() });
    } else if (CONSONANTS[sound]) {
      const [family, ...values] = CONSONANTS[sound];
      time += CONSONANT_PLAYERS[family](throat, values, time, manner);
    }
  }
  throat.voiced.setTargetAtTime(0, time, 0.035);
  throat.breath.setTargetAtTime(0, time, 0.02);
  for (const source of throat.sources) {
    source.start(startTime);
    source.stop(time + 0.35);
  }

  const lowerVoice =
    preset.double && !pitchFactor
      ? synthesizeVoice(context, destination, text, {
          ...options,
          pitchFactor: preset.double,
          volume: volume * 0.75,
          delay: delay + 0.018,
        })
      : null;
  return {
    duration: time - startTime,
    stop() {
      lowerVoice?.stop();
      throat.master.gain.cancelScheduledValues(context.currentTime);
      throat.master.gain.setTargetAtTime(0, context.currentTime, 0.03);
    },
  };
}

/** Mynthos dit une réplique. Renvoie sa durée, ou 0 si la voix est coupée. */
export function speak(text, kind) {
  if (!audioContext || settings.voice >= VOICES.length) {
    return 0;
  }
  if (mixer.speech) {
    mixer.speech.stop();
  }
  const spatial = mynthosSpatial();
  const isBig = kind === 'wake' || (kind || '').startsWith('power');
  mixer.speech = synthesizeVoice(
    audioContext,
    outputChain(VOICES[settings.voice].volume * CONFIG.talk.volume, spatial.pan),
    text,
    {
      delay: isBig ? 0.3 : 0.03,
      volume: clamp(spatial.volume, 0.4, 1),
      rage: mynthos.form,
      sad: ['stun', 'miss', 'awe', 'aura', 'abyss', 'back'].includes(kind),
    },
  );
  return mixer.speech.duration;
}
