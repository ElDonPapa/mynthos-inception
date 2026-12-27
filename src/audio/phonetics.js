/**
 * Du texte français à une suite de sons.
 * Un caractère = un son. Les moins évidents : e = é, E = è, 2 = eu, u = ou, y = u, A = an, Q = on,
 * I = in, S = ch, Z = j, N = gn.
 */

/** Silence entre deux mots ou à la ponctuation. */
export const PAUSE = '_';

/** Les trois résonances de la gorge (Hz) pour chaque voyelle. */
export const VOWELS = {
  a: [700, 1250, 2500],
  e: [390, 2050, 2600],
  E: [550, 1800, 2550],
  i: [280, 2200, 2950],
  o: [400, 800, 2400],
  O: [560, 950, 2450],
  u: [300, 750, 2250],
  y: [280, 1850, 2150],
  2: [410, 1400, 2250],
  A: [620, 930, 2600],
  Q: [440, 760, 2500],
  I: [600, 1450, 2550],
};

/** Famille du son, puis fréquence du souffle ou résonances (Hz). Joué dans voice.js. */
export const CONSONANTS = {
  h: ['voicelessHiss', 1300],
  p: ['voicelessStop', 900],
  t: ['voicelessStop', 3800],
  k: ['voicelessStop', 1900],
  b: ['voicedStop', 800],
  d: ['voicedStop', 3000],
  g: ['voicedStop', 1700],
  f: ['voicelessHiss', 4600],
  s: ['voicelessHiss', 5600],
  S: ['voicelessHiss', 2700],
  v: ['voicedHiss', 4200],
  z: ['voicedHiss', 5200],
  Z: ['voicedHiss', 2600],
  m: ['nasal', 250, 1000, 2200],
  n: ['nasal', 260, 1500, 2500],
  N: ['nasal', 270, 2050, 2700],
  l: ['liquid', 330, 1250, 2550],
  R: ['r', 520, 1150, 2300],
  w: ['liquid', 300, 720, 2250],
  j: ['liquid', 280, 2150, 2900],
};

/** Mots que les règles prononceraient mal. */
const DICTIONARY = {
  croyais: 'kRwajE',
  ha: 'ha',
  hé: 'he',
  est: 'E',
  es: 'E',
  et: 'e',
  les: 'le',
  des: 'de',
  mes: 'me',
  tes: 'te',
  ses: 'se',
  mynthos: 'mItos',
  plus: 'plys',
  jus: 'Zy',
  trop: 'tRo',
  coup: 'ku',
  six: 'sis',
  sept: 'sEt',
  tout: 'tu',
  ici: 'isi',
  ciel: 'sjEl',
  rien: 'RjI',
  reviens: 'R2vjI',
  tiens: 'tjI',
  viens: 'vjI',
  genoux: 'Z2nu',
  tremblent: 'tRAbl',
  tu: 'ty',
  ai: 'e',
  as: 'a',
  pas: 'pa',
  bras: 'bRa',
  je: 'Z2',
  mur: 'myR',
  encore: 'AkoR',
  femme: 'fam',
  complexe: 'kQplEks',
  aura: 'oRa',
  chose: 'Soz',
  ces: 'se',
  vermine: 'vERmin',
  qui: 'ki',
  quoi: 'kwa',
  que: 'k2',
  quel: 'kEl',
  fait: 'fE',
  lumiere: 'lymjER',
  lumière: 'lymjER',
  avec: 'avEk',
  patience: 'pasjAs',
  cornes: 'koRn',
  mamelles: 'mamEl',
  sceaux: 'so',
  dévore: 'devoR',
  bien: 'bjI',
  moi: 'mwa',
  crêpe: 'kREp',
  crepe: 'kREp',
  supplément: 'syplemA',
  impossible: 'Iposibl',
  hein: 'I',
  meteores: 'meteoR',
};

/** [début du mot restant, sons, condition éventuelle] : la première règle qui correspond gagne. */
const SPELLING_RULES = [
  [/^eaux?/, 'o'],
  [/^oin/, 'wI'],
  [/^tion/, 'sjQ'],
  [/^ien(?![aeiouyéèn])/, 'jI'],
  [/^(ain|ein|aim)(?![aeiouyéèmn])/, 'I'],
  [/^aill?e?/, 'aj', /^ail/],
  [/^eill?e?/, 'Ej', /^eil/],
  [/^ouill?e?/, 'uj', /^ouil/],
  [/^ille?/, 'ij', /^ill/],
  [/^(oe|œ)u/, '2'],
  [/^(eu)/, '2'],
  [/^(oû|où|ou)/, 'u'],
  [/^(oî|oi|oy)/, 'wa'],
  [/^au/, 'o'],
  [/^(ai|aî|ei|ay)/, 'E'],
  [/^(an|am|en|em)(?![aeiouyéèêàmn])/, 'A'],
  [/^(on|om)(?![aeiouyéèêàmn])/, 'Q'],
  [/^(in|im|yn|ym|un|um)(?![aeiouyéèêàmn])/, 'I'],
  [/^ch/, 'S'],
  [/^gn/, 'N'],
  [/^ph/, 'f'],
  [/^th/, 't'],
  [/^qu/, 'k'],
  [/^q/, 'k'],
  [/^gu(?=[eiéèê])/, 'g'],
  [/^ge(?=[ao])/, 'Z'],
  [/^g(?=[eiéèêy])/, 'Z'],
  [/^sc(?=[eiéèê])/, 's'],
  [/^c(?=[eiéèêy])/, 's'],
  [/^ç/, 's'],
  [/^cc?/, 'k'],
  [/^ss/, 's'],
  [
    /^(rr?|ll?|tt?|pp?|mm?|nn?|ff?|bb?|dd?)/,
    (spelling) => (spelling[0] === 'r' ? 'R' : spelling[0]),
  ],
  [/^j/, 'Z'],
  [/^x/, 'ks'],
  [/^é/, 'e'],
  [/^[èêë]/, 'E'],
  [/^[àâa]/, 'a'],
  [/^[îïi]/, 'i'],
  [/^y/, 'i'],
  [/^[ôo]/, 'o'],
  [/^[ùûu]/, 'y'],
  [/^h/, ''],
  [/^k/, 'k'],
  [/^w/, 'w'],
  [/^v/, 'v'],
  [/^z/, 'z'],
  [/^g/, 'g'],
];

