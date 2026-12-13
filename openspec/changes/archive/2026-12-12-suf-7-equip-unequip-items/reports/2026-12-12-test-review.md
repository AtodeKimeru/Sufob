# Test Review (Step 3A)

**Change:** `2026-12-12-suf-7-equip-unequip-items`  
**Date:** 2026-12-12  
**Author:** spec-driven-dev orchestrator

## 1. Context & Purpose
In accordance with task 3.5 and `docs/openspec-tasks-mandatory-steps.md`, this review accounts for all existing test files updated during Slice 3A (`Character` shape narrowing and `inventory` addition), confirming no tests were weakened or deleted.

## 2. Updated Test Files

1. `packages/kernel/test/character-creation.test.ts`
   - **Reason:** Character creation now seeds `inventory: []` alongside `equipment: {}`.
   - **Change:** Added assertion `expect(result.value.inventory).toEqual([]);`.

2. `packages/kernel/test/progression.test.ts`
   - **Reason:** `awardXp` preserves both `equipment` and `inventory`.
   - **Change:** Updated `verifyCharacter` test helper to assert `expect(actual.inventory).toEqual(expected.inventory);`.

3. `packages/kernel/test/spells.test.ts`
   - **Reason:** Added `inventory: [] as const` to character literal to satisfy the required `inventory` field on `Character`.
   - **Change:** Field added to character literal.

4. `packages/kernel/test/movement.test.ts`
   - **Reason:** Added `inventory: []` to character literal to satisfy the required `inventory` field on `Character`.
   - **Change:** Field added to character literal.

5. `packages/kernel/test/combat-harness.ts`
   - **Reason:** Test fixture helper `makeCharacter` construct character instances.
   - **Change:** Added `inventory: []` to character literal.

6. `packages/kernel/test/character-shape.test.ts`
   - **Reason:** Placed `@ts-expect-error` directly on the `helmet` line where TS flags excess property on the narrowed `equipment` slot record.
   - **Change:** Relocated comment to line 49.

## 3. Deletions
- **Total tests deleted:** 0
- **Total assertions deleted:** 0
- **Total skips / todos added:** 0
