# Failing Tests Report — SUF-9 Stat Allocation

**Date:** 2026-12-30  
**Change:** suf-9-allocate-stat-points  
**Task:** 2.2 — Record failing test output  
**Result:** All 20 tests fail with `TypeError: allocateStatPoints is not a function`

## Command

```
pnpm vitest run packages/kernel/test/stat-allocation.test.ts
```

## Summary

- **Test file**: `packages/kernel/test/stat-allocation.test.ts`
- **Tests**: 20 failed, 0 passed, 0 skipped
- **Duration**: ~1.5s

## Root Cause

The `allocateStatPoints` function does not exist yet in `packages/kernel/src/progression/allocate-stats.ts`. The test suite imports it from `../src/index`, but `index.ts` does not export it. This is the expected TDD red step: tests are written first against the not-yet-implemented function, and they fail before implementation begins.

## Failure Detail

Every test throws the same `TypeError` at the call site:

```
TypeError: allocateStatPoints is not a function
 ❯ packages/kernel/test/stat-allocation.test.ts:33:39
   const result: CharacterResult = allocateStatPoints(inputCharacter, inputStat, inputPoints);
```

All 20 fixture cases fail identically because the import resolves to `undefined`:

1. `allocate-1-point-vitality`
2. `allocate-1-point-attack`
3. `allocate-1-point-defense`
4. `allocate-1-point-speed`
5. `allocate-multiple-points-vitality`
6. `allocate-multiple-points-attack`
7. `allocate-multiple-points-defense`
8. `allocate-multiple-points-speed`
9. `allocate-exhaust-all-points`
10. `allocate-preserves-unrelated-fields`
11. `error-invalid-stat-name-unknown`
12. `error-invalid-stat-name-empty`
13. `error-zero-points`
14. `error-negative-points`
15. `error-float-points`
16. `error-insufficient-points`
17. `error-zero-available-points`
18. `precedence-invalid-stat-over-invalid-points`
19. `precedence-invalid-stat-over-insufficient-points`
20. `precedence-invalid-points-over-insufficient-points`

## Next Step

Proceed to task 3.1–3.4 (implementation): define `AllocatableStat` and `StatAllocationError` types, implement `allocateStatPoints` in `packages/kernel/src/progression/allocate-stats.ts`, export from `packages/kernel/src/index.ts`, then re-run tests to confirm green.
