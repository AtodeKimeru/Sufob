# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
