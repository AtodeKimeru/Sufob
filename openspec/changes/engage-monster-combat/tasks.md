# Tasks

## 1. Setup (Feature branch already created)

- [x] 1.1 Verify feature branch `feature/SUF-14-engage-monster-combat` exists and is checked out — `git branch --show-current` shows the branch name

## 2. Fixtures and failing tests (fixture-first, then failing tests)

- [x] 2.1 Create fixture directory `packages/kernel/test/fixtures/overworld-phase/` and add fixture cases for each scenario in `openspec/changes/engage-monster-combat/specs/overworld-phase/spec.md` — verify fixtures exist and cite the canonical spec paths
- [x] 2.2 Convert fixtures to failing tests in `packages/kernel/src/overworld-phase/engage-monster.test.ts` — run `pnpm test` and confirm tests fail for the right reason; save output to `openspec/changes/engage-monster-combat/reports/2026-12-15-failing-tests.md`
- [x] 2.3 Add delta spec fixture for `kernel-contract` (call-site traceability) in `packages/kernel/test/fixtures/kernel-contract/start-combat-called-by-overworld.json` — verify fixture exists and cites the delta spec path

## 3. Core implementation

- [x] 3.1 Create `packages/kernel/src/overworld-phase/types.ts` with `OverworldState`, `MonsterGroup`, `EngageMonster` types — verify TypeScript compiles and types match spec
- [x] 3.2 Create `packages/kernel/src/overworld-phase/map-selection.ts` with deterministic combat map selection (prefix match, fallback to registry order) — verify unit tests pass
- [x] 3.3 Create `packages/kernel/src/overworld-phase/spawn-selection.ts` with deterministic spawn cell selection for player (team A) and enemies (team B) — verify unit tests pass
- [x] 3.4 Create `packages/kernel/src/overworld-phase/engage-monster.ts` with `engageMonster` function that orchestrates map selection, spawn selection, and calls `startCombat` — verify unit tests pass
- [x] 3.5 Create `packages/kernel/src/overworld-phase/index.ts` exporting all public API — verify `packages/kernel/src/index.ts` re-exports and `pnpm typecheck` passes

## 4. Review and update existing tests

- [x] 4.1 Identify any existing tests affected by new exports or kernel index changes — update in same change; save justification for any deleted tests to `openspec/changes/engage-monster-combat/reports/2026-12-15-test-review.md`

## 5. Gate verification (two consecutive runs + report)

- [x] 5.1 Run `pnpm verify` twice consecutively — both must pass; save summary to `openspec/changes/engage-monster-combat/reports/2026-12-15-verify.md` including commands, pass/fail counts, and any deviation
- [x] 5.2 Run `pnpm spec:validate` — must pass; include in same report

## 6. Boundary probes (N/A: T5 pending)

- [x] 6.1 Write "N/A: T5 pending" in `openspec/changes/engage-monster-combat/reports/2026-12-15-boundary-probes.md` — boundary probe script not yet implemented

## 7. Adversarial review

- [ ] 7.1 Launch `adversarial-reviewer` with commit range and change name `engage-monster-combat` — findings are blocking until fixed or accepted; save to `openspec/changes/engage-monster-combat/reports/2026-12-15-adversarial-review.md`

## 8. Manual playtest (headless simulated engagement)

- [ ] 8.1 Write and execute a headless script that constructs an `OverworldState` with a player and monster group, calls `engageMonster`, and verifies the resulting `CombatState` has correct round, AP/MP, and placements — save command and output to `openspec/changes/engage-monster-combat/reports/2026-12-15-manual-playtest.md`

## 9. Update technical documentation

- [ ] 9.1 Update any ADRs or README setup steps invalidated by the new overworld-phase module — verify documentation is current

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
