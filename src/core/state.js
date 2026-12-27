// Tout l'état qui change pendant une partie. Les autres modules lisent et modifient ces objets.
// Unités : positions en mètres, durées en secondes, angles en radians.
import { STORAGE_KEYS, readNumber } from './storage.js';

/** La partie en cours. */
export const game = {
  /** menu → sneak (infiltration) → wake (réveil) → flee (fuite) → win | lose */
  phase: 'menu',
  phaseTime: 0,
  paused: false,
  /** durée de la fuite, affichée à la fin */
  fleeTime: 0,
  sealsLit: 0,
  shake: 0,
  slowMotion: 0,
  /** éclair blanc plein écran, de 1 à 0 */
  flash: 0,
  /** assombrissement du ciel, de 0 à 1 */
  darkness: 0,
  hitsTaken: 0,
  perfectDodges: 0,

  // rage de Mynthos, de 0 à 100
  rage: 0,
  rageWarned: false,

  // aura du joueur, de 0 à 100
  aura: 0,
  auraFull: false,
  auraMelting: false,
  auraGrace: 0,
  /** en train de faire le 67 */
  farming: false,
  farmPhase: 0,
  /** malaise après un ulti raté : on ne peut plus bouger */
  shameTime: 0,

  // séquences spéciales : null quand elles ne sont pas en cours
  slide: null,
  slideCooldown: 0,
  ulti: null,
  finale: null,

  // attaques à distance
  meteorsLeft: 0,
  meteorTimer: 0,
  meteorDodged: false,
  volleyDodged: false,

  // score
  score: 0,
  multiplier: 1,
  multiplierFlash: 0,
  scoreBreakdown: {},
  finalScore: 0,

  // répliques
  lastLineAt: -99,
  linesSpoken: 0,

  // pilote automatique, utilisé par les tests
  autopilot: false,
  botInput: null,
};

/** Le voleur. */
export const player = {
  x: 0,
  z: 62,
  vx: 0,
  vz: 0,
  yaw: Math.PI,
  speed: 0,
  lives: 3,
  stridePhase: 0,

  stamina: 100,
  staminaDelay: 0,
  staminaFlash: 0,
  exhausted: false,

  rollTime: 0,
  rollCooldown: 0,
  invincibleTime: 0,
  staggerTime: 0,

  juiceTime: 0,
  screenJuiceTime: 0,
  maxxTime: 0,

  // mésaventures : null quand elles ne sont pas en cours
  flight: null,
  crepe: null,
  voidFall: null,

  wasFarming: false,
  wasAshamed: false,
};

export const mynthos = {
  x: 0,
  z: -11,
  yaw: 0,
  speed: 0,
  stridePhase: 0,

  /** sleep, wake, chase, swipe, windup, charge, skid, stun, gloat, power, blast, beam, hop, meteor, leap, awe */
  state: 'sleep',
  stateTime: 0,
  lastState: null,
  /** étape atteinte dans l'attaque en cours */
  attackStep: 0,

  /** 0 : normal, 1 : SSJ, 2 : SSJ2, 3 : SSJ3, 4 : SSJ Black */
  form: 0,
  enraged: false,

  chargeCooldown: 3,
  blastCooldown: 0,
  beamCooldown: 0,
  meteorCooldown: 0,

  punchDelay: 0.5,
  attackLanded: false,
  chargeDodged: false,
  aimLocked: false,
  beamCarved: false,
  beamHit: false,
  beamDodged: false,

  // poursuite
  catchUpSpeed: 0,
  pathTimer: 0,
  squeezeTime: 0,
  stuckTimer: 0,
  stuckCount: 0,
  stuckX: 0,
  stuckZ: 0,
  leapFrom: null,
  leapTo: null,

  cryTimer: 4,
  /** ouverture de la gueule, de 1 à 0 */
  yell: 0,
  humTimer: 0,

  fall: null,
  finaleCut: false,
};

/** Le niveau tiré au sort. */
export const level = {
  doors: [],
  map: { start: { x: 0, z: 63 }, gate: { x: 0, z: -69, yaw: 0 } },
  terrainSeed: 0,
};

/** Orientation de la caméra du joueur. */
export const view = { yaw: Math.PI, pitch: 0.12, lookBack: 0, distance: 5, aspect: 1 };

/** Commandes enfoncées en ce moment. */
export const keys = {};
export const stick = { x: 0, y: 0 };

/** Temps d'affichage restant des textes à l'écran. */
export const messageTimers = { cry: 0, toast: 0 };

export const settings = {
  /** numéro dans VOICES ; VOICES.length = voix coupée */
  voice: readNumber(STORAGE_KEYS.voice, 0),
  muted: false,
};

/** Sons en cours que d'autres modules peuvent couper ou détourner. */
export const mixer = { route: null, phonkBus: null, speech: null };
