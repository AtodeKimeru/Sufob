# SUF-6 Implementation Plan — Post F2 Merge

**Status:** Ready to execute once F2 merges to main  
**Remaining Tasks:** 15/20 (tasks 1-6 and 10-20 at 50% complete; tasks 7-9 blocked on F2)

---

## Execution Phases

### Phase 1: Fixtures & Test Infrastructure (Tasks 1-6) — 30-45 min

**Task 1.3: Create Test Harness**
- File: `packages/kernel/test/movement.test.ts`
- Load fixtures: `range.json`, `spend-mp.json`
- Create fixture-driven test suite (40-50 test cases)
- Each fixture case becomes an `it(...)` test
- Comment out assertions until movement functions exist

**Task 5.1-5.2: Test Validation**
- Run `pnpm test -- movement` after tasks 4.1-4.3 complete
- Record test results (all should pass once implementations are done)
- Review existing tests for Character field compatibility

**Task 6.1-6.3: Gate Verification (Twice)**
- Run `pnpm verify` × 2 (format:check, lint, typecheck, test)
- Save both runs to `reports/2026-12-05-verify-run-1.md` and `run-2.md`
- Run `pnpm spec:validate` to verify fixture spec references resolve

---

### Phase 2: Movement Operations Implementation (Tasks 4.1-4.3) — 60-90 min

**Prerequisites:** F2 merged to main, grid exports available from `@sufob/kernel`

**Task 4.1: computeMovementRange**
- File: `packages/kernel/src/movement/movement.ts`
- Function signature:
  ```typescript
  export function computeMovementRange(
    startCell: Cell,
    mpBudget: number,
    gridRules: GridRules
  ): MovementRangeResult
  ```
- Implementation:
  - Validate mpBudget: positive, finite, integer, safe
  - Validate startCell: in bounds
  - Call `reachable(startCell, mpBudget, gridRules)` from grid module
  - Return result with reachable cells sorted by `(cost, y, x)`
- Result type:
  ```typescript
  export type MovementRangeResult = {
    readonly ok: true;
    readonly value: {
      readonly reachableCells: Cell[];
      readonly startCell: Cell;
      readonly mpBudget: number;
      readonly totalReachable: number;
    };
  } | {
    readonly ok: false;
    readonly error: string;
  };
  ```
- Error strings (normative from enrichment.md):
  - "MP budget must be positive" (zero or negative)
  - "MP budget must be a finite integer" (NaN or Infinity)
  - "MP budget must be an integer" (non-integer)
  - "MP budget must be a safe integer" (> MAX_SAFE_INTEGER)
  - "Start cell is out of bounds"

**Task 4.2: spendMpToMove**
- File: `packages/kernel/src/movement/movement.ts`
- Function signature:
  ```typescript
  export function spendMpToMove(
    character: Character,
    startCell: Cell,
    targetCell: Cell,
    mpBudget: number,
    gridRules: GridRules
  ): MoveResult
  ```
- Implementation:
  - Validate all inputs (budget, start, target bounds/collision/occupancy)
  - Call `computeMovementRange(startCell, mpBudget, gridRules)` to check target is reachable
  - If target not in reachable set: return error "Target cell is out of movement range"
  - Call `astar(startCell, targetCell, gridRules)` to get path and cost
  - Deduct cost from character.currentMp
  - Return new character instance (immutable) with updated MP and move metadata
- Result type:
  ```typescript
  export type MoveResult = {
    readonly ok: true;
    readonly value: {
      readonly character: Character;
      readonly position: Cell;
      readonly mpSpent: number;
      readonly remainingMp: number;
      readonly path: Cell[];
    };
  } | {
    readonly ok: false;
    readonly error: string;
  };
  ```
- Error strings:
  - Input validation: same as computeMovementRange
  - "Target cell is blocked" (collision[i] == 1)
  - "Target cell is occupied" (occupied by another combatant, unless target == startCell)
  - "Target cell is out of movement range" (not in reachable set)

**Task 4.3: Export Functions**
- File: `packages/kernel/src/index.ts`
- Add exports:
  ```typescript
  export { computeMovementRange, spendMpToMove } from './movement/movement';
  export type { MovementRangeResult, MoveResult } from './movement/movement';
  export type { Cell, GridRules } from './grid'; // Re-export for convenience
  ```
- Verify with: `grep -E "export.*computeMovementRange|export.*spendMpToMove" packages/kernel/src/index.ts`

---

### Phase 3: Boundary & Documentation (Tasks 7-10) — 20-30 min

**Task 7.1: Boundary Probes**
- Run `pnpm check:boundaries` (if available; if T5 not ready, record N/A)
- Verify no Math.random, Date.now, DOM in movement source
- Verify fixture spec references resolve to `openspec/specs/movement/spec.md`

**Task 8.1: Adversarial Review**
- spec-driven-dev launches adversarial-reviewer with commit range and change name
- Findings are blocking until fixed or accepted
- Record all findings and resolutions in `reports/2026-12-05-adversarial-review.md`

**Task 9.1: Manual Playtest**
- N/A: Movement operations are headless kernel functions
- No view layer exists yet; combat turn system will integrate and trigger playtest later

**Task 10.1-10.3: Documentation**
- 10.1: ADR-002 check (should need no changes; movement only consumes D5)
- 10.2: AGENTS.md check (this change doesn't alter agent ownership)
- 10.3: Code comments on `computeMovementRange` and `spendMpToMove`
  - Explain tagged-union results, immutability guarantee, determinism contract
  - Run `pnpm lint` to verify no style issues

---

## Timeline Estimate

| Phase | Tasks | Duration | Start After |
|-------|-------|----------|-------------|
| Phase 1 | 1-6, 10 | 30-45 min | Now (F2 awaiting review) |
| Phase 2 | 4.1-4.3 | 60-90 min | F2 merges to main |
| Phase 3 | 7-10 | 20-30 min | Phase 2 complete |
| **Total** | **1-10, 20** | **110-165 min** | — |

---

## Coordination with F2

**Current State:**
- F2 (ADR-002 F2 grid primitives) is in adversarial review
- F2 must pass review and merge to main before SUF-6 tasks 4.1-4.3 can proceed

**Timeline:**
1. adversarial-reviewer audits F2 (10-15 min)
2. If approved: kernel-developer creates formal OpenSpec change, archives, merges to main (10 min)
3. SUF-6 resumes with Phase 2 implementation (60-90 min)
4. SUF-6 completes Phase 3 & gate verification (50-60 min)
5. SUF-6 adversarial review (10-15 min)
6. Both archived and merged to main

**Total Expected Time:** 160-210 minutes (2.5-3.5 hours) from now

---

## Success Criteria

✅ All 20 tasks marked complete  
✅ Both `pnpm verify` runs pass (idempotent)  
✅ `pnpm spec:validate` passes (fixture spec references resolve)  
✅ Adversarial review approved (no blocking findings)  
✅ Both changes archived and merged to main  
✅ Jira SUF-6 transitioned to Done with PR link  

---

## Notes

- **Immutability:** `spendMpToMove` must return a new Character instance; input is never mutated
- **Determinism:** All inputs must produce identical output on repeated runs (no ambient state, no randomness)
- **Error Strings:** Must match normative values from enrichment.md exactly (testable in fixtures)
- **Grid Integration:** `computeMovementRange` delegates to `grid.reachable`; `spendMpToMove` delegates to `grid.astar`
- **MP Replenishment:** Outside SUF-6 scope; combat turn system replenishes `currentMp` to base (3) at turn start

