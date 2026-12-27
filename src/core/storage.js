// Le stockage du navigateur peut être bloqué (navigation privée, réglages) : le jeu doit marcher sans.

export const STORAGE_KEYS = {
  bestTime: 'mynthos-complexe',
  bestScore: 'mynthos-score',
  voice: 'mynthos-voix',
};

/** Nombre enregistré, ou `fallback` s'il n'y en a pas. */
export function readNumber(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored === null || Number.isNaN(Number(stored)) ? fallback : Number(stored);
  } catch {
    return fallback;
  }
}

export function saveNumber(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // rien à faire : la valeur sera perdue à la fermeture
  }
}
