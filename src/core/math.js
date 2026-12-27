/** Petites fonctions de calcul utilisées partout. */
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export const lerp = (from, to, amount) => from + (to - from) * amount;

/** Un élément au hasard. */
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Accélère puis ralentit en douceur (amount entre 0 et 1). */
export const smooth = (amount) => amount * amount * (3 - 2 * amount);

/** Rapproche `current` de `target` en douceur, au même rythme quel que soit le nombre d'images par seconde. */
export const damp = (current, target, speed, dt) =>
  lerp(current, target, 1 - Math.exp(-speed * dt));

/** Plus court chemin entre deux angles, entre -PI et PI. */
export const angleDelta = (from, to) => {
  let delta = (to - from) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  return delta;
};
