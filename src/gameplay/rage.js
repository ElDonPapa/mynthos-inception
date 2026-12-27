/** La rage de Mynthos : elle monte avec le temps, par paliers, et ne redescend jamais. */
import { braam, noise, tone } from '../audio/sounds.js';
import { CONFIG } from '../config.js';
import { game, mynthos, player } from '../core/state.js';
import { chargeLane, startGroundRing } from '../effects/mynthos-attacks.js';
import { seals } from '../world/landmarks.js';
import { debris } from '../world/particles.js';
import { say, toast } from './messages.js';

// traîner se paie : la rage monte par paliers et ne redescend jamais
export function updateRage(dt) {
  const config = CONFIG.rage;
  if (mynthos.form >= 4) {
    game.rage = 100;
    return;
  }
  const sealInProgress = seals.some((seal) => !seal.lit && seal.progress > 0);
  const isIdle = player.speed < 1.5 && !sealInProgress && player.staggerTime <= 0;
  game.rage = Math.min(
    100,
    game.rage + (100 / config.secondsPerForm[mynthos.form]) * dt * (isIdle ? config.idleFactor : 1),
  );
  if (game.rage > 72 && !game.rageWarned) {
    game.rageWarned = true;
    toast(
      mynthos.form > 2
        ? "Le ciel s'éteint… il devient autre chose"
        : mynthos.form
          ? `Il approche du SSJ${mynthos.form + 1}…`
          : 'Sa rage déborde… dépêche-toi !',
    );
    tone(220, 0.9, 'sawtooth', 0.2, 660);
  }
  if (game.rage >= 100 && ['chase', 'skid', 'gloat'].includes(mynthos.state)) {
    transform();
  }
}

export const transform = () => {
  mynthos.form++;
  mynthos.enraged = true;
  game.rage = mynthos.form < 4 ? 0 : 100;
  game.rageWarned = false;
  mynthos.state = 'power';
  mynthos.stateTime = 0;
  mynthos.blastCooldown = 1.2;
  mynthos.beamCooldown = 1.5;
  chargeLane.visible = false;
  say(mynthos.form > 1 ? 'power' + mynthos.form : 'power', 1.3);
  mynthos.meteorCooldown = 0;
  toast(
    `Mynthos passe SSJ${mynthos.form > 3 ? ' Black' : mynthos.form > 1 ? mynthos.form : ''} !`,
    2.6,
  );
  game.shake = 1.4;
  braam();
  tone(110 * mynthos.form, 1.8, 'sawtooth', 0.25, 880 * mynthos.form);
  noise(1.8, 500, 0.6, { endFrequency: 4200 });
  startGroundRing();
  debris(mynthos.x, mynthos.z, 10, 0.7);
};
