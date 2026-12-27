/** Point d'entrée : lance le jeu et la boucle d'affichage. */
import { playDrums } from './audio/music.js';
import { isTouch } from './core/device.js';
import { game, view } from './core/state.js';
import { camera, renderer, scene } from './engine/renderer.js';
import { resetGame } from './gameplay/game-flow.js';
import { step } from './gameplay/step.js';
import './styles/index.css';
import './ui/input.js';
import './ui/music-dialog.js';
import './ui/voice-button.js';
import './world/collapse-setup.js';

let pixelRatio = Math.min(devicePixelRatio || 1, isTouch ? 1.3 : 1.6);

function resize() {
  view.aspect = innerWidth / innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = view.aspect;
  camera.updateProjectionMatrix();
}

addEventListener('resize', resize);
resize();
resetGame();
let lastTime = 0;
let slowFrames = 0;
let frames = 0;

function loop(time) {
  requestAnimationFrame(loop);
  const elapsed = (time - lastTime) / 1000 || 0.016;
  const dt = Math.min(0.05, elapsed);
  lastTime = time;
  if (!game.paused) {
    step(dt);
    playDrums();
  }
  renderer.render(scene, camera);
  // si la machine peine, on baisse la définition toute seule
  if (elapsed < 0.5) {
    frames++;
    if (elapsed > 0.028) {
      slowFrames++;
    }
    if (frames > 90) {
      if (slowFrames > 45 && pixelRatio > 0.7) {
        pixelRatio *= 0.8;
        resize();
      }
      slowFrames = 0;
      frames = 0;
    }
  }
}

requestAnimationFrame(loop);

// Outils de test, absents de la version finale
if (import.meta.env.DEV) {
  import('./debug/index.js');
}
