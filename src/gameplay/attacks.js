/** Attaques à distance de Mynthos : kikohas, rayon et météorites. */
import { boom, mynthosSpatial, noise, panOf, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { angleDelta, clamp } from '../core/math.js';
import { game, level, mynthos, player } from '../core/state.js';
import { meteors, orbs, ray, takeMeteor, takeOrb } from '../effects/mynthos-attacks.js';
import { hitsDoor } from '../world/collisions.js';
import { breakColumn, columns, layHorns } from '../world/decor.js';
import { jars, smashJar } from '../world/jars.js';
import { refreshNavigation } from '../world/navigation.js';
import { debris, puff } from '../world/particles.js';
import { CELL, ORIGIN, SIZE, distances, wallDistance } from '../world/terrain.js';
import { buildWalls } from '../world/walls.js';
import { say, toast } from './messages.js';
import { hurtPlayer, isDodging, perfectDodge } from './player.js';
import { resetMultiplier } from './score.js';
import { failUlti } from './ulti.js';

export function startBeam(distance) {
  if (distance < 8) {
    mynthos.state = 'hop';
    mynthos.stateTime = 0;
    tone(160, 0.4, 'sine', 0.4, 420);
    return;
  }
  mynthos.state = 'beam';
  mynthos.stateTime = 0;
  mynthos.attackStep = 0;
  mynthos.aimLocked = false;
  mynthos.beamCarved = false;
  mynthos.beamDodged = false;
  mynthos.beamHit = false;
  say('beam1', 0.9);
  tone(90, 1.7, 'sawtooth', 0.3, 520);
  noise(1.7, 400, 0.5, { endFrequency: 3000 });
}

// le rayon creuse une vraie brèche dans la roche : nouveau passage, pour lui comme pour toi
function carveTunnel(originX, originZ, dirX, dirZ, length) {
  let changed = false;
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const x = ORIGIN + i * CELL;
      const z = ORIGIN + j * CELL;
      if (Math.hypot(x, z) > 83) {
        continue;
      }
      const along = clamp((x - originX) * dirX + (z - originZ) * dirZ, 0, length);
      const distance =
        Math.hypot(x - originX - dirX * along, z - originZ - dirZ * along) -
        2.5 +
        0.35 * Math.sin(x * 1.3) * Math.cos(z * 1.1);
      const index = j * SIZE + i;
      if (distance < distances[index]) {
        distances[index] = distance;
        changed = true;
      }
    }
  }
  if (changed) {
    buildWalls();
    layHorns();
    refreshNavigation();
  }
}

/* kikohas */
export function shootOrb(index) {
  const orb = takeOrb();
  const side = index % 2 ? -1 : 1;
  orb.position.set(
    mynthos.x + Math.sin(mynthos.yaw) * 2.1 + Math.cos(mynthos.yaw) * 0.8 * side,
    2.6,
    mynthos.z + Math.cos(mynthos.yaw) * 2.1 - Math.sin(mynthos.yaw) * 0.8 * side,
  );
  orb.heading =
    Math.atan2(
      player.x + player.vx * 0.25 - orb.position.x,
      player.z + player.vz * 0.25 - orb.position.z,
    ) +
    (index - 1) * 0.07;
  orb.life = 3;
  orb.visible = true;
  orb.dodged = false;
  const spatial = mynthosSpatial();
  tone(900, 0.3, 'sawtooth', 0.28 * spatial.volume, 180, { pan: spatial.pan });
  noise(0.2, 2600, 0.5 * spatial.volume, { endFrequency: 600, pan: spatial.pan });
  game.shake = Math.max(game.shake, 0.25);
  mynthos.yell = 0.8;
}

export function burstOrb(orb) {
  orb.life = 0;
  orb.visible = false;
  const position = orb.position;
  for (let i = 0; i < 5; i++) {
    puff(position.x, position.y, position.z, 1.5, 1.6, '#ffc04a');
  }
  debris(position.x, position.z, 3, 0.35);
  const distance = Math.hypot(position.x - player.x, position.z - player.z);
  boom(clamp(1.1 - distance / 30, 0.15, 0.9), 0);
  if (distance < 14) {
    game.shake = Math.max(game.shake, 0.4);
  }
}

