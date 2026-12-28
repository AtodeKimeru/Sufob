# Design: Sync Character.currentMp

## Approach
To ensure `Character.currentMp` accurately reflects MP expenditure after combat turns or upon combat end, the kernel's `endTurn` and `endCombat` functions must be explicitly tasked with syncing the `Combatant.currentMp` state back into the `Character.currentMp` field.

### MP Sync Logic
1.  **`endTurn`**: Before advancing to the next combatant, map over `state.combatants`. If the combatant is the `outgoingId` (the active combatant whose turn just ended), update its `character.currentMp` to its current `Combatant.currentMp`.
2.  **`endCombat`**: Before returning the final result, map over `state.combatants`. For each combatant, update its `character.currentMp` to its current `Combatant.currentMp`.

### Addressing Test Failures
The view layer test failures indicate `spendMpToMoveInCombat` is missing or improperly exported.
- Verify `packages/kernel/src/combat/index.ts` exports `spendMpToMoveInCombat`.
- Ensure the view layer's `packages/view/src/game/game-loop.ts` is correctly importing this function from the kernel.

## Impact
- **Kernel**: Updated `endTurn` and `endCombat` functions.
- **View/Tests**: Correction of import/export mapping to fix the `spendMpToMoveInCombat` `TypeError`.
