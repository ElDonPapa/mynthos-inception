import { animateMynthos } from './mynthos-animation.js';
import { animateParadise } from './paradise-animation.js';
import { animateThief } from './thief-animation.js';

/** Pose tous les personnages pour cette image. */
export function animate(dt) {
  animateThief();
  animateParadise(dt);
  animateMynthos(dt);
}
