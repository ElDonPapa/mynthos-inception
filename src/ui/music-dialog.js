/** Fenêtre pour choisir sa musique d'aura-maxxing. */
import {
  customMusic,
  database,
  decodeCustomMusic,
  playCustomMusic,
  saveCustomMusic,
  stopCustomMusic,
} from '../audio/custom-music.js';
import { audioContext, startAudio } from '../audio/engine.js';
import { byId } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { game } from '../core/state.js';

const refreshDialog = (message, isError) => {
  const status = byId('music-status');
  status.textContent =
    message ||
    (customMusic.blob ? `Ta musique : ${customMusic.name}` : "Pour l'instant : la phonk du jeu.");
  status.classList.toggle('error', !!isError);
  for (const id of ['music-options', 'music-preview', 'music-remove']) {
    byId(id).hidden = !customMusic.blob;
  }
  byId('music-file').nextElementSibling.textContent = customMusic.blob
    ? 'Changer de fichier'
    : 'Choisir un fichier';
  if (document.activeElement !== byId('music-offset')) {
    byId('music-offset').value = customMusic.offset;
  }
};

const stopPreview = () => {
  stopCustomMusic();
  byId('music-preview').textContent = 'Écouter';
  if (game.paused) {
    setTimeout(() => {
      if (game.paused && !customMusic.playing) {
        if (audioContext) {
          audioContext.suspend();
        }
      }
    }, 500);
  }
};

const openDialog = () => {
  byId('music-dialog').hidden = false;
  refreshDialog();
  byId('music-file').focus();
};

const closeDialog = () => {
  stopPreview();
  byId('music-dialog').hidden = true;
  (byId('start-screen').hidden ? byId('music-button-pause') : byId('music-button-start')).focus();
};

database('readonly', (store) => store.get('aura')).then(
  (saved) => {
    if (saved && saved.blob && !customMusic.blob) {
      Object.assign(customMusic, saved);
      refreshDialog();
      decodeCustomMusic().catch(() => {});
    }
  },
  () => {},
);

byId('music-button-start').onclick = byId('music-button-pause').onclick = openDialog;
byId('music-close').onclick = closeDialog;

byId('music-dialog').onclick = (event) => {
  if (event.target === byId('music-dialog')) {
    closeDialog();
  }
};

byId('music-dialog').onkeydown = (event) => {
  event.stopPropagation();
  if (event.key === 'Escape') {
    closeDialog();
  }
};

let pickCount = 0;

byId('music-file').onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) {
    return;
  }
  if (file.size > 60000000) {
    refreshDialog('Fichier trop lourd (60 Mo au maximum).', true);
    return;
  }
  startAudio();
  const attempt = ++pickCount;
  const previous = { ...customMusic };
  stopPreview();
  Object.assign(customMusic, { blob: file, name: file.name, offset: 0, buffer: null });
  refreshDialog('Lecture du fichier…');
  try {
    if (!audioContext) {
      throw 0;
    }
    await decodeCustomMusic();
    if (attempt !== pickCount) {
      return;
    }
    const saved = await saveCustomMusic();
    if (attempt !== pickCount) {
      return;
    }
    refreshDialog(
      saved
        ? ''
        : `Ta musique : ${customMusic.name}. Ce navigateur ne peut pas la garder : il faudra la remettre à ta prochaine visite.`,
    );
  } catch {
    if (attempt !== pickCount) {
      return;
    }
    Object.assign(customMusic, {
      blob: previous.blob,
      name: previous.name,
      offset: previous.offset,
      buffer: previous.buffer,
      gain: previous.gain,
    });
    refreshDialog('Ce fichier ne se lit pas. Essaie un MP3.', true);
  }
};

byId('music-offset').onchange = () => {
  const longest = customMusic.buffer ? customMusic.buffer.duration - 1 : 10000;
  customMusic.offset = clamp(
    parseFloat(String(byId('music-offset').value).replace(',', '.')) || 0,
    0,
    longest,
  );
  byId('music-offset').value = customMusic.offset;
  saveCustomMusic();
  if (customMusic.playing) {
    playCustomMusic();
  }
};

byId('music-preview').onclick = () => {
  if (customMusic.playing) {
    stopPreview();
    return;
  }
  startAudio();
  if (!audioContext) {
    return;
  }
  audioContext
    .resume()
    .then(() => decodeCustomMusic())
    .then(
      () => {
        if (playCustomMusic()) {
          byId('music-preview').textContent = 'Arrêter';
        }
      },
      () => refreshDialog('Ce fichier ne se lit pas. Essaie un MP3.', true),
    );
};

byId('music-remove').onclick = () => {
  pickCount++;
  stopPreview();
  Object.assign(customMusic, { blob: null, name: '', offset: 0, buffer: null });
  saveCustomMusic();
  refreshDialog();
};
