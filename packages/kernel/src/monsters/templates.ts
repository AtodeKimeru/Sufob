/**
 * Monster template catalog and instantiation (SUF-10).
 *
 * Provides MVP monster templates with full BaseStats and a factory function
 * to create Character instances from templates.
 */

import type { Character, CharacterName } from '../character/character';

/**
 * BaseStats — 36 integer fields representing the complete stat block
 * for a monster template. All values are integers as per fixture.
 */
export type BaseStats = {
  readonly hp: number;
  readonly mp: number;
  readonly ap: number;
  readonly wp: number;
  readonly mpMax: number;
  readonly apMax: number;
  readonly wpMax: number;
  readonly initiative: number;
  readonly prospecting: number;
  readonly wisdom: number;
  readonly vitality: number;
  readonly strength: number;
  readonly intelligence: number;
  readonly chance: number;
  readonly agility: number;
  readonly range: number;
  readonly dodgeAp: number;
  readonly dodgeMp: number;
  readonly tackleBlock: number;
  readonly tackleEvade: number;
  readonly damageBonus: number;
  readonly damageReduction: number;
  readonly criticalDamageBonus: number;
  readonly criticalResistance: number;
  readonly pushDamageBonus: number;
  readonly pushDamageReduction: number;
  readonly neutralResistance: number;
  readonly earthResistance: number;
  readonly fireResistance: number;
  readonly waterResistance: number;
  readonly airResistance: number;
  readonly neutralDamageBonus: number;
  readonly earthDamageBonus: number;
  readonly fireDamageBonus: number;
  readonly waterDamageBonus: number;
  readonly airDamageBonus: number;
};

/**
 * MonsterTemplate — immutable template definition.
 * Maps 1:1 with the fixture cases.
 */
export type MonsterTemplate = {
  readonly id: string;
  readonly level: number;
  readonly stats: BaseStats;
  readonly spells: readonly string[];
};

/**
 * Internal map of template id -> MonsterTemplate.
 * Populated with MVP entries: goblin, goblin-archer, orc, slime.
 */
const monsterTemplates = new Map<string, MonsterTemplate>();

/**
 * MVP Monster Templates
 * Source of truth: fixtures/world/monster-templates.json
 */

// Goblin (L1)
monsterTemplates.set('goblin', {
  id: 'goblin',
  level: 1,
  stats: {
    hp: 30,
    mp: 10,
    ap: 6,
    wp: 4,
    mpMax: 10,
    apMax: 6,
    wpMax: 4,
    initiative: 5,
    prospecting: 10,
    wisdom: 5,
    vitality: 5,
    strength: 6,
    intelligence: 4,
    chance: 5,
    agility: 8,
    range: 1,
    dodgeAp: 2,
    dodgeMp: 1,
    tackleBlock: 1,
    tackleEvade: 2,
    damageBonus: 1,
    damageReduction: 1,
    criticalDamageBonus: 1,
    criticalResistance: 1,
    pushDamageBonus: 1,
    pushDamageReduction: 1,
    neutralResistance: 1,
    earthResistance: 5,
    fireResistance: 1,
    waterResistance: 1,
    airResistance: 1,
    neutralDamageBonus: 1,
    earthDamageBonus: 1,
    fireDamageBonus: 1,
    waterDamageBonus: 1,
    airDamageBonus: 1,
  },
  spells: ['spell-strike'],
});

// Goblin Archer (L1)
monsterTemplates.set('goblin-archer', {
  id: 'goblin-archer',
  level: 1,
  stats: {
    hp: 25,
    mp: 8,
    ap: 6,
    wp: 4,
    mpMax: 8,
    apMax: 6,
    wpMax: 4,
    initiative: 7,
    prospecting: 10,
    wisdom: 4,
    vitality: 4,
    strength: 4,
    intelligence: 5,
    chance: 6,
    agility: 10,
    range: 4,
    dodgeAp: 3,
    dodgeMp: 2,
    tackleBlock: 1,
    tackleEvade: 3,
    damageBonus: 1,
    damageReduction: 1,
    criticalDamageBonus: 2,
    criticalResistance: 1,
    pushDamageBonus: 1,
    pushDamageReduction: 1,
    neutralResistance: 1,
    earthResistance: 1,
    fireResistance: 1,
    waterResistance: 1,
    airResistance: 5,
    neutralDamageBonus: 1,
    earthDamageBonus: 1,
    fireDamageBonus: 1,
    waterDamageBonus: 1,
    airDamageBonus: 2,
  },
  spells: ['spell-strike', 'spell-spark'],
});

