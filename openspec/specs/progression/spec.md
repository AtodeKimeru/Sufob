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

The kernel SHALL preserve all character fields except `level`, `experience`, `availableStatPoints`, and `spells`. `spells` changes only by the append defined in *Level-up unlocks spells from the catalog*; an award that crosses no spell `unlockLevel` leaves `spells` unchanged. The `id`, `name`, `attack`, `defense`, `speed`, `vitality`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, `equipment`, and `inventory` fields remain unchanged. Level-up SHALL NOT refill `currentHp` or `currentMp`, SHALL NOT raise `maxHp` or `maxMp`, and SHALL NOT add, remove, or reorder equipped items or inventory ids.

#### Scenario: Character identity and stats are immutable
- **GIVEN** a character with id "char-0001", name "Aeliana", attack 10, defense 10, speed 10, vitality 10, maxHp 10, currentHp 7, maxMp 3, currentMp 2, spells ["spell-01"], equipment { "weapon": "item-sword" }, inventory ["item-vest"]
- **WHEN** the kernel applies 100 XP (triggering a level-up to level 2)
- **THEN** the returned character has the same id, name, attack, defense, speed, vitality, maxHp, currentHp, maxMp, currentMp, spells, equipment, and inventory

#### Scenario: MP is carried over when no level-up occurs
- **GIVEN** a character at level 1 with 0 experience, maxMp 3, currentMp 3
- **WHEN** the kernel applies 50 XP
- **THEN** the returned character has level 1, experience 50, maxMp 3, currentMp 3

#### Scenario: Level-up preserves equipped items and the inventory
- **GIVEN** a character at level 1 with 0 experience, equipment { "armor": "item-vest" }, and inventory ["item-ring"]
- **WHEN** the kernel applies 100 XP (triggering a level-up to level 2)
- **THEN** the returned character's equipment is { "armor": "item-vest" }
- **THEN** the returned character's inventory is ["item-ring"]
- **THEN** the returned character's maxHp is unchanged and no bonus is applied on level-up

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

### Requirement: Static immutable item catalog

The kernel SHALL expose one static frozen catalog of exactly four items. Each entry carries `id`, `name`, `slot`, and `bonuses`, whose keys are limited to `attack`, `defense`, `speed`, `maxHp`, and `maxMp`. The entries are `item-staff` and `item-sword` in `weapon`, `item-vest` in `armor`, and `item-ring` in `accessory`. Catalog order is slot order `weapon`, `armor`, `accessory`, then ascending `id` by code-unit comparison. `getItem(itemId)` SHALL return the matching entry, or `undefined`.

#### Scenario: Catalog contains exactly the four defined entries

- **GIVEN** the kernel's item catalog
- **WHEN** the catalog is read
- **THEN** it contains exactly the ids `item-staff`, `item-sword`, `item-vest`, and `item-ring`
- **THEN** their names are Oak Staff, Short Sword, Padded Vest, and Copper Ring
- **THEN** their slots are weapon, weapon, armor, and accessory
- **THEN** their `bonuses` records are `{ attack: 2, speed: 1 }`, `{ attack: 4 }`, `{ defense: 3, maxHp: 5 }`, and `{ maxMp: 2, speed: 1 }`
- **THEN** the entries are in catalog order

#### Scenario: Each entry carries exactly the catalog fields

- **GIVEN** the kernel's item catalog
- **WHEN** each entry is read
- **THEN** each entry has exactly the keys `id`, `name`, `slot`, and `bonuses`
- **THEN** every `bonuses` key is one of `attack`, `defense`, `speed`, `maxHp`, and `maxMp`
- **THEN** every `bonuses` value is an integer
- **THEN** every `slot` value is one of `weapon`, `armor`, and `accessory`

#### Scenario: Catalog order uses the slot order and then the id tie-break

- **GIVEN** the kernel's item catalog
- **WHEN** the catalog is read in order
- **THEN** `item-staff` precedes `item-sword` because both are weapons and `item-staff` sorts first by ascending `id`
- **THEN** `item-sword` precedes `item-vest` because weapon precedes armor
- **THEN** `item-vest` precedes `item-ring` because armor precedes accessory

#### Scenario: Catalog cannot be mutated

