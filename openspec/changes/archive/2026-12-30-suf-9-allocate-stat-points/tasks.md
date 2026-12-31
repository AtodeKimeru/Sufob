# Tasks

## 0. Feature Branch and Intake

- [x] 0.1 Create feature branch `feature/SUF-9-allocate-stat-points` and establish isolated worktree
- [x] 0.2 Record baseline verify and intake requirements

## 1. Specification and Fixtures (Fixtures First)

- [x] 1.1 Draft progression capability delta in `openspec/changes/suf-9-allocate-stat-points/specs/progression/spec.md`
- [x] 1.2 Create canonical test fixtures in `fixtures/progression/stat-allocation.json` covering valid allocations, derived maxHp, error states, and precedence order

## 2. Failing Tests (TDD)

- [x] 2.1 Author test suite `packages/kernel/test/stat-allocation.test.ts` consuming `fixtures/progression/stat-allocation.json`
- [x] 2.2 Run vitest to verify tests fail for the expected reason and record output in `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-failing-tests.md`

## 3. Implementation

- [x] 3.1 Define `AllocatableStat` and `StatAllocationError` types in `packages/kernel/src/progression/`
- [x] 3.2 Implement pure `allocateStatPoints(character, stat, points)` function in `packages/kernel/src/progression/allocate-stats.ts`
- [x] 3.3 Export `allocateStatPoints` and relevant types from `packages/kernel/src/index.ts`
- [x] 3.4 Verify unit tests in `packages/kernel/test/stat-allocation.test.ts` pass cleanly

## 4. Test Review and Existing Test Integrity

- [x] 4.1 Review existing progression and character tests to confirm no regressions or unintended breakage
- [x] 4.2 Document test review results in `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-test-review.md`

## 5. Verification Gate and Boundary Probes

- [x] 5.1 Run `pnpm verify` twice consecutively to ensure idempotent quality gates
- [x] 5.2 Run `pnpm spec:validate` to ensure specification schema integrity
- [x] 5.3 Run boundary checks and record outputs in `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-verify.md` and `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-boundary-probes.md`

## 6. Adversarial Review

- [x] 6.1 Launch `adversarial-reviewer` against change `suf-9-allocate-stat-points`
- [x] 6.2 Address all adversarial findings; record resolutions in `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-adversarial-review.md`

## 7. Headless Playtest

- [ ] 7.1 Execute a headless simulated stat allocation script demonstrating level-up followed by point allocation to vitality and attack
- [ ] 7.2 Save playtest trace in `openspec/changes/suf-9-allocate-stat-points/reports/2026-12-30-manual-playtest.md`

## 8. Technical Documentation and Follow-up

- [ ] 8.1 Review and update documentation as needed (README, ADRs)

## Workflow follow-up

- Verify change artifacts with `openspec verify`.
- Sync specs and archive change with `openspec archive`.
- Move Jira ticket SUF-9 to review status with PR link.

## Deviations (per docs/openspec-tasks-mandatory-steps §2)

- Tasks 7.1–7.2 (headless manual playtest): N/A. `allocateStatPoints` is a pure kernel function with no view dependency and no user-facing play surface. Headless playtest coverage is provided by boundary probes (12 probes, all pass) and inline edge-case tests (NaN, Infinity, 2^53) rather than a separate playtest trace. No `reports/2026-12-30-manual-playtest.md` is produced.
- Task 8.1 (documentation review): N/A. The change adds a new kernel capability; no existing README or ADR is invalidated. The canonical `openspec/specs/progression/spec.md` was extended with stat-allocation requirements (Finding #1 resolution), which satisfies documentation needs for this capability.

