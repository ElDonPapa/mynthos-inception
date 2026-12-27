import { describe, expect, test } from 'vitest';
import { CONSONANTS, PAUSE, VOWELS, textToSounds } from '../src/audio/phonetics.js';
import { ALWAYS_SPOKEN, DIALOGUES } from '../src/dialogues.js';

const pronounce = (text) =>
  textToSounds(text)
    .map(([sound]) => sound)
    .filter((sound) => sound !== PAUSE)
    .join('');

describe('prononciation', () => {
  test.each([
    ['vermine', 'vERmin'],
    ['chaise', 'SEz'],
    ['montagne', 'mQtaN'],
    ['chanter', 'SAte'],
    ["c'est", 'sE'],
    ['petits', 'p2ti'],
  ])('%s se dit %s', (text, sounds) => {
    expect(pronounce(text)).toBe(sounds);
  });

  test('une lettre répétée allonge le son', () => {
    const longest = (text) => Math.max(...textToSounds(text).map(([, stretch]) => stretch));
    expect(longest('paradise')).toBe(1);
    expect(longest('paradiiiiise')).toBe(5);
  });
});

describe('répliques', () => {
  test('chaque réplique produit des sons que la voix sait jouer', () => {
    for (const line of Object.values(DIALOGUES).flat()) {
      const sounds = textToSounds(line).filter(([sound]) => sound !== PAUSE);
      expect(sounds.length, line).toBeGreaterThan(0);
      for (const [sound] of sounds) {
        expect(VOWELS[sound] ?? CONSONANTS[sound], `${sound} dans « ${line} »`).toBeDefined();
      }
    }
  });

  test('ALWAYS_SPOKEN ne contient que des situations qui existent', () => {
    for (const kind of ALWAYS_SPOKEN) expect(DIALOGUES).toHaveProperty(kind);
  });
});
