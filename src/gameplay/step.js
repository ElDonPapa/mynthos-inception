/** Une étape de jeu : appelée à chaque image avec le temps écoulé depuis la précédente. */
import { boom, braam } from '../audio/sounds.js';
import { animate } from '../characters/animation.js';
import { animateAuraOutfit } from '../characters/aura-outfit.js';
import { byId } from '../core/dom.js';
import { angleDelta } from '../core/math.js';
import { game, level, mynthos, player, view } from '../core/state.js';
import { updateCollapse } from '../effects/collapse-effects.js';
import { updateCamera } from '../ui/camera.js';
import { updateHud } from '../ui/hud.js';
import { shiftDoors } from '../world/doors.js';
import { updateWorld } from '../world/world-update.js';
import { updateProjectiles } from './attacks.js';
import { updateAura } from './aura.js';
import { animateMishaps } from './crepe.js';
import { updateFinale, updateMynthosFall } from './finale.js';
import { finishGame } from './game-flow.js';
import { say, showObjective, toast } from './messages.js';
import { updateMynthos } from './mynthos-ai.js';
import { updatePlayer } from './player.js';
import { updateRage } from './rage.js';
import { updateSeals } from './seals.js';
import { updateSlide } from './slide.js';
import { updateUlti } from './ulti.js';

/** Mynthos se réveille, puis la fuite commence. */
function updateWakeUp(dt) {
  if (game.phaseTime > 0.55 && mynthos.state === 'sleep') {
    mynthos.state = 'wake';
    mynthos.stateTime = 0;
    say('wake', 1.2);
    game.shake = 1.2;
    boom();
  }
  mynthos.stateTime += dt;
  const towardsMynthos = Math.atan2(mynthos.x - player.x, mynthos.z - player.z);
  player.yaw += angleDelta(player.yaw, towardsMynthos) * (1 - Math.exp(-8 * dt));
  if (game.phaseTime > 2.7) startFlee();
}

function startFlee() {
  game.phase = 'flee';
  mynthos.state = 'chase';
  mynthos.stateTime = 0;
  mynthos.chargeCooldown = 2.2;
  mynthos.cryTimer = 3;
  player.invincibleTime = 1;
  view.yaw = Math.atan2(player.x - mynthos.x, player.z - mynthos.z);
  view.pitch = 0.14;
  shiftDoors(0.5, true);
  toast('Le complexe se replie. Cours !');
  showObjective('Éveille les trois sceaux');
  byId('seal-icons').style.visibility = 'visible';
  byId('rage').hidden = false;
  braam();
}

const isFleeing = () => game.phase === 'flee';

/** Chaque étape peut mettre fin à la partie ou lancer une cinématique : on vérifie avant la suivante. */
function updateFlee(dt) {
  game.fleeTime += dt;
  updatePlayer(dt);
  updateRage(dt);
  updateAura(dt);
  if (game.finale) updateFinale(dt);
  if (isFleeing()) updateMynthos(dt);
  if (isFleeing() && !game.slide) updateProjectiles(dt);
  if (isFleeing()) updateSeals(dt);
  if (isFleeing() && game.sealsLit === 3 && isThroughGate()) finishGame(true);
}

function isThroughGate() {
  const { gate } = level.map;
  const x = player.x - gate.x;
  const z = player.z - gate.z;
  const depth = x * Math.sin(gate.yaw) + z * Math.cos(gate.yaw);
  const side = x * Math.cos(gate.yaw) - z * Math.sin(gate.yaw);
  return depth < 2.5 && Math.abs(side) < 2.6;
}

/** Écran de victoire : Mynthos hurle avant de sombrer. */
function updateVictory(dt) {
  mynthos.stateTime += dt;
  if (mynthos.fall || game.phaseTime >= 2.2) return;
  mynthos.cryTimer -= dt;
  if (mynthos.cryTimer < 0 || mynthos.cryTimer > 3.5) {
    say('win', 0.8);
    mynthos.cryTimer = 2.6;
  }
}

/** @param {number} realDt secondes écoulées, avant l'effet de ralenti */
export function step(realDt) {
  game.slideCooldown -= realDt;
  // ces deux séquences gèrent elles-mêmes tout le jeu
  if (game.slide) {
    updateSlide(realDt);
    return;
  }
  if (game.ulti) {
    updateUlti(realDt);
    return;
  }

  game.phaseTime += realDt;
  game.slowMotion -= realDt;
  const dt = realDt * (game.slowMotion > 0 ? 0.3 : 1);

  if (game.phase === 'sneak') {
    updatePlayer(dt);
    mynthos.stateTime += dt;
  }
  if (game.phase === 'wake') updateWakeUp(dt);
  if (game.phase === 'flee') updateFlee(dt);
  if (game.phase === 'win') updateVictory(dt);
  if (game.phase === 'lose') mynthos.stateTime += dt;

  updateWorld(dt);
  animate(dt);
  animateMishaps();
  animateAuraOutfit();
  if (game.phase === 'win') updateMynthosFall(dt);
  updateCollapse(dt);
  updateCamera(realDt);
  updateHud(realDt);
}
