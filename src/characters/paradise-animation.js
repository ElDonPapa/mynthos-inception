/** Le Paradise : posé sur l'autel, puis porté par le voleur, ou repris par Mynthos. */
import { clamp, lerp, smooth } from '../core/math.js';
import { game, player } from '../core/state.js';
import { vec3 } from '../engine/renderer.js';
import { paradise } from '../world/landmarks.js';
import { mynthosGroup, mynthosRig } from './mynthos-model.js';
import { thiefRig } from './thief-model.js';

const isCarried = () =>
  game.phase === 'flee' || game.phase === 'win' || (game.phase === 'wake' && game.phaseTime >= 0.5);

/** Au-dessus de l'épaule du voleur. Au moment du vol, il s'y envole depuis l'autel. */
function followThief() {
  const rolling = player.rollTime > 0;
  const height = rolling ? 0.75 : 1.5;
  const behind = rolling ? 0 : -0.42;
  const travel = game.phase === 'wake' ? smooth(clamp((game.phaseTime - 0.5) / 0.6, 0, 1)) : 1;
  paradise.position.set(
    lerp(0, player.x + Math.sin(player.yaw) * behind, travel),
    lerp(1.95, height + thiefRig.hips.position.y - 0.95, travel) + Math.sin(travel * Math.PI),
    lerp(0, player.z + Math.cos(player.yaw) * behind, travel),
  );
}

export function animateParadise(dt) {
  const carried = isCarried();
  const lost = game.phase === 'lose';
  if (game.phase === 'win') {
    const bob = Math.sin(game.phaseTime * 2) * 0.04;
    paradise.position.set(player.x, 2.35 + bob, player.z + 0.1);
  } else if (carried) {
    followThief();
  } else if (!lost) {
    paradise.position.set(0, 1.95 + Math.sin(performance.now() / 700) * 0.06, 0);
  }
  paradise.scale.setScalar(carried && game.phase !== 'win' ? 0.66 : 1.05);
  paradise.rotation.y += dt * 0.8;
  paradise.rotation.z = 0;
  paradise.beam.position.x = paradise.position.x;
  paradise.beam.position.z = paradise.position.z;
  paradise.beam.material.uniforms.uOpacity.value = carried || lost ? 0 : 0.55;
}

/** Défaite : Mynthos le brandit à deux mains. */
export function holdParadiseAloft() {
  mynthosGroup.updateMatrixWorld(true);
  const [left, right] = mynthosRig.arms.map((arm) => arm.lower.localToWorld(vec3(0, -1.6, 0)));
  paradise.position.copy(left.add(right).multiplyScalar(0.5));
  paradise.position.y += 0.45;
  paradise.scale.setScalar(1.3);
}
