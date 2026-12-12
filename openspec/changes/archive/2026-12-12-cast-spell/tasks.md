# Tasks

## 1. Setup

- [x] 1.1 Create the feature branch `feature/SUF-3-cast-spell` (actual branch name used; the plan's suggested `feature/SUF-3-cast-spell-cast-spell` was shortened for consistency with the existing branch)
- [x] 1.2 Create `packages/kernel/src/combat/cast-spell.ts` with initial implementation
- [x] 1.3 Add `SpellCastError` and `SpellCastResult` types to `packages/kernel/src/combat/types.ts`
- [x] 1.4 Export `castSpell` function from `packages/kernel/src/combat/index.ts`

## 2. Core Implementation

- [x] 2.1 Implement `castSpell` function to validate spell knowledge and AP cost
- [x] 2.2 Add `SpellCastError` error types for spell validation failures
- [x] 2.3 Add `SpellCastResult` type for successful spell casting
- [x] 2.4 Implement AP cost deduction from active combatant

## 3. Test Fixtures

- [x] 3.1 Create `fixtures/combat/cast-spell.json` with test cases for spell casting
- [x] 3.2 Write failing tests in `packages/kernel/test/combat-cast-spell.test.ts`
- [x] 3.3 Verify tests fail for the right reasons and record output in `reports/2026-12-12-failing-tests.md`

## 4. Gate Runs

- [x] 4.1 Run `pnpm verify` twice and save output to `reports/2026-12-12-verify.md`
- [x] 4.2 Run `pnpm spec:validate` and save output to `reports/2026-12-12-spec-validate.md`

## 5. Adversarial Review

- [x] 5.1 Launch `adversarial-reviewer` with the commit range and change name
- [x] 5.2 Record findings in `reports/2026-12-12-adversarial-review.md`

## 6. Manual Playtest

- [x] 6.1 Execute a headless simulated fight or scripted state transition
- [x] 6.2 Record command and output in `reports/2026-12-12-manual-playtest.md`

## 7. Documentation

- [x] 7.1 Update any technical documentation invalidated by the change (N/A: no technical documentation lists the kernel combat API; verified by searching README.md and docs/)
- [x] 7.2 Create ADR if the change makes a decision that constrains future work (N/A: the change introduces no decision that constrains future work)

## Deviations

- Task 1.1: the branch was created as `feature/SUF-3-cast-spell` (the
  pre-existing branch), not the double-suffix name suggested in the plan.
- Post-review fix (after adversarial review): added fixture case `cast-catalog-miss-spell-fails` (F2), added `apCost` sign/integrality guard in `cast-spell.ts` (F3), and recorded findings in `reports/2026-12-12-adversarial-review.md`. All deviations recorded in this section.