- **GIVEN** the kernel's item catalog
- **WHEN** an attempt is made to modify the catalog array or one of its entries
- **THEN** the catalog still contains exactly the four defined entries with their defined values

#### Scenario: Lookup returns the matching entry

- **GIVEN** the item id `item-vest`
- **WHEN** the item lookup is called
- **THEN** it returns `{ id: "item-vest", name: "Padded Vest", slot: "armor", bonuses: { defense: 3, maxHp: 5 } }`

#### Scenario: Lookup of an unknown id returns undefined

- **GIVEN** the item id `item-unknown`
- **WHEN** the item lookup is called
- **THEN** it returns `undefined` without throwing (the JSON fixture records `null` for the absent value)

#### Scenario: Lookup of a non-string id returns undefined

- **GIVEN** a non-string value such as `42` in place of an item id
- **WHEN** the item lookup is called
- **THEN** it returns `undefined` without throwing

### Requirement: Equipping an item fills an empty slot

The equip operation SHALL return a new character whose `equipment` maps the requested slot to the item id and whose `inventory` no longer contains that id, keeping the relative order of the remaining inventory ids. The requested slot MUST equal the item's catalog slot, otherwise the call is rejected. Every other field, including all base stat fields, is unchanged. Envelope and purity follow `kernel-contract`.

#### Scenario: Equip into an empty slot succeeds

- **GIVEN** a character with `inventory` ["item-sword", "item-vest"], `equipment` {}, and base `attack` 10
- **WHEN** the character equips `item-sword` in the `weapon` slot
- **THEN** the result's `ok` is true
- **THEN** the returned character's `equipment` is `{ "weapon": "item-sword" }`
- **THEN** the returned character's `inventory` is ["item-vest"]
- **THEN** the returned character's base `attack` is still 10

#### Scenario: Equip keeps the order of the remaining inventory ids

- **GIVEN** a character with `inventory` ["item-sword", "item-ring", "item-vest"] and `equipment` {}
- **WHEN** the character equips `item-vest` in the `armor` slot
- **THEN** the returned character's `inventory` is ["item-sword", "item-ring"]
- **THEN** the returned character's `equipment` is `{ "armor": "item-vest" }`

#### Scenario: Equip leaves every other field untouched

- **GIVEN** a character with id "char-0001", name "Aeliana", level 2, experience 50, availableStatPoints 0, attack 10, defense 10, speed 10, vitality 10, maxHp 10, currentHp 7, maxMp 3, currentMp 2, spells ["spell-strike"], `equipment` {}, and `inventory` ["item-ring"]
- **WHEN** the character equips `item-ring` in the `accessory` slot
- **THEN** every field other than `equipment` and `inventory` is unchanged
- **THEN** `maxMp` is still 3 and `currentMp` is still 2

#### Scenario: Equip does not mutate the input character

- **GIVEN** a character with `inventory` ["item-sword"] and `equipment` {}
- **WHEN** the character equips `item-sword` in the `weapon` slot twice
- **THEN** both results are deep-equal
- **THEN** the input character still has `inventory` ["item-sword"] and `equipment` {}

### Requirement: Equipping into an occupied slot replaces the equipped item

An equip into a slot that already holds an item id SHALL replace it: the returned character maps the slot to the new item id, removes the new id from `inventory`, and appends the displaced id to the end of `inventory`. A replacement is never an error. Ids already in the inventory before the removal keep their relative order, the displaced id is always last, and the returned inventory never repeats an id.

#### Scenario: Replacement returns the displaced item to the inventory

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }` and `inventory` ["item-staff"]
- **WHEN** the character equips `item-staff` in the `weapon` slot
- **THEN** the result's `ok` is true
- **THEN** the returned character's `equipment` is `{ "weapon": "item-staff" }`
- **THEN** the returned character's `inventory` is ["item-sword"]

#### Scenario: Replacement appends the displaced id after the remaining inventory ids

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }` and `inventory` ["item-ring", "item-staff", "item-vest"]
- **WHEN** the character equips `item-staff` in the `weapon` slot
- **THEN** the returned character's `inventory` is ["item-ring", "item-vest", "item-sword"]

#### Scenario: Replacement never reports a slot-occupied error

