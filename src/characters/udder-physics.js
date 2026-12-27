/** Le pis : une masse sur ressorts, secouée par chaque pas, chaque cri, chaque choc. */
import { clamp } from '../core/math.js';
import { mynthosRig } from './mynthos-model.js';

/** Pas de calcul maximal : au-delà, les ressorts deviennent instables. */
const MAX_STEP = 0.008;

const { spring } = mynthosRig;

export function kickUdder(sideways, upwards) {
  spring.vx += sideways;
  spring.vy += upwards;
  spring.swingVx += sideways * 2.4;
  spring.swingVz += Math.abs(upwards) * 2;
}

/** Tremblement continu pendant un cri. */
export function shakeUdder(dt) {
  spring.vx += (Math.random() - 0.5) * 60 * dt;
  spring.vy += (Math.random() - 0.5) * 50 * dt;
  spring.swingVx += (Math.random() - 0.5) * 160 * dt;
}

function simulate(dt) {
  const count = Math.max(1, Math.ceil(dt / MAX_STEP));
  const step = dt / count;
  for (let i = 0; i < count; i++) {
    // la masse
    spring.vx += (-105 * spring.x - 3.2 * spring.vx) * step;
    spring.x += spring.vx * step;
    spring.vy += (-125 * spring.y - 3.6 * spring.vy) * step;
    spring.y += spring.vy * step;
    // les tétines, entraînées par la masse
    spring.swingVx += (-95 * spring.swingX - 2.7 * spring.swingVx - spring.vx * 9) * step;
    spring.swingX += spring.swingVx * step;
    spring.swingVz += (-105 * spring.swingZ - 2.9 * spring.swingVz - spring.vy * 8) * step;
    spring.swingZ += spring.swingVz * step;
  }
}

export function updateUdder(dt) {
  simulate(dt);
  const { udder, torso, teats, bell } = mynthosRig;
  const squash = clamp(spring.y, -0.4, 0.4);
  udder.position.set(clamp(spring.x, -0.35, 0.35), 0.12 + clamp(spring.y, -0.38, 0.3), 0.72);
  udder.rotation.set(-torso.rotation.x * 0.7 + squash * 0.6, 0, clamp(spring.x * 1.8, -0.7, 0.7));
  udder.scale.set(1.12 + squash * 0.3, 1.12 - squash * 0.55, 1.12);
  teats.forEach((teat, i) => {
    teat.rotation.z = clamp(spring.swingX * (i % 2 ? 1 : 0.82), -1.1, 1.1);
    teat.rotation.x = clamp(spring.swingZ * (i < 2 ? 1 : 0.75), -0.9, 0.9);
  });
  bell.rotation.x = clamp(spring.swingZ * 0.6, -0.7, 0.7) - torso.rotation.x * 0.8;
  bell.rotation.z = clamp(spring.swingX * 0.6, -0.8, 0.8);
}
