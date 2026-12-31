# Test Review Report — SUF-9 Stat Allocation

**Date:** 2026-12-30  
**Change:** suf-9-allocate-stat-points  
**Task:** 4.2 — Document test review results  

## Summary

The full kernel test suite passes with no regressions after adding the `allocateStatPoints` operation.

## Test Results

```
Test Files  43 passed (43)
Tests  553 passed (553)
```

- Baseline (pre-change): 42 test files, 533 tests passing
- Post-change: 43 test files, 553 tests passing (+1 file, +20 tests)
- All 20 new `stat-allocation.test.ts` fixture cases pass
- No existing test failures

## Test Coverage

The new test suite `packages/kernel/test/stat-allocation.test.ts` covers all 20 canonical fixture cases from `fixtures/progression/stat-allocation.json`:

| Category | Cases |
|----------|-------|
| Single-point allocation (vitality, attack, defense, speed) | 4 |
| Multiple-point allocation (all 4 stats) | 4 |
| Exhaust all available points | 1 |
| Preserves unrelated character fields | 1 |
| Invalid stat name (unknown, empty, mana, wisdom) | 4 |
| Invalid points amount (0, negative, float) | 3 |
| Insufficient points (> available, zero available) | 2 |
| Validation precedence (stat over points, stat over balance, points over balance) | 3 |

## Existing Test Integrity

All pre-existing test files continue to pass:
- `packages/kernel/test/progression.test.ts` (awardXp) — unaffected
- `packages/kernel/test/character-creation.test.ts` — unaffected
- `packages/kernel/test/effective-stats.test.ts` — unaffected (base stat increases flow correctly into effective stats)
- All combat, grid, movement, equipment, monsters, spells, overworld tests — unaffected

No test modifications were needed; no existing behavior changed.

## Conclusion

No regressions detected. The change is additive only (new function + new exports + new tests). All 553 tests pass.
