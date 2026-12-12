# Spec Delta

## ADDED Requirements

### Requirement: Character equipment and inventory shape

`Character.equipment` SHALL be a readonly partial map from `EquipmentSlot` to `ItemId`, where `EquipmentSlot` is exactly `"weapon" | "armor" | "accessory"` and `ItemId` is a string. An absent slot key means that slot is empty. A key outside `EquipmentSlot` MUST NOT appear in a valid `Character`. `Character.inventory` SHALL be a readonly `ItemId` array of owned, unequipped items, each id appearing at most once, with order preserved.

#### Scenario: Equipment accepts every defined slot

- **GIVEN** a `Character` literal with `equipment: { weapon: "item-sword", armor: "item-plate", accessory: "item-charm" }`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it compiles

#### Scenario: Unknown slot key is invalid

- **GIVEN** a `Character` literal whose `equipment` contains the key `"helmet"`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it fails to compile, because `"helmet"` is not an `EquipmentSlot`

#### Scenario: Empty equipment is valid and every slot reads as empty

- **GIVEN** a `Character` literal with `equipment: {}`
- **WHEN** the literal is type-checked and `equipment.weapon` is read
- **THEN** it compiles and the read is `undefined`

#### Scenario: Equipment value must be an item id

- **GIVEN** a `Character` literal with `equipment: { weapon: 42 }`
- **WHEN** the literal is type-checked against `Character`
- **THEN** it fails to compile, because `42` is not an `ItemId`

#### Scenario: Inventory is a readonly item-id list

- **GIVEN** a `Character` literal with `inventory: ["item-sword", "item-plate"]`
- **WHEN** a mutation such as pushing into `character.inventory` is type-checked
- **THEN** it fails to compile, and the two ids keep the order given

### Requirement: Equip and unequip result envelope

`equipItem` and `unequipItem` SHALL each return a tagged union, either `{ ok: true, value: Character }` or `{ ok: false, error: EquipmentError }`, where `EquipmentError` is the closed string-literal union that the equip and unequip requirements in `progression` define. A success result MUST NOT carry an `error` field, and a failure result MUST NOT carry a `value` field.

#### Scenario: Successful equip returns a Character value and no error

- **GIVEN** a character whose `inventory` contains a catalog item id
- **WHEN** `equipItem` is called with that id
- **THEN** the result has `ok` true, a `value` of type `Character`, and no `error` key

#### Scenario: Rejected equip returns a code and no value

- **GIVEN** a character with an empty `inventory` and no equipped items
- **WHEN** `equipItem` is called with the item id `"item-unknown"`
- **THEN** the result has `ok` false, an `error` that is a member of the closed `EquipmentError` union, and no `value` key

#### Scenario: Rejected unequip returns a code and no value

- **GIVEN** a character with every equipment slot empty
- **WHEN** `unequipItem` is called for the slot `"weapon"`
- **THEN** the result has `ok` false, an `error` that is a member of the closed `EquipmentError` union, and no `value` key

### Requirement: Equip and unequip purity

`equipItem` and `unequipItem` SHALL be pure: the same inputs MUST produce the same result, no input MUST be mutated, and every successful call MUST return a new `Character` with a new `equipment` map and a new `inventory` array. They MUST NOT throw for any input, including non-string item ids and non-string slot ids. They MUST NOT use `Math.random`, `Date.now`, `new Date` or timers.

#### Scenario: Input character is not mutated

- **GIVEN** a character with a recorded projection of its base stats, `equipment` and `inventory`
- **WHEN** a successful `equipItem` call returns
- **THEN** every recorded field of the input character is unchanged

#### Scenario: Repeated calls with equal input produce identical results

- **GIVEN** two characters that are deeply equal
- **WHEN** `equipItem` is called on each with the same item id
- **THEN** both results are deeply equal

#### Scenario: Non-string item id does not throw

- **GIVEN** any character
- **WHEN** `equipItem` is called with the non-string value `42`
- **THEN** the call returns a result and does not throw

#### Scenario: Success returns a new equipment map and inventory array

- **GIVEN** a character with one item in `inventory` and one item equipped in `"armor"`
- **WHEN** `equipItem` succeeds for the inventory item's slot
- **THEN** the returned `equipment` map and `inventory` array are new values, not the input's references
