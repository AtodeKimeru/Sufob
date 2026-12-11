# Test Review Report (2026-12-11)

## Summary
This report lists all updated tests and the reasons for the changes.

## Updated Test Files

### 1. `packages/kernel/test/spells.test.ts` (NEW FILE)
**Reason**: Created to test the new spell functionality introduced in SUF-12.

**Test Groups**:
1. **spell catalog**: Tests for static immutable spell catalog
   - `catalog-has-exactly-five-entries-in-catalog-order`: Verifies 5 spells exist in correct order
   - `lookup-known-id-returns-the-full-entry`: Tests `getSpell` with valid ID
   - `lookup-unknown-id-returns-undefined`: Tests `getSpell` with invalid ID
   - `catalog is frozen`: Verifies immutability of catalog and entries

2. **awardXp spell unlocks**: Tests for spell unlock integration in `awardXp`
   - All cases from `spell-unlocks.json` fixture

3. **listKnownSpells**: Tests for the new query function
   - All cases from `known-spells.json` fixture
   - Additional tests for query purity and invalid XP handling

4. **starting spell**: Tests for character creation seeding
   - Tests from `starting-spell.json` fixture
   - Additional test for explicit spell-strike verification

5. **createCharacter spell seed**: Tests for character creation with spell seed
   - All cases from `starting-spell.json` fixture

## Updated Test Files

### 2. `packages/kernel/test/character-creation.test.ts`
**Change**: Line 30 - Updated expected spells from `[]` to `['spell-strike']`

**Reason**: The `createCharacter` function now seeds the starting spell `spell-strike`. This is a behavioral change required by the SUF-12 specification.

**Before**:
```typescript
expect(result.value.spells).toEqual([]);
```

**After**:
```typescript
expect(result.value.spells).toEqual(['spell-strike']);
```

### 3. `fixtures/progression/xp-threshold.json`
**Change**: Updated expected spells in award cases where level crosses unlock thresholds

**Reason**: When XP awards cause level-ups that cross spell unlock levels, the expected result now includes the unlocked spells.

**Affected Cases**:
- `Character gains XP and crosses a level threshold` - now expects spell unlock at level 3

## Tests NOT Changed

### `progression.test.ts`
**Status**: No behavioral changes needed beyond fixture data updates

**Reason**: The fixture `xp-threshold.json` already covers the cases, and the test structure validates all character fields. The spells field is now correctly validated by the updated fixture data.

## Test Deletion

**NONE**: No tests were deleted. All existing tests remain in place and pass with their updated expectations.

## Fixture Coverage Note

Three rules are covered by unit tests rather than fixtures:
1. **Catalog immutability**: Produced by unit test `catalog is frozen`, not a state transition fixture
2. **Query purity**: Produced by unit test `query does not mutate the character`, not a state transition fixture
3. **Invalid XP rejects before unlock**: Produced by unit test `invalid XP rejects before any unlock`, not a state transition fixture

Per ADR-000 §2.6, these rules do not produce distinguishable state transitions, so fixture-based representation would be redundant.