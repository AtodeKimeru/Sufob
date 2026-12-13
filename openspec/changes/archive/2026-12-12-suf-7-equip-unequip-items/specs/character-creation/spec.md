# Spec Delta

## MODIFIED Requirements

### Requirement: Character creation succeeds for a valid name

The kernel SHALL create a playable character from a non-empty name of 50 alphanumeric characters or less, returning a result whose `ok` is true and whose value carries all base stats, the level-1 starting spell, an empty equipment map, an empty inventory, and a deterministic placeholder ID.

#### Scenario: Valid name returns ok result with full character

- **GIVEN** the name "Aeliana"
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is true
- **THEN** the result's value is a `Character` with name "Aeliana"
- **THEN** the result's value has `id` "char-0001"
- **THEN** the result's value has `level` 1, `experience` 0, `availableStatPoints` 0
- **THEN** the result's value has `maxHp` 10 and `currentHp` 10
- **THEN** the result's value has `attack`, `defense`, `speed`, `vitality` all equal to 10
- **THEN** the result's value has `spells` equal to ["spell-strike"], `equipment` equal to {}, and `inventory` equal to []

#### Scenario: New character starts with no equipped items and an empty inventory

- **GIVEN** a valid name
- **WHEN** the kernel creates a character
- **THEN** the result's value has `equipment` equal to {}
- **THEN** the result's value has `inventory` equal to []
- **THEN** no item id is equipped in any of the three slots

#### Scenario: New level-1 character knows exactly the starting spell

- **GIVEN** a valid name
- **WHEN** the kernel creates a character
- **THEN** the result's value has `spells` equal to ["spell-strike"]
- **THEN** no other spell id is present

#### Scenario: Name with leading and trailing whitespace is trimmed before validation

- **GIVEN** the name "  Aeliana  "
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is true
- **THEN** the result's value has name "Aeliana"
