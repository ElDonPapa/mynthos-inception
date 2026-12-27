/** Boutons qui changent la voix de Mynthos. */
import { audioContext, startAudio } from '../audio/engine.js';
import { outputChain } from '../audio/sounds.js';
import { VOICES, synthesizeVoice } from '../audio/voice.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { game, mixer, settings } from '../core/state.js';
import { STORAGE_KEYS, saveNumber } from '../core/storage.js';

const showVoiceName = () => {
  for (const button of [byId('voice-button-pause'), byId('voice-button-start')]) {
    button.textContent =
      'Voix de Mynthos : ' +
      (settings.voice < VOICES.length ? VOICES[settings.voice].name : 'coupée');
  }
};

let suspendTimer = 0;

const nextVoice = () => {
  settings.voice = (settings.voice + 1) % (VOICES.length + 1);
  saveNumber(STORAGE_KEYS.voice, settings.voice);
  showVoiceName();
  startAudio();
  if (mixer.speech) {
    mixer.speech.stop();
  }
  if (settings.voice >= VOICES.length) {
    return;
  }
  const go = () => {
    if (settings.voice >= VOICES.length) {
      return;
    }
    mixer.speech = synthesizeVoice(
      audioContext,
      outputChain(VOICES[settings.voice].volume * CONFIG.talk.volume, 0),
      'MON PARADIIISE ! TU NE SORTIRAS PAS !',
    );
    clearTimeout(suspendTimer);
    suspendTimer = setTimeout(
      () => {
        if (game.paused) {
          audioContext.suspend();
        }
      },
      mixer.speech.duration * 1000 + 700,
    );
  };
  if (audioContext) {
    audioContext.resume().then(go);
  }
};

byId('voice-button-pause').onclick = byId('voice-button-start').onclick = nextVoice;
showVoiceName();
