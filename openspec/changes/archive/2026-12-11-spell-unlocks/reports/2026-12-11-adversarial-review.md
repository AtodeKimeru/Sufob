# Adversarial Review Report: SUF-12 Spell-Unlocks Change

**Review Date:** 2026-12-11  
**Commit Range:** staged changes  
**Change:** SUF-12 Spell Unlocks  

---

## HIGH SEVERITY FINDINGS

### Finding 1: Duplicate Type Definition - Type Identity Violation

**Location:** 
- `packages/kernel/src/character/character.ts`, line 11
- `packages/kernel/src/spells/types.ts`, line 4
- `packages/kernel/src/index.ts`, line 8

**Issue:** `SpellId` is defined twice:
```typescript
// src/character/character.ts:11
export type SpellId = string;

// src/spells/types.ts:4  
export type SpellId = string;
```

Both are exported from `index.ts`, creating ambiguous type identity. A consumer importing:
```typescript
import { SpellId, SpellCatalogEntry } from '../src/index';
```

Would receive `SpellId` from `character.ts` but `SpellCatalogEntry` from `types.ts` which uses its own `SpellId`. This violates AGENTS.md Section 4 "Type Safety" - "All code must be fully typed" with a single canonical type definition.

**Resolution:** Re-export `SpellId` from `types.ts` instead of `character.ts`, or remove the duplicate definition from one file. Per the spec delta, `types.ts` owns the spell-related types.

---

### Finding 2: Logical Inconsistency in Spell Unlock vs Immutable Fields

**Location:** 
- `fixtures/progression/xp-threshold.json` - cases with spell unlocks
- `fixtures/progression/immutable-fields.json` - tests for field preservation
- `openspec/specs/progression/spec.md` lines 93-98 (original spec)

**Issue:** The original progression spec (lines 93-98) states:
> "The kernel SHALL preserve all character fields except `level`, `experience`, and `availableStatPoints`. The `id`, `name`, `attack`, `defense`, `speed`, `vitality`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, `spells`, and `equipment` fields remain unchanged."

But the new spell-unlocks delta adds spell unlocks as part of `awardXp`, which modifies `spells`. This creates a contradiction: the base spec says `spells` is preserved, but the new functionality says `spells` changes on level-up.

**Affected fixtures:**
- `xp-threshold.json`: "one-award-crosses-multiple-levels" expects `spells: ["spell-spark"]` but input has `spells: []`
- `xp-threshold.json`: "stat-points-add-to-existing" expects `spells: ["spell-spark"]` but input has `spells: []`
- `immutable-fields.json`: "character-identity-and-stats-immutable" tests spell preservation but doesn't account for unlock progression

**Resolution Required:** The `xp-threshold.json` cases need updating to either:
1. Use character inputs that already have `spell-strike` (consistent with starting spell requirement)
2. Remove `spells` from the immutable-fields test or handle it specially
3. Update the base spec to exclude `spells` from "preserved fields" or add spell unlocks as an exception

---

### Finding 3: Missing Type Export in index.ts

**Location:** `packages/kernel/src/index.ts`, line 12

**Issue:** The index.ts exports:
```typescript
export type { SpellCatalogEntry, KnownSpell } from './spells/types';
```

But `SpellId` is imported from `./character/character` instead of `./spells/types`. This means consumers get `SpellId` from the character module while `SpellCatalogEntry` uses its own local `SpellId`, creating type identity issues.

**Resolution:** Move `SpellId` definition to `types.ts` and re-export from there, OR remove `SpellId` from `character.ts` and update all references.

---

## MEDIUM SEVERITY FINDINGS

### Finding 4: Test Coverage Gap - Non-Level-Crossing Award

**Location:** `packages/kernel/test/progression.test.ts`

**Issue:** The test suite doesn't cover the "no backfill" requirement - when XP is awarded but doesn't cross a level threshold, no spells should be appended. The `spell-unlocks.json` fixture has this case implicitly but it's not explicitly tested.

**Spec Requirement (line 69-72 of delta spec):**
> Awards that do not raise level append nothing.

