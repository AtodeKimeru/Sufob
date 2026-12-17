# Proposal

## Why

The simulation kernel can start combat (`startCombat`), advance turns (`endTurn`), evaluate the outcome (`evaluateCombat`), and move combatants (`spendMpToMoveInCombat`). It cannot **end** a completed combat. There is no `endCombat` function, no XP reward application path triggered by combat completion, no distinct `CombatEnded` event separate from `runEnemyTurn`'s `combat-end`, and no return-to-map transition that carries post-combat character state (MP synced back, XP applied) back to the overworld. SUF-2 closes that gap so a defeated encounter can be resolved atomically and its results fed back into the overworld.

## What Changes

- **New kernel command `endCombat`** (`packages/kernel/src/combat/end-combat.ts`): takes a `CombatState`, a terminal `CombatOutcome` (`player-win` | `player-loss`), and an XP amount; returns a fresh immutable result envelope carrying the terminal outcome, updated player character (MP synced, XP applied on win), and updated combatants.
- **New types** in `packages/kernel/src/combat/types.ts`: `EndCombatInput`, `EndCombatResult`, `EndCombatError`. `CombatEvent` already covers `{ type: 'combat-end'; outcome }`; no type addition is needed there.
- **Exports** updated in `packages/kernel/src/combat/index.ts` to expose `endCombat` and its types.
- **Kernel-contract spec delta** (`openspec/specs/kernel-contract/spec.md`): new `endCombat` requirement with GIVEN/WHEN/THEN scenarios covering win, loss, ongoing rejection, invalid state, MP sync, XP award, and XP rejection propagation.
- **Unit tests** (`packages/kernel/test/combat-end-combat.test.ts`): TDD fixture-driven tests for `endCombat`.
- **Integration assertions** added to `packages/kernel/test/combat-movement.test.ts` for the full `startCombat → spendMpToMoveInCombat → endCombat` loop.

**Out of scope:** any view-layer change (return-to-map rendering), any overworld state mutation, any encounter respawn logic (SP-04), and any change to `awardXp` itself (it is reused as-is from `progression`). The overworld layer consumes `endCombat`'s result out of scope for this kernel change.

## Capabilities

### New Capabilities

None. `endCombat` is a new command on the existing combat boundary and fits within the `kernel-contract` capability.

### Modified Capabilities

- `kernel-contract`: adds an `endCombat` requirement (new terminal command producing a `combat-end` event plus a character/MP sync and optional XP award). No existing requirement text changes; this is an additive delta.

## Impact

- `packages/kernel/src/combat/end-combat.ts` (new file)
- `packages/kernel/src/combat/types.ts` (new type exports)
- `packages/kernel/src/combat/index.ts` (new exports)
- `packages/kernel/test/combat-end-combat.test.ts` (new test file)
- `packages/kernel/test/combat-movement.test.ts` (integration additions)
- `openspec/specs/kernel-contract/spec.md` (delta requirement + scenarios)
- `openspec/changes/suf-2-end-combat-xp-rewards/` (OpenSpec change artifacts)
