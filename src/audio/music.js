/** Musiques fabriquées par le code : percussions de la fuite et phonk de l'aura-maxxing. */
import { game, mixer, mynthos, player } from '../core/state.js';
import { stopCustomMusic } from './custom-music.js';
import { audioContext, masterBus, reverbBus } from './engine.js';
import { tone } from './sounds.js';

let nextBeatAt = 0;
let beat = 0;

export function playDrums() {
  if (
    !audioContext ||
    game.phase !== 'flee' ||
    game.paused ||
    game.slide ||
    game.ulti ||
    player.maxxTime > 0
  ) {
    return;
  }
  const stepDuration =
    60 /
    (118 +
      (game.finale ? 34 : 0) +
      game.sealsLit * 9 +
      (mynthos.form ? 20 + mynthos.form * 12 : game.rage * 0.1)) /
    2;
  if (nextBeatAt < audioContext.currentTime) {
    nextBeatAt = audioContext.currentTime + 0.05;
  }
  while (nextBeatAt < audioContext.currentTime + 0.14) {
    const delay = nextBeatAt - audioContext.currentTime;
    const position = beat % 16;
    if ([0, 3, 6, 10, 12].includes(position)) {
      tone(position % 3 ? 210 : 165, 0.2, 'triangle', 0.3, 60, { at: delay });
    }
    if ([4, 12, 14].includes(position)) {
      tone(420, 0.09, 'triangle', 0.16, 190, { at: delay });
    }
    if (game.finale) {
      if (position % 4 === 0) {
        tone(150, 0.3, 'sawtooth', 0.2, 50, { at: delay });
      }
      if (position % 16 === 0) {
        for (const frequency of [73.4, 110, 146.8, 174.6]) {
          tone(frequency * [1, 1, 1.19, 0.94][(beat >> 4) % 4], 1.3, 'sawtooth', 0.075, undefined, {
            at: delay,
          });
        }
      }
      if (position % 2) {
        tone(
          [587, 698, 880, 698][(position >> 1) % 4] * [1, 1, 1.19, 0.94][(beat >> 4) % 4],
          0.12,
          'square',
          0.05,
          undefined,
          { at: delay },
        );
      }
    }
    if (position % 2 === 0) {
      tone([36.7, 36.7, 43.6, 32.7][(beat >> 4) % 4] * 4, 0.2, 'sawtooth', 0.06, undefined, {
        at: delay,
      });
    }
    nextBeatAt += stepDuration;
    beat++;
  }
}

export function playPhonk(stepCount = 19) {
  if (!audioContext) {
    return;
  }
  mixer.phonkBus = audioContext.createGain();
  mixer.phonkBus.gain.value = 0.95;
  mixer.phonkBus.connect(masterBus);
  mixer.phonkBus.connect(reverbBus);
  mixer.route = mixer.phonkBus;
  const stepDuration = 60 / 132 / 2;
  const MELODY = [0, null, 0, 3, null, 0, 7, null, 5, null, 3, 5, null, 3, null, -2, 0, null, 0];
  const playBell = (frequency, time) => {
    for (const ratio of [1, 1.483]) {
      tone(frequency * ratio, 0.2, 'square', 0.13, frequency * ratio * 0.995, { at: time });
    }
  };
  for (let i = 0; i < stepCount; i++) {
    const time = i * stepDuration;
    const position = i % 16;
    if (MELODY[position] != null) {
      playBell(587 * Math.pow(2, MELODY[position] / 12), time);
    }
    if (i % 4 === 0 || i % 8 === 3) {
      tone(190, 0.24, 'triangle', 0.75, 44, { at: time });
      tone(95, 0.3, 'sawtooth', 0.2, 40, { at: time });
    }
    if (i % 8 === 4) {
      tone(230, 0.16, 'triangle', 0.45, 120, { at: time });
      for (const frequency of [900, 1300, 2100]) {
        tone(frequency, 0.09, 'sawtooth', 0.1, frequency * 0.6, { at: time });
      }
    }
    if (i % 2) {
      tone(6200, 0.03, 'square', 0.035, 5200, { at: time });
    }
    if (i % 8 === 0) {
      tone(
        [73.4, 87.3, 65.4][(i >> 3) % 3] * 2,
        stepDuration * 7,
        'sawtooth',
        0.2,
        [73.4, 65.4, 73.4][(i >> 3) % 3] * 2,
        { at: time },
      );
    }
  }
  for (const frequency of [293.7, 349.2, 440, 587.3]) {
    tone(frequency, 4, 'sawtooth', 0.045, frequency * 1.002);
  }
  mixer.route = null;
}

export const stopMusic = () => {
  stopCustomMusic();
  if (mixer.phonkBus) {
    const bus = mixer.phonkBus;
    bus.gain.cancelScheduledValues(audioContext.currentTime);
    bus.gain.setTargetAtTime(0, audioContext.currentTime, 0.02);
    mixer.phonkBus = null;
  }
};
