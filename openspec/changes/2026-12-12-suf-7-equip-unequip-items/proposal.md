# Proposal

## Why

PRD FR-5 requires the single character to equip and unequip items in weapon, armor and accessory slots, with flat stat bonuses and no rarity or affixes. The kernel carries only a placeholder `equipment: Record<string, unknown>`: `createCharacter` sets it to `{}` and `awardXp` copies it untouched. There is no item catalog, no slot validation, no inventory and no way to compute a bonus, so FR-5 cannot be proven headlessly and the HUD has no effect to display.

The change also unblocks SUF-36. ADR-003 §D3 encodes `equipment` as a sorted `{ slot, itemId }[]` and defers the item-id and slot reference check to the change that introduces the item catalog. SUF-36 cannot validate that payload against an untyped record, so the typed representation and the catalog have to land first.

## What Changes

- Add a static, frozen item catalog with `id`, `name`, `slot` and a flat integer `bonuses` record, plus a lookup that returns the entry or `undefined`.
- Add `equipItem` and `unequipItem`: pure operations that return a new `Character` or a stable error code, never throw, and never mutate their input.
- Add `getEffectiveStats`: a pure query returning the base stats plus equipped bonuses, so base/allocated stats are never rewritten.
- **BREAKING**: `Character.equipment` narrows from `Record<string, unknown>` to a slot-keyed map of item ids.
- **BREAKING**: `Character` gains a required `inventory` field, which is what makes the card's "GIVEN items in inventory" testable. Every character literal in fixtures and tests is updated in this change.
- `createCharacter` returns `equipment: {}` and `inventory: []`; `awardXp` preserves both.
- Amend the ADR-003 v1 payload note to carry `inventory`, so SUF-36 specifies the field the save will encode.

**Out of scope, with reasons:**

- Rarity tiers, affixes, durability, item levels, stat requirements, set bonuses: PRD FR-20 is deferred; this card fixes flat bonuses only.
- Inventory management UI and the HUD readout of equipped items (FR-5, third bullet): a view slice that needs `view-planner` first and adds a Playwright gate; it stays its own card.
- Combat consuming effective stats (`BASE_AP`/`BASE_MP`, damage math): a combat-math change; this change only exposes the query.
- Loot sources, drop tables, shops, crafting: content scope; tests build `inventory` directly.
- Save encoding, `EquipmentChangedEvent` emission and `SAVE_UNKNOWN_REFERENCE`: ADR-003 §D3, delivered by SUF-36.
- `vitality` bonuses and AP/MP bonuses: no vitality-to-`maxHp` mapping exists anywhere yet, so such a bonus would be inert; AP/MP need combat to read effective stats first.
- Quantities and stacking, multiple accessory slots, item trading: unnecessary for three slots with one copy per item id.

## Capabilities

### New Capabilities

None. Equipment is character progression behavior, and ADR-003 already assigns the item catalog and `EquipmentChangedEvent` to the existing `progression` capability.

### Modified Capabilities

- `progression`: adds the static item catalog and its lookup, the equip/replace/unequip rules with their error codes, the effective-stats query, and extends the unchanged-character-fields requirement to `inventory`.
- `character-creation`: a created character now carries `inventory: []` alongside the empty `equipment` map.
- `kernel-contract`: the `Character` type contract narrows `equipment` to a slot-to-item map and adds `inventory`; every fixture that constructs a character depends on this shape.

## Impact

- **Code:** `packages/kernel/src/character/character.ts` (type), `character/creation.ts`, `progression/progression.ts`, `index.ts`, new `items/` and `equipment/` modules; `packages/kernel/test/**` plus 7 fixtures under `fixtures/progression/`.
- **Contracts:** `Character` is the value every kernel operation takes and returns; the narrowed `equipment` and the new `inventory` are visible to the view and to the save codec.
- **Docs:** ADR-003 §D3 payload note gains `inventory` (owned by simulation-architect). No README change.
- **Dependencies:** none added; the catalog is static in-package data.
- **Sequencing:** SUF-7 blocks SUF-36, whose delta must carry `inventory` and the item/slot reference check. Deferred consumers: the HUD readout (separate view card) and combat reading effective stats (separate combat-math card).
