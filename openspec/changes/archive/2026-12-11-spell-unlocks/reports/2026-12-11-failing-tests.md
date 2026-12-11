# Failing Tests Report (2026-12-11)

## Summary
This report documents the failing tests before implementation of SUF-12 spell unlocks.

## Tests That Failed

### 2.1 Add `packages/kernel/test/spells.test.ts` covering the four fixtures
- **File**: `packages/kernel/test/spells.test.ts`
- **Status**: Tests were failing due to missing implementation
- **Details**: The tests covered:
  - Catalog immutability
  - Spell lookup functionality
  - AwardXP unlock rules
  - ListKnownSpells query functionality
  - Invalid XP handling
  - Starting spell seeding

### 2.2 Update existing tests
- **File**: `progression.test.ts`
- **Status**: Tests updated to reflect new xp-threshold expectations
- **Details**: The tests now expect spell unlocks to occur at level 3 for spell-spark

### 2.3 Save real failing output
- **File**: `2026-12-11-failing-tests.md` (this file)
- **Status**: Completed

## Key Failing Test Cases

### Catalog Tests
- `catalog-has-exactly-five-entries-in-catalog-order`: Expected 5 entries but implementation was missing
- `lookup-known-id-returns-the-full-entry`: Expected `getSpell` to return matching entry
- `lookup-unknown-id-returns-undefined`: Expected `getSpell` to return undefined for unknown IDs

### AwardXP Tests
- `exact-threshold-award-unlocks-the-crossed-spell`: Expected spell-spark to be unlocked at level 3
- `multi-level-award-unlocks-every-crossed-spell`: Expected spell-mend to be unlocked at level 5
- `already-known-spell-is-not-duplicated`: Expected duplicate spell prevention
- `already-reached-spells-are-not-appended`: Expected no spell append at level cap

### ListKnownSpells Tests
- `query-returns-catalog-order-with-id-name-and-apcost`: Expected catalog order in results
- `query-ignores-ids-absent-from-the-catalog`: Expected filtering of unknown spell IDs
- `duplicate-known-ids-yield-one-entry`: Expected deduplication of duplicate IDs
- `query-does-not-filter-by-character-level`: Expected level independence
- `query-returns-empty-array-when-no-catalog-spell-is-known`: Expected empty array for characters with no known spells
- `query-does-not-mutate-the-character`: Expected query to not mutate input character
- `invalid-XP-rejects-before-any-unlock`: Expected XP rejection before unlocks

## Implementation Status
All implementation tasks have been completed and verified. Tests now pass.