- **GIVEN** a character with `equipment` `{ "armor": "item-vest" }` and `inventory` ["item-ring"]
- **WHEN** the character equips `item-ring` in the `accessory` slot
- **THEN** the result's `ok` is true
- **THEN** the returned character's `equipment` is `{ "armor": "item-vest", "accessory": "item-ring" }`
- **THEN** the returned character's `inventory` is []

#### Scenario: Replacement does not duplicate an id

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }` and `inventory` ["item-vest"]
- **WHEN** the character equips `item-vest` in the `armor` slot
- **THEN** the returned character's `inventory` is []
- **THEN** `item-vest` appears in `equipment` and not in `inventory`

### Requirement: Unequipping an item empties its slot

The unequip operation SHALL return a new character whose `equipment` has no entry for the requested slot and whose `inventory` has the previously equipped item id appended at the end. The slot key is absent from the returned map, not present with an empty value. Unequip does not consult the item catalog, so an equipped id absent from the catalog still returns to the inventory. Base stats, `maxHp`, `maxMp`, `currentHp`, and `currentMp` are unchanged. Envelope and purity follow `kernel-contract`.

#### Scenario: Unequip clears the slot and returns the item to the inventory

- **GIVEN** a character with `equipment` `{ "armor": "item-vest" }` and `inventory` ["item-ring"]
- **WHEN** the character unequips the `armor` slot
- **THEN** the result's `ok` is true
- **THEN** the returned character's `equipment` is `{}`

#### Scenario: Unequipped id is appended last

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword", "armor": "item-vest" }` and `inventory` ["item-ring"]
- **WHEN** the character unequips the `armor` slot
- **THEN** the returned character's `equipment` is `{ "weapon": "item-sword" }`
- **THEN** the returned character's `inventory` is ["item-ring", "item-vest"]

#### Scenario: Unequip changes no base stat and no HP or MP value

- **GIVEN** a character with `equipment` `{ "accessory": "item-ring" }`, attack 10, defense 10, speed 10, vitality 10, maxHp 10, currentHp 7, maxMp 3, currentMp 2
- **WHEN** the character unequips the `accessory` slot
- **THEN** the returned character's attack, defense, speed, vitality, maxHp, currentHp, maxMp, and currentMp are unchanged
- **THEN** the returned character's `spells` and `availableStatPoints` are unchanged

#### Scenario: Unequip returns an equipped id that is absent from the catalog

- **GIVEN** a character with `equipment` `{ "weapon": "item-unknown" }` and `inventory` []
- **WHEN** the character unequips the `weapon` slot
- **THEN** the result's `ok` is true
- **THEN** the returned character's `equipment` is `{}`
- **THEN** the returned character's `inventory` is ["item-unknown"]

#### Scenario: Unequip does not mutate the input character

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }` and `inventory` []
- **WHEN** the character unequips the `weapon` slot
- **THEN** the input character still has `equipment` `{ "weapon": "item-sword" }` and `inventory` []

### Requirement: Equip and unequip rejections return stable error codes

Every equip and unequip rejection SHALL return exactly one of `unknown-item`, `item-not-in-inventory`, `slot-empty`, `invalid-slot`, or `catalog-slot-mismatch` as its `error`, in the result envelope defined by *Equip and unequip result envelope* in `kernel-contract`. Validation order is fixed: equip checks `unknown-item`, then `invalid-slot`, then `catalog-slot-mismatch`, then `item-not-in-inventory`; unequip checks `invalid-slot`, then `slot-empty`.

#### Scenario: Unknown item id is rejected

- **GIVEN** a character with `inventory` ["item-sword"]
- **WHEN** the character equips `item-unknown` in the `weapon` slot
- **THEN** the result is `{ ok: false, error: "unknown-item" }`

#### Scenario: Non-string item id is rejected as unknown

- **GIVEN** a character with `inventory` ["item-sword"]
- **WHEN** the character equips a non-string value such as `42` as an item id in the `weapon` slot
- **THEN** the result is `{ ok: false, error: "unknown-item" }`
- **THEN** the call does not throw

#### Scenario: Slot outside the three known slots is rejected

- **GIVEN** a character with `inventory` ["item-sword"]
- **WHEN** the character equips `item-sword` in the slot `helmet`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`

#### Scenario: Empty slot name and non-string slot are rejected

