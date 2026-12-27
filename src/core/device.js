/** Vrai si la personne a demandé moins d'animations dans les réglages de son appareil. */
export const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Vrai sur téléphone et tablette : active les commandes tactiles et allège le rendu. */
export const isTouch = matchMedia('(pointer:coarse)').matches;
