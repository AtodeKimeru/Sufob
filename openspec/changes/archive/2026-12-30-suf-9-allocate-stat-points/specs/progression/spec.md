# Spec Delta

## ADDED Requirements

### Requirement: Allocate stat points to base stats

The kernel SHALL provide an operation `allocateStatPoints(character, stat, points)` that spends `character.availableStatPoints` to increase one of the four base attributes: `'vitality'`, `'attack'`, `'defense'`, or `'speed'`. The conversion rate SHALL be strictly 1 point for +1 attribute value. On success, the chosen attribute is increased by `points`, `character.availableStatPoints` is decremented by `points`, and the result is returned in a tagged envelope `{ ok: true, value: Character }`.

#### Scenario: Allocate 1 point to vitality
- **GIVEN** a character at level 2 with 5 availableStatPoints, vitality 10, maxHp 10, currentHp 7
- **WHEN** the kernel allocates 1 point to "vitality"
- **THEN** the result is ok with vitality 11, maxHp 11, currentHp 7, and availableStatPoints 4

#### Scenario: Allocate 1 point to attack
- **GIVEN** a character at level 2 with 5 availableStatPoints, attack 10
- **WHEN** the kernel allocates 1 point to "attack"
- **THEN** the result is ok with attack 11, availableStatPoints 4, and all other base stats unchanged

#### Scenario: Allocate 1 point to defense
- **GIVEN** a character at level 2 with 5 availableStatPoints, defense 10
- **WHEN** the kernel allocates 1 point to "defense"
- **THEN** the result is ok with defense 11, availableStatPoints 4, and all other base stats unchanged

#### Scenario: Allocate 1 point to speed
- **GIVEN** a character at level 2 with 5 availableStatPoints, speed 10
- **WHEN** the kernel allocates 1 point to "speed"
- **THEN** the result is ok with speed 11, availableStatPoints 4, and all other base stats unchanged

#### Scenario: Allocate multiple points to vitality
- **GIVEN** a character at level 3 with 10 availableStatPoints, vitality 10, maxHp 10, currentHp 5
- **WHEN** the kernel allocates 4 points to "vitality"
- **THEN** the result is ok with vitality 14, maxHp 14, currentHp 5, and availableStatPoints 6

#### Scenario: Allocate multiple points to attack
- **GIVEN** a character at level 3 with 10 availableStatPoints, attack 10
- **WHEN** the kernel allocates 5 points to "attack"
- **THEN** the result is ok with attack 15, availableStatPoints 5, and all other base stats unchanged

#### Scenario: Allocate multiple points to defense
- **GIVEN** a character at level 3 with 10 availableStatPoints, defense 10
- **WHEN** the kernel allocates 3 points to "defense"
- **THEN** the result is ok with defense 13, availableStatPoints 7, and all other base stats unchanged

#### Scenario: Allocate multiple points to speed
- **GIVEN** a character at level 3 with 10 availableStatPoints, speed 10
- **WHEN** the kernel allocates 2 points to "speed"
- **THEN** the result is ok with speed 12, availableStatPoints 8, and all other base stats unchanged

#### Scenario: Exhaust available points down to zero
- **GIVEN** a character at level 2 with 5 availableStatPoints, attack 10
- **WHEN** the kernel allocates 5 points to "attack"
- **THEN** the result is ok with attack 15 and availableStatPoints 0

#### Scenario: Partial point spend leaving remaining points
- **GIVEN** a character at level 2 with 5 availableStatPoints, speed 10
- **WHEN** the kernel allocates 2 points to "speed"
- **THEN** the result is ok with speed 12 and availableStatPoints 3

### Requirement: Allocating vitality updates maxHp while preserving currentHp

When allocating $N$ points to `'vitality'`, the kernel SHALL increase `vitality` by $N$ and `maxHp` by $N$. Stored `currentHp` SHALL be preserved without healing the character, clamped to the range $[0, \text{maxHp}]$. Allocating points to `'attack'`, `'defense'`, or `'speed'` SHALL NOT alter `vitality`, `maxHp`, or `currentHp`.

#### Scenario: Vitality increase increases maxHp equally
- **GIVEN** a character with vitality 10, maxHp 10, currentHp 10, and 5 availableStatPoints
- **WHEN** the kernel allocates 3 points to "vitality"
- **THEN** the returned character has vitality 13 and maxHp 13

