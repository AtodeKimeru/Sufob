# Progression Specification

## Purpose

Defines character progression rules: XP accumulation, level thresholds, the level cap, and stat points granted on level-up. Allows the kernel to transform a character's experience and level deterministically without combat wiring or state mutations.

## Requirements

### Requirement: Character gains XP and crosses a level threshold

The kernel SHALL accept a character and an XP amount, compare the resulting total experience to the threshold for the next level, and return a character at the new level with stat points granted, or return the same character if the threshold was not crossed.

#### Scenario: XP below threshold keeps current level
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 50 XP
- **THEN** the character remains at level 1 with 50 experience and 0 availableStatPoints

#### Scenario: XP reaching exact threshold triggers level-up
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 100 XP (the threshold for level 1→2)
- **THEN** the character advances to level 2 with 0 experience and 5 availableStatPoints

#### Scenario: XP exceeding threshold carries over to next level
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 150 XP
- **THEN** the character advances to level 2 with 50 experience (overflow) and 5 availableStatPoints

#### Scenario: One award crosses multiple level thresholds
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 400 XP
- **THEN** the character advances to level 3 with 0 experience and 10 availableStatPoints (5 per level for levels 1→2 and 2→3)

#### Scenario: Stat points add to existing availableStatPoints
- **GIVEN** a character at level 2 with 50 experience and 3 availableStatPoints
- **WHEN** the kernel applies 150 XP (reaching level 3 threshold at 200 total)
- **THEN** the character is at level 3 with 0 experience and 8 availableStatPoints (3 + 5)

### Requirement: Level cap at 10 stops progression

The kernel SHALL not advance a character beyond level 10. XP applied at level 10 is accepted but does not increase level or grant stat points; the experience accumulates and can be queried but has no effect.

#### Scenario: XP at level 10 accumulates without level increase
- **GIVEN** a character at level 10 with 450 experience (at the threshold for the next level, if it existed)
- **WHEN** the kernel applies 100 XP
- **THEN** the character remains at level 10 with 550 experience and 0 new availableStatPoints

#### Scenario: Character at level 9 approaching cap with large award
- **GIVEN** a character at level 9 with 0 experience
- **WHEN** the kernel applies 2000 XP
- **THEN** the character advances to level 10 with 1100 experience (900 to reach level 10, 1100 overflow) and 5 availableStatPoints

### Requirement: Invalid XP amounts are rejected

The kernel SHALL reject non-positive, non-finite, or unsafe XP amounts and return a rejection result with a specific error message. The input character is never mutated.

#### Scenario: Zero XP is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 0 XP
- **THEN** the result is `{ ok: false, error: "XP amount must be positive" }`

#### Scenario: Negative XP is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies -10 XP
- **THEN** the result is `{ ok: false, error: "XP amount must be positive" }`

#### Scenario: NaN is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies NaN
- **THEN** the result is `{ ok: false, error: "XP amount must be a finite integer" }`

#### Scenario: Infinity is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies Infinity
- **THEN** the result is `{ ok: false, error: "XP amount must be a finite integer" }`

#### Scenario: Non-integer XP is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 50.5
- **THEN** the result is `{ ok: false, error: "XP amount must be an integer" }`

#### Scenario: Unsafe integer is rejected
- **GIVEN** a character at level 1 with 0 experience
- **WHEN** the kernel applies 2^53 (unsafe)
- **THEN** the result is `{ ok: false, error: "XP amount must be a safe integer" }`

#### Scenario: Experience overflow is rejected
- **GIVEN** a character at level 10 with 2^53 - 1 experience
- **WHEN** the kernel applies 1 XP
- **THEN** the result is `{ ok: false, error: "Experience would exceed safe integer limit" }`

### Requirement: Unchanged character fields

The kernel SHALL preserve all character fields except `level`, `experience`, `availableStatPoints`, and `spells`. `spells` changes only by the append defined in *Level-up unlocks spells from the catalog*; an award that crosses no spell `unlockLevel` leaves `spells` unchanged. The `id`, `name`, `attack`, `defense`, `speed`, `vitality`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, and `equipment` fields remain unchanged. Level-up SHALL NOT refill `currentHp` or `currentMp` and SHALL NOT raise `maxHp` or `maxMp`.

