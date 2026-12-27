/**
 * Musique d'aura-maxxing choisie par le joueur. Elle reste dans son navigateur (IndexedDB) et n'est jamais envoyée ailleurs.
 */
import { clamp } from '../core/math.js';
import { audioContext, masterBus } from './engine.js';

/* musique choisie par le joueur : gardée dans son navigateur (IndexedDB), jamais envoyée ailleurs */
export const customMusic = {
  blob: null,
  name: '',
  offset: 0,
  buffer: null,
  gain: 1,
  playing: null,
};

export const database = (mode, action) =>
  new Promise((resolve, reject) => {
    let request;
    try {
      request = indexedDB.open('mynthos', 1);
    } catch (e) {
      reject(e);
      return;
    }
    request.onupgradeneeded = () => request.result.createObjectStore('m');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction('m', mode);
      const result = action(transaction.objectStore('m'));
      transaction.oncomplete = () => {
        resolve(result && result.result);
        request.result.close();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });

export const saveCustomMusic = () =>
  database('readwrite', (store) =>
    customMusic.blob
      ? store.put(
          { blob: customMusic.blob, name: customMusic.name, off: customMusic.offset },
          'aura',
        )
      : store.delete('aura'),
  ).then(
    () => true,
    () => false,
  );

export async function decodeCustomMusic() {
  if (!customMusic.blob || customMusic.buffer || !audioContext) {
    return;
  }
  const buffer = await audioContext.decodeAudioData(await customMusic.blob.arrayBuffer());
  let energy = 0;
  let count = 0;
  const samples = buffer.getChannelData(0);
  const firstSample = Math.floor(
    Math.min(customMusic.offset, Math.max(0, buffer.duration - 1)) * buffer.sampleRate,
  );
  for (
    let i = firstSample;
    i < Math.min(samples.length, firstSample + buffer.sampleRate * 12);
    i += 7
  ) {
    energy += samples[i] * samples[i];
    count++;
  }
  customMusic.gain = clamp(0.17 / (Math.sqrt(energy / Math.max(1, count)) || 0.17), 0.2, 4);
  customMusic.buffer = buffer;
}

export const stopCustomMusic = (fade = 0.12) => {
  if (customMusic.playing) {
    const current = customMusic.playing;
    customMusic.playing = null;
    current.gain.gain.cancelScheduledValues(audioContext.currentTime);
    current.gain.gain.setTargetAtTime(0, audioContext.currentTime, fade);
    current.source.stop(audioContext.currentTime + fade * 6);
  }
};

export function playCustomMusic() {
  if (!customMusic.buffer) {
    return false;
  }
  stopCustomMusic(0.02);
  const gain = audioContext.createGain();
  const source = audioContext.createBufferSource();
  source.buffer = customMusic.buffer;
  source.loop = true;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(customMusic.gain, audioContext.currentTime, 0.02);
  source.connect(gain);
  gain.connect(masterBus);
  source.start(0, Math.min(customMusic.offset, Math.max(0, customMusic.buffer.duration - 0.5)));
  customMusic.playing = { source, gain };
  return true;
}
