/**
 * Les poses de Mynthos, une par état. Une pose décrit la position visée ; mynthos-animation.js s'en
 * approche en douceur.
 *
 * Une pose : hauteur du bassin (hips), inclinaison du torse (torsoX, torsoZ) et de la tête
 * (headX, headY), puis deux valeurs (droite, gauche) pour les bras, coudes, jambes et genoux.
 */
import { CONFIG } from '../config.js';
import { clamp, lerp, smooth } from '../core/math.js';
import { game, mynthos } from '../core/state.js';

/** Même valeur des deux côtés. */
const both = (value) => [value, value];
/** Deux bras symétriques : balancement avant/arrière, écartement. */
const armsAt = (swing, spread) => [
  [swing, 0, spread],
  [swing, 0, -spread],
];

const NEUTRAL = {
  hips: 2.35,
  torsoX: 0.16,
  torsoZ: 0,
  headX: 0,
  headY: 0,
  arms: armsAt(0.3, 0.35),
  elbows: both(-0.6),
  legs: both(0),
  knees: both(0.1),
};

const KNEELING = { legs: both(-1.75), knees: both(2.2) };

function sleeping(now) {
  const breath = Math.sin(now * 1.3);
  return {
    ...KNEELING,
    hips: 1.02 + breath * 0.03,
    torsoX: 0.42 + breath * 0.035,
    headX: 0.38,
    arms: armsAt(-0.75, 0.35),
    elbows: both(-0.5),
  };
}

/** Il se redresse et hurle : au réveil, à chaque transformation et quand il a gagné. */
function roaring(hasWon) {
  const rise = clamp(mynthos.stateTime / 0.5, 0, 1);
  const bounce = hasWon ? Math.abs(Math.sin(mynthos.stridePhase * 2)) * 0.12 : 0;
  return {
    hips: lerp(1.1, 2.45, smooth(rise)) + bounce,
    torsoX: -0.22 * rise,
    headX: -0.45 * rise,
    arms: armsAt(-0.5 - rise * (hasWon ? 2.3 : 0.9), hasWon ? 0.25 : 1.25),
    elbows: both(hasWon ? -0.35 : -0.9),
  };
}

/** À genoux, il frappe le sol de rage. */
function beaten() {
  const lift = Math.abs(Math.sin(mynthos.stridePhase * 0.5));
  return {
    ...KNEELING,
    hips: 1.05,
    torsoX: 0.25 + (1 - lift) * 0.45,
    headX: -0.35,
    arms: armsAt(-2.7 * lift - 0.6, 0.2),
    elbows: both(-0.4),
  };
}

function running(gait) {
  const swing = Math.sin(mynthos.stridePhase);
  const lift = Math.cos(mynthos.stridePhase);
  return {
    hips: 2.25 + Math.abs(swing) * 0.22,
    torsoX: 0.32 + 0.08 * gait,
    torsoZ: swing * 0.09,
    headX: -0.25,
    arms: [
      [swing * 0.8 - 0.5, 0, 0.45],
      [-swing * 0.8 - 0.5, 0, -0.45],
    ],
    elbows: both(-1.1),
    legs: [-swing * 0.95 * gait, swing * 0.95 * gait],
    knees: [Math.max(0, -lift) * 1.4 * gait + 0.1, Math.max(0, lift) * 1.4 * gait + 0.1],
  };
}

/** Variantes de la course. */
const RUNNING_VARIANTS = {
  charge: () => ({ torsoX: 0.95, headX: -0.05, arms: armsAt(1, 0.5), elbows: both(-0.6) }),
  skid: () => ({ torsoX: -0.25, headX: -0.3, arms: armsAt(-1.6, 1) }),
  swipe() {
    const isRaised = mynthos.stateTime < mynthos.punchDelay;
    const raise = Math.min(1, mynthos.stateTime / (mynthos.punchDelay * 0.6));
    return {
      torsoX: isRaised ? -0.25 : 0.75,
      arms: isRaised ? armsAt(-2.7 * raise, 0.3) : armsAt(-0.4, 0.1),
      elbows: both(-0.5),
    };
  },
};

/** Poses simples, au sol. */
const GROUND_POSES = {
  windup: () => ({
    hips: 1.95,
    torsoX: 0.85,
    headX: 0.1,
    arms: armsAt(0.9, 0.6),
    elbows: both(-0.5),
    legs: [-0.6, Math.sin(mynthos.stateTime * 17) * 0.55],
    knees: [0.8, 0.9],
  }),
  stun: (now) => ({
    hips: 1.35,
    torsoX: 0.5 + Math.sin(now * 3) * 0.06,
    torsoZ: Math.sin(now * 3.4) * 0.12,
    headX: 0.4,
    headY: Math.sin(now * 5) * 0.4,
    arms: armsAt(-0.4, 0.3),
    elbows: both(-0.3),
    legs: both(-1.3),
    knees: both(1.9),
  }),
  gloat: (now) => ({
    torsoX: -0.2 + Math.sin(now * 16) * 0.05,
    headX: -0.35,
    arms: armsAt(0.5, 0.9),
    elbows: both(-1.7),
  }),
};

