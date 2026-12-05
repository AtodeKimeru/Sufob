# Tasks

## Deviations

- **Step 0 (feature branch):** Branch `feature/SUF-6-mp-movement` already exists and is checked out. Reason: prior planning checkpoint created it ahead of this proposal workflow.

---

## 1. Fixtures and failing tests

- [x] 1.1 Create fixture `fixtures/movement/range.json` with test cases for `computeMovementRange`: valid range, start cell at zero cost, blocked cells excluded, occupied cells excluded, invalid budget (negative, non-integer, unsafe, NaN), start cell out of bounds. Run `pnpm spec:validate` to verify fixture spec references resolve.
- [x] 1.2 Create fixture `fixtures/movement/spend-mp.json` with test cases for `spendMpToMove`: valid move succeeds, move to start cell costs zero, insufficient MP, target blocked, target occupied, immutable input character, invalid budget validation. Run `pnpm spec:validate` to verify fixture spec references resolve.
- [ ] 1.3 Create `packages/kernel/test/movement.test.ts` with fixture-driven tests for both operations, loading `range.json` and `spend-mp.json`. Run `pnpm test` and record the output in `reports/2026-12-05-failing-tests.md` showing all tests fail for the right reasons (fixture not implemented yet).

## 2. Character MP field

- [x] 2.1 Add `currentMp: number` field to `Character` interface in `packages/kernel/src/character/character.ts`. Verify the field is readonly and immutable. Run `pnpm typecheck` to verify no type errors.
- [x] 2.2 Update `packages/kernel/src/index.ts` to export the Character type (already done if not, verify with `grep -q "export.*Character"` from index.ts).

## 3. Grid primitives dependency check

- [x] 3.1 Verify grid primitives exist: `packages/kernel/src/grid/cell.ts` (Cell type, GridBounds), `packages/kernel/src/grid/astar.ts` (A* pathfinding), `packages/kernel/src/grid/reachable.ts` (Dijkstra reachable set). If any are missing, this task blocks until ADR-002 F2 is implemented. Run `ls -la packages/kernel/src/grid/` and document the status in `reports/2026-12-05-grid-check.md`.

## 4. Movement operations implementation

- [ ] 4.1 Implement `computeMovementRange(startCell, mpBudget, gridRules)` in `packages/kernel/src/movement/movement.ts`. Return `{ ok: true, value: { reachableCells, startCell, mpBudget, totalReachable } }` on success or `{ ok: false, error: string }` on validation failure. Validate mpBudget (positive, finite, integer, safe); validate startCell in bounds. Use Dijkstra from grid primitives with comparator `(cost, y, x)` and occupancy check (exclude cells with other combatants, except start). Run `pnpm typecheck` to verify type safety.
- [ ] 4.2 Implement `spendMpToMove(character, startCell, targetCell, mpBudget, gridRules)` in `packages/kernel/src/movement/movement.ts`. Validate all inputs; call `computeMovementRange` to check target is in range; compute A* path cost; deduct from character.currentMp; return updated character immutably with move metadata (mpSpent, remainingMp, path). Never mutate input character. Run `pnpm typecheck` to verify type safety.
- [ ] 4.3 Export both functions and their result types from `packages/kernel/src/index.ts`: `computeMovementRange`, `spendMpToMove`, `MovementRangeResult`, `MoveResult`. Verify exports with `grep -E "export.*computeMovementRange|export.*spendMpToMove"` from index.ts.

## 5. Test implementation and validation

- [ ] 5.1 Run the failing tests from 1.3 and verify each test now passes. Update `packages/kernel/test/movement.test.ts` with any additional edge cases discovered (e.g., deterministic ordering of reachable cells, error message exactness). Run `pnpm test -- movement` and record pass/fail counts.
- [ ] 5.2 Review existing tests in `packages/kernel/test/` for any that may be affected by the Character field addition or movement operations. Update or delete tests as needed. If deleting, record the reason in `reports/2026-12-05-test-review.md`.

## 6. Gate verification (twice, idempotent)

- [ ] 6.1 Run `pnpm verify` (format:check, lint, typecheck, test). Record full output in `reports/2026-12-05-verify-run-1.md` with command, pass/fail counts, and any failures. All must pass. If failures, fix and re-run.
- [ ] 6.2 Run `pnpm verify` a second time. Record full output in `reports/2026-12-05-verify-run-2.md`. Must pass idempotently (no new failures, no non-determinism). If second run fails, the gate is broken and the change is not done.
- [ ] 6.3 Run `pnpm spec:validate` to verify fixture spec references resolve to `openspec/specs/movement/spec.md` (canonical, not delta). Record output in the same verify report.

## 7. Boundary probes

- [ ] 7.1 Run `pnpm check:boundaries` (if available; if not yet implemented, record "N/A: T5 pending" in `reports/2026-12-05-boundary-probes.md`). Verify that `Math.random`, `Date.now`, DOM APIs still fail lint/typecheck in kernel source. Verify all fixture spec references resolve.

## 8. Adversarial review

- [ ] 8.1 Adversarial review to be initiated by `spec-driven-dev` agent with commit range and change name. Any findings are blocking; fix them or record acceptance in `reports/2026-12-05-adversarial-review.md`.

## 9. Manual playtest

- [ ] 9.1 N/A: Movement operations are headless kernel functions with no view layer. Verification is fixture-driven tests (Step 5). No playable state exists yet; combat turn system (outside this change) will integrate movement operations and trigger manual playtest later.

## 10. Documentation

- [ ] 10.1 Update `docs/adr/ADR-002-grid-projection.md` if any grid contract details changed (should not for SUF-6, as it only consumes ADR-002 D5). No ADR needed for SUF-6 (not a decision document).
- [ ] 10.2 Verify no changes needed to `AGENTS.md` (this change does not alter agent ownership or permissions).
- [ ] 10.3 Add code comments to `computeMovementRange` and `spendMpToMove` explaining tagged-union results, immutability guarantee, and determinism contract. Run `pnpm lint` to verify no style issues.

---

## Workflow follow-up

- Archive the change after adversarial review approves: run `openspec-archive-change` skill, then sync delta to main specs, then commit, create PR, and merge to main.
- Close Jira card SUF-6 when PR is merged.
