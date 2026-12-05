# progression delta: reconcile-grid-primitives

## MODIFIED Requirements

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