const VOWEL_LETTER = /[aeiouyéèêàâîïôùûë]/;

/** À partir de trois lettres identiques, on allonge le son : « paradiiise ». */
const MIN_STRETCH = 3;

/** Sépare les lettres et leur allongement : « nooon » donne « non » et [1, 3, 1]. */
function unstretch(word) {
  let letters = '';
  const lengths = [];
  for (const [run, letter] of word.matchAll(/(.)\1*/g)) {
    if (run.length >= MIN_STRETCH) {
      letters += letter;
      lengths.push(run.length);
    } else {
      letters += run;
      lengths.push(...Array(run.length).fill(1));
    }
  }
  return { letters, lengths };
}

/** Combien de lettres se prononcent, une fois retirées les finales muettes. */
function pronouncedLength(letters, lengths) {
  let end = letters.length;
  const isShort = () => lengths[end - 1] < MIN_STRETCH;
  if (end <= 2) return end;
  while (end > 2 && /[stdxpz]/.test(letters[end - 1]) && isShort()) end--;
  if (end > 2 && letters[end - 1] === 'e' && isShort()) end--;
  return end;
}

/** Prochaine lettre ou groupe de lettres à prononcer : [lettres, sons]. */
function matchSpelling(letters, position) {
  const rest = letters.slice(position);
  const followsVowel = position > 0 && VOWEL_LETTER.test(letters[position - 1]);

  // s entre deux voyelles : z
  if (rest[0] === 's') {
    if (followsVowel && /^s[aeiouyéèêàâ]/.test(rest)) return ['s', 'z'];
    return [/^ss?/.exec(rest)[0], 's'];
  }
  // e : « è » devant deux consonnes ou une consonne finale, sinon « eu »
  const isPlainE =
    rest[0] === 'e' && !/^(eu|ei|eau)/.test(rest) && !/^(en|em)(?![aeiouyéèêàmn])/.test(rest);
  if (isPlainE) {
    const following = rest.slice(1);
    const isClosed = /^[^aeiouyéèêàâ]{2}/.test(following) || /^[^aeiouyéèêàâ]$/.test(following);
    const isCluster = /^(ch|tr|pr|br|dr|cr|gr|vr|bl|cl|pl)/.test(following);
    return ['e', isClosed && !isCluster ? 'E' : '2'];
  }
  // h : soufflé dans les cris (« ha », « ouhou »), muet ailleurs
  if (rest[0] === 'h' && (letters.length <= 2 || followsVowel)) return ['h', 'h'];

  for (const [pattern, sound, condition] of SPELLING_RULES) {
    if (condition && !condition.test(rest)) continue;
    const spelling = pattern.exec(rest)?.[0];
    if (spelling) return [spelling, typeof sound === 'function' ? sound(spelling) : sound];
  }
  return [rest[0], ''];
}

/** @returns {[string, number][]} liste de [son, allongement] */
function wordToSounds(word) {
  const { letters, lengths } = unstretch(word);

  if (DICTIONARY[letters]) {
    // l'allongement va sur la dernière voyelle
    const all = [...DICTIONARY[letters]];
    const lastVowel = all.findLastIndex((sound) => VOWELS[sound]);
    return all.map((sound, i) => [sound, i === lastVowel ? Math.max(...lengths) : 1]);
  }

  const endsInEr = letters.length > 3 && /(er|ez)$/.test(letters);
  const end = endsInEr ? letters.length - 2 : pronouncedLength(letters, lengths);
  const sounds = [];
  let position = 0;
  while (position < end) {
    const [spelling, spoken] = matchSpelling(letters, position);
    const stretch = Math.max(...lengths.slice(position, position + spelling.length));
    [...spoken].forEach((sound, i) => {
      const isStretched = i === spoken.length - 1 || VOWELS[sound];
      sounds.push([sound, isStretched ? stretch : 1]);
    });
    position += spelling.length;
  }
  if (endsInEr) sounds.push(['e', 1]);
  return sounds;
}

/** « j' », « c' », « qu' » : une seule consonne, collée au mot suivant. */
const elisionSound = (word) => ({ j: 'Z', c: 's', qu: 'k' })[word] ?? word[0];

/** @returns {[string, number][]} liste de [son, allongement], ou [PAUSE, secondes] */
export function textToSounds(text) {
  const tokens = text.toLowerCase().match(/[a-zàâçéèêëîïôùûüœ]+['’]?|…|[,.!?:]/g) ?? [];
  return tokens.flatMap((token) => {
    if (token === '…') return [[PAUSE, 0.24]];
    if (/^[,.:]$/.test(token)) return [[PAUSE, 0.11]];
    if (/^[!?]$/.test(token)) return [];
    const word = token.replace(/['’]/g, '');
    if (word !== token) return [[elisionSound(word), 1]];
    return [...wordToSounds(word), [PAUSE, 0.028]];
  });
}
