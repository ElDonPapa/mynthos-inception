import { byId } from '../core/dom.js';
import { messageTimers } from '../core/state.js';

const bars = document.querySelectorAll('.letterbox');

/** Passe en mode cinéma : bandes noires, et plus aucun affichage sauf les cris de Mynthos. */
export function setLetterbox(isOn) {
  bars.forEach((bar) => bar.classList.toggle('on', isOn));
  byId('hud').classList.toggle('cinematic', isOn);
  if (isOn) messageTimers.toast = 0;
}
