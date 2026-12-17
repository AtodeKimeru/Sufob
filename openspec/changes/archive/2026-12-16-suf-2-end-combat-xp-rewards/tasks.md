# Tasks for SUF-2: End combat with XP rewards

**Change:** `suf-2-end-combat-xp-rewards` | **Branch:** `feature/SUF-2-end-combat-xp-rewards` | **Jira:** SUF-2

## Step 0: Feature branch ✅ DONE

Branch created: `feature/SUF-2-end-combat-xp-rewards` at `.worktrees/feature/SUF-2-end-combat-xp-rewards`

## Step 1: Spec delta and fixtures before code

- [x] **T1.1** Create fixture file `fixtures/combat/end-combat.json` covering all 7 scenarios from `specs/kernel-contract/spec.md`:
  - Player win — MP synced, XP awarded, terminal outcome returned
  - Player loss — MP synced, no XP awarded, terminal outcome returned
  - Ongoing outcome is rejected (`invalid-outcome`)
  - Invalid combat state is rejected (`invalid-combat-state`)
  - XP award rejection propagates without throwing
  - Input state is not mutated
  - Result envelope contains fresh immutable arrays and objects
- [x] **T1.2** Add `endCombat` action and `EndCombatProjection` to `packages/kernel/test/combat-harness.ts` to support the fixture format.
- [x] **T1.3** Verify fixture references the canonical spec: `openspec/specs/kernel-contract/spec.md#combat-termination-endcombat`

## Step 2: Failing tests before implementation (MANDATORY)

- [x] **T2.1** Create `packages/kernel/test/combat-end-combat.test.ts` that loads the fixture and runs all cases. Run it to confirm tests fail (missing `endCombat` function).
- [x] **T2.2** Save failing test output to `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-failing-tests.md`.

## Step 3: Review and update existing tests (MANDATORY)

- [x] **T3.1** Add integration assertions to `packages/kernel/test/combat-movement.test.ts` for the full `startCombat → spendMpToMoveInCombat → endCombat` loop (at least 1 win case, 1 loss case).
- [x] **T3.2** If any existing test behavior is altered, update it. Record any deleted test with justification in `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-test-review.md`.

## Step 4: Implementation

- [x] **T4.1** Add types to `packages/kernel/src/combat/types.ts`:
  - `EndCombatInput`
  - `EndCombatError`
  - `EndCombatResult`
- [x] **T4.2** Create `packages/kernel/src/combat/end-combat.ts` implementing `endCombat` per design.md and spec.
- [x] **T4.3** Update exports in `packages/kernel/src/combat/index.ts` to export `endCombat`, `EndCombatInput`, `EndCombatError`, `EndCombatResult`.
- [x] **T4.4** Run tests; they must pass.

## Step 5: Run the gate twice and save the report (MANDATORY)

- [x] **T5.1** Run `pnpm verify` (first run). Must pass.
- [x] **T5.2** Run `pnpm verify` (second run). Must pass.
- [x] **T5.3** Run `pnpm spec:validate`. Must pass.
- [x] **T5.4** Save combined output to `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-verify.md`.

## Step 6: Boundary probes (MANDATORY)

- [x] **T6.1** Run `pnpm check:boundaries`. Must pass.
- [x] **T6.2** Save output to `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-boundary-probes.md`.

## Step 7: Adversarial review (MANDATORY)

- [x] **T7.1** Launch `adversarial-reviewer` with commit range and change name `suf-2-end-combat-xp-rewards`.
- [x] **T7.2** Save findings to `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-adversarial-review.md`.
- [x] **T7.3** Fix any blocking findings (updated artifacts and code, re-run gate).
  - Fixed F2: design.md now matches code (outcome: CombatOutcome with runtime validation)
  - Fixed F4: Removed non-null assertion in end-combat.ts with proper type narrowing
  - F1: Fixture spec reference will resolve after sync (delta merged to canonical spec)
  - F3: Validator scope matches spec (only playerId/combatants required); not a defect
  - F5: Provenance/gate verified by re-running verify

## Step 8: Manual playtest (MANDATORY)

- [x] **T8.1** Run a headless simulated fight using the existing playtest script pattern extended to call `endCombat` on `player-win` and `player-loss`. Output shows MP synced and XP awarded on win.
- [x] **T8.2** Save command and output to `openspec/changes/suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-manual-playtest.md`.

## Step 9: Update technical documentation (MANDATORY)

- [x] **T9.1** No ADR needed (no new architectural constraint).
- [x] **T9.2** No README/AGENTS.md updates needed (no tooling or process change).

## Step 10: Archive

- [x] **T10.1** Run `openspec-verify-change` skill.
- [x] **T10.2** Run `openspec-sync-specs` to merge delta into `openspec/specs/kernel-contract/spec.md`.
- [x] **T10.3** Run `pnpm spec:validate` to confirm sync.
- [x] **T10.4** Run `openspec-archive-change` skill: `mkdir -p openspec/changes/archive && git mv openspec/changes/suf-2-end-combat-xp-rewards openspec/changes/archive/2026-12-16-suf-2-end-combat-xp-rewards` (keep date prefix only if change dir doesn't already start with it).
- [x] **T10.5** Record substitution of two-arg `mv` with `mkdir -p` + `git mv` in `openspec/changes/archive/2026-12-16-suf-2-end-combat-xp-rewards/reports/YYYY-MM-DD-archive.md`.
- [x] **T10.6** Update SUF-2 Jira card to Done with commit list.

## Deviations

None.

---

### Notes for implementers

- Reuse `awardXp` from `packages/kernel/src/progression/progression.ts` exactly as-is.
- `CombatEvent` already has `{ type: 'combat-end'; outcome: Exclude<CombatOutcome, 'ongoing'> }` — no type addition needed there.
- Out of scope: view layer, overworld mutation, encounter respawn (SP-04).
- Fixture envelope per ADR-000 §2.6: `fixtureVersion`, `spec`, `cases` array with `id`, `description`, `input`, `prelude` (optional), `action`, `expected`.
- Test file uses `Harness.runAction(state, { op: 'endCombat' }, input)` — add this action type to harness.