/** Poses d'attaque : elles s'ajoutent à la pose de base et passent toujours en premier. */
const ATTACK_POSES = {
  meteor(now) {
    const rise = clamp(mynthos.stateTime / 0.5, 0, 1);
    const tremble = Math.sin(now * 44) * 0.03;
    return {
      hips: 2.35 + rise * 0.35 + tremble,
      torsoX: -0.28 * rise,
      headX: -0.55 * rise,
      arms: [
        [-2.7 * rise + tremble, 0, 0.5],
        [-2.7 * rise - tremble, 0, -0.5],
      ],
      elbows: both(-0.3),
      legs: [-0.15, 0.1],
      knees: [0.25, 0.2],
    };
  },
  leap: () => ({
    hips: 2.2 + Math.sin(clamp(mynthos.stateTime / 0.85, 0, 1) * Math.PI) * 3.4,
    torsoX: 0.35,
    headX: -0.35,
    arms: armsAt(-2.2, 0.4),
    elbows: both(-0.5),
    legs: [-0.9, 0.5],
    knees: [1.2, 1],
  }),
  hop: () => ({
    hips: 2.2 + Math.sin(clamp(mynthos.stateTime / 0.62, 0, 1) * Math.PI) * 1.5,
    torsoX: -0.15,
    headX: 0,
    arms: armsAt(-0.6, 1),
    elbows: both(-0.6),
    legs: [-0.7, -0.5],
    knees: [1.1, 1],
  }),
  /** Figé par l'aura du voleur pendant l'ulti. */
  awe(now) {
    const tremble = Math.sin(now * 38) * 0.02;
    return {
      hips: 2.2,
      torsoX: -0.12,
      headX: 0.12,
      headY: tremble * 2,
      arms: [
        [-0.95 + tremble, 0, 0.25],
        [-0.95 - tremble, 0, -0.25],
      ],
      elbows: both(-1.5),
      legs: [-0.2, 0.15],
      knees: [0.3, 0.25],
    };
  },
  /** Il lance un kikoha avec chaque bras, à tour de rôle. */
  blast() {
    const shot = Math.floor((mynthos.stateTime - 0.42) / 0.32);
    const isThrowing = (arm) => mynthos.stateTime > 0.42 && shot % 2 === arm;
    return {
      hips: 2.2,
      torsoX: 0.2,
      headX: -0.2,
      arms: [
        isThrowing(0) ? [-1.75, 0, 0.05] : [0.35, 0, 0.6],
        isThrowing(1) ? [-1.75, 0, -0.05] : [0.35, 0, -0.6],
      ],
      elbows: [isThrowing(0) ? -0.1 : -1.3, isThrowing(1) ? -0.1 : -1.3],
      legs: [-0.45, 0.35],
      knees: [0.4, 0.3],
    };
  },
  beam(now) {
    const isFiring = mynthos.stateTime > CONFIG.beam.chargeTime;
    const tremble = Math.sin(now * 50) * 0.03;
    return {
      hips: 1.95 + tremble,
      torsoX: isFiring ? -0.02 : 0.32,
      headX: isFiring ? 0 : -0.3,
      arms: isFiring ? armsAt(-1.6, -0.3 + tremble) : armsAt(-0.35, -0.2 + tremble),
      elbows: both(isFiring ? -0.08 : -1.35),
      legs: [-0.75, 0.55],
      knees: [0.8, 0.35],
    };
  },
  power(now, base) {
    const tremble = Math.sin(now * 47) * 0.05;
    return {
      hips: base.hips + tremble,
      torsoZ: tremble * 1.5,
      arms: [
        [0.35, 0, 0.95 + tremble],
        [0.35, 0, -0.95 + tremble],
      ],
      elbows: both(-1.5),
      legs: both(-0.25),
      knees: both(0.5),
    };
  },
};

export const isAsleep = () => game.phase === 'menu' || mynthos.state === 'sleep';

function basePose(now, gait) {
  const { state } = mynthos;
  if (isAsleep()) return sleeping(now);
  if (state === 'wake' || state === 'power' || game.phase === 'lose') {
    return roaring(game.phase === 'lose');
  }
  if (GROUND_POSES[state]) return GROUND_POSES[state](now);
  if (game.phase === 'win') return beaten();
  return { ...running(gait), ...RUNNING_VARIANTS[state]?.() };
}

/**
 * La pose à viser en ce moment.
 * @param {number} now temps en secondes
 * @param {number} gait ampleur de la course, de 0 (arrêt) à 1,3 (pleine vitesse)
 */
export function currentPose(now, gait) {
  const base = { ...NEUTRAL, ...basePose(now, gait) };
  return { ...base, ...ATTACK_POSES[mynthos.state]?.(now, base) };
}
