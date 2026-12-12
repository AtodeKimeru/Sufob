# Proposal

## Why

Combat (SUF-3) is the core gameplay loop, but currently has no spell casting mechanic. Characters can have spells in their `spells` array from progression (SUF-12, SUF-33), but there's no way to actually cast them during combat. The player needs to be able to cast spells during their turn to spend AP and MP, deal damage/healing, etc.

## What Changes

- Add a `castSpell(state, spellId)` function to the combat module that:
  - Validates the combat state (via the internal active-combatant lookup)
  - Validates the spell exists in the catalog and is known by the active combatant
  - Validates the active combatant has enough AP to pay the spell's cost
  - Deducts the AP cost from the active combatant
  - Returns the new combat state

This is a minimal implementation focused on the casting mechanics. Spell effect resolution (damage, healing) is out of scope for this change and belongs to the combat-rules-designer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `kernel-contract`: adds the `castSpell` function to the combat API

## Impact

- `packages/kernel/src/combat/cast-spell.ts`: new implementation file
- `packages/kernel/src/combat/types.ts`: add `SpellCastError` and `SpellCastResult` types
- `packages/kernel/src/combat/index.ts`: export the new function and types
- `fixtures/combat/cast-spell.json`: new test fixture for spell casting scenarios
- `packages/kernel/test/combat-cast-spell.test.ts`: new test file for spell casting