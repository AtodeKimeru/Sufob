# Failing Tests Report: Supercover Line of Sight (SUF-47)

**Date:** 2026-12-12
**Task:** 3.1 Write failing tests in `packages/kernel/test/grid-los.test.ts` derived from the fixture
**Fixture:** `fixtures/combat/supercover-corner.json`

## Test Execution

Command: `pnpm test -- packages/kernel/test/grid-los.test.ts`

### Result
- Test files: 1 failed (17 failed tests out of 17)
- Total test suite: 16 test files (15 passed, 1 failed)

### Failing Test Summary
```
 ❯ packages/kernel/test/grid-los.test.ts (17 tests | 17 failed) 69ms
   ❯ hasLineOfSight — fixture cases (supercover-corner) (14)
     × same-cell-origin 28ms
     × strict-corner-passes-both-clear 2ms
     × strict-corner-fails-one-blocked 2ms
     × lenient-corner-passes-one-blocked 2ms
     × lenient-corner-fails-both-blocked 2ms
     × displacement-2-1-traversal-steps 3ms
     × blocking-target-is-visible 3ms
     × blocking-cell-before-target-blocks-line 3ms
     × origin-cell-blocked-is-exempt 1ms
     × oob-from-negative-coordinate 2ms
     × oob-to-beyond-grid-bounds 1ms
     × symmetry-endpoints-swap-strict 5ms
     × symmetry-endpoints-swap-lenient 1ms
     × determinism-repeated-identical-calls 1ms
   ❯ hasLoSTrace — integer coordinates (fixture determinism) (1)
     × trace integers for determinism-repeated-identical-calls 2ms
   ❯ smallMapExhaustiveSymmetry — all cell pairs symmetric (2)
     × all 9² cell pairs symmetric under strict 1ms
     × all 9² cell pairs symmetric under lenient 1ms
```

### Cause of Failure
`TypeError: hasLineOfSight is not a function` and `TypeError: hasLoSTrace is not a function`.
Primitives are not yet implemented in `packages/kernel/src/grid/los.ts` or exported from `packages/kernel/src/grid/index.ts` / `packages/kernel/src/index.ts`.

TDD requirement satisfied: tests are verified to fail before implementation.