function dropMeteor(aimed) {
  const config = CONFIG.meteor;
  const meteor = takeMeteor();
  let x = player.x;
  let z = player.z;
  let tries = 0;
  if (aimed) {
    do {
      x = player.x + player.vx * 0.75 + (Math.random() - 0.5) * 2;
      z = player.z + player.vz * 0.75 + (Math.random() - 0.5) * 2;
    } while (wallDistance(x, z) > -1 && tries++ < 8);
  } else {
    do {
      const angle = Math.random() * 6.28;
      const distance = 4 + Math.random() * 11;
      x = player.x + Math.sin(angle) * distance;
      z = player.z + Math.cos(angle) * distance;
    } while (
      (wallDistance(x, z) > -1.2 ||
        meteors.some(
          (other) => other.active && Math.hypot(other.targetX - x, other.targetZ - z) < 3,
        )) &&
      tries++ < 25
    );
  }
  if (wallDistance(x, z) > -0.6) {
    x = player.x;
    z = player.z;
  }
  meteor.active = true;
  meteor.time = 0;
  meteor.targetX = x;
  meteor.targetZ = z;
  const angle = Math.random() * 6.28;
  meteor.offsetX = Math.sin(angle) * 15;
  meteor.offsetZ = Math.cos(angle) * 15;
  meteor.disc.visible = true;
  meteor.ring.visible = true;
  meteor.shade.visible = true;
  meteor.visible = true;
  const pan = panOf(x, z);
  tone(1900, config.warning, 'sine', 0.11, 300, { pan });
}

export const clearMeteors = () => {
  game.meteorsLeft = 0;
  for (const meteor of meteors) {
    meteor.active = false;
    meteor.disc.visible = false;
    meteor.ring.visible = false;
    meteor.shade.visible = false;
    meteor.visible = false;
  }
};

export function updateMeteors(dt) {
  const config = CONFIG.meteor;
  if (game.meteorsLeft > 0 && (game.meteorTimer -= dt) <= 0) {
    game.meteorTimer = config.interval;
    dropMeteor(game.meteorsLeft % 2 === 0);
    game.meteorsLeft--;
  }
  for (const meteor of meteors) {
    if (meteor.active) {
      meteor.time += dt;
      const progress = Math.min(1, meteor.time / config.warning);
      const eased = progress * progress;
      meteor.position.set(
        meteor.targetX + meteor.offsetX * (1 - eased),
        46 * (1 - eased) + 0.6,
        meteor.targetZ + meteor.offsetZ * (1 - eased),
      );
      meteor.body.scale.setScalar(1.35);
      meteor.body.lookAt(player.x, 1, player.z);
      meteor.body.rotateZ(Math.sin(meteor.time * 9 + meteor.offsetX) * 0.5);
      meteor.flame.scale.setScalar(7 + Math.sin(meteor.time * 50));
      for (const marker of [meteor.ring, meteor.disc, meteor.shade]) {
        marker.position.x = meteor.targetX;
        marker.position.z = meteor.targetZ;
      }
      meteor.ring.scale.setScalar(config.radius);
      meteor.shade.scale.setScalar(config.radius);
      meteor.ring.material.opacity = 0.65 + 0.35 * Math.sin(meteor.time * (14 + progress * 30));
      meteor.disc.scale.setScalar(config.radius * progress + 0.01);
      if (Math.random() < dt * 34) {
        puff(
          meteor.position.x,
          meteor.position.y + 0.8,
          meteor.position.z,
          1.7,
          0.7,
          Math.random() < 0.5 ? '#3a0f1c' : '#ff4a78',
        );
      }
      if (progress >= 1) {
        meteor.active = false;
        meteor.disc.visible = false;
        meteor.ring.visible = false;
        meteor.shade.visible = false;
        meteor.visible = false;
        const distance = Math.hypot(player.x - meteor.targetX, player.z - meteor.targetZ);
        boom(clamp(1.5 - distance / 18, 0.2, 1.4), panOf(meteor.targetX, meteor.targetZ));
        noise(0.5, 500, clamp(1.2 - distance / 20, 0.1, 1), {
          endFrequency: 120,
          filterType: 'lowpass',
        });
        game.shake = Math.max(game.shake, clamp(1 - distance / 16, 0, 0.9));
        debris(meteor.targetX, meteor.targetZ, 6, 0.8);
        for (let i = 0; i < 6; i++) {
          puff(
            meteor.targetX + (Math.random() - 0.5) * 3,
            0.4,
            meteor.targetZ + (Math.random() - 0.5) * 3,
            2.6,
            2.6,
            i % 2 ? '#ff5a7e' : '#5a2030',
          );
        }
        meteor.scorch.position.x = meteor.targetX;
        meteor.scorch.position.z = meteor.targetZ;
        meteor.scorch.scale.setScalar(config.radius * 3);
        meteor.scorch.life = 9;
        meteor.scorch.visible = true;
        let mapChanged = false;
        for (const column of columns) {
          if (
            column.alive &&
            Math.hypot(column.x - meteor.targetX, column.z - meteor.targetZ) < config.radius + 0.4
          ) {
            breakColumn(column);
            mapChanged = true;
          }
        }
        for (const jar of jars) {
          if (
            !jar.broken &&
            Math.hypot(jar.x - meteor.targetX, jar.z - meteor.targetZ) < config.radius + 0.3
          ) {
            smashJar(jar, mynthos);
          }
        }
        if (mapChanged) {
          refreshNavigation();
        }
        if (distance < config.radius) {
          if (isDodging()) {
            if (!game.meteorDodged) {
              game.meteorDodged = true;
              perfectDodge();
            }
          } else {
            hurtPlayer(
              (player.x - meteor.targetX) / (distance || 1),
              (player.z - meteor.targetZ) / (distance || 1),
              true,
            );
          }
          if (game.phase !== 'flee' || game.slide) {
            return;
          }
        }
      }
    }
  }
}

