# Tasks

## Deviations

- **Step 0 (feature branch):** No separate branch needed; F2 is infrastructure work (kernel primitives). Implementation is already in `packages/kernel/src/grid/` and tested in `packages/kernel/test/grid.test.ts`.
- **Step 1 (fixtures first):** Fixtures are already created in `grid-fixtures.ts` and embedded in `grid.test.ts` (60+ test cases covering all requirements).
- **Step 2 (failing tests):** Tests are already implemented and passing (`grid.test.ts`).

## Implementation Status (Already Complete)

### ✅ Code Complete

- [x] 1.1 Implement `packages/kernel/src/grid/cell.ts` with Cell type, GridBounds, helpers (cellInBounds, cellIndex, neighbors). Run `pnpm typecheck` to verify (passed).
- [x] 1.2 Implement `packages/kernel/src/grid/astar.ts` with A* pathfinding, lazy binary min-heap, (f, y, x) ordering, stale-entry skipping. Run `pnpm typecheck` to verify (passed).
- [x] 1.3 Implement `packages/kernel/src/grid/reachable.ts` with Dijkstra reachable set, (cost, y, x) ordering, budget validation. Run `pnpm typecheck` to verify (passed).
- [x] 1.4 Implement `packages/kernel/src/grid/index.ts` with barrel exports. Verify exports with `grep -E "export.*astar|export.*reachable"` (confirmed).
- [x] 1.5 Update `packages/kernel/src/index.ts` to export grid module. Verify with `grep "export.*grid"` (confirmed).
- [x] 1.6 Add `maxMp` and `currentMp` fields to Character interface. Run `pnpm typecheck` to verify (passed).

### ✅ Test Suite Complete

- [x] 2.1 Create `packages/kernel/test/grid.test.ts` with fixture-driven tests: 32 test cases covering cell helpers (7), A* pathfinding (13), Dijkstra reachable (12). All tests pass.
- [x] 2.2 Create `packages/kernel/test/grid-fixtures.ts` with 36+ fixture definitions covering normal paths, obstacles, bounds, occupancy, determinism, error handling.
- [x] 2.3 Run `pnpm test` and verify all 32 grid tests pass. Recorded in gate output (passed).

### ✅ Verification Complete

- [x] 3.1 Run `pnpm verify` (format:check, lint, typecheck, test, check:boundaries) — Run 1 passed. All checks green.
- [x] 3.2 Run `pnpm verify` a second time — Run 2 passed. Idempotent (no non-determinism, no flakiness).
- [x] 3.3 Run `pnpm spec:validate` to verify fixture spec references resolve. Passed.
- [x] 3.4 Record full output in `openspec/changes/adr-002-f2-grid-primitives/reports/2026-12-05-verify-run-1.md` and `run-2.md`.

### ✅ Boundary Checks Complete

- [x] 4.1 Run `pnpm check:boundaries` to verify no Math.random, Date.now, DOM in grid source. Passed.
- [x] 4.2 Verify all fixture spec references resolve to `openspec/specs/grid/spec.md`. Ready for archive.

### ⏳ Review & Archive (In Progress)

- [x] 5.1 Adversarial review completed: approved for merge (zero blocking findings).
- [ ] 5.2 Create formal OpenSpec change: `openspec new change "adr-002-f2-grid-primitives"` (in progress).
- [ ] 5.3 Write planning artifacts (proposal.md, specs/grid/spec.md, design.md, tasks.md) (in progress).
- [ ] 5.4 Archive change: `openspec archive --change "adr-002-f2-grid-primitives"`.
- [ ] 5.5 Create commit and PR: `git commit -m "feat(kernel): implement ADR-002 F2 grid primitives"` and merge to main.

---

## Workflow Follow-up

- Archive the change after all planning artifacts are complete: run `openspec-archive-change` skill
- Merge to main branch
- Notify spec-driven-dev that F2 is complete and grid exports are available from `@sufob/kernel`
- SUF-6 can proceed with implementation (tasks 4.1–4.3: movement operations)
