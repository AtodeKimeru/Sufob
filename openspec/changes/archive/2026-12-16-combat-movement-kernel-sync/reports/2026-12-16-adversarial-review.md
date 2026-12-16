# Adversarial Review — SUF-54 combat-movement-kernel-sync

**Commit range:** ddf6236..HEAD (commit 2767361)
**Review date:** 2026-12-16
**Reviewer:** adversarial-reviewer (subagent)

## Executive Summary

The implementation **mostly matches the spec delta** and design, with test coverage for all testable scenarios. However, there are **three verified issues** (one blocking, two non-blocking) and **one unverified hypothesis** that must be addressed before archiving.

### Severity Breakdown
- **Blocking (1):** `not-active-combatant-turn` error is in the type union but unreachable via the public signature; spec scenario cannot be tested
- **Non-blocking verified (2):**
  1. `moveCombatant` returns misleading `occupied-cell` error when `fromCell` is not occupied by `combatantId` (could be empty or occupied by another)
  2. Enemy MP sync scenario in spec delta has contradictory text ("then overridden to 0") that the implementation correctly ignores per design
- **Unverified hypothesis (1):** Single commit bundles all implementation slices; violates "Small tasks, one at a time" AGENTS.md principle

## Detailed Findings

### 1. BLOCKING: `not-active-combatant-turn` Error Unreachable / Spec Scenario Untestable

**Location:** `packages/kernel/src/combat/types.ts:68-75`, `packages/kernel/src/combat/spend-mp-to-move-in-combat.ts`

**Spec Requirement (spec.md §"Combat movement operation"):**
> Error precedence (first wins): `invalid-combat-state`, `not-active-combatant-turn`, `insufficient-mp`, `invalid-path`, `target-occupied`.

**Spec Scenario (spec.md):**
> **Scenario: Movement only allowed on active combatant's turn**
> - GIVEN a started combat where `"enemy-a"` is the active combatant with `currentMp: 3`, and the player is at `{ x: 1, y: 1 }` with `currentMp: 3`
> - WHEN `spendMpToMoveInCombat(state, [{ x: 2, y: 1 }])` is called for the player
> - THEN it returns `{ ok: false, error: "not-active-combatant-turn" }`, no position or MP change

**Implementation Reality:**
The function signature is `spendMpToMoveInCombat(state: CombatState, path: readonly Cell[])`. It **always moves the active combatant** (`state.turnOrder[state.activeIndex]`). There is no parameter to select which combatant moves. Therefore:
- The `not-active-combatant-turn` error code exists in the union type (`types.ts:71`)
- The implementation has a comment acknowledging it is "reserved for future API completeness" (`spend-mp-to-move-in-combat.ts:25-29`)
- **The error is never returned and cannot be triggered via the public API**
- **The spec scenario cannot be tested** — calling the function with `state` where `enemy-a` is active will move `enemy-a`, not the player

**Design Acknowledgment:** `design.md §6.1` documents this as intentional: "The `not-active-combatant-turn` error remains in the error type for API completeness but is not reachable through this signature; it would be reachable only if a future overload adds a `combatantId` parameter."

**Refutation:** The spec delta explicitly lists `not-active-combatant-turn` in the first-wins error taxonomy and includes a scenario that expects it to fire. The implementation makes this scenario impossible. This is a **spec-implementation mismatch** that must be resolved by either:
- Adding a `combatantId` parameter to the signature (making the error reachable), OR
- Removing `not-active-combatant-turn` from the error union and the spec scenario, OR
- Explicitly documenting in the spec that this error is reserved/unreachable with current signature

**Reproduction:** No test exists for this scenario in `combat-movement.test.ts`. The error code is unreachable code.

---

### 2. NON-BLOCKING VERIFIED: `moveCombatant` Misleading Error Code

**Location:** `packages/kernel/src/grid/board.ts:207-209`

**Code:**
```typescript
const fromIndex = cellIndex(fromCell, board.bounds);
if (state.occupants[fromIndex] !== combatantId) {
  return { ok: false, error: 'occupied-cell' };
}
```

**Issue:** The check validates that `fromCell` is occupied **by `combatantId`**. If the cell is:
- Empty (`undefined`) → returns `occupied-cell` (misleading; should be "combatant-not-at-origin" or similar)
- Occupied by a different combatant → returns `occupied-cell` (correct error name but wrong semantics; the cell IS occupied, just not by the mover)

The error code `occupied-cell` is also used for `toCell` occupied by another combatant (line 218). This conflates two distinct failure modes:
1. Origin cell not occupied by the mover (could be empty or wrong combatant)
2. Target cell occupied by another combatant

**Impact:** Internal function only; `spendMpToMoveInCombat` validates origin occupancy via `combatantsOnBoard` before calling `moveCombatant`, so this code path should never be hit in practice. However, it violates the principle that error codes should be precise and distinguishable.

**Recommendation:** Use a distinct error code (e.g., `invalid-combat-state` or new `combatant-not-at-origin`) for origin validation failure.

---

### 3. NON-BLOCKING VERIFIED: Spec Delta Contradiction on Enemy MP Sync