export function updateProjectiles(dt) {
  updateMeteors(dt);
  if (game.phase !== 'flee' || game.slide) {
    return;
  }
  const config = CONFIG.blast;
  for (const orb of orbs) {
    if (orb.life > 0) {
      orb.life -= dt;
      const position = orb.position;
      const dx = player.x - position.x;
      const dz = player.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 4) {
        orb.heading += clamp(angleDelta(orb.heading, Math.atan2(dx, dz)), -0.55 * dt, 0.55 * dt);
      }
      position.x += Math.sin(orb.heading) * config.speed * dt;
      position.z += Math.cos(orb.heading) * config.speed * dt;
      position.y = Math.max(1.05, position.y - 1.9 * dt);
      if (Math.random() < dt * 26) {
        puff(position.x, position.y, position.z, 0.6, 0.3, '#ffae3a');
      }
      if (distance < 0.95) {
        if (isDodging()) {
          if (!orb.dodged) {
            orb.dodged = true;
            if (!game.volleyDodged) {
              game.volleyDodged = true;
              perfectDodge();
            }
          }
        } else if (player.invincibleTime <= 0) {
          burstOrb(orb);
          resetMultiplier();
          if (game.ulti) {
            failUlti(true);
          }
          player.stamina = Math.max(0, player.stamina - config.staminaLoss);
          player.staminaDelay = 0.8;
          player.staggerTime = 0.45;
          player.rollTime = 0;
          player.vx = Math.sin(orb.heading) * 11;
          player.vz = Math.cos(orb.heading) * 11;
          player.invincibleTime = 0.7;
          game.slowMotion = 0.12;
          continue;
        }
      }
      if (
        orb.life <= 0 ||
        wallDistance(position.x, position.z) > -0.25 ||
        hitsDoor(position.x, position.z, 0.2) ||
        columns.some(
          (column) =>
            column.alive && Math.hypot(column.x - position.x, column.z - position.z) < 1.1,
        )
      ) {
        burstOrb(orb);
      }
    }
  }
}

