# Adversarial Review Report — SUF-9 Stat Allocation

**Date:** 2026-12-30  
**Change:** suf-9-allocate-stat-points  
**Reviewer:** adversarial-reviewer (session ses_d365fd673ffew6hm5FvH083TCE)  
**Overall:** APPROVED (all blocking findings resolved)

## Findings and Resolutions

### Finding #1 — HIGH — FIXED — Fixture/spec mismatch: dangling spec anchor

**Resolution:** Added a `### Requirement: Allocate stat points to base stats` section to `openspec/specs/progression/spec.md` (canonical), so the fixture anchor `#allocate-stat-points-to-base-stats` resolves. The change delta at `openspec/changes/suf-9-allocate-stat-points/specs/progression/spec.md` already defined the same requirement heading, so `check:boundaries` resolves the fixture spec via change delta #1.

**Verified:** `pnpm check:boundaries` fixture probe OK for `fixtures/progression/stat-allocation.json`.

### Finding #2 — MEDIUM — FIXED — Type mismatch: return type and missing exports

**Resolution:**
- Changed `allocateStatPoints` return type annotation from `CharacterResult` (error: `string`) to `StatAllocationResult` (error: closed `StatAllocationError` union) in `packages/kernel/src/progression/allocate-stats.ts:70`.
- Removed unused `CharacterResult` import from allocate-stats.ts.
- Exported `AllocatableStat`, `StatAllocationError`, and `StatAllocationResult` from `packages/kernel/src/index.ts` (line 5), alongside `allocateStatPoints`.

**Verified:** `pnpm typecheck` passes; callers can now narrow to the three stable error codes.

### Finding #3 — MEDIUM — FIXED — Test does not assert immutability of input character

**Resolution:** Added an immutability snapshot assertion in `packages/kernel/test/stat-allocation.test.ts`:
```ts
const inputSnapshot = JSON.stringify(inputCharacter);
// ... call allocateStatPoints ...
expect(JSON.stringify(inputCharacter)).toBe(inputSnapshot);
```
This runs on every fixture case, guarding against any future refactor that mutates the input.

**Verified:** 21 fixture cases pass with immutability assertions; boundary probe B9 (input not mutated) confirmed.

### Finding #4 — MEDIUM — FIXED — Incomplete error-code coverage in fixtures/tests

**Resolution:**
- Added `error-unsafe-integer-points` case (2^53) to `fixtures/progression/stat-allocation.json` (21 cases total).
- Added inline edge-case tests in `stat-allocation.test.ts` for `NaN` and `Infinity` points (cannot be represented in JSON), asserting `invalid-stat-points-amount` without throwing. Added `Number.MAX_SAFE_INTEGER + 1` case covering unsafe integers at runtime too.

**Verified:** All 4 edge cases pass; `pnpm test` 557 tests pass (baseline 533 + 24 new).

### Finding #5 — LOW — NOTE — Task-completion gate deviations

**Resolution:** Added a Deviations section to `tasks.md` noting:
- Tasks 7.1/7.2 (headless manual playtest) are N/A for this change: `allocateStatPoints` is a pure kernel function with no view dependency; headless playtest is covered by boundary probes + inline tests rather than a separate playtest trace.
- Task 8.1 (documentation review) is N/A: the change adds a new kernel capability; no existing README/ADR is invalidated. The canonical `openspec/specs/progression/spec.md` was extended with stat-allocation requirements (part of Finding #1 fix).

## Verification After Resolutions

- `pnpm format:check` — passed
- `pnpm lint` — passed
- `pnpm typecheck` — passed
- `pnpm test` — 43 files, 557 tests passed (no regressions)
- `pnpm check:boundaries` — all fixture probes OK, including stat-allocation.json
- `pnpm spec:validate` — `✓ change/suf-9-allocate-stat-points`

## Status

All 4 blocking findings resolved; no outstanding blockers. The change is ready to proceed to archive.
