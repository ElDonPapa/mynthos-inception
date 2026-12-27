/**
 * Tous les réglages d'équilibrage du jeu. C'est le premier fichier à ouvrir pour ajuster la difficulté.
 * Unités : mètres, secondes, mètres par seconde. Endurance, aura et rage vont de 0 à 100.
 */
export const CONFIG = {
  // --- Déplacements du voleur ---
  walk: 5.2,
  sprint: 9.3,
  maxLives: 5,

  rollSpeed: 13.5,
  rollTime: 0.46,
  /** partie de la roulade pendant laquelle rien ne te touche */
  rollInvincible: 0.4,
  rollCost: 20,

  staminaDrain: 14,
  staminaRegen: 24,
  /** endurance rendue par une esquive parfaite */
  perfectDodgeStamina: 40,
  /** attente minimale entre deux cinématiques de glissade */
  slideCooldown: 120,

  /** Jus mystique de la MynthosTV : endurance rendue, bonus de régénération et de vitesse, durée. */
  juice: { stamina: 35, regen: 1.4, speed: 1.13, time: 7 },

  // --- Mynthos dans sa forme de base ---
  mynthos: {
    speed: 7.2,
    /** vitesse gagnée à chaque sceau éveillé */
    speedPerSeal: 0.45,
    chargeSpeed: 21,
    windup: 0.8,
    chargeTime: 1.3,
    /** durée où il reste sonné après avoir percuté un mur */
    stun: 2.6,
    cooldown: 3.6,

    /** délai du coup de poing, tiré au hasard entre ces deux valeurs */
    punchDelay: [0.44, 0.62],
    /** délai retiré à chaque forme de rage */
    punchDelayPerForm: 0.03,
    /** l'éclat sur le poing apparaît ce temps-là avant l'impact */
    glintLead: 0.24,

    /** Rattrapage : au-delà de `from` mètres de chemin il accélère, jusqu'à +maxSpeed à `to` mètres. */
    catchUp: { from: 10, to: 30, maxSpeed: 6.5 },
  },

  /** Rage : elle monte avec le temps et ne redescend jamais. Une valeur par forme : SSJ, SSJ2, SSJ3, SSJ Black. */
  rage: {
    secondsPerForm: [60, 30, 30, 35],
    /** la rage monte ce nombre de fois plus vite si tu restes planté */
    idleFactor: 2.2,
    speedPerForm: [8.2, 8.45, 7.7, 7.9],
    chargeSpeed: 24,
    windup: 0.55,
    cooldown: 2.4,
  },

  // --- Attaques à distance ---
  /** Kikohas, à partir du SSJ2. */
  blast: { cooldown: 5.5, count: 3, speed: 17, staminaLoss: 28 },
  /** Rayon, à partir du SSJ3. `pierceDepth` : épaisseur de roche qu'il peut percer. */
  beam: { cooldown: 8.5, chargeTime: 1.7, fireTime: 1.7, turnSpeed: 0.2, pierceDepth: 16 },
  /** Météorites, en SSJ Black. `warning` : temps pour sortir du cercle. */
  meteor: { cooldown: 13, count: 8, interval: 0.42, warning: 1.4, radius: 2.5 },

  // --- Sceaux ---
  seal: {
    /** temps pour éveiller un sceau sans appuyer sur rien */
    idleSeconds: 7.5,
    /** progression gagnée à chaque appui sur E (1 = sceau éveillé) */
    perPress: 0.062,
    lossPerSecond: 0.12,
  },

  // --- Aura et ulti ---
  aura: {
    // gains et pertes selon l'action
    slide: 45,
    perfectDodge: 20,
    baitedIntoWall: 15,
    juice: 6,
    hitLoss: -30,

    // fonte de la jauge
    graceTime: 3,
    decayPerSecond: 3.2,
    /** plus près que ça, l'aura ne baisse pas */
    safeDistance: 12,
    /** plus loin que ça, elle fond `farDecayFactor` fois plus vite */
    farDistance: 25,
    farDecayFactor: 3,

    // le 67 : aura par seconde, de farmMin (loin de lui) à farmMax (tout près)
    farmMin: 2,
    farmMax: 27,
    farmNear: 3.5,
    farmFar: 24,

    ultiRange: 7,
    ultiStun: 5.5,
  },
  /** hauteur de lévitation pendant l'ulti */
  ultiLift: 0.8,
  /** Bonus après un ulti réussi. */
  auraMaxxing: { time: 10, speed: 1.2 },
  /** Vol plané quand Mynthos interrompt l'ulti, puis durées collé au mur, glissade et regonflage. */
  crepe: { speed: 27, upSpeed: 6.5, stickTime: 0.95, slideTime: 1.05, popTime: 0.45 },

  // --- Score ---
  score: {
    perAura: 100,
    perFarmSecond: 45,
    /** le multiplicateur gagne ce pas à chaque action et repart à 1 si tu es touché */
    multiplierStep: 0.25,
    multiplierMax: 5,
    ulti: 3000,
    seal: 1000,
    escape: 6000,
    perLife: 800,
    /** points par seconde gagnée sur `parTime` */
    perSecondUnderPar: 40,
    parTime: 180,
    humiliation: -10000,
  },

  // --- Grand final ---
  /** Effondrement : avance offerte, allure à tenir, secondes de marge devant la porte. */
  finale: { headStart: 6, pace: 6.8, spareTime: 5 },

  // --- Voix de Mynthos ---
  talk: {
    volume: 0.62,
    /** silence minimal entre deux répliques ordinaires */
    minGap: 9,
    /** attente entre deux phrases pendant la poursuite */
    chaseDelay: [14, 26],
  },
};
