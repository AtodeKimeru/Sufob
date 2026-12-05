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

The kernel SHALL preserve all character fields except `level`, `experience`, and `availableStatPoints`. The `id`, `name`, `attack`, `defense`, `speed`, `vitality`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, `spells`, and `equipment` fields remain unchanged. Level-up SHALL NOT refill `currentHp` or `currentMp` and SHALL NOT raise `maxHp` or `maxMp`.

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
