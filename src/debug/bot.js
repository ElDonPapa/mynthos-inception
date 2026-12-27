/** Un robot qui joue tout seul, pour vérifier après une modification que le jeu se termine toujours. */
import { game, level, mynthos, player } from '../core/state.js';
import { startGame, stealParadise } from '../gameplay/game-flow.js';
import { roll } from '../gameplay/player.js';
import { pressSeal } from '../gameplay/seals.js';
import { step } from '../gameplay/step.js';
import { hasLineOfSight } from '../world/collisions.js';
import { generateLevel } from '../world/generation.js';
import { jars } from '../world/jars.js';
import { seals } from '../world/landmarks.js';
import { GRID, fillDistances, nextWaypoint } from '../world/navigation.js';

const STEP = 1 / 60;
/** Au-delà de ce temps de jeu (en secondes), on considère que le robot est coincé. */
const MAX_DURATION = 300;

const field = new Int16Array(GRID * GRID);
const distanceTo = ({ x, z }) => Math.hypot(x - player.x, z - player.z);

/** Le Paradise, puis le sceau le plus proche, puis la porte. */
function currentGoal() {
  if (game.phase === 'sneak') return { x: 0, z: 2.2 };
  const remaining = seals.filter((seal) => !seal.lit).map((seal) => seal.position);
  remaining.sort((a, b) => distanceTo(a) - distanceTo(b));
  return remaining[0] ?? level.map.gate;
}

function createPilot() {
  let frame = 0;
  let isRolling = false;
  return () => {
    const goal = currentGoal();
    const isAtSeal = game.phase === 'flee' && game.sealsLit < 3 && distanceTo(goal) < 2.2;
    if (frame++ % 10 === 0) {
      fillDistances(goal.x, goal.z, field);
      if (isAtSeal) pressSeal();
    }
    if (isAtSeal) return { x: 0, z: 0, strength: 0 };

    // les jarres bloquent le passage : il les casse en roulant (roll() redemande une direction)
    const isBlocked = jars.some((jar) => !jar.broken && distanceTo(jar) < 1.3);
    if (isBlocked && player.rollTime <= 0 && !isRolling) {
      isRolling = true;
      roll();
      isRolling = false;
    }
    const canSeeGoal =
      hasLineOfSight(player, goal, 0.5, true) ||
      (game.phase === 'sneak' && Math.hypot(player.x, player.z) < 5);
    const target = canSeeGoal ? goal : (nextWaypoint(player, field) ?? goal);
    const angle = Math.atan2(target.x - player.x, target.z - player.z);
    return {
      x: Math.sin(angle),
      z: Math.cos(angle),
      strength: 1,
      sprint: game.phase === 'flee' && distanceTo(mynthos) < 16,
    };
  };
}

function playOneGame() {
  startGame();
  // un nouveau niveau à chaque partie
  generateLevel();
  game.phase = 'menu';
  startGame();
  for (let time = 0; time < MAX_DURATION; time += STEP) {
    if (game.phase === 'win' || game.phase === 'lose') break;
    step(STEP);
    if (game.phase === 'sneak' && Math.hypot(player.x, player.z) < 3) stealParadise();
  }
  const result = { win: 'gagné', lose: 'perdu' }[game.phase] ?? 'COINCÉ';
  return { result, secondes: Math.round(game.fleeTime), score: game.finalScore };
}

/** Joue plusieurs parties en accéléré et affiche les résultats dans la console. */
export function autoPlay(count = 10) {
  game.autopilot = true;
  game.botInput = createPilot();
  const results = Array.from({ length: count }, playOneGame);
  game.autopilot = false;
  game.botInput = null;
  console.table(results);
  return results;
}