**Location:** `openspec/changes/combat-movement-kernel-sync/specs/kernel-contract/spec.md` lines 121-125

**Spec Text:**
> **Scenario: Enemy combatant MP is synced from character sheet at combat start**
> - GIVEN an enemy character with `currentMp: 2` and a living player
> - WHEN `startCombat` is called
> - THEN the enemy combatant's `currentMp` is 2 (the value from character sheet), **then overridden to 0 as per the base rule for non-player combatants**

**Contradiction:** The same requirement states:
> "Success sets round 1, active index 0, player 6 AP and 3 MP, **other combatants 0 AP and 0 MP**"
> ...
> "On success, `startCombat` SHALL set each combatant's `currentMp` from their `character.currentMp` value, then override the player's `currentMp` to 3."

**Design Resolution:** `design.md §4` correctly interprets: "The scenario text 'then overridden to 0 as per the base rule for non-player combatants' appears to be a typo/contradiction in the spec delta itself. The normative requirement text is clear: sync all from character, then override player to 3. Enemies keep their synced character value (e.g. 2)."

**Implementation:** Matches design — enemies get `currentMp: e.character.currentMp` (line 113 of `start-combat.ts`). Fixture `start-combat.json` updated to expect enemy `currentMp: 1` (synced from character sheet `currentMp: 1`).

**Status:** Implementation is correct per normative spec text. The scenario description contains a typo. This should be corrected in the spec delta before archive (per AGENTS.md §7: update artifacts first).

---

### 4. UNVERIFIED HYPOTHESIS: Single Commit Bundles Unrelated Changes

**Observation:** Commit `2767361` contains all implementation slices (types, start-combat, end-turn, board, spend-mp-to-move, index, harness, tests) in one commit.

**AGENTS.md §1:** "Small tasks, one at a time: Always work in baby steps, one at a time. Never go forward more than one step."

**AGENTS.md §7:** "When a new fix/change request appears after `openspec-apply-change` and before `openspec-archive-change`, agents must treat it as a spec update first... Do not apply direct code-only fixes in this window without updating OpenSpec artifacts."

**Tasks.md** defines 9 distinct implementation slices (Steps 1–8, 10–16) plus test/verify gates. The single commit suggests these were not done as separate, verifiable increments with independent `pnpm verify` runs per slice.

**Could Not Verify:** Whether each slice had failing tests written first (TDD), whether `pnpm verify` passed between slices, or whether the boundary probe was run per slice. The verify report shows one successful `pnpm verify` at the end. The boundary probes report shows no new fixtures for the new board functions or combat movement — only existing fixtures were probed.

**Risk:** If a regression were introduced in slice 3 (e.g., `end-turn.ts`), it would be entangled with slices 4-8 in the same commit, making bisect difficult.

---

## Verification Checklist vs Spec Delta

| Spec Section | Scenario | Test Coverage | Status |
|---|---|---|---|
| Combat initialization (startCombat) | Player MP overridden to 3 | `combat-movement.test.ts` "MP sync on startCombat" | ✅ PASS |
| Combat initialization (startCombat) | Enemy MP synced from sheet | Same test | ✅ PASS |
| Turn advance (endTurn) | Outgoing MP → character sheet | `combat-movement.test.ts` "MP sync on endTurn" | ✅ PASS |
| Combat movement | Valid move spends MP | "Valid move spends MP" | ✅ PASS |
| Combat movement | Insufficient MP rejected | "Insufficient MP rejected" | ✅ PASS |
| Combat movement | Non-contiguous path rejected | "Non-contiguous path rejected" | ✅ PASS |
| Combat movement | Path through blocked cell | "Path through blocked cell rejected" | ✅ PASS |
| Combat movement | Path through occupied intermediate | "Path through occupied intermediate cell rejected" | ✅ PASS |
| Combat movement | Final cell occupied → target-occupied | "Final cell occupied → target-occupied" | ✅ PASS |
| Combat movement | Out-of-bounds step rejected | "Out-of-bounds step rejected" | ✅ PASS |
| Combat movement | **not-active-combatant-turn** | **MISSING - UNTESTABLE** | ❌ BLOCKING |
| Combat movement | Invalid combat state rejected | "Invalid combat state rejected" | ✅ PASS |
| Combat movement | Purity: new combatants array | "Purity: new combatants array reference" | ✅ PASS |
| Combat movement | Character.currentMp unchanged | "Character.currentMp not modified" | ✅ PASS |

---

## Purity / Immutability Compliance

**Verified:**
- `startCombat`: Returns `Object.freeze(state)`, combatants array frozen, character references shared (not mutated), `currentMp` on new `Combatant` objects
- `endTurn`: Returns `Object.freeze(newState)`, new combatants array, character objects spread with new `currentMp` (structural sharing, not mutation of input)
- `spendMpToMoveInCombat`: Returns `Object.freeze(newState)`, new combatants array, new board from `moveCombatant`, character references unchanged
- `moveCombatant`: Returns new board via `makeBoard` with sliced occupants array, input board unmodified
- `isCellBlocked`: Pure query, no mutation

**No violations found.** All functions are pure, inputs unmutated, new references returned.

---

