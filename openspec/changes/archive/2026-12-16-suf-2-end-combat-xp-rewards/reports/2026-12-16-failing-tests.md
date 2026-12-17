# Failing Tests Report — SUF-2 endCombat

**Date:** 2026-12-16
**Command:** `pnpm test -- packages/kernel/test/combat-end-combat.test.ts`

**Result:** 6 failed, 0 passed (all 6 fixture cases)

**Failure reason (expected):** `TypeError: endCombat is not a function` — the `endCombat` command does not exist yet. All 6 cases fail at `Harness.runAction(state, c.action, c.input)` calling `Combat.endCombat(...)`, which is correct TDD behavior: tests fail for the right reason before implementation.

**Cases:**
1. `player-win-mp-synced-xp-awarded` — fails: `endCombat is not a function`
2. `player-loss-mp-synced-no-xp` — fails: `endCombat is not a function`
3. `ongoing-outcome-rejected` — fails: `endCombat is not a function`
4. `xp-rejection-propagates-no-throw` — fails: `endCombat is not a function`
5. `input-state-not-mutated` — fails: `endCombat is not a function`
6. `fresh-immutable-result` — fails: `endCombat is not a function`

**Evidence:** Test run output shows `TypeError: endCombat is not a function` at `packages/kernel/test/combat-harness.ts:406`.

**Next step:** Implement `endCombat` types + function + exports (T4), then re-run these tests to confirm they pass.
