import * as Combat from '../packages/kernel/src/combat/index.js';
import { createCharacter } from '../packages/kernel/src/character/creation.js';

console.log('=== DOFUS-style RPG Fight Demo ===\n');

// Create arena map
const width = 6;
const height = 6;
const cellCount = width * height;
const collision = new Uint8Array(cellCount);
collision[2 * width + 2] = 1;
collision[4 * width + 3] = 1;
const blocksLoS = new Uint8Array(cellCount);
blocksLoS[3 * width + 3] = 1;

const mapRules = {
  mapId: 'arena-demo',
  mapClass: 'combat' as const,
  width,
  height,
  collision,
  blocksLoS,
  exits: [],
  teamASpawns: [{ x: 1, y: 2 }],
  teamBSpawns: [{ x: 4, y: 3 }],
  mobGroupAnchors: [],
};

// Create player
const playerBase = createCharacter('Player');
if (!playerBase.ok) throw new Error(playerBase.error);
const player = {
  ...playerBase.value,
  id: 'player-1',
  name: 'Player' as const,
  level: 1,
  attack: 10,
  defense: 5,
  speed: 5,
  vitality: 10,
  maxHp: 10,
  currentHp: 10,
  maxMp: 3,
  currentMp: 3,
  spells: ['spell-strike', 'spell-shove'],
};

// Create enemy
const enemyBase = createCharacter('Goblin');
if (!enemyBase.ok) throw new Error(enemyBase.error);
const enemy = {
  ...enemyBase.value,
  id: 'goblin-1',
  name: 'Goblin' as const,
  level: 1,
  attack: 10,
  defense: 5,
  speed: 5,
  vitality: 10,
  maxHp: 10,
  currentHp: 10,
  maxMp: 3,
  currentMp: 3,
  spells: ['spell-strike'],
};

console.log('Map:', mapRules.mapId);
console.log('Player: 10 HP, 3 MP, spells: strike (3 AP), shove (2 AP)');
console.log('Goblin: 10 HP, 3 MP, spells: strike (3 AP)');
console.log();

// Start combat
const startResult = Combat.startCombat({
  mapRules,
  player: { character: player, cell: { x: 1, y: 2 } },
  enemies: [{ character: enemy, cell: { x: 4, y: 3 } }],
});

if (!startResult.ok) {
  console.log('Error:', startResult.error);
  process.exit(1);
}

let state = startResult.value;

// Simulate combat - player attacks then ends turn, enemy attacks then ends turn
for (let i = 0; i < 10; i++) {
  const activeId = state.turnOrder[state.activeIndex];

  console.log('Round', state.round, '- Active:', activeId);
  const playerState = state.combatants.find((c) => c.id === 'player-1');
  const goblinState = state.combatants.find((c) => c.id === 'goblin-1');
  console.log('  Player:', playerState?.character.currentHp, 'HP,', playerState?.currentAp, 'AP');
  console.log('  Goblin:', goblinState?.character.currentHp, 'HP,', goblinState?.currentAp, 'AP');

  // Check outcome
  try {
    const outcome = Combat.evaluateCombat(state);
    if (outcome.ok) {
      console.log('\n=== COMBAT RESULT ===');
      if (outcome.value === 'victory') {
        console.log('Player VICTORY! Goblin defeated!');
      } else if (outcome.value === 'defeat') {
        console.log('Player DEFEAT!');
      }
      break;
    }
  } catch {
    console.log('Combat ongoing');
  }

  // Player attacks then ends turn
  if (activeId === 'player-1') {
    const result = Combat.castSpell(state, 'spell-strike', 'goblin-1');
    if (result.ok) {
      state = result.value;
      console.log('  Player strikes Goblin!');
    }
    const endResult = Combat.endTurn(state);
    if (endResult.ok) {
      state = endResult.value;
    }
  } else {
    // Enemy turn: cast spell then end turn
    const enemyResult = Combat.runEnemyTurn(state);
    if (enemyResult.ok) {
      state = enemyResult.value.state;
      console.log('  Goblin attacks Player!');
      const endResult = Combat.endTurn(state);
      if (endResult.ok) {
        state = endResult.value;
      }
    } else {
      console.log('  Enemy turn error:', enemyResult.error);
    }
  }
}

console.log('\n=== Fight completed! ===');
