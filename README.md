# Mynthos Inception Game

Jeu de fuite 3D dans le navigateur. On vole le Paradise à Mynthos, on éveille trois sceaux et on s'échappe de son palais-labyrinthe avant qu'il ne s'effondre.

Tout est fabriqué par le code : personnages, textures, sons, voix et musique. Il n'y a aucune image ni aucun fichier audio.

## Démarrer

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```bash
npm install     # une seule fois
npm run dev     # ouvre l'adresse affichée ; la page se recharge à chaque modification
```

## Commandes

| Commande               | Ce qu'elle fait                                                     |
| ---------------------- | ------------------------------------------------------------------- |
| `npm run dev`          | Lance le jeu en développement                                       |
| `npm run check`        | Vérifie tout : mise en forme, erreurs, tests. À lancer avant commit |
| `npm run format`       | Remet le code en forme                                              |
| `npm test`             | Lance seulement les tests                                           |
| `npm run build`        | Prépare la version à mettre en ligne, dans `dist/`                  |
| `npm run build:single` | Pareil, mais tout dans un seul fichier `dist/index.html`            |

## Je veux changer…

| Quoi                                    | Où                                                    |
| --------------------------------------- | ----------------------------------------------------- |
| La difficulté, les vitesses, les durées | `src/config.js`                                       |
| Les répliques de Mynthos                | `src/dialogues.js`                                    |
| Le comportement de Mynthos, une attaque | `src/gameplay/mynthos-ai.js` et `attacks.js`          |
| Les poses et animations de Mynthos      | `src/characters/mynthos-poses.js`                     |
| L'apparence des personnages             | `src/characters/mynthos-model.js` et `thief-model.js` |
| Les couleurs des formes SSJ             | `src/characters/rage-effects.js`                      |
| Une voix                                | `VOICES` dans `src/audio/voice.js`                    |
| La forme et le décor du labyrinthe      | `src/world/level-shape.js` et `generation.js`         |
| Les touches                             | `KEY_MAP` dans `src/ui/input.js`                      |
| Les textes et la mise en page           | `index.html` et `src/styles/`                         |

Le fonctionnement d'ensemble est expliqué dans [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tester vite

Avec `npm run dev`, ouvre la console du navigateur (F12) :

```js
mynthosDebug.gainAura(100); // ulti prêt
mynthosDebug.game.rage = 100; // transformation immédiate
mynthosDebug.startFinale(); // grand final, pendant la fuite
mynthosDebug.autoPlay(10); // un robot joue dix parties et affiche les résultats
```

`autoPlay` est le meilleur test après une grosse modification : aucune partie ne doit finir « COINCÉ ».

## À savoir

- **three.js est figé en version 0.128.** Les versions récentes calculent autrement les couleurs et les lumières. La mise à jour est possible, mais il faudra tout réajuster : c'est un chantier à part.
- **Les réglages du joueur** (records, voix, musique) sont enregistrés dans son navigateur, pas sur un serveur.
