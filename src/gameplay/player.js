/** Le voleur : déplacements, endurance, roulade, coups reçus. */
import { stopMusic } from '../audio/music.js';
import { boom, noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { angleDelta, clamp, lerp } from '../core/math.js';
import { game, keys, mynthos, player, stick, view } from '../core/state.js';
import { collide } from '../world/collisions.js';
import { addDrop } from '../world/jars.js';
import { puff } from '../world/particles.js';
import { gainAura } from './aura.js';
import { updateCrepe, updateFlight } from './crepe.js';
import { updateVoidFall } from './finale.js';
import { finishGame } from './game-flow.js';
import { say, showLives, toast } from './messages.js';
import { resetMultiplier } from './score.js';
import { startSlide } from './slide.js';
import { failUlti } from './ulti.js';

/** Vrai pendant la partie de la roulade où rien ne touche le joueur. */
export const isDodging = () => player.rollTime > CONFIG.rollTime - CONFIG.rollInvincible;

export function roll() {
  if (
    game.slide ||
    game.ulti ||
    game.farming ||
    game.shameTime > 0 ||
    !['sneak', 'flee'].includes(game.phase) ||
    game.paused ||
    player.rollTime > 0 ||
    player.staggerTime > 0 ||
    player.rollCooldown > 0 ||
    player.stamina < 8
  ) {
    return;
  }
  const direction = readDirection();
  if (direction.strength > 0.1) {
    player.yaw = Math.atan2(direction.x, direction.z);
  }
  player.rollTime = CONFIG.rollTime;
  player.stamina = Math.max(0, player.stamina - CONFIG.rollCost);
  player.staminaDelay = 0.6;
  player.rollCooldown = CONFIG.rollTime + 0.14;
  noise(0.3, 900, 0.3, { endFrequency: 300 });
  puff(player.x, 0.2, player.z, 0.8);
}

/**
 * Le joueur est touché. Renvoie faux s'il a esquivé ou s'il est encore protégé.
 * @param {boolean} [ranged] attaque à distance : elle n'enlève jamais la dernière vie
 */
export function hurtPlayer(pushX, pushZ, ranged) {
  if (player.invincibleTime > 0 || isDodging()) {
    return false;
  }
  const spared = ranged && player.lives <= 1;
  if (spared) {
    toast('Tu tiens debout, de justesse !', 2);
    player.stamina = Math.min(player.stamina, 15);
  } else {
    player.lives--;
  }
  game.hitsTaken++;
  resetMultiplier();
  showLives();
  if (game.ulti) {
    failUlti(true);
  } else {
    gainAura(CONFIG.aura.hitLoss, 'Touché');
  }
  player.invincibleTime = 2.6;
  player.staggerTime = 0.65;
  player.vx = pushX * 15;
  player.vz = pushZ * 15;
  game.shake = 1;
  boom();
  game.slowMotion = 0.25;
  if (player.lives <= 0) {
    finishGame(false);
    return true;
  }
  if (ranged) {
    player.invincibleTime = 3.2;
    return true;
  }
  if (game.shameTime > 0) {
    say('shame');
  } else {
    say('hit');
  }
  mynthos.state = 'gloat';
  mynthos.stateTime = 0;
  return true;
}

/** Récompense une esquive au dernier moment, parfois avec la cinématique de glissade. */
export const perfectDodge = () => {
  if (
    game.slideCooldown <= 0 &&
    Math.hypot(mynthos.x - player.x, mynthos.z - player.z) < 2.7 &&
    startSlide()
  ) {
    return;
  }
  gainAura(CONFIG.aura.perfectDodge, 'Esquive parfaite');
  game.perfectDodges++;
  game.slowMotion = 0.45;
  player.stamina = Math.min(100, player.stamina + CONFIG.perfectDodgeStamina);
  player.exhausted = false;
  player.staminaFlash = 0.9;
  toast('Esquive parfaite', 1.1);
  tone(1200, 0.4, 'sine', 0.16, 1800);
};

/** Direction voulue par le joueur, par rapport à la caméra. */
function readDirection() {
  let forward = (keys.up ? 1 : 0) - (keys.down ? 1 : 0) + stick.y;
  let right = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x;
  let strength = Math.hypot(forward, right);
  if (strength > 1) {
    forward /= strength;
    right /= strength;
    strength = 1;
  }
  if (game.autopilot && game.botInput) {
    return game.botInput();
  }
  return {
    x: Math.sin(view.yaw) * forward - Math.cos(view.yaw) * right,
    z: Math.cos(view.yaw) * forward + Math.sin(view.yaw) * right,
    strength,
  };
}

export function updatePlayer(dt) {
  if (player.voidFall) {
    updateVoidFall(dt);
    return;
  }
  if (player.maxxTime > 0) {
    player.maxxTime = Math.max(0, player.maxxTime - dt);
    if (!player.maxxTime) {
      stopMusic();
      toast("Fin de l'aura-maxxing", 1.4);
      tone(700, 0.5, 'sine', 0.2, 220);
      for (let i = 0; i < 8; i++) {
        puff(
          player.x + (Math.random() - 0.5),
          0.3 + Math.random() * 1.5,
          player.z + (Math.random() - 0.5),
          1,
          1.4,
          '#9cccff',
        );
      }
    }
  }
  if (player.flight) {
    updateFlight(dt);
    return;
  }
  if (player.crepe) {
    updateCrepe(dt);
    return;
  }
  game.farming =
    game.phase === 'flee' &&
    !!keys.farm &&
    player.staggerTime <= 0 &&
    player.rollTime <= 0 &&
    !(game.shameTime > 0);
  player.juiceTime = Math.max(0, player.juiceTime - dt);
  if (player.juiceTime > 0 && Math.random() < dt * (player.speed > 2 ? 26 : 9)) {
    addDrop(
      player.x + (Math.random() - 0.5) * 0.4,
      0.5 + Math.random() * 1.1,
      player.z + (Math.random() - 0.5) * 0.4,
      player.vx * 0.25,
      0.6,
      player.vz * 0.25,
      0.025 + Math.random() * 0.045,
    );
  }
  player.invincibleTime -= dt;
  player.rollCooldown -= dt;
  player.staminaDelay -= dt;
  const direction =
    game.farming || game.shameTime > 0 ? { x: 0, z: 0, strength: 0 } : readDirection();
  if (player.staggerTime > 0) {
    player.staggerTime -= dt;
    player.vx *= Math.exp(-4 * dt);
    player.vz *= Math.exp(-4 * dt);
  } else if (player.rollTime > 0) {
    player.rollTime -= dt;
    const speed =
      CONFIG.rollSpeed * (0.55 + 0.45 * clamp((player.rollTime / CONFIG.rollTime) * 1.6, 0, 1));
    player.vx = Math.sin(player.yaw) * speed;
    player.vz = Math.cos(player.yaw) * speed;
  } else {
    const sprint =
      (keys.sprint || direction.sprint || Math.hypot(stick.x, stick.y) > 0.93) &&
      direction.strength > 0.2 &&
      !player.exhausted &&
      player.stamina > 0;
    if (sprint) {
      player.stamina -= CONFIG.staminaDrain * dt;
      player.staminaDelay = 0.55;
      if (player.stamina <= 0) {
        player.stamina = 0;
        player.exhausted = true;
      }
    }
    const targetSpeed =
      (sprint ? CONFIG.sprint : CONFIG.walk) *
      direction.strength *
      (player.juiceTime > 0 ? CONFIG.juice.speed : 1) *
      (player.maxxTime > 0 ? CONFIG.auraMaxxing.speed : 1);
    const blend = 1 - Math.exp(-11 * dt);
    player.vx = lerp(
      player.vx,
      direction.x * (direction.strength ? targetSpeed / direction.strength : 0),
      blend,
    );
    player.vz = lerp(
      player.vz,
      direction.z * (direction.strength ? targetSpeed / direction.strength : 0),
      blend,
    );
    if (direction.strength > 0.1) {
      player.yaw +=
        angleDelta(player.yaw, Math.atan2(direction.x, direction.z)) * (1 - Math.exp(-13 * dt));
    }
  }
  if (player.staminaDelay <= 0) {
    player.stamina = Math.min(
      100,
      player.stamina + CONFIG.staminaRegen * (player.juiceTime > 0 ? CONFIG.juice.regen : 1) * dt,
    );
  }
  if (player.stamina > 28) {
    player.exhausted = false;
  }
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  collide(player, 0.42);
  player.speed = Math.hypot(player.vx, player.vz);
  const previousPhase = player.stridePhase;
  player.stridePhase += player.speed * dt * 1.25;
  if (
    player.rollTime <= 0 &&
    Math.floor(player.stridePhase / Math.PI) !== Math.floor(previousPhase / Math.PI) &&
    player.speed > 1
  ) {
    noise(0.06, player.speed > 7 ? 900 : 650, player.speed > 7 ? 0.4 : 0.22);
  }
}
