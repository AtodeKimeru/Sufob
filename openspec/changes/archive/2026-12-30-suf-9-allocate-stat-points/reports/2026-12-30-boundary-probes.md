# Boundary Probes Report — SUF-9 Stat Allocation

**Date:** 2026-12-30  
**Change:** suf-9-allocate-stat-points  
**Task:** 5.3 — Run boundary checks  

## Command

```
npx tsx boundary-probe.mjs
```

## Results

**ALL BOUNDARY PROBES PASSED** — 12/12 probes passed.

| # | Probe | Result |
|---|-------|--------|
| B1 | Large safe integer (1000 points) allocates correctly | PASS |
| B2 | String points rejected as `invalid-stat-points-amount`, no throw | PASS |
| B3 | `undefined` stat rejected as `invalid-stat-name` | PASS |
| B4 | `null` stat rejected as `invalid-stat-name` | PASS |
| B5 | `boolean` stat rejected as `invalid-stat-name` | PASS |
| B6 | Vitality +1: vitality↑, maxHp↑, currentHp preserved | PASS |
| B7 | currentHp clamped to maxHp when currentHp > maxHp | PASS |
| B8 | Object points does not throw | PASS |
| B9 | Input character not mutated after call | PASS |
| B10a | First allocation returns correct result | PASS |
| B10b | Second allocation returns correct result | PASS |
| B10c | Input retains availableStatPoints after multiple calls | PASS |

## Coverage Notes

- **Non-number `stat` values** (undefined, null, boolean, object) all return `invalid-stat-name` without throwing.
- **Non-number `points` values** (string, object) all return `invalid-stat-points-amount` without throwing.
- **currentHp clamping** handles the hypothetical case where currentHp exceeds maxHp.
- **Immutability** verified via JSON serialization before/after call.
- **Input reuse** verified: the same input character yields identical results across multiple calls.

The probe script `boundary-probe.mjs` was a temporary scratch file and has been removed.
