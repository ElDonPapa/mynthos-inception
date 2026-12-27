/**
 * Accès au jeu depuis la console du navigateur, uniquement avec `npm run dev`.
 * Exemples :
 *   mynthosDebug.game.rage = 100   // transformation immédiate
 *   mynthosDebug.gainAura(100)     // ulti prêt
 *   mynthosDebug.autoPlay(10)      // un robot joue dix parties en accéléré
 */
import { textToSounds } from '../audio/phonetics.js';
import { VOICES, synthesizeVoice } from '../audio/voice.js';
import { CONFIG } from '../config.js';
import { game, keys, level, mynthos, player, settings, view } from '../core/state.js';
import { DIALOGUES } from '../dialogues.js';
import { camera, renderer, scene } from '../engine/renderer.js';
import { gainAura } from '../gameplay/aura.js';
import { startFinale } from '../gameplay/finale.js';
import { finishGame, startGame, stealParadise } from '../gameplay/game-flow.js';
import { roll } from '../gameplay/player.js';
import { pressSeal } from '../gameplay/seals.js';
import { startSlide } from '../gameplay/slide.js';
import { step } from '../gameplay/step.js';
import { startUlti } from '../gameplay/ulti.js';
import { hasLineOfSight } from '../world/collisions.js';
import { fires } from '../world/fires.js';
import { generateLevel } from '../world/generation.js';
import { jars } from '../world/jars.js';
import { seals } from '../world/landmarks.js';
import { fillDistances, nextWaypoint } from '../world/navigation.js';
import { autoPlay } from './bot.js';

window.mynthosDebug = {
  autoPlay,
  CONFIG,
  VOICES,
  game,
  player,
  mynthos,
  level,
  view,
  keys,
  settings,
  seals,
  jars,
  fires,
  scene,
  camera,
  render: () => renderer.render(scene, camera),
  step,
  startGame,
  generateLevel,
  stealParadise,
  finishGame,
  startFinale,
  startUlti,
  startSlide,
  gainAura,
  pressSeal,
  roll,
  fillDistances,
  nextWaypoint,
  hasLineOfSight,
  synthesizeVoice,
  textToSounds,
  DIALOGUES,
};