#### Scenario: Current HP is preserved and not healed on vitality allocation
- **GIVEN** a character with vitality 10, maxHp 10, currentHp 4, and 5 availableStatPoints
- **WHEN** the kernel allocates 2 points to "vitality"
- **THEN** the returned character has vitality 12, maxHp 12, and currentHp remains 4

#### Scenario: Non-vitality allocation leaves maxHp and currentHp unchanged
- **GIVEN** a character with vitality 10, maxHp 10, currentHp 6, attack 10, and 5 availableStatPoints
- **WHEN** the kernel allocates 3 points to "attack"
- **THEN** the returned character has attack 13, vitality 10, maxHp 10, and currentHp 6

### Requirement: Invalid stat allocation requests are rejected with stable error codes

The kernel SHALL reject invalid stat allocation calls and return `{ ok: false, error: StatAllocationError }`. Validation SHALL evaluate checks in strict order: first verifying that `stat` is one of `'vitality'`, `'attack'`, `'defense'`, or `'speed'` (`'invalid-stat-name'`), next verifying that `points` is a positive safe integer (`'invalid-stat-points-amount'`), and lastly verifying that `points <= character.availableStatPoints` (`'insufficient-stat-points'`).

#### Scenario: Error on invalid stat name intelligence
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 1 point to "intelligence"
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Error on invalid stat name wisdom
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 1 point to "wisdom"
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Error on empty string stat name
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 1 point to ""
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Error on invalid stat name mana
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 1 point to "mana"
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Error on zero points
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 0 points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on negative points
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates -1 points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on floating point amount
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 1.5 points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on NaN points amount
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates NaN points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on Infinity points amount
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates Infinity points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on unsafe integer points amount
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 2^53 points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

#### Scenario: Error on insufficient available points
- **GIVEN** a character at level 2 with 3 availableStatPoints
- **WHEN** the kernel allocates 5 points to "attack"
- **THEN** the result is `{ ok: false, error: "insufficient-stat-points" }`

#### Scenario: Error on insufficient points when available points is zero
- **GIVEN** a character at level 2 with 0 availableStatPoints
- **WHEN** the kernel allocates 1 point to "attack"
- **THEN** the result is `{ ok: false, error: "insufficient-stat-points" }`

#### Scenario: Validation order prefers invalid stat name over invalid points amount
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates 0 points to "unknown-stat"
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Validation order prefers invalid stat name over insufficient points
- **GIVEN** a character at level 2 with 0 availableStatPoints
- **WHEN** the kernel allocates 10 points to "intelligence"
- **THEN** the result is `{ ok: false, error: "invalid-stat-name" }`

#### Scenario: Validation order prefers invalid points amount over insufficient points
- **GIVEN** a character at level 2 with 0 availableStatPoints
- **WHEN** the kernel allocates -1 points to "attack"
- **THEN** the result is `{ ok: false, error: "invalid-stat-points-amount" }`

### Requirement: Stat allocation preserves immutability and character fields

The kernel SHALL treat character inputs as immutable. `allocateStatPoints` SHALL return a new character instance without mutating the input object. All character properties not directly affected by stat allocation (`id`, `name`, `level`, `experience`, `maxMp`, `currentMp`, `spells`, `equipment`, `inventory`) SHALL be strictly preserved. The operation SHALL never throw an uncaught exception on any input.

#### Scenario: All unrelated character fields are preserved
- **GIVEN** a character with id "char-0001", name "Aeliana", level 2, experience 50, availableStatPoints 5, attack 10, defense 10, speed 10, vitality 10, maxHp 10, currentHp 7, maxMp 3, currentMp 2, spells ["spell-strike", "spell-spark"], equipment { "weapon": "item-sword" }, inventory ["item-vest"]
- **WHEN** the kernel allocates 2 points to "vitality"
- **THEN** the returned character preserves id, name, level, experience, attack, defense, speed, maxMp, currentMp, spells, equipment, and inventory, updating only vitality to 12, maxHp to 12, and availableStatPoints to 3

#### Scenario: Input character is never mutated
- **GIVEN** a character with availableStatPoints 5, vitality 10, maxHp 10
- **WHEN** the kernel allocates 2 points to "vitality" twice
- **THEN** both calls return identical results and the input character retains availableStatPoints 5, vitality 10, and maxHp 10

#### Scenario: Operation never throws on non-number point values
- **GIVEN** a character at level 2 with 5 availableStatPoints
- **WHEN** the kernel allocates a string "invalid" as points to "attack"
- **THEN** the operation returns `{ ok: false, error: "invalid-stat-points-amount" }` without throwing
