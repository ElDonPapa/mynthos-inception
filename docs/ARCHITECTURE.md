# Architecture

## Les dossiers

```
src/
  main.js        point d'entrée : boucle d'affichage
  config.js      tous les réglages d'équilibrage
  dialogues.js   répliques de Mynthos
  core/          état du jeu, calculs, stockage
  engine/        rendu three.js : ciel, matériaux, textures, sculpture, shaders
  world/         labyrinthe, décor, collisions, recherche de chemin
  characters/    modèles et animations de Mynthos et du voleur
  effects/       objets 3D des attaques et des effets spéciaux
  gameplay/      règles du jeu
  audio/         sons, voix et musique synthétisés
  ui/            caméra, affichage, commandes, fenêtres
  debug/         outils de développement, absents de la version en ligne
```

## Une image, étape par étape

`main.js` appelle `step(dt)` ([gameplay/step.js](../src/gameplay/step.js)) environ 60 fois par seconde :

1. **Règles** : joueur, rage, aura, grand final, Mynthos, projectiles, sceaux.
2. **Décor** : `updateWorld`.
3. **Personnages** : `animate`, puis les poses spéciales (crêpe, chute).
4. **Caméra et affichage** : `updateCamera`, `updateHud`.

Deux séquences remplacent toute cette mise à jour tant qu'elles durent : la glissade (`gameplay/slide.js`) et l'ulti (`gameplay/ulti.js`).

## L'état du jeu

Tout ce qui change pendant une partie est dans [core/state.js](../src/core/state.js) : `game`, `player`, `mynthos`, `level`, `view`. Les modules lisent et modifient ces objets directement.

`game.phase` indique où l'on en est :

```
menu → sneak → wake → flee → win
                           → lose
```

**Règle d'or :** une nouvelle variable de partie se déclare dans `state.js`, et se remet à zéro dans `resetState` ([gameplay/game-flow.js](../src/gameplay/game-flow.js)).

## Mynthos

- **Ce qu'il fait** : une fonction par état dans `STATES` (`mynthos-ai.js`). `chase` choisit l'attaque suivante.
- **À quoi il ressemble** : une pose par état dans `mynthos-poses.js`.

### Ajouter une attaque

1. Mettre ses réglages dans `config.js`.
2. Ajouter sa fonction dans `STATES`, avec `mynthos.state = 'chase'` à la fin.
3. La déclencher dans `chooseAttack`.
4. Ajouter sa pose dans `ATTACK_POSES`.
5. Ajouter ses répliques dans `dialogues.js`, puis les appeler avec `say('nom')`.

## Le labyrinthe

Une grille (`distances`, dans `world/terrain.js`) donne la distance au mur le plus proche : négative dans le vide, positive dans la roche. Murs, collisions, caméra et chemins en découlent. Pour percer un mur, il suffit de modifier la grille, puis d'appeler `buildWalls()` et `refreshNavigation()` : c'est ce que fait le rayon du SSJ3.

`generateLevel()` tire des plans au hasard jusqu'à en trouver un où tout est accessible.

## Les sons

Rien n'est enregistré. `tone()` joue une note et `noise()` un souffle ; tous les bruitages en sont faits. La voix transforme le texte en sons (`phonetics.js`), puis les joue avec une gorge virtuelle (`voice.js`).

## Pièges connus

- **Sol qui s'effondre** : le même calcul existe en JavaScript et dans le shader du sol (`engine/collapse.js`). Toujours modifier les deux ensemble.
- **Objets 3D créés au chargement** : la plupart des modules de `world/`, `effects/` et `characters/` créent leurs objets dès l'import. `main.js` doit donc rester le seul point d'entrée.
- **Noms réservés** : ne pas ajouter à un objet three.js une propriété qui existe déjà (`layers`, `scale`, `children`…), sinon l'affichage plante.
- **Imports croisés** : certains modules de `gameplay/` s'importent mutuellement. C'est sans danger tant qu'ils s'utilisent dans des fonctions, et pas dès le chargement du fichier.