- **GIVEN** a character with `inventory` ["item-sword"]
- **WHEN** the character equips `item-sword` in a slot value that is not one of the three slot names, such as the empty string or `7`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`
- **THEN** the call does not throw

#### Scenario: Catalog slot and requested slot disagree

- **GIVEN** a character with `inventory` ["item-vest"]
- **WHEN** the character equips `item-vest` in the `weapon` slot
- **THEN** the result is `{ ok: false, error: "catalog-slot-mismatch" }`

#### Scenario: Item the character does not own is rejected

- **GIVEN** a character with `inventory` []
- **WHEN** the character equips `item-sword` in the `weapon` slot
- **THEN** the result is `{ ok: false, error: "item-not-in-inventory" }`

#### Scenario: Unequipping an empty slot is rejected

- **GIVEN** a character with `equipment` {}
- **WHEN** the character unequips the `weapon` slot
- **THEN** the result is `{ ok: false, error: "slot-empty" }`

#### Scenario: Unequipping with an unknown slot is rejected

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }`
- **WHEN** the character unequips a slot that is not one of the three slot names, such as `shield`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`

#### Scenario: Unequipping with a non-string slot is rejected

- **GIVEN** a character with `equipment` `{ "weapon": "item-sword" }`
- **WHEN** the character unequips a non-string slot value such as `7`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`
- **THEN** the call does not throw

#### Scenario: Validation order prefers an invalid slot over an empty slot

- **GIVEN** a character with `equipment` {}
- **WHEN** the character unequips the slot `shield`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`

#### Scenario: Validation order prefers an invalid slot over an empty slot for a non-string value

- **GIVEN** a character with `equipment` {}
- **WHEN** the character unequips the non-string slot value `7`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`
- **THEN** the call does not throw

#### Scenario: Validation order prefers an unknown item over an invalid slot

- **GIVEN** a character with `inventory` []
- **WHEN** the character equips `item-unknown` in the slot `helmet`
- **THEN** the result is `{ ok: false, error: "unknown-item" }`

#### Scenario: Validation order prefers an invalid slot over a catalog mismatch

- **GIVEN** a character with `inventory` []
- **WHEN** the character equips `item-vest` in the slot `helmet`
- **THEN** the result is `{ ok: false, error: "invalid-slot" }`

#### Scenario: Validation order prefers a catalog mismatch over a missing item

- **GIVEN** a character with `inventory` []
- **WHEN** the character equips `item-vest` in the `weapon` slot
- **THEN** the result is `{ ok: false, error: "catalog-slot-mismatch" }`

#### Scenario: A rejection returns no character and mutates nothing

- **GIVEN** a character with `inventory` ["item-sword"] and `equipment` {}
- **WHEN** the character equips `item-vest` in the `weapon` slot and the call is rejected
- **THEN** the result has key `ok` set to false and no key `value`
- **THEN** the input character still has `inventory` ["item-sword"] and `equipment` {}

### Requirement: Effective stats add equipped bonuses to base stats

`getEffectiveStats(character)` SHALL return exactly `attack`, `defense`, `speed`, `maxHp`, `maxMp`, `currentHp`, and `currentMp`. The first five are the base field plus the bonuses of every equipped catalog item, summed in slot order `weapon`, `armor`, `accessory` and, within one item, key order `attack`, `defense`, `speed`, `maxHp`, `maxMp`. The arithmetic is integer addition only, with no rounding at any stage. Combat consuming these values is out of scope.

#### Scenario: No equipped item yields the base values

- **GIVEN** a character with attack 10, defense 11, speed 12, maxHp 10, currentHp 7, maxMp 3, currentMp 2, and `equipment` {}
- **WHEN** the effective stats are queried
- **THEN** the result is `{ attack: 10, defense: 11, speed: 12, maxHp: 10, maxMp: 3, currentHp: 7, currentMp: 2 }`

#### Scenario: One item adds its bonuses to the matching keys

- **GIVEN** a character with attack 10, defense 10, speed 10, maxHp 10, currentHp 8, maxMp 3, currentMp 2, and `equipment` `{ "weapon": "item-sword" }`
- **WHEN** the effective stats are queried
- **THEN** the result is `{ attack: 14, defense: 10, speed: 10, maxHp: 10, maxMp: 3, currentHp: 8, currentMp: 2 }`

#### Scenario: Bonuses accumulate across all three slots in slot order

