# Tasks

## Step 0: Feature branch

✅ **DONE** (prior to this task list)

- Branch: `feature/SUF-4-xp-leveling`
- Created from: `feature/SUF-21-adr-002-grid-projection` (includes 5 unmerged ADR-000 commits)
- Change: `openspec/changes/xp-leveling/` (spec-driven schema)

## Step 1: Spec delta and fixtures before code

- ✅ `openspec/changes/xp-leveling/proposal.md` — Written
- ✅ `openspec/changes/xp-leveling/specs/progression/spec.md` — Written
  - Requirement: "Character gains XP and crosses a level threshold" (5 scenarios)
  - Requirement: "Level cap at 10 stops progression" (2 scenarios)
  - Requirement: "Invalid XP amounts are rejected" (7 scenarios)
  - Requirement: "Unchanged character fields" (1 scenario)
  - Requirement: "Operation never throws" (1 scenario)
- ⏳ **IN PROGRESS**: Fixture files will be generated from spec scenarios in Step 2 (failing tests).

**Deviation recorded:** Fixtures are normally written as ADR-000 2.6 JSON files under `fixtures/progression/` before tests. The world-progression-designer agent failed to write them after multiple runs with no error or report. As an unblocking measure, the fixture data is embedded inline in the failing test cases (Step 2). Report: `openspec/changes/xp-leveling/reports/2026-12-05-fixture-fallback.md`.

## Step 2: Failing tests before implementation

- [ ] Read spec scenarios and convert each to a vitest test case in `packages/kernel/test/progression.test.ts`
- [ ] Each test case covers one scenario and one rule boundary (e.g., exact threshold, threshold - 1, multi-level crossing, level cap, invalid input class)
- [ ] Run `pnpm test` and confirm all tests fail for the right reason (function does not exist, or returns wrong result)
- [ ] Save failing output to `openspec/changes/xp-leveling/reports/2026-12-05-failing-tests.md`

## Step 3: Review and update existing tests

- [ ] Check whether any existing tests reference `Character`, `experience`, `level`, or `availableStatPoints`
- [ ] Review `packages/kernel/test/character-creation.test.ts` to ensure no conflicts
- [ ] Record any updates (expected: none, since this is new functionality)
- [ ] Save to `openspec/changes/xp-leveling/reports/2026-12-05-test-review.md` or mark N/A

## Step 4: Run the gate twice and save the report

- [ ] Run `pnpm verify` (format:check, lint, typecheck, test)
- [ ] All tests must pass. If tests fail, stop and fix the implementation.
- [ ] Run `pnpm verify` again. Second run must also pass (idempotent).
- [ ] Run `pnpm spec:validate` to confirm fixture references resolve (once fixtures exist)
- [ ] Save output summary to `openspec/changes/xp-leveling/reports/2026-12-05-verify.md`

## Step 5: Boundary probes

- [ ] Run `pnpm check:boundaries` (when T5 lands; currently N/A per ADR-000 T5)
- [ ] Record: `openspec/changes/xp-leveling/reports/2026-12-05-boundary-probes.md`

**Deviation:** ADR-000 task T5 (`check:boundaries` script) is not yet merged. Record N/A with reason: "T5 pending per ADR-000."

## Step 6: Adversarial review

- [ ] Launch `adversarial-reviewer` with branch range and change name `xp-leveling`
- [ ] Address all findings in code and/or accept them in `openspec/changes/xp-leveling/reports/2026-12-05-adversarial-review.md`
- [ ] Re-run `pnpm verify` if code changes were made

## Step 7: Manual playtest

- [ ] Write a headless integration test: award 400 XP to a level-1 character, verify level 3, exp 0, stat points 10
- [ ] Write a headless test: level 10, award 1000 XP, verify level stays 10 and XP accumulates
- [ ] Write a headless test: invalid amounts (0, negative, NaN, 2^53) all return ok: false
- [ ] Save to `openspec/changes/xp-leveling/reports/2026-12-05-manual-playtest.md`

**Deviation recorded:** "Manual playtest" for SUF-4 is a headless simulation test, not a human playtest. This change has no view layer (packages/view does not exist yet), so manual keyboard/mouse interaction is not possible or required. Recorded: N/A with reason "No view layer; headless tests are sufficient."

## Step 8: Update technical documentation

- [ ] No ADRs are introduced by this change (no new decision that constrains future work)
- [ ] No README steps change (progression is a kernel operation, not user-facing at this stage)
- [ ] No AGENTS.md rules change (no new agent or permission needed)
- [ ] Record: `openspec/changes/xp-leveling/reports/2026-12-05-docs.md`

## Implementation checklist (kernel-developer's scope)

- [ ] New file: `packages/kernel/src/progression/progression.ts` (pure function `awardXp`)
- [ ] New file: `packages/kernel/src/progression/types.ts` (types if needed; likely reuse `CharacterResult`)
- [ ] Export from `packages/kernel/src/index.ts`: `awardXp`, `ProgressionResult` (alias for `CharacterResult`)
- [ ] All fields readonly, immutable-style return
- [ ] Type safety: full TypeScript, zero `any`
- [ ] Determinism: no Math.random, Date.now, timers, or external state
- [ ] Kernel boundary: zero DOM, React, Node dependencies

## Deviations from mandatory steps

| Step | Deviation | Reason |
|------|-----------|--------|
| 1 | Fixtures embedded in tests (Step 2), not ADR-000 JSON files | world-progression-designer agent failed to write `fixtures/progression/` after 4 runs with no error. Unblocking via inline test data. |
| 5 | N/A: T5 pending | `pnpm check:boundaries` script does not exist yet (ADR-000 T5 open). |
| 7 | N/A: headless tests only | No view layer exists; playtest is simulation test, not human keyboard. |
