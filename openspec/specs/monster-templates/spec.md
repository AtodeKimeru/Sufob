# monster-templates Specification

## Purpose

Provides a pure TypeScript catalog of monster templates with base stats, level, and spells, enabling deterministic instantiation of Character enemies for overworld mob groups from MobGroupAnchor.monsterTemplateIds.

## Requirements

### Requirement: Monster template catalog defines base stats and spells
The kernel SHALL provide a `MonsterTemplate` type with `id: string`, `level: number`, `stats: BaseStats`, and `spells: readonly string[]` where `BaseStats` contains `hp: number`, `mp: number`, `ap: number`, `wp: number`, `mpMax: number`, `apMax: number`, `wpMax: number`, `initiative: number`, `prospecting: number`, `wisdom: number`, `vitality: number`, `strength: number`, `intelligence: number`, `chance: number`, `agility: number`, `range: number`, `dodgeAp: number`, `dodgeMp: number`, `tackleBlock: number`, `tackleEvade: number`, `damageBonus: number`, `damageReduction: number`, `criticalDamageBonus: number`, `criticalResistance: number`, `pushDamageBonus: number`, `pushDamageReduction: number`, `neutralResistance: number`, `earthResistance: number`, `fireResistance: number`, `waterResistance: number`, `airResistance: number`, `neutralDamageBonus: number`, `earthDamageBonus: number`, `fireDamageBonus: number`, `waterDamageBonus: number`, `airDamageBonus: number`. All fields are integers. The catalog SHALL include MVP templates: `goblin`, `goblin-archer`, `orc`, `slime`.

#### Scenario: Template lookup by id returns correct template
- **WHEN** `getMonsterTemplate("goblin")` is called
- **THEN** it returns a `MonsterTemplate` with `id: "goblin"`, `level: 1`, and all `BaseStats` fields as integers

#### Scenario: Unknown template id returns undefined
- **WHEN** `getMonsterTemplate("unknown")` is called
- **THEN** it returns `undefined`

### Requirement: Create monster character from template with deterministic instance id
The kernel SHALL provide `createMonsterCharacter(templateId: string, instanceId: string)` returning a `Character` with `id = instanceId`, `name = \`${templateId}-${instanceId}\``, `templateId`, `level` from the template, `experience = 0`, `attack = stats.strength`, `defense = stats.agility`, `speed = stats.agility`, `vitality = stats.vitality`, `maxHp = stats.hp`, `currentHp = stats.hp`, `maxMp = stats.mpMax`, `currentMp = stats.mp`, `currentAp = stats.ap`, `currentWp = stats.wp`, `availableStatPoints = 0`, `spells` from `template.spells`, `equipment: {}`, `inventory: []`, `spellXp: {}`, `position: { x: 0, y: 0 }`, `team: "B"`, `isPlayer: false`. The function SHALL throw if `templateId` is not in the catalog.

#### Scenario: Create goblin character with deterministic id
- **WHEN** `createMonsterCharacter("goblin", "goblin-camp-0")` is called
- **THEN** it returns a `Character` with `id: "goblin-camp-0"`, `templateId: "goblin"`, `level: 1`, `team: "B"`, `isPlayer: false`, `currentHp = stats.hp`, and `spells` containing goblin spells

#### Scenario: Create multiple characters from same template with different instance ids
- **WHEN** `createMonsterCharacter("goblin", "camp-0")` and `createMonsterCharacter("goblin", "camp-1")` are called
- **THEN** both return `Character` with same base stats but different `id` ("camp-0" and "camp-1")

#### Scenario: Unknown template id throws
- **WHEN** `createMonsterCharacter("unknown", "id")` is called
- **THEN** it throws an error