- **GIVEN** a character with attack 10, defense 10, speed 10, maxHp 10, currentHp 8, maxMp 3, currentMp 2, and `equipment` `{ "accessory": "item-ring", "armor": "item-vest", "weapon": "item-staff" }`
- **WHEN** the effective stats are queried
- **THEN** the result is `{ attack: 12, defense: 13, speed: 12, maxHp: 15, maxMp: 5, currentHp: 8, currentMp: 2 }`

#### Scenario: Result contains exactly the seven stat keys

- **GIVEN** a character with any base stats and any `equipment`
- **WHEN** the effective stats are queried
- **THEN** the result has exactly the keys `attack`, `defense`, `speed`, `maxHp`, `maxMp`, `currentHp`, and `currentMp`
- **THEN** `vitality` is not among the keys

#### Scenario: Entries outside the slots or the catalog contribute nothing

- **GIVEN** a character with attack 10, defense 10, speed 10, maxHp 10, currentHp 10, maxMp 3, currentMp 3, and `equipment` `{ "helmet": "item-sword", "weapon": "item-unknown", "armor": "item-vest" }`
- **WHEN** the effective stats are queried
- **THEN** the call does not throw
- **THEN** the result is `{ attack: 10, defense: 13, speed: 10, maxHp: 15, maxMp: 3, currentHp: 10, currentMp: 3 }`

#### Scenario: The query does not mutate the character and is repeatable

- **GIVEN** a character with `equipment` `{ "weapon": "item-staff", "armor": "item-vest" }`
- **WHEN** the effective stats are queried twice
- **THEN** both results are deep-equal
- **THEN** the input character, including its `equipment` and all base stat fields, is unchanged

### Requirement: Effective current HP and MP are clamped to the effective maximum

After those totals are computed, the effective `currentHp` SHALL be `min(base currentHp, effective maxHp)` and the effective `currentMp` SHALL be `min(base currentMp, effective maxMp)`. Each clamp is one integer `min` applied once after its max total and changes no other total. The clamp never writes to the character, so the stored `currentHp` and `currentMp` are returned unchanged and a later re-equip can expose the unclamped value again.

#### Scenario: Current HP above the effective maximum is clamped

- **GIVEN** a character with maxHp 10, currentHp 15, maxMp 3, currentMp 2, and `equipment` {}
- **WHEN** the effective stats are queried
- **THEN** the effective `maxHp` is 10 and the effective `currentHp` is 10
- **THEN** the effective `currentMp` is 2
- **THEN** the stored character still has `currentHp` 15

#### Scenario: Current MP above the effective maximum is clamped

- **GIVEN** a character with maxMp 3, currentMp 4, and `equipment` `{ "accessory": "item-ring" }`
- **WHEN** the effective stats are queried
- **THEN** the effective `maxMp` is 5 and the effective `currentMp` is 4

#### Scenario: Removing the maximum bonus clamps current MP

- **GIVEN** a character with maxMp 3, currentMp 4, and `equipment` `{ "accessory": "item-ring" }` that is unequipped before the query
- **WHEN** the effective stats are queried
- **THEN** the effective `maxMp` is 3 and the effective `currentMp` is 3
- **THEN** the character's stored `currentMp` is still 4

#### Scenario: Clamping only applies above the maximum

- **GIVEN** a character with maxHp 10, currentHp 10, maxMp 3, currentMp 0, and `equipment` `{ "armor": "item-vest" }`
- **WHEN** the effective stats are queried
- **THEN** the effective `maxHp` is 15 and the effective `currentHp` is 10
- **THEN** the effective `maxMp` is 3 and the effective `currentMp` is 0

#### Scenario: Clamping is a query-only projection

- **GIVEN** a character with maxHp 10, currentHp 15, and `equipment` `{ "armor": "item-vest" }` that is unequipped before the query
- **WHEN** the effective stats are queried
- **THEN** the effective `maxHp` is 10 and the effective `currentHp` is 10
- **THEN** the character's stored `currentHp` is still 15

#### Scenario: Re-equipping restores the unclamped effective value

- **GIVEN** a character with maxHp 10, currentHp 15, and `equipment` `{ "armor": "item-vest" }`
- **WHEN** the effective stats are queried
- **THEN** the effective `maxHp` is 15 and the effective `currentHp` is 15
- **THEN** the character's stored `currentHp` is still 15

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
