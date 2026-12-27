/** Déroulé d'une partie : nouvelle partie, vol du Paradise, fin et pause. */
import { stopCustomMusic } from '../audio/custom-music.js';
import { audioContext, startAudio } from '../audio/engine.js';
import { stopMusic } from '../audio/music.js';
import { roar } from '../audio/roar.js';
import { boom, braam, tone } from '../audio/sounds.js';
import { animateAuraOutfit } from '../characters/aura-outfit.js';
import { mynthosGroup } from '../characters/mynthos-model.js';
import { resetThiefPose } from '../characters/thief-animation.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { game, keys, level, mynthos, player, view } from '../core/state.js';
import { STORAGE_KEYS, readNumber, saveNumber } from '../core/storage.js';
import { fallingTiles, markGoneTiles, tileGone } from '../effects/collapse-effects.js';
import { chargeLane, meteors, orbs } from '../effects/mynthos-attacks.js';
import { wallCrack } from '../effects/thief-effects.js';
import { collapseUniforms } from '../engine/collapse.js';
import { cameraTarget } from '../ui/camera.js';
import { lockPointer } from '../ui/input.js';
import { columns, placeColumn, throne } from '../world/decor.js';
import { setDoor } from '../world/doors.js';
import { fires } from '../world/fires.js';
import { generateLevel } from '../world/generation.js';
import { drops, jars, placeJar, puddles } from '../world/jars.js';
import { altar, gate, seals } from '../world/landmarks.js';
import { fillDistances, nextWaypoint, reachField, refreshNavigation } from '../world/navigation.js';
import { chunks } from '../world/particles.js';
import { altarInlays, invertedComplex } from '../world/walls.js';
import { clearMeteors } from './attacks.js';
import { showLives, showObjective, toast } from './messages.js';
import { animateFinalScore, bestScore, formatScore, showScore } from './score.js';
import { endSlide } from './slide.js';
import { endUlti } from './ulti.js';

let bestTime = readNumber(STORAGE_KEYS.bestTime, 0);
let levelIsFresh = false;

/** Remet le décor en place après un effondrement ou une partie mouvementée. */
function resetScenery() {
  collapseUniforms.uRadius.value = 999;
  tileGone.fill(0);
  fallingTiles.forEach((tile) => {
    tile.life = 0;
  });
  [altar, throne, ...altarInlays].forEach((mesh) => {
    mesh.visible = true;
  });
  fires.forEach((fire) =>
    fire.flames.forEach((flame) => {
      flame.visible = true;
    }),
  );
  level.doors.forEach((door) => setDoor(door, door.initiallyOpen));
  columns.forEach((column, i) => {
    column.alive = true;
    placeColumn(i);
  });
  jars.forEach((jar, i) => {
    jar.broken = false;
    placeJar(jar, i);
  });
  seals.forEach((seal) => {
    seal.lit = false;
    seal.progress = 0;
    seal.visible = true;
  });
  gate.open = 0;
  invertedComplex.position.y = 108;
}

/** Efface projectiles, débris, flaques et traces. */
function resetEffects() {
  clearMeteors();
  chargeLane.visible = false;
  const scorches = meteors.map((meteor) => meteor.scorch);
  for (const effect of [...orbs, ...scorches, ...chunks, ...puddles, wallCrack]) {
    effect.life = 0;
    effect.visible = false;
  }
  drops.forEach((drop) => {
    drop.life = 0;
  });
}

function resetState() {
  Object.assign(game, {
    phaseTime: 0,
    paused: false,
    fleeTime: 0,
    sealsLit: 0,
    shake: 0,
    slowMotion: 0,
    hitsTaken: 0,
    perfectDodges: 0,
    rage: 0,
    rageWarned: false,
    aura: 0,
    auraFull: false,
    auraMelting: false,
    auraGrace: 0,
    farming: false,
    shameTime: 0,
    finale: null,
    score: 0,
    multiplier: 1,
    multiplierFlash: 0,
    scoreBreakdown: {},
    finalScore: 0,
    lastLineAt: -99,
    linesSpoken: 0,
  });
  Object.assign(player, {
    ...level.map.start,
    vx: 0,
    vz: 0,
    lives: CONFIG.maxLives,
    stamina: 100,
    exhausted: false,
    rollTime: 0,
    rollCooldown: 0,
    invincibleTime: 0,
    staggerTime: 0,
    juiceTime: 0,
    screenJuiceTime: 0,
    maxxTime: 0,
    flight: null,
    crepe: null,
    voidFall: null,
  });
  Object.assign(mynthos, {
    x: 0,
    z: -11,
    yaw: 0,
    state: 'sleep',
    stateTime: 0,
    form: 0,
    enraged: false,
    chargeCooldown: 3,
    blastCooldown: 0,
    beamCooldown: 0,
    punchDelay: 0.5,
    catchUpSpeed: 0,
    yell: 0,
    fall: null,
    finaleCut: false,
  });
  mynthosGroup.visible = true;
  mynthosGroup.rotation.set(0, 0, 0);
}

/** Tourne le voleur et la caméra vers le chemin qui mène à Mynthos. */
function facePath() {
  const { start } = level.map;
  refreshNavigation(0, 5);
  fillDistances(0, 4, reachField);
  const waypoint = nextWaypoint(start, reachField) ?? { x: 0, z: 0 };
  player.yaw = Math.atan2(waypoint.x - start.x, waypoint.z - start.z);
  view.yaw = player.yaw;
  view.pitch = 0.12;
  cameraTarget.set(start.x, 1.6, start.z);
}

