# character-creation Specification

## Purpose
Defines the Character domain model and creation contract: a single validated playable character produced from a name string, with base stats and a deterministic placeholder ID, so all downstream simulation systems have a stable character to operate on.

## Requirements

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

### Requirement: Character creation rejects an empty name

The kernel SHALL reject a name that is empty or whitespace-only after trimming, returning a result whose `ok` is false and whose error is "Name cannot be empty". The call never throws.

#### Scenario: Empty string name is rejected

- **GIVEN** the name ""
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name cannot be empty"

#### Scenario: Whitespace-only name is rejected

- **GIVEN** the name "   "
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name cannot be empty"

### Requirement: Character creation rejects a name longer than 50 characters

The kernel SHALL reject a name whose trimmed length exceeds 50 characters, returning a result whose `ok` is false and whose error is "Name must be 50 characters or less". The call never throws.

#### Scenario: Name of 51 characters is rejected

- **GIVEN** the name "Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" (51 characters)
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name must be 50 characters or less"

#### Scenario: Name of exactly 50 characters is accepted

- **GIVEN** the name "Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" (50 characters)
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is true
- **THEN** the result's value has name equal to that 50-character name

### Requirement: Character creation rejects non-alphanumeric names

The kernel SHALL reject a name that contains any character other than ASCII letters (A–Z, a–z) or digits (0–9), returning a result whose `ok` is false and whose error is "Name can only contain letters and numbers". The call never throws.

#### Scenario: Name with a space is rejected

- **GIVEN** the name "Aeliana Smith"
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name can only contain letters and numbers"

#### Scenario: Name with an accented character is rejected

- **GIVEN** the name "Éliana"
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name can only contain letters and numbers"

#### Scenario: Name with punctuation is rejected

- **GIVEN** the name "Aeliana!"
- **WHEN** the kernel creates a character
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name can only contain letters and numbers"

### Requirement: Character creation never throws

The kernel SHALL never throw for any string input, including empty strings, extremely long strings, and strings with unusual characters. Validation failures are always returned as `ok: false` results, never as exceptions.

#### Scenario: Extremely long name does not throw

- **GIVEN** a name of 10,000 characters
- **WHEN** the kernel creates a character
- **THEN** the call returns without throwing
- **THEN** the result's `ok` is false
- **THEN** the result's error is "Name must be 50 characters or less"

### Requirement: Character result follows the ok/error pattern

The kernel SHALL return character creation results as a tagged union: `{ ok: true, value: Character }` on success and `{ ok: false, error: string }` on failure. No exception path exists.

#### Scenario: Success branch has value but no error key

- **GIVEN** a valid name
- **WHEN** the kernel creates a character successfully
- **THEN** the result has key `ok` set to true
- **THEN** the result has key `value` of type `Character`
- **THEN** the result has no key `error`

#### Scenario: Failure branch has error but no value key

- **GIVEN** an invalid name
- **WHEN** the kernel creates a character and validation fails
- **THEN** the result has key `ok` set to false
- **THEN** the result has key `error` of type string
- **THEN** the result has no key `value`
