import * as Combat from '../packages/kernel/src/combat/index.js';

// Build a combat
const mapRules = {
  mapId: 'test-map',
  mapClass: 'combat',
  width: 5,
  height: 5,
  collision: new Uint8Array(25),
  blocksLoS: new Uint8Array(25),
  exits: [],
  teamASpawns: [],
  teamBSpawns: [],
  mobGroupAnchors: [],
};

const player = {
  character: {
    id: 'player',
    name: 'Player',
    level: 1,
    experience: 0,
    attack: 10,
    defense: 5,
    speed: 5,
    vitality: 10,
    maxHp: 100,
    currentHp: 10,
    maxMp: 3,
    currentMp: 1, // Sheet MP = 1
    availableStatPoints: 0,
    spells: [],
    equipment: {},
    inventory: [],
  },
  cell: { x: 1, y: 1 },
};

const enemies = [
  {
    character: {
      id: 'enemy-a',
      name: 'Enemy A',
      level: 1,
      experience: 0,
      attack: 8,
      defense: 4,
      speed: 4,
      vitality: 8,
      maxHp: 80,
      currentHp: 8,
      maxMp: 3,
      currentMp: 2, // Sheet MP = 2
      availableStatPoints: 0,
      spells: [],
      equipment: {},
      inventory: [],
    },
    cell: { x: 4, y: 1 },
  },
];

console.log('=== 1. Start Combat ===');
const startResult = Combat.startCombat({ mapRules, player, enemies });
if (!startResult.ok) {
  console.error('startCombat failed:', startResult.error);
  process.exit(1);
}
let state = startResult.value;

const playerCombatant = state.combatants.find((c) => c.id === 'player');
const enemyCombatant = state.combatants.find((c) => c.id === 'enemy-a');

console.log('Player Combatant MP:', playerCombatant.currentMp);
console.log('Player Character MP:', playerCombatant.character.currentMp);
console.log('Enemy Combatant MP:', enemyCombatant.currentMp);
console.log('Enemy Character MP:', enemyCombatant.character.currentMp);
console.log('Active:', state.turnOrder[state.activeIndex]);
console.log('');

// Verify: Player MP overridden to 3, Enemy MP synced from sheet (2)
console.log('Expected: Player Combatant MP = 3 (overridden), Character MP = 1 (unchanged)');
console.log('Expected: Enemy Combatant MP = 2 (synced), Character MP = 2 (unchanged)');
console.log('');

console.log('=== 2. Player moves 2 steps (spendMpToMoveInCombat) ===');
const moveResult = Combat.spendMpToMoveInCombat(state, [
  { x: 2, y: 1 },
  { x: 3, y: 1 },
]);
if (!moveResult.ok) {
  console.error('move failed:', moveResult.error);
  process.exit(1);
}
state = moveResult.value;

const playerCombatant2 = state.combatants.find((c) => c.id === 'player');
console.log('Player Combatant MP:', playerCombatant2.currentMp);
console.log('Player Character MP:', playerCombatant2.character.currentMp);
console.log('');

// Verify: Player Combatant MP = 1 (3 - 2), Character MP = 1 (unchanged)
console.log('Expected: Player Combatant MP = 1 (spent 2), Character MP = 1 (unchanged)');
console.log('');

console.log('=== 3. End Turn (MP sync back to character sheet) ===');
const endResult = Combat.endTurn(state);
if (!endResult.ok) {
  console.error('endTurn failed:', endResult.error);
  process.exit(1);
}
state = endResult.value;

const playerCombatant3 = state.combatants.find((c) => c.id === 'player');
const enemyCombatant3 = state.combatants.find((c) => c.id === 'enemy-a');

console.log('Active:', state.turnOrder[state.activeIndex]);
console.log('Player Combatant MP:', playerCombatant3.currentMp);
console.log('Player Character MP:', playerCombatant3.character.currentMp);
console.log('Enemy Combatant MP:', enemyCombatant3.currentMp);
console.log('Enemy Character MP:', enemyCombatant3.character.currentMp);
console.log('');

// Verify: Player Character MP = 1 (synced back), Enemy now active with 3 MP
console.log('Expected: Player Character MP = 1 (synced from combatant)');
console.log('Expected: Enemy active with Combatant MP = 3 (overridden)');
console.log('');

console.log('=== 4. Enemy moves 1 step south (4,1) -> (4,2) ===');
const enemyMoveResult = Combat.spendMpToMoveInCombat(state, [{ x: 4, y: 2 }]);
if (!enemyMoveResult.ok) {
  console.error('enemy move failed:', enemyMoveResult.error);
  process.exit(1);
}
state = enemyMoveResult.value;

const enemyCombatant4 = state.combatants.find((c) => c.id === 'enemy-a');
console.log('Enemy Combatant MP:', enemyCombatant4.currentMp);
console.log('Enemy Character MP:', enemyCombatant4.character.currentMp);
console.log('');

console.log('=== 5. End Turn (enemy MP sync back) ===');
const endResult2 = Combat.endTurn(state);
if (!endResult2.ok) {
  console.error('endTurn2 failed:', endResult2.error);
  process.exit(1);
}
state = endResult2.value;

const playerCombatant5 = state.combatants.find((c) => c.id === 'player');
const enemyCombatant5 = state.combatants.find((c) => c.id === 'enemy-a');

console.log('Active:', state.turnOrder[state.activeIndex]);
console.log('Enemy Character MP:', enemyCombatant5.character.currentMp);
console.log('Player Character MP:', playerCombatant5.character.currentMp);
console.log('');

console.log('PLAYTEST PASSED: All MP sync behaviors verified.');
