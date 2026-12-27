/** Répliques de Mynthos, messages, vies et objectif à l'écran. */
import { roar } from '../audio/roar.js';
import { speak } from '../audio/voice.js';
import { CONFIG } from '../config.js';
import { byId } from '../core/dom.js';
import { pick } from '../core/math.js';
import { game, messageTimers, mynthos, player } from '../core/state.js';
import { ALWAYS_SPOKEN, DIALOGUES } from '../dialogues.js';

/**
 * Mynthos dit une réplique au hasard parmi DIALOGUES[kind]. Les grands moments parlent toujours ;
 * le reste se réduit à un grognement s'il vient déjà de parler.
 */
export const say = (kind, volume) => {
  const chaseDelay = CONFIG.talk.chaseDelay;
  if (
    !ALWAYS_SPOKEN.includes(kind) &&
    game.fleeTime - game.lastLineAt < CONFIG.talk.minGap &&
    game.fleeTime >= game.lastLineAt
  ) {
    mynthos.yell = 1;
    mynthos.cryTimer = chaseDelay[0] + Math.random() * (chaseDelay[1] - chaseDelay[0]);
    roar(kind, (volume || 1) * 0.4);
    return;
  }
  game.lastLineAt = game.fleeTime;
  game.linesSpoken = game.linesSpoken + 1;
  const element = byId('mynthos-line');
  element.textContent = pick(DIALOGUES[kind]);
  element.classList.remove('on');
  void element.offsetWidth;
  element.classList.add('on');
  messageTimers.cry = 2.3;
  mynthos.yell = 1;
  mynthos.cryTimer = chaseDelay[0] + Math.random() * (chaseDelay[1] - chaseDelay[0]);
  const voiceDuration = speak(element.textContent, kind);
  roar(
    kind,
    (volume || 1) *
      (voiceDuration && !['wake', 'beam3'].includes(kind) && !kind.startsWith('power')
        ? 0.42
        : 0.8),
  );
  messageTimers.cry = Math.max(2.3, voiceDuration + 0.7);
  mynthos.cryTimer += voiceDuration * 0.5;
};

/** Grand message au centre de l'écran. */
export const toast = (text, duration = 2.4) => {
  byId('toast').textContent = text;
  messageTimers.toast = duration;
};

const HORN_ICON =
  '<svg viewBox="0 0 36 30"><path d="M3 2c-3 12 3 20 11 21v5h8v-5c8-1 14-9 11-21-2 8-6 12-11 12h-8C9 14 5 10 3 2z"/></svg>';

export const showLives = () => {
  byId('lives').innerHTML = HORN_ICON.repeat(CONFIG.maxLives);
  [...byId('lives').children].forEach((icon, i) =>
    icon.setAttribute('class', i < player.lives ? '' : 'off'),
  );
};

export const showObjective = (text) => {
  byId('objective-text').textContent = text;
};