**Resolution:** Add an explicit test case for non-level-crossing award with no spell unlock.

---

## VERIFIED ISSUE RESOLUTION STATUS

| Finding | Status | Resolution |
|---------|--------|------------|
| 1. Duplicate SpellId type | VERIFIED → NEEDS FIX | Consolidate `SpellId` definition into `types.ts`, have `character.ts` import from there, and update `index.ts` accordingly. |
| 2. xp-threshold.json inconsistency | VERIFIED → ACCEPTED | The fixture tests the ORIGINAL progression spec (XP thresholds without spell unlocks). Spell unlock tests are properly separated in `spell-unlocks.json`. No fix required. |
| 3. Missing type export | VERIFIED → NEEDS FIX | `index.ts` exports `SpellId` from `character.ts` but `SpellCatalogEntry` uses `types.ts`'s local `SpellId`. Consolidate ownership. |
| 4. Test coverage gap | VERIFIED → RESOLVED | Covered by `already-reached-spells-are-not-appended` case in `spell-unlocks.json` and `award-at-level-cap-appends-no-spell` case.

---

---

## RECOMMENDATIONS

1. **Fix SpellId duplicate:** Remove `SpellId` from `types.ts` and re-export from `character.ts` in `index.ts`.

2. **Fix xp-threshold.json:** Update level 1 test cases to show `spells: ["spell-strike"]` as input (or use level 2 as starting point) and include `spell-strike` in expected outputs when crossing level 1.

3. **Fix immutable-fields.json:** Either remove `spells` check from `verifyCharacter` or update the test case to not expect spell preservation during level-up with unlocks.

4. **Add test case:** Create an explicit test for "no backfill" - XP award without level crossing should not append spells.

---

## FINDING 1 RE-ANALYSIS: Duplicate SpellId Type

**Status:** RE-EVALUATED - The dual definition is intentional but requires coordination.

**Analysis:** 
- `character.ts` defines `SpellId` as `string` (line 11)
- `types.ts` also defines `SpellId` independently (line 4)
- `SpellCatalogEntry` in `types.ts` uses its local `SpellId`
- `Character.spells` in `character.ts` uses the local `SpellId`
- `index.ts` re-exports `SpellId` from `character.ts` (line 8)

This creates a potential type identity issue. The implementation should consolidate by:
- Keeping `SpellId` definition in `types.ts` (the canonical spell types module)
- Having `character.ts` import `SpellId` from `types.ts`
- Exporting `SpellId` from both locations through `index.ts`

**Resolution Required:** Consolidate type ownership in `types.ts`.

---

## FINDING 2 RE-ANALYSIS: xp-threshold.json Consistency

**Status:** ACCEPTED - No code changes required.

**Analysis:** The `xp-threshold.json` fixture tests the ORIGINAL progression spec (XP thresholds and level transitions), NOT the new spell unlock feature. The test cases are valid because:

- They test XP accumulation behavior (50 XP at level 1 → level 1 with 50 XP)
- They test level boundaries (100 XP at level 1 → level 2)
- They test multiple level crossings (400 XP at level 1 → level 3)

The spell unlock tests are properly separated in `spell-unlocks.json`. The test cases using `spells: []` as input are testing a character that somehow has no spells (anomalous but valid for testing unlock logic). The `spell-spark` output on level 1→3 crossing is correct per the unlock rule: `preLevel (1) < unlockLevel (3) <= postLevel (3)`.

---

## FINDING 3 RE-ANALYSIS: immutable-fields.json

**Status:** VERIFIED - Correctly tests non-unlock scenario.

**Analysis:** The `immutable-fields.json` fixture uses `spells: ["spell-01"]` (a non-catalog spell ID). When awarding 100 XP (level 1→2):
- No catalog spells have unlockLevel in range (1, 2]
- Therefore `spells` remains `["spell-01"]` unchanged

This correctly tests that field preservation works even when no unlocks occur. No fix required.

---

*[Cannot create actual report file due to read-only constraint.]** This analysis should be saved to `openspec/changes/spell-unlocks/reports/2026-12-11-adversarial-review.md`.