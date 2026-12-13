# Design

## Context

The combat module currently has `startCombat`, `endTurn`, and `getActiveCombatant` functions. Characters can have known spells in their `spells` array (from progression/level-up). The spell catalog defines 5 immutable spells with `apCost`. There is no way to cast spells during combat yet.

The `Combatant` type has `currentAp` and `currentMp` fields for per-turn resource tracking. The `Character` type has `spells: readonly SpellId[]` for known spells.

## Goals / Non-Goals

**Goals:**
- Implement `castSpell(state, spellId)` function in `packages/kernel/src/combat/cast-spell.ts`
- Add error types for spell casting failures
- Export the new function from combat index
- Follow existing patterns from `end-turn.ts` and `get-active-combatant.ts`
- Pure function, no mutation, deterministic

**Non-Goals:**
- Spell effect resolution (damage, healing, movement) - belongs to combat-rules-designer
- Targeting, range, line of sight - out of scope
- MP cost deduction - spells currently only have AP cost

## Decisions

1. **Function signature**: `castSpell(state: CombatState, spellId: string): SpellCastResult`
   - Takes the full combat state and spell ID
   - Returns result with new state or error
   - Follows the pattern of `endTurn` and `getActiveCombatant`

2. **Error codes**: 
   - `"spell-not-known"` - the spell id is not in the catalog, or the active combatant does not have the spell in their `spells` array
   - `"insufficient-ap"` - active combatant's `currentAp` < spell's `apCost`
   - `"invalid-combat-state"` - the combat state is invalid (propagated from the internal `getActiveCombatant` call)

3. **AP cost**: Uses the spell's `apCost` from the catalog via `getSpell(spellId)`
   - Deducts from `activeCombatant.currentAp`
   - Does not affect MP (spells have no MP cost in catalog)

4. **State mutation**: Returns new `CombatState` with new `combatants` array (immutable pattern)
   - Only the active combatant's `currentAp` changes
   - Creates new combatant object with updated AP

5. **Active combatant validation**: Uses `getActiveCombatant` internally to get the active combatant
   - Validates combat state integrity
   - Reuses existing logic

## Risks / Trade-offs

- [Risk] Spell effects not implemented → Mitigation: This is a known limitation; effects are delegated to combat-rules-designer in a follow-up change
- [Risk] No MP cost support → Mitigation: Current spell catalog has no MP cost; can be added later if needed
- [Risk] No target validation → Mitigation: Targeting is out of scope for this change
