# Proposal

## Why

The kernel implements `computeMovementRange` and `spendMpToMove` (SUF-6) for movement on a grid, and the playable combat fight (SUF-52) works with cast/end-turn only. However, `spendMpToMove` operates on `Character.currentMp` while combat uses `Combatant.currentMp` as the authoritative per-turn MP resource (SUF-33). This creates two MP fields that can drift. Movement during combat cannot be wired until there is a single authoritative MP value and a combat-aware movement operation.

## What Changes

- **Kernel**: Add `spendMpToMoveInCombat` wrapper that operates on `Combatant` (not `Character`) and updates `Combatant.currentMp`
- **Kernel**: Sync `Combatant.currentMp` from `Character.currentMp` on combat start (`startCombat`)
- **Kernel**: Sync `Character.currentMp` from `Combatant.currentMp` on combat end and turn boundaries
- **Kernel**: Add integration tests for combat movement in new test file
- **Specs**: Delta spec for `kernel-contract` capability covering MP sync and combat movement operation

## Capabilities

### Modified Capabilities

- `kernel-contract`: Add requirements for MP synchronization between `Combatant.currentMp` (authoritative during combat) and `Character.currentMp` (sheet), and add `spendMpToMoveInCombat` operation that validates and deducts from `Combatant.currentMp`. The `startCombat` and `endTurn` requirements are extended to handle MP sync. The `runEnemyTurn` requirement will be extended in a follow-up change (SUF-57) for enemy movement.

## Impact

- **Affected code**: `packages/kernel/src/combat/` (new movement wrapper, modifications to `startCombat`, `endTurn`, `types.ts`), `packages/kernel/test/combat-movement.test.ts` (new)
- **Affected specs**: `openspec/specs/kernel-contract/spec.md` (delta for MP sync and combat movement)
- **APIs**: New `spendMpToMoveInCombat` export; `Combatant` MP becomes authoritative
- **Dependencies**: None added
- **Systems**: Combat turn cycle, character progression (sheet sync)