#### Scenario: Character identity and stats are immutable
- **GIVEN** a character with id "char-0001", name "Aeliana", attack 10, defense 10, speed 10, vitality 10, maxHp 10, currentHp 7, maxMp 3, currentMp 2, spells ["spell-01"], equipment { "weapon": "sword-01" }
- **WHEN** the kernel applies 100 XP (triggering a level-up to level 2)
- **THEN** the returned character has the same id, name, attack, defense, speed, vitality, maxHp, currentHp, maxMp, currentMp, spells, and equipment

#### Scenario: MP is carried over when no level-up occurs
- **GIVEN** a character at level 1 with 0 experience, maxMp 3, currentMp 3
- **WHEN** the kernel applies 50 XP
- **THEN** the returned character has level 1, experience 50, maxMp 3, currentMp 3

### Requirement: Operation never throws

The kernel SHALL return a result object for every input, including invalid amounts. No exception path exists.

#### Scenario: Invalid input does not throw
- **GIVEN** a character at level 1
- **WHEN** the kernel applies a string "not a number" as XP
- **THEN** the call returns without throwing and the result's ok is false

### Requirement: Static immutable spell catalog

The kernel SHALL expose one static catalog of exactly five spells that it never mutates. Each entry carries `id`, `name`, `apCost`, and `unlockLevel`: `spell-strike` (Strike, 3 AP, level 1), `spell-spark` (Spark, 3 AP, level 3), `spell-mend` (Mend, 4 AP, level 5), `spell-shove` (Shove, 2 AP, level 7), `spell-burst` (Burst, 4 AP, level 9). Catalog order is ascending `unlockLevel`, then ascending `id`. `getSpell(spellId)` SHALL return the matching entry, or `undefined` when no entry matches.

#### Scenario: Catalog contains exactly the five defined entries
- **GIVEN** the kernel's spell catalog
- **WHEN** the catalog is read
- **THEN** it contains exactly the ids `spell-strike`, `spell-spark`, `spell-mend`, `spell-shove`, and `spell-burst`
- **THEN** the entries have names Strike, Spark, Mend, Shove, and Burst
- **THEN** their `apCost` values are 3, 3, 4, 2, and 4
- **THEN** their `unlockLevel` values are 1, 3, 5, 7, and 9
- **THEN** the entries are in catalog order

#### Scenario: Lookup returns the matching entry
- **GIVEN** the spell id `spell-mend`
- **WHEN** `getSpell` is called
- **THEN** it returns `{ id: "spell-mend", name: "Mend", apCost: 4, unlockLevel: 5 }`

#### Scenario: Lookup of an unknown id returns undefined
- **GIVEN** the spell id `spell-unknown`
- **WHEN** `getSpell` is called
- **THEN** it returns `undefined` without throwing (the JSON fixture records `null` for the absent value)

### Requirement: Level-up unlocks spells from the catalog

When `awardXp` raises a character's level, it SHALL append the `id` of every catalog spell with an `unlockLevel` above the pre-award level and at or below the post-award level, in catalog order. An id already present in `character.spells` is not appended, and existing ids keep their positions. An award that does not raise the level, including any award at level 10, appends nothing; already reached spells are never appended. XP, level, stat-point, and invalid-XP rules are otherwise unchanged.

#### Scenario: Exact-threshold award unlocks the crossed spell
- **GIVEN** a level 2 character with 0 experience, 0 availableStatPoints, and `spells` ["spell-strike"]
- **WHEN** the kernel applies 200 XP (the threshold for level 2→3)
- **THEN** the character is at level 3 with 0 experience and 5 availableStatPoints
- **THEN** `spells` is ["spell-strike", "spell-spark"]
- **THEN** every other field is unchanged

#### Scenario: Multi-level award unlocks every crossed spell
- **GIVEN** a level 1 character with 0 experience and `spells` ["spell-strike"]
- **WHEN** the kernel applies 1000 XP (levels 1→2→3→4→5)
- **THEN** the character is at level 5 with 0 experience and 20 availableStatPoints
- **THEN** `spells` is ["spell-strike", "spell-spark", "spell-mend"]

#### Scenario: One award appends all crossed spells in catalog order
- **GIVEN** a level 1 character with 0 experience and `spells` ["spell-strike"]
- **WHEN** the kernel applies 3600 XP (levels 1→9)
- **THEN** the character is at level 9 with 0 experience and 40 availableStatPoints
- **THEN** `spells` is ["spell-strike", "spell-spark", "spell-mend", "spell-shove", "spell-burst"], in that order

