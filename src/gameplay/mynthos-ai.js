/**
 * Le comportement de Mynthos : une fonction par état (poursuite, coup de poing, charge…).
 *
 * Pour ajouter une attaque : créer sa fonction dans STATES, la déclencher depuis `chase`,
 * puis lui donner une pose dans characters/mynthos-poses.js.
 */
import { boom, mynthosSpatial, noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { angleDelta, clamp, damp, lerp } from '../core/math.js';
import { game, mynthos, player } from '../core/state.js';
import { chargeLane, startGroundRing } from '../effects/mynthos-attacks.js';
import { collide, hasLineOfSight } from '../world/collisions.js';
import { columns, placeColumn } from '../world/decor.js';
import { setDoor } from '../world/doors.js';
import {
  GRID,
  GRID_STEP,
  cellToWorld,
  chaseField,
  fillDistances,
  nearestFreeCell,
  nextCell,
  nextWaypoint,
  refreshNavigation,
} from '../world/navigation.js';
import { debris, puff } from '../world/particles.js';
import { fireBeam, shootOrb, startBeam } from './attacks.js';
import { gainAura } from './aura.js';
import { say } from './messages.js';
import { hurtPlayer, isDodging, perfectDodge } from './player.js';

/** Renvoyé par un état pour arrêter la mise à jour : la partie est finie ou il s'est déjà déplacé. */
const STOP = Symbol('stop');

function enterState(state) {
  mynthos.state = state;
  mynthos.stateTime = 0;
}

function shakeAtLeast(amount) {
  game.shake = Math.max(game.shake, amount);
}

/** Empêche une attaque de repartir avant `seconds`. */
function delayAttack(cooldown, seconds) {
  mynthos[cooldown] = Math.max(mynthos[cooldown], seconds);
}

/** Vitesses et durées selon la forme : normale ou enragée. */
function currentStats() {
  if (!mynthos.enraged) return CONFIG.mynthos;
  return {
    ...CONFIG.mynthos,
    ...CONFIG.rage,
    speed: CONFIG.rage.speedPerForm[mynthos.form - 1],
    speedPerSeal: 0.08,
    stun: 1.4,
    chargeTime: 1.2,
  };
}

/** Montre au sol la trajectoire de la prochaine attaque. */
function showLane(progress, isLocked, width = 1, length = 1) {
  chargeLane.visible = true;
  chargeLane.position.set(mynthos.x, 0, mynthos.z);
  chargeLane.rotation.y = mynthos.yaw;
  chargeLane.scale.set(width, 1, length);
  chargeLane.material.uniforms.uLocked.value = isLocked ? 1 : 0;
  chargeLane.material.uniforms.uOpacity.value =
    clamp(progress, 0, 1) * (0.7 + 0.3 * Math.sin(mynthos.stateTime * 40));
}

/* ---------- Les états ---------- */

/**
 * Chaque état reçoit la situation et renvoie la vitesse de Mynthos vers l'avant (0 par défaut).
 * situation : { dt, stats, distance, angle, turn }, où `angle` est la direction du joueur
 * et `turn(angle, vitesse)` le fait pivoter et renvoie l'écart qui restait.
 */
const STATES = {
  chase(situation) {
    const { dt, stats, distance, turn } = situation;
    if ((mynthos.pathTimer -= dt) < 0) {
      mynthos.pathTimer = 0.25;
      fillDistances(player.x, player.z);
    }
    updateCatchUpSpeed(distance, dt);

    const seesPlayer = hasLineOfSight(mynthos, player, 1.2);
    const target = chaseTarget(distance, seesPlayer);
    const offAxis = turn(
      Math.atan2(target.x - mynthos.x, target.z - mynthos.z),
      seesPlayer ? 4 : 5.5,
    );
    if ((mynthos.cryTimer -= dt) < 0) say(mynthos.enraged ? 'ssj' : 'run');
    chooseAttack(distance, offAxis, seesPlayer);

    const speed = stats.speed + game.sealsLit * stats.speedPerSeal + mynthos.catchUpSpeed;
    return speed * clamp(1.15 - offAxis * 0.6, 0.3, 1);
  },

  /** Coup de poing. */
  swipe({ distance, angle, turn }) {
    turn(angle, 2);
    const isWindingUp = mynthos.stateTime < mynthos.punchDelay;
    if (mynthos.stateTime > mynthos.punchDelay && !mynthos.attackLanded) {
      mynthos.attackLanded = true;
      landPunch(distance, angle);
      if (game.phase !== 'flee') return STOP;
    }
    if (mynthos.stateTime > mynthos.punchDelay + 0.63 && mynthos.state === 'swipe') {
      mynthos.state = 'chase';
    }
    return isWindingUp ? 2.6 : 0;
  },

  /** Il gratte le sol avant de charger. */
  windup({ dt, stats, angle, turn }) {
    turn(angle, mynthos.stateTime < stats.windup - 0.2 ? 5 : 0.6);
    showLane(mynthos.stateTime / stats.windup, false);
    if (Math.random() < dt * 20) {
      puff(mynthos.x - Math.sin(mynthos.yaw), 0.3, mynthos.z - Math.cos(mynthos.yaw), 1.2);
    }
    if (mynthos.stateTime > stats.windup) {
      enterState('charge');
      mynthos.attackLanded = false;
      mynthos.chargeDodged = false;
      chargeLane.visible = false;
    }
  },

  charge({ stats, distance, angle, turn }) {
    turn(angle, 0.45);
    let speed = stats.chargeSpeed;
    if (!mynthos.attackLanded && distance < 2.2) {
      if (isDodging()) {
        if (!mynthos.chargeDodged) {
          mynthos.chargeDodged = true;
          perfectDodge();
        }
      } else if (hurtPlayer(Math.sin(mynthos.yaw), Math.cos(mynthos.yaw))) {
        mynthos.chargeCooldown = stats.cooldown;
        if (game.phase !== 'flee') return STOP;
        speed = 0;
      }
    }
    if (mynthos.state === 'charge' && mynthos.stateTime > stats.chargeTime) {
      enterState('skid');
      mynthos.chargeCooldown = stats.cooldown;
      say('miss');
    }
    return speed;
  },

  /** Il freine après une charge manquée. */
  skid() {
    const speed = 9 * Math.max(0, 1 - mynthos.stateTime * 1.7);
    if (mynthos.stateTime > 1.15) mynthos.state = 'chase';
    return speed;
  },

  /** Sonné contre un mur. */
  stun({ stats }) {
    if (mynthos.stateTime > stats.stun) mynthos.state = 'chase';
  },

  /** Il savoure après avoir touché le joueur. */
  gloat() {
    if (mynthos.stateTime > 2) mynthos.state = 'chase';
  },

  /** Pendant le grand final, il bondit devant le gouffre. */
  leap({ dt }) {
    const { leapFrom, leapTo } = mynthos;
    const progress = clamp(mynthos.stateTime / 0.85, 0, 1);
    mynthos.x = lerp(leapFrom.x, leapTo.x, progress);
    mynthos.z = lerp(leapFrom.z, leapTo.z, progress);
    const heading = Math.atan2(leapTo.x - leapFrom.x, leapTo.z - leapFrom.z);
    mynthos.yaw += angleDelta(mynthos.yaw, heading) * (1 - Math.exp(-9 * dt));
    mynthos.speed = 0;
    if (progress >= 1) {
      mynthos.state = 'chase';
      delayAttack('chargeCooldown', 1);
      boom(1, mynthosSpatial().pan);
      shakeAtLeast(0.5);
      debris(mynthos.x, mynthos.z, 4, 0.6);
      for (let i = 0; i < 4; i++) {
        puff(mynthos.x + Math.random() - 0.5, 0.2, mynthos.z + Math.random() - 0.5, 2, 2);
      }
    }
    return STOP;
  },

  /** Bond en arrière, pour prendre du champ avant le rayon. */
  hop({ dt, angle, turn }) {
    turn(angle, 7);
    const backSpeed = 16 * (1 - mynthos.stateTime / 0.65);
    mynthos.x -= Math.sin(angle) * backSpeed * dt;
    mynthos.z -= Math.cos(angle) * backSpeed * dt;
    if (mynthos.stateTime > 0.62) {
      boom(0.8, mynthosSpatial().pan);
      mynthos.state = 'chase';
      mynthos.beamCooldown = -1;
      startBeam(99);
    }
  },

  /** Volée de kikohas. */
  blast({ angle, turn }) {
    const { count, cooldown } = CONFIG.blast;
    turn(angle, 3);
    if (mynthos.attackStep < count && mynthos.stateTime > 0.5 + mynthos.attackStep * 0.32) {
      shootOrb(mynthos.attackStep++);
    }
    if (mynthos.stateTime > 0.75 + count * 0.32) {
      mynthos.state = 'chase';
      mynthos.blastCooldown = cooldown;
      delayAttack('chargeCooldown', 1.2);
    }
  },

  /** Le rayon : il se charge, la visée se verrouille, puis il part. */
  beam(situation) {
    const { chargeTime, fireTime, cooldown } = CONFIG.beam;
    if (mynthos.stateTime < chargeTime) {
      chargeBeam(situation);
      return 0;
    }
    if (mynthos.attackStep < 2) releaseBeam();
    mynthos.yell = 1;
    situation.turn(situation.angle, CONFIG.beam.turnSpeed);
    if (mynthos.stateTime < chargeTime + fireTime) fireBeam(situation.dt);
    if (game.phase !== 'flee' || game.slide) return STOP;
    if (mynthos.stateTime > chargeTime + fireTime + 0.45) {
      mynthos.state = 'chase';
      mynthos.beamCooldown = cooldown;
      delayAttack('chargeCooldown', 2);
      delayAttack('blastCooldown', 2.5);
    }
  },

  /** Il appelle la pluie de météorites. */
  meteor({ angle, turn }) {
    turn(angle, 1.5);
    shakeAtLeast(0.15);
    if (mynthos.stateTime > 0.9 && !mynthos.attackStep) {
      mynthos.attackStep = 1;
      game.meteorsLeft = CONFIG.meteor.count;
      game.meteorTimer = 0;
      startGroundRing();
      boom(1.2, 0);
    }
    if (mynthos.stateTime > 1.7) {
      mynthos.state = 'chase';
      mynthos.meteorCooldown = CONFIG.meteor.cooldown;
      delayAttack('beamCooldown', 4.5);
      delayAttack('blastCooldown', 3);
      delayAttack('chargeCooldown', 2.5);
    }
  },

  /** Transformation. */
  power({ angle, turn }) {
    turn(angle, 2);
    shakeAtLeast(0.35);
    if (mynthos.stateTime <= 2) return;
    mynthos.state = 'chase';
    mynthos.chargeCooldown = 0.4;
    // chaque nouvelle forme montre aussitôt son attaque
    if (mynthos.form > 3) {
      mynthos.meteorCooldown = -1;
      mynthos.beamCooldown = 5;
      mynthos.blastCooldown = 3;
      mynthos.chargeCooldown = 2;
    } else if (mynthos.form > 2) {
      mynthos.beamCooldown = -1;
      mynthos.chargeCooldown = 2;
    }
    startGroundRing();
    boom(1.2);
  },
};

/* ---------- Poursuite ---------- */

/** Plus il est loin, plus il accélère. */
function updateCatchUpSpeed(distance, dt) {
  const cells = chaseField[nearestFreeCell(mynthos.x, mynthos.z)];
  const pathLength = Math.max(distance, cells > 0 ? cells * GRID_STEP * 0.9 : 0);
  const { from, to, maxSpeed } = CONFIG.mynthos.catchUp;
  const target = maxSpeed * clamp((pathLength - from) / (to - from), 0, 1);
  mynthos.catchUpSpeed = damp(mynthos.catchUpSpeed, target, 3, dt);
}

/** Le joueur s'il est à portée directe, sinon la prochaine étape du chemin. */
function chaseTarget(distance, seesPlayer) {
  if (mynthos.squeezeTime > 0) return nextCell(mynthos.x, mynthos.z, chaseField) || player;
  if (seesPlayer && (distance < 4 || hasLineOfSight(mynthos, player, 1.2, true))) return player;
  return nextWaypoint(mynthos) || player;
}

/** Par ordre de priorité : météorites, rayon, coup de poing, kikohas, charge. */
function chooseAttack(distance, offAxis, seesPlayer) {
  if (mynthos.form > 3 && mynthos.meteorCooldown < 0 && distance < 55 && distance > 3.4) {
    enterState('meteor');
    mynthos.attackStep = 0;
    game.meteorDodged = false;
    say('meteor', 1.2);
    tone(70, 1.5, 'sawtooth', 0.3, 280);
    noise(1.6, 200, 0.6, { endFrequency: 1400 });
  } else if (mynthos.form > 2 && seesPlayer && mynthos.beamCooldown < 0 && distance < 60) {
    startBeam(distance);
  } else if (distance < 3.3 && (offAxis < 0.9 || distance < 2)) {
    startPunch();
  } else if (
    mynthos.form > 1 &&
    seesPlayer &&
    distance > 6.5 &&
    distance < 34 &&
    mynthos.blastCooldown < 0 &&
    offAxis < 0.5
  ) {
    enterState('blast');
    mynthos.attackStep = 0;
    game.volleyDodged = false;
    say('blast', 0.8);
  } else if (
    seesPlayer &&
    distance > 6 &&
    distance < 20 &&
    mynthos.chargeCooldown < 0 &&
    offAxis < 0.35
  ) {
    enterState('windup');
    say('charge');
  }
}

/* ---------- Coup de poing ---------- */

function startPunch() {
  const { punchDelay, punchDelayPerForm, glintLead } = CONFIG.mynthos;
  enterState('swipe');
  mynthos.attackLanded = false;
  mynthos.punchDelay =
    punchDelay[0] +
    Math.random() * (punchDelay[1] - punchDelay[0]) -
    punchDelayPerForm * mynthos.form;
  // le « ting » accompagne l'éclat sur le poing, juste avant l'impact
  const { pan } = mynthosSpatial();
  const glintAt = mynthos.punchDelay - glintLead;
  tone(2350, 0.2, 'sine', 0.15, 2380, { pan, at: glintAt });
  tone(3520, 0.28, 'sine', 0.08, 3530, { pan, at: glintAt + 0.015 });
}

function landPunch(distance, angle) {
  boom(0.7, mynthosSpatial().pan);
  noise(0.25, 500, 0.5, { endFrequency: 200 });
  shakeAtLeast(0.4);
  debris(mynthos.x + Math.sin(mynthos.yaw) * 2.4, mynthos.z + Math.cos(mynthos.yaw) * 2.4, 3, 0.4);
  const inFront = Math.abs(angleDelta(mynthos.yaw, angle)) < 1.2;
  if (distance < 3.7 && (distance < 2 || inFront)) {
    if (!hurtPlayer(Math.sin(angle), Math.cos(angle)) && player.rollTime > 0) perfectDodge();
  } else if (distance < 6 && Math.random() < 0.6) {
    say('miss');
  }
}

/* ---------- Rayon ---------- */

function chargeBeam({ angle, turn }) {
  const { chargeTime } = CONFIG.beam;
  const lockTime = chargeTime - 0.6;
  turn(angle, mynthos.stateTime < lockTime ? 2.4 : 0);
  if (mynthos.stateTime >= lockTime && !mynthos.aimLocked) {
    mynthos.aimLocked = true;
    tone(1500, 0.14, 'square', 0.3);
    tone(1500, 0.14, 'square', 0.3, 1500, { at: 0.16 });
  }
  showLane(mynthos.stateTime / chargeTime, mynthos.aimLocked, 1.05, 2.2);
  shakeAtLeast(0.12);
  if (mynthos.attackStep < 1 && mynthos.stateTime > 0.6) {
    mynthos.attackStep = 1;
    say('beam2', 0.9);
  }
}

function releaseBeam() {
  const { fireTime } = CONFIG.beam;
  mynthos.attackStep = 2;
  chargeLane.visible = false;
  say('beam3', 1.3);
  startGroundRing();
  boom(1.3, 0);
  const { pan } = mynthosSpatial();
  for (const frequency of [82, 123, 164, 247]) {
    tone(frequency, fireTime, 'sawtooth', 0.2, frequency * 0.8, { pan });
  }
  noise(fireTime, 1500, 0.9, { endFrequency: 500, pan });
}

/* ---------- Déplacement et collisions ---------- */

/** Coincé contre un angle : il rentre les épaules et reprend le chemin case par case. */
function unstick(distance, dt) {
  mynthos.squeezeTime -= dt;
  mynthos.stuckTimer += dt;
  if (mynthos.stuckTimer <= 0.6) return;
  const moved = Math.hypot(mynthos.x - mynthos.stuckX, mynthos.z - mynthos.stuckZ);
  if (mynthos.state === 'chase' && moved < 1 && distance > 3) {
    mynthos.squeezeTime = 1.6;
    mynthos.stuckCount++;
    if (mynthos.stuckCount > 3) {
      const cell = nearestFreeCell(mynthos.x, mynthos.z);
      mynthos.x = cellToWorld(cell % GRID);
      mynthos.z = cellToWorld(Math.floor(cell / GRID));
      mynthos.stuckCount = 0;
    }
  } else {
    mynthos.stuckCount = 0;
  }
  mynthos.stuckTimer = 0;
  mynthos.stuckX = mynthos.x;
  mynthos.stuckZ = mynthos.z;
}

function knockDownColumn(column) {
  column.alive = false;
  placeColumn(columns.indexOf(column));
}

/** Grésillement continu quand il est enragé. */
function hum(dt) {
  if ((mynthos.humTimer -= dt) < 0) {
    mynthos.humTimer = 0.22;
    const { volume, pan } = mynthosSpatial();
    noise(0.32, 2300, 0.13 * volume, { pan });
  }
}

/** Enragé, il pulvérise colonnes et herses sans ralentir. */
function smashThrough({ type, circle, door }) {
  game.shake = 0.8;
  boom(1, mynthosSpatial().pan);
  if (type === 'column') knockDownColumn(circle);
  else setDoor(door, true);
  refreshNavigation();
  debris(circle.x, circle.z, 12);
}

/** Sa charge finit dans un obstacle : il est sonné. */
function crash(hit, stats) {
  const frontX = Math.sin(mynthos.yaw);
  const frontZ = Math.cos(mynthos.yaw);
  enterState('stun');
  mynthos.chargeCooldown = stats.cooldown;
  game.shake = 1.1;
  boom(1.3, mynthosSpatial().pan);
  for (let i = 0; i < 8; i++) {
    puff(mynthos.x + frontX, 1 + Math.random() * 3, mynthos.z + frontZ, 2, 2);
  }
  if (hit.type === 'column') {
    knockDownColumn(hit.circle);
    refreshNavigation();
    debris(hit.circle.x, hit.circle.z, 14);
  } else {
    debris(mynthos.x + frontX * 1.5, mynthos.z + frontZ * 1.5, 5, 0.6);
  }
  say('stun');
  if (Math.hypot(mynthos.x - player.x, mynthos.z - player.z) < 14) {
    gainAura(CONFIG.aura.baitedIntoWall, "Il s'est mangé le mur");
  }
}

export function updateMynthos(dt) {
  mynthos.stateTime += dt;
  mynthos.chargeCooldown -= dt;
  mynthos.blastCooldown -= dt;
  mynthos.beamCooldown -= dt;
  mynthos.meteorCooldown -= dt;

  const stats = currentStats();
  const wasEnraged = mynthos.enraged;
  const dx = player.x - mynthos.x;
  const dz = player.z - mynthos.z;
  const distance = Math.hypot(dx, dz);
  const turn = (angle, speed) => {
    const offAxis = angleDelta(mynthos.yaw, angle);
    mynthos.yaw += clamp(offAxis, -speed * dt, speed * dt);
    return Math.abs(offAxis);
  };

  const speed =
    STATES[mynthos.state]?.({ dt, stats, distance, angle: Math.atan2(dx, dz), turn }) ?? 0;
  if (speed === STOP) return;

  mynthos.speed = speed;
  const frontX = Math.sin(mynthos.yaw);
  const frontZ = Math.cos(mynthos.yaw);
  mynthos.x += frontX * speed * dt;
  mynthos.z += frontZ * speed * dt;
  const hit = collide(mynthos, mynthos.squeezeTime > 0 ? 0.8 : 1.25);
  unstick(distance, dt);

  if (wasEnraged) {
    hum(dt);
    if (hit?.type === 'column' || hit?.type === 'door') {
      smashThrough(hit);
      return;
    }
  }
  const headOn = hit && -(hit.normalX * frontX + hit.normalZ * frontZ) > 0.45;
  if (headOn && mynthos.state === 'charge') crash(hit, stats);
}
