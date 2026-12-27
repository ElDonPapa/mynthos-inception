/** Anime tout le décor : à appeler une fois par image. */
import { damp } from '../core/math.js';
import { game } from '../core/state.js';
import { updateScorches } from '../effects/mynthos-attacks.js';
import { updateThiefEffects } from '../effects/thief-effects.js';
import { updateSky } from '../engine/sky.js';
import { updateDoors } from './doors.js';
import { updateFires } from './fires.js';
import { updateJuice } from './jars.js';
import { updateGate, animateSeals } from './landmarks.js';
import { updateDust, updateParticles } from './particles.js';
import { invertedComplex } from './walls.js';

/** Le complexe suspendu à l'envers descend un peu à chaque sceau, puis s'approche au grand final. */
function updateInvertedComplex(dt) {
  const height = game.finale ? 44 : 108 - game.sealsLit * 13;
  invertedComplex.rotation.y += dt * 0.012;
  invertedComplex.position.y = damp(
    invertedComplex.position.y,
    height,
    game.finale ? 0.09 : 0.8,
    dt,
  );
}

export function updateWorld(dt) {
  updateDoors(dt);
  updateInvertedComplex(dt);
  updateFires();
  animateSeals(dt);
  updateGate(dt);
  updateParticles(dt);
  updateJuice(dt);
  updateScorches(dt);
  updateSky(dt);
  updateThiefEffects(dt);
  updateDust(dt);
}