/* rayon : traverse colonnes, herses et jarres, seuls les vrais murs l'arrêtent */
export function fireBeam(dt) {
  const dirX = Math.sin(mynthos.yaw);
  const dirZ = Math.cos(mynthos.yaw);
  const originX = mynthos.x + dirX * 2.2;
  const originZ = mynthos.z + dirZ * 2.2;
  let length = 1;
  let rockDepth = 0;
  while (length < 75 && Math.hypot(originX + dirX * length, originZ + dirZ * length) < 82) {
    if (wallDistance(originX + dirX * length, originZ + dirZ * length) > -0.1) {
      if (!mynthos.beamCarved || (rockDepth += 0.5) > CONFIG.beam.pierceDepth) {
        break;
      }
    }
    length += 0.5;
  }
  if (!mynthos.beamCarved && mynthos.stateTime > CONFIG.beam.chargeTime + 0.4) {
    mynthos.beamCarved = true;
    const wallAt = length;
    let end = length;
    let depth = 0;
    while (
      depth < CONFIG.beam.pierceDepth &&
      Math.hypot(originX + dirX * end, originZ + dirZ * end) < 82
    ) {
      end += 0.5;
      if (wallDistance(originX + dirX * end, originZ + dirZ * end) > -0.1) {
        depth += 0.5;
      } else if (depth > 1.5) {
        break;
      }
    }
    if (depth > 1) {
      carveTunnel(
        originX + dirX * Math.max(0, wallAt - 3),
        originZ + dirZ * Math.max(0, wallAt - 3),
        dirX,
        dirZ,
        end - wallAt + 3,
      );
      length = end;
      for (let i = 0; i < 16; i++) {
        const distance = wallAt + Math.random() * (end - wallAt);
        debris(originX + dirX * distance, originZ + dirZ * distance, 1, 1.3);
      }
      for (let i = 0; i < 7; i++) {
        puff(originX + dirX * wallAt, 1 + Math.random() * 4, originZ + dirZ * wallAt, 3.6, 3);
      }
      boom(1.5, 0);
      game.shake = 1.3;
      toast('Il a percé le mur !', 1.5);
    }
  }
  ray.length = length;
  const touches = (x, z, width) => {
    const along = (x - originX) * dirX + (z - originZ) * dirZ;
    return (
      along > -0.5 &&
      along < length + 0.6 &&
      Math.abs((x - originX) * dirZ - (z - originZ) * dirX) < width
    );
  };
  let mapChanged = false;
  for (const column of columns) {
    if (column.alive && touches(column.x, column.z, 1.9)) {
      breakColumn(column);
      mapChanged = true;
    }
  }
  for (const jar of jars) {
    if (!jar.broken && touches(jar.x, jar.z, 1.7)) {
      smashJar(jar, mynthos);
    }
  }
  for (const door of level.doors) {
    if (!door.open && door.stakes.some((stake) => touches(stake.x, stake.z, 1))) {
      door.open = true;
      door.height = -7.5;
      debris(door.x, door.z, 14);
      mapChanged = true;
    }
  }
  if (mapChanged) {
    refreshNavigation();
  }
  const endX = originX + dirX * length;
  const endZ = originZ + dirZ * length;
  if (Math.random() < dt * 30) {
    puff(endX, 1 + Math.random() * 2, endZ, 2.4, 2.4, '#ffb84a');
  }
  if (Math.random() < dt * 9) {
    debris(endX - dirX, endZ - dirZ, 1, 0.5);
  }
  game.shake = Math.max(game.shake, 0.5);
  if (touches(player.x, player.z, 1.45)) {
    if (isDodging()) {
      if (!mynthos.beamDodged) {
        mynthos.beamDodged = true;
        perfectDodge();
      }
    } else if (
      !mynthos.beamHit &&
      hurtPlayer(
        dirZ * Math.sign((player.x - originX) * dirZ - (player.z - originZ) * dirX || 1),
        -dirX * Math.sign((player.x - originX) * dirZ - (player.z - originZ) * dirX || 1),
        true,
      )
    ) {
      mynthos.beamHit = true;
    }
  }
}
