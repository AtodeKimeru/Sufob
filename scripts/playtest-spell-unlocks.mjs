import { listKnownSpells, awardXp, createCharacter } from '../packages/kernel/src/index.js';

console.log('=== SUF-12 Headless Playtest ===\n');

// Step 1: Create a character
console.log('Step 1: Create a character');
const createResult = createCharacter('Aeliana');
if (!createResult.ok) {
  console.error('Failed to create character:', createResult.error);
  process.exit(1);
}
let character = createResult.value;
console.log('Character created:', character.name);
console.log('Initial spells:', character.spells);
console.log('Initial level:', character.level);
console.log();

// Step 2: Award XP to level 9
console.log('Step 2: Award XP to reach level 9');
// Need 100 XP per level, so for levels 1->9 we need XP that gives us 8 levels
// 8 levels * 100 = 800 XP minimum, but let's use 3600 to cross all thresholds
const awardResult = awardXp(character, 3600);
if (!awardResult.ok) {
  console.error('Failed to award XP:', awardResult.error);
  process.exit(1);
}
character = awardResult.value;
console.log('After awarding 3600 XP:');
console.log('Level:', character.level);
console.log('Spells:', character.spells);
console.log();

// Step 3: Call listKnownSpells
console.log('Step 3: Query known spells');
const knownSpells = listKnownSpells(character);
console.log('Known spells (in catalog order):');
knownSpells.forEach((s) => {
  console.log(`  - ${s.id}: ${s.name} (${s.apCost} AP)`);
});

// Verify expected output
const expectedSpells = [
  { id: 'spell-strike', name: 'Strike', apCost: 3 },
  { id: 'spell-spark', name: 'Spark', apCost: 3 },
  { id: 'spell-mend', name: 'Mend', apCost: 4 },
  { id: 'spell-shove', name: 'Shove', apCost: 2 },
  { id: 'spell-burst', name: 'Burst', apCost: 4 },
];

console.log();
console.log('=== Verification ===');
const isCorrect = JSON.stringify(knownSpells) === JSON.stringify(expectedSpells);
if (isCorrect) {
  console.log('✓ Output matches expected 5 known spells in catalog order');
  console.log(
    '✓ All spell IDs present: spell-strike, spell-spark, spell-mend, spell-shove, spell-burst'
  );
  console.log('✓ All AP costs correct: 3, 3, 4, 2, 4');
} else {
  console.log('✗ Output does not match expected');
  console.log('Expected:', JSON.stringify(expectedSpells, null, 2));
  console.log('Got:', JSON.stringify(knownSpells, null, 2));
  process.exit(1);
}