// Orc (L2)
monsterTemplates.set('orc', {
  id: 'orc',
  level: 2,
  stats: {
    hp: 60,
    mp: 8,
    ap: 5,
    wp: 3,
    mpMax: 8,
    apMax: 5,
    wpMax: 3,
    initiative: 3,
    prospecting: 5,
    wisdom: 4,
    vitality: 10,
    strength: 10,
    intelligence: 3,
    chance: 4,
    agility: 4,
    range: 1,
    dodgeAp: 1,
    dodgeMp: 1,
    tackleBlock: 3,
    tackleEvade: 1,
    damageBonus: 3,
    damageReduction: 2,
    criticalDamageBonus: 1,
    criticalResistance: 2,
    pushDamageBonus: 2,
    pushDamageReduction: 2,
    neutralResistance: 10,
    earthResistance: 5,
    fireResistance: 1,
    waterResistance: 1,
    airResistance: 1,
    neutralDamageBonus: 1,
    earthDamageBonus: 3,
    fireDamageBonus: 1,
    waterDamageBonus: 1,
    airDamageBonus: 1,
  },
  spells: ['spell-strike', 'spell-burst'],
});

// Slime (L1)
monsterTemplates.set('slime', {
  id: 'slime',
  level: 1,
  stats: {
    hp: 45,
    mp: 5,
    ap: 4,
    wp: 2,
    mpMax: 5,
    apMax: 4,
    wpMax: 2,
    initiative: 2,
    prospecting: 5,
    wisdom: 3,
    vitality: 8,
    strength: 3,
    intelligence: 6,
    chance: 3,
    agility: 3,
    range: 1,
    dodgeAp: 1,
    dodgeMp: 1,
    tackleBlock: 2,
    tackleEvade: 1,
    damageBonus: 1,
    damageReduction: 2,
    criticalDamageBonus: 1,
    criticalResistance: 1,
    pushDamageBonus: 1,
    pushDamageReduction: 3,
    neutralResistance: 5,
    earthResistance: 10,
    fireResistance: 5,
    waterResistance: 10,
    airResistance: 5,
    neutralDamageBonus: 1,
    earthDamageBonus: 2,
    fireDamageBonus: 1,
    waterDamageBonus: 2,
    airDamageBonus: 1,
  },
  spells: ['spell-strike'],
});

/**
 * Look up a monster template by id.
 * @param id Template id (e.g., "goblin", "orc")
 * @returns MonsterTemplate or undefined if not found
 */
export function getMonsterTemplate(id: string): MonsterTemplate | undefined {
  return monsterTemplates.get(id);
}

/**
 * Instantiate a Character from a resolved monster template.
 * @param template The monster template to instantiate
 * @param instanceId Unique instance id for this character (e.g., "goblin-001")
 * @returns Character with all fields populated from template
 */
export function instantiateMonsterCharacter(
  template: MonsterTemplate,
  instanceId: string
): Character {
  const { stats, level, spells } = template;

  return {
    id: instanceId,
    name: `${template.id}-${instanceId}` as CharacterName,
    level,
    experience: 0,
    attack: stats.strength,
    defense: stats.agility,
    speed: stats.agility,
    vitality: stats.vitality,
    maxHp: stats.hp,
    currentHp: stats.hp,
    maxMp: stats.mpMax,
    currentMp: stats.mp,
    availableStatPoints: 0,
    spells,
    equipment: {},
    inventory: [],
    // SUF-10 monster-specific fields
    templateId: template.id,
    team: 'B',
    isPlayer: false,
    currentAp: stats.ap,
    currentWp: stats.wp,
    spellXp: {},
    position: { x: 0, y: 0 },
  };
}

/**
 * Create a Character instance from a monster template.
 * @param templateId The monster template id (e.g., "goblin")
 * @param instanceId Unique instance id for this character (e.g., "goblin-001")
 * @returns Character with all fields populated from template
 * @throws Error if templateId not found
 */
export function createMonsterCharacter(templateId: string, instanceId: string): Character {
  const template = monsterTemplates.get(templateId);
  if (!template) {
    throw new Error(`Monster template not found: ${templateId}`);
  }

  return instantiateMonsterCharacter(template, instanceId);
}

/**
 * Exported for read-only access to all templates (e.g., debugging, listing).
 * Do not mutate the returned map.
 */
export { monsterTemplates };