#### Scenario: Already known spell is not duplicated
- **GIVEN** a level 2 character with 0 experience and `spells` ["spell-strike", "spell-spark"]
- **WHEN** the kernel applies 200 XP
- **THEN** the character is at level 3 and `spells` remains ["spell-strike", "spell-spark"]

#### Scenario: Previously reached spells are not appended
- **GIVEN** a level 3 character with 0 experience and `spells` []
- **WHEN** the kernel applies 300 XP (the threshold for level 3→4)
- **THEN** the character is at level 4 and `spells` remains []

#### Scenario: Previously known ids keep their positions
- **GIVEN** a level 1 character with 0 experience and `spells` ["spell-mend"]
- **WHEN** the kernel applies 1000 XP (levels 1→5)
- **THEN** the character is at level 5 and `spells` is ["spell-mend", "spell-spark"]

#### Scenario: Award at level cap appends no spell
- **GIVEN** a level 10 character with 500 experience and `spells` []
- **WHEN** the kernel applies 100 XP
- **THEN** the character remains at level 10 with 600 experience and 0 availableStatPoints
- **THEN** `spells` remains []

#### Scenario: Invalid XP is rejected before any unlock
- **GIVEN** a level 2 character with 199 experience and `spells` ["spell-strike"]
- **WHEN** the kernel applies 0 XP
- **THEN** the result is `{ ok: false, error: "XP amount must be positive" }`
- **THEN** no spell unlock is applied

### Requirement: Known spells are queried in catalog order

`listKnownSpells(character)` SHALL be a pure query returning a new array with one entry per catalog spell whose `id` appears in `character.spells`, in catalog order (ascending `unlockLevel`, then ascending `id`), independent of the order stored in `character.spells`. Each entry carries exactly `id`, `name`, and `apCost`. Duplicate stored ids yield one entry, ids absent from the catalog are ignored and never throw, and the character's level is not consulted. The query never mutates its input.

#### Scenario: Query returns catalog order with id, name, and apCost
- **GIVEN** a level 5 character with `spells` ["spell-shove", "spell-strike", "spell-mend"]
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[{ id: "spell-strike", name: "Strike", apCost: 3 }, { id: "spell-mend", name: "Mend", apCost: 4 }, { id: "spell-shove", name: "Shove", apCost: 2 }]`

#### Scenario: Query ignores ids absent from the catalog
- **GIVEN** a level 2 character with `spells` ["spell-strike", "spell-unknown", "spell-spark"]
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[{ id: "spell-strike", name: "Strike", apCost: 3 }, { id: "spell-spark", name: "Spark", apCost: 3 }]`
- **THEN** the call does not throw

#### Scenario: Query returns an empty array when no catalog spell is known
- **GIVEN** a level 1 character with `spells` []
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[]`

#### Scenario: Duplicate stored ids yield one entry
- **GIVEN** a character with `spells` ["spell-mend", "spell-mend"]
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[{ id: "spell-mend", name: "Mend", apCost: 4 }]`

#### Scenario: Query does not filter by character level
- **GIVEN** a level 1 character with `spells` ["spell-burst"]
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[{ id: "spell-burst", name: "Burst", apCost: 4 }]`

#### Scenario: Query does not mutate the character
- **GIVEN** a character with a non-empty `spells` list
- **WHEN** `listKnownSpells` is called twice
- **THEN** both results are deep-equal
- **THEN** the input character, including its `spells` array, is unchanged

### Requirement: Starting spell is seeded at character creation

`spell-strike` has `unlockLevel` 1 and is the only catalog spell at level 1. `createCharacter` SHALL seed a new character's `spells` with exactly `["spell-strike"]`, so a level-1 character starts with one known spell and needs no XP award to learn it. The seed is creation-time character state, not an `awardXp` backfill, and no other spell is present.

#### Scenario: Created level-1 character starts with spell-strike
- **GIVEN** the name "Aeliana"
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is true and its `level` is 1
- **THEN** its `spells` is ["spell-strike"]
- **THEN** no other spell id is present

#### Scenario: Starting spell is queryable without XP
- **GIVEN** a character created with the name "Aeliana" and no XP award
- **WHEN** `listKnownSpells` is called
- **THEN** the result is `[{ id: "spell-strike", name: "Strike", apCost: 3 }]`
