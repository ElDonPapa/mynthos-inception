/** Commandes : clavier, souris et écran tactile. */
import { MASTER_VOLUME, masterBus } from '../audio/engine.js';
import { isTouch } from '../core/device.js';
import { byId } from '../core/dom.js';
import { clamp } from '../core/math.js';
import { game, keys, player, settings, stick, view } from '../core/state.js';
import { setPaused, startGame, stealParadise } from '../gameplay/game-flow.js';
import { roll } from '../gameplay/player.js';
import { pressSeal } from '../gameplay/seals.js';
import { endSlide } from '../gameplay/slide.js';
import { startUlti } from '../gameplay/ulti.js';

if (isTouch) {
  byId('controls-list').innerHTML =
    "<dt>67 maintenu</dt><dd>farmer l'aura, plus vite près de lui</dd><dt>Pouce gauche</dt><dd>se déplacer, à fond pour sprinter</dd><dt>Pouce droit</dt><dd>tourner la caméra</dd>";
  byId('touch-controls').hidden = false;
  byId('seal-prompt').firstElementChild.textContent = 'Martèle le bouton !';
}

export function lockPointer() {
  if (isTouch) {
    return;
  }
  try {
    const request = byId('scene').requestPointerLock();
    if (request && request.catch) {
      request.catch(() => {});
    }
  } catch {
    // certains navigateurs refusent : on joue alors en glissant la souris
  }
}

/** Touches du clavier (position sur un clavier QWERTY : KeyW est la touche Z d'un AZERTY). */
const KEY_MAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyC: 'lookBack',
  KeyF: 'farm',
  Digit6: 'farm',
};

addEventListener('keydown', (event) => {
  const playing = ['sneak', 'wake', 'flee'].includes(game.phase);
  if (
    game.slide &&
    event.code === 'Space' &&
    !event.repeat &&
    game.slide.time > 0.6 &&
    !game.paused
  ) {
    event.preventDefault();
    endSlide();
    return;
  }
  if (playing && (event.code.startsWith('Arrow') || event.code === 'Space') && !game.paused) {
    event.preventDefault();
  }
  if (KEY_MAP[event.code]) {
    keys[KEY_MAP[event.code]] = true;
  }
  if (event.repeat) {
    return;
  }
  if (event.code === 'Space' && playing) {
    roll();
  }
  if (event.code === 'KeyE') {
    stealParadise();
    pressSeal();
  }
  if (event.code === 'KeyR') {
    startUlti();
  }
  if ((event.code === 'Escape' || event.code === 'KeyP') && playing) {
    setPaused(!game.paused);
  }
});

addEventListener('keyup', (event) => {
  if (KEY_MAP[event.code]) {
    keys[KEY_MAP[event.code]] = false;
  }
});

const turnCamera = (moveX, moveY, sensitivity) => {
  if (
    game.paused ||
    game.slide ||
    game.ulti ||
    player.flight ||
    player.crepe ||
    !['sneak', 'flee'].includes(game.phase)
  ) {
    return;
  }
  view.yaw -= moveX * sensitivity;
  view.pitch = clamp(view.pitch + moveY * sensitivity, -0.45, 1.05);
};

let wasLocked = false;

document.addEventListener('pointerlockchange', () => {
  const locked = !!document.pointerLockElement;
  if (wasLocked && !locked && !game.paused) {
    setPaused(true);
  }
  wasLocked = locked;
});

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement) {
    turnCamera(event.movementX, event.movementY, 0.0024);
  } else if (event.buttons && !isTouch) {
    turnCamera(event.movementX, event.movementY, 0.005);
  }
});

byId('scene').addEventListener('mousedown', () => {
  if (
    !isTouch &&
    ['sneak', 'flee'].includes(game.phase) &&
    !game.paused &&
    !document.pointerLockElement
  ) {
    lockPointer();
  }
});

let stickPointer = null;
let cameraPointer = null;
let stickX;
let stickY;
let lastX;
let lastY;
const knob = byId('touch-stick').firstElementChild;

addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' || event.target.closest('button')) {
    return;
  }
  if (event.clientX < innerWidth * 0.45 && stickPointer === null) {
    stickPointer = event.pointerId;
    const bounds = byId('touch-stick').getBoundingClientRect();
    stickX = bounds.left + bounds.width / 2;
    stickY = bounds.top + bounds.height / 2;
    if (Math.hypot(event.clientX - stickX, event.clientY - stickY) > 90) {
      stickX = event.clientX;
      stickY = event.clientY;
    }
  } else if (cameraPointer === null) {
    cameraPointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
  }
});

addEventListener('pointermove', (event) => {
  if (event.pointerId === stickPointer) {
    let x = (event.clientX - stickX) / 52;
    let y = (event.clientY - stickY) / 52;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    stick.x = x;
    stick.y = -y;
    knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  } else if (event.pointerId === cameraPointer) {
    turnCamera(event.clientX - lastX, event.clientY - lastY, 0.0065);
    lastX = event.clientX;
    lastY = event.clientY;
  }
});

const releasePointer = (event) => {
  if (event.pointerId === stickPointer) {
    stickPointer = null;
    stick.y = 0;
    stick.x = 0;
    knob.style.transform = '';
  }
  if (event.pointerId === cameraPointer) {
    cameraPointer = null;
  }
};

addEventListener('pointerup', releasePointer);
addEventListener('pointercancel', releasePointer);
byId('touch-roll').addEventListener('pointerdown', roll);
byId('touch-steal').addEventListener('pointerdown', stealParadise);
byId('touch-ulti').addEventListener('pointerdown', startUlti);
byId('touch-press').addEventListener('pointerdown', pressSeal);

byId('touch-farm').addEventListener('pointerdown', () => {
  keys.farm = true;
});

for (const eventName of ['pointerup', 'pointercancel', 'pointerleave']) {
  byId('touch-farm').addEventListener(eventName, () => {
    keys.farm = false;
  });
}

byId('start-button').onclick = startGame;
byId('again-button').onclick = startGame;

byId('resume-button').onclick = () => setPaused(false);

byId('pause-button').onclick = () => setPaused(true);

byId('sound-button').onclick = () => {
  settings.muted = !settings.muted;
  byId('sound-button').textContent = 'Son : ' + (settings.muted ? 'non' : 'oui');
  if (masterBus) {
    masterBus.gain.value = settings.muted ? 0 : MASTER_VOLUME;
  }
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    setPaused(true);
  }
});

addEventListener('blur', () => {
  for (const k in keys) {
    keys[k] = false;
  }
});