function resetInterface() {
  byId('end-cry').hidden = true;
  byId('rage').hidden = true;
  byId('seal-icons').style.visibility = 'hidden';
  [...byId('seal-icons').children].forEach((icon) => {
    icon.className = '';
  });
  showLives();
}

export function resetGame() {
  stopMusic();
  if (game.slide) endSlide();
  if (game.ulti) endUlti();
  // le niveau tiré pour le menu sert à la première partie
  if (!levelIsFresh) generateLevel();
  levelIsFresh = game.phase === 'menu';
  resetScenery();
  resetEffects();
  resetState();
  facePath();
  resetThiefPose();
  resetInterface();
}

export function startGame() {
  stopCustomMusic();
  startAudio();
  resetGame();
  game.phase = 'sneak';
  byId('end-screen').hidden = true;
  byId('start-screen').hidden = true;
  byId('hud').hidden = false;
  byId('mynthos-line').textContent = '';
  braam();
  toast('Ne le réveille pas');
  showObjective('Vole le Paradise dans la salle du trône');
  document.activeElement?.blur();
  lockPointer();
}

export function stealParadise() {
  if (game.phase !== 'sneak' || Math.hypot(player.x, player.z) > 3.4) {
    return;
  }
  game.phase = 'wake';
  game.phaseTime = 0;
  player.vz = 0;
  player.vx = 0;
  tone(520, 0.8, 'sine', 0.25, 1560);
  tone(780, 1, 'sine', 0.15, 2340);
}

const formatTime = (seconds) =>
  `${Math.floor(seconds / 60)} min ${String(Math.floor(seconds % 60)).padStart(2, '0')} s`;

/** Victoire : ne reste debout que le seuil de la porte, avec Mynthos au bord du gouffre. */
function stageVictory() {
  const { x, z, yaw } = level.map.gate;
  collapseUniforms.uGate.value.set(x, z);
  collapseUniforms.uRadius.value = 23;
  markGoneTiles();
  const inFront = (distance) => ({
    x: x + Math.sin(yaw) * distance,
    z: z + Math.cos(yaw) * distance,
  });
  Object.assign(player, inFront(7.4), { yaw });
  Object.assign(mynthos, inFront(16), { yaw: yaw + Math.PI });
  game.flash = 1;
  braam();
  if (!bestTime || game.fleeTime < bestTime) {
    bestTime = game.fleeTime;
    saveNumber(STORAGE_KEYS.bestTime, bestTime);
  }
  byId('end-title').textContent = "Tu t'es échappé";
  byId('end-text').textContent =
    'Le Paradise est à toi. Mynthos a sombré avec son complexe. Mais là-haut, le complexe inversé tourne encore… Es-tu vraiment réveillé ?';
}

function stageDefeat() {
  const missing = 3 - game.sealsLit;
  roar('wake');
  boom();
  byId('end-title').textContent = 'Plus de vies !';
  byId('end-text').textContent = `Mynthos reprend son Paradise. ${
    missing > 0
      ? `Il restait ${missing} sceau${missing > 1 ? 'x' : ''} à éveiller. Fais-le charger dans une colonne : il s'assomme, et tu gagnes du temps.`
      : 'La grande porte était ouverte. Tu y étais presque.'
  }`;
}

export function finishGame(won) {
  showScore(won);
  if (game.ulti) endUlti();
  if (player.flight || player.crepe) resetThiefPose();
  clearMeteors();
  stopMusic();
  Object.assign(player, {
    voidFall: null,
    flight: null,
    crepe: null,
    maxxTime: 0,
    speed: 0,
    rollTime: 0,
  });
  animateAuraOutfit();
  game.farming = false;
  game.phase = won ? 'win' : 'lose';
  game.phaseTime = 0;
  mynthos.stateTime = 0;
  mynthos.yell = 1;
  chargeLane.visible = false;
  byId('hud').hidden = true;
  byId('mynthos-line').textContent = '';
  document.exitPointerLock?.();

  if (won) stageVictory();
  else stageDefeat();

  const stats = [`Fuite : ${formatTime(game.fleeTime)}.`];
  if (bestTime) stats.push(`Meilleur temps : ${formatTime(bestTime)}.`);
  if (bestScore !== null) stats.push(`Meilleur score : ${formatScore(bestScore)}.`);
  byId('end-stats').textContent = stats.join(' ');
  // on laisse d'abord voir la chute de Mynthos, ou sa joie
  setTimeout(showEndScreen, won ? 5600 : 1500);
}

function showEndScreen() {
  if (game.phase !== 'win' && game.phase !== 'lose') return;
  byId('end-screen').hidden = false;
  byId('end-screen').scrollTop = 0;
  byId('again-button').focus({ preventScroll: true });
  animateFinalScore();
}

export function setPaused(paused) {
  if (paused && !['sneak', 'wake', 'flee'].includes(game.phase)) {
    return;
  }
  game.paused = paused;
  byId('pause-screen').hidden = !paused;
  for (const key in keys) {
    keys[key] = false;
  }
  if (paused) {
    document.exitPointerLock?.();
    audioContext?.suspend();
  } else {
    audioContext?.resume();
    lockPointer();
    document.activeElement?.blur();
  }
}