## Error Ordering

**startCombat:** Unchanged — validation order preserved (no-enemies → invalid-id → duplicate-id → player-defeated → board errors → placement errors). MP sync happens after all validation.

**endTurn:** Validation first (`isValidCombatState`), then MP sync, then turn advance. Correct.

**spendMpToMoveInCombat:** Order matches spec exactly:
1. `invalid-combat-state` (state shape + activeIndex + combatant existence)
2. `not-active-combatant-turn` (reserved, not implemented)
3. `insufficient-mp`
4. `invalid-path` (empty, non-contiguous, out-of-bounds, blocked, intermediate occupied)
5. `target-occupied` (final cell occupied by another)

**Verified correct** (modulo the unreachable `not-active-combatant-turn`).

---

## Boundary Violations (AGENTS.md §3 / check-boundaries.mjs)

**Kernel isolation:** `check-boundaries.mjs` passes — no DOM, no `Math.random`, no node builtins in `packages/kernel/src`.

**Imports:** 
- `spend-mp-to-move-in-combat.ts` imports from `../grid/board` and `../grid/cell` (kernel-internal)
- `board.ts` imports from `./cell` (kernel-internal)
- No renderer, React, DOM, or node builtin imports in kernel packages

**Clean.**

---

## Fixture / Spec Reference Integrity

**Boundary probe output** shows existing fixtures resolve to change-local spec paths (e.g., `openspec/changes/combat-movement-kernel-sync/specs/kernel-contract/spec.md`). This is expected during change development.

**Missing fixtures for new functionality:** No fixture JSON files created for:
- `board.ts` new functions: `isCellBlocked`, `moveCombatant`
- `spendMpToMoveInCombat` scenarios
- `types.ts` new error/result types

Tasks.md Steps 10, 11, 12, 13, 14 call for these fixtures but they were not created. The test coverage uses inline test cases in `combat-movement.test.ts` and `types-combat.test.ts` instead of fixture-driven tests. This deviates from the fixture-first pattern mandated by `docs/openspec-tasks-mandatory-steps.md`.

---

## AGENTS.md Deviations Summary

| Rule | Status |
|---|---|
| §1 Small tasks, one at a time | **Deviation** — Single commit for all slices |
| §2 English only | ✅ Compliant |
| §3 Specific standards (backend/frontend/docs) | ✅ Kernel-only change, no frontend/backend impact |
| §4 Skills | N/A — Review only |
| §5 Planning model | N/A — Review only |
| §6 Symlink integrity | N/A — No symlinks touched |
| §7 Post-apply artifact updates | **Risk** — Spec delta has typo (enemy MP override to 0) that should be corrected before archive |
| §8 Jira convention | Commit message has `feat(SUF-54):` — ✅ compliant |

---

## What Could Not Be Checked

1. **Per-slice `pnpm verify` runs** — Only final verify report available. Could not confirm each slice passed independently.
2. **TDD discipline** — Could not verify failing tests were written before implementation for each slice (only final tests visible).
3. **Boundary probes per slice** — Only final boundary probe available.
4. **Git history granularity** — Single commit obscures incremental development.

---

## Refutation Summary

**The change CAN break or violate AGENTS.md in the following ways:**

1. **Blocking:** The `not-active-combatant-turn` error in the type union and spec scenario is a **lie** — it cannot fire with the current signature. Consumers of the kernel API may handle this error expecting it to be reachable; it never will be. This must be fixed before archive.

2. **Spec integrity:** The spec delta contains a documented typo/contradiction (enemy MP "overridden to 0") that the implementation correctly ignores. Per AGENTS.md §7, the spec artifact must be corrected before archive.

3. **Process violation:** All implementation slices committed at once violates "Small tasks, one at a time". While the code works, the process deviation means future bisect/review is harder.

4. **Missing fixtures:** Tasks.md mandated fixture files for new board functions and combat movement; none were created. Inline tests pass but fixture-driven validation (per `openspec-tasks-mandatory-steps.md`) is absent.

5. **Internal error imprecision:** `moveCombatant` uses `occupied-cell` for two semantically different failures (origin not occupied by mover vs target occupied by another). Low risk (internal) but violates error code precision.

---

## Required Actions Before Archive

1. **Resolve `not-active-combatant-turn` mismatch** — Either add `combatantId` parameter to make it reachable, or remove from error union and spec scenario.
2. **Fix spec delta typo** — Correct "then overridden to 0" in enemy MP sync scenario.
3. **Create missing fixtures** — Per tasks.md Steps 10, 12, 13 for board functions, spendMpToMoveInCombat scenarios, and error taxonomy.
4. **Document process deviation** — Note in archive report that slices were bundled; ensure future changes follow incremental commits.

---

## Non-Issues (Verified Working)

- MP sync on `startCombat` (player override, enemy sync)
- MP sync on `endTurn` (outgoing → character sheet)
- `spendMpToMoveInCombat` validation order and MP deduction
- Purity/immutability across all new/modified functions
- Kernel boundary isolation
- Type safety (TypeScript compilation clean)
- All 442 tests pass (14 new in combat-movement.test.ts, 2 in types-combat.test.ts)