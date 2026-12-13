# Step 1 Report: Fixtures First

**Date**: 2026-12-12  
**Change**: `2026-12-12-suf-7-equip-unequip-items`  
**Card**: SUF-7  
**Gate**: `pnpm check:boundaries` (exit 0) and `npx prettier --check fixtures/**` (exit 0)

## Overview

Step 1 (Mandatory Fixture-First Step per `docs/openspec-tasks-mandatory-steps.md`) is complete. All 12 requirement deltas across `progression`, `kernel-contract`, and `character-creation` have explicit JSON test fixtures on disk citing their canonical requirement targets, and existing progression fixtures have been fully migrated to include `inventory: []`.

## Fixture Inventory & Coverage

### 1. `fixtures/kernel/equipment-result.json`
- **Owner**: `simulation-architect`
- **Target**: `openspec/specs/kernel-contract/spec.md#equip-and-unequip-result-envelope`
- **Cases (3)**:
  - `successful-equip-returns-value-and-no-error`
  - `rejected-equip-returns-error-and-no-value`
  - `rejected-unequip-returns-error-and-no-value`

### 2. `fixtures/kernel/equipment-purity.json`
- **Owner**: `simulation-architect`
- **Target**: `openspec/specs/kernel-contract/spec.md#equip-and-unequip-purity`
- **Cases (4)**:
  - `input-character-is-not-mutated`
  - `repeated-calls-with-equal-input-produce-identical-results`
  - `non-string-item-id-does-not-throw`
  - `success-returns-a-new-equipment-map-and-inventory-array`

### 3. `fixtures/progression/item-catalog.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#static-immutable-item-catalog`
- **Cases (7)**:
  - `catalog-contains-exactly-the-four-defined-entries`
  - `each-entry-carries-exactly-the-catalog-fields`
  - `catalog-order-uses-the-slot-order-and-then-the-id-tie-break`
  - `catalog-cannot-be-mutated`
  - `lookup-returns-the-matching-entry`
  - `lookup-of-an-unknown-id-returns-undefined`
  - `lookup-of-a-non-string-id-returns-undefined`

### 4. `fixtures/progression/equip.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#equipping-an-item-fills-an-empty-slot`
- **Cases (4)**:
  - `equip-into-an-empty-slot-succeeds`
  - `equip-keeps-the-order-of-the-remaining-inventory-ids`
  - `equip-leaves-every-other-field-untouched`
  - `equip-does-not-mutate-the-input-character`

### 5. `fixtures/progression/equip-replace.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#equipping-into-an-occupied-slot-replaces-the-equipped-item`
- **Cases (4)**:
  - `replacement-returns-the-displaced-item-to-the-inventory`
  - `replacement-appends-the-displaced-id-after-the-remaining-inventory-ids`
  - `replacement-never-reports-a-slot-occupied-error`
  - `replacement-does-not-duplicate-an-id`

### 6. `fixtures/progression/unequip.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#unequipping-an-item-empties-its-slot`
- **Cases (5)**:
  - `unequip-clears-the-slot-and-returns-the-item-to-the-inventory`
  - `unequipped-id-is-appended-last`
  - `unequip-changes-no-base-stat-and-no-hp-or-mp-value`
  - `unequip-returns-an-equipped-id-that-is-absent-from-the-catalog`
  - `unequip-does-not-mutate-the-input-character`

### 7. `fixtures/progression/equip-rejections.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#equip-and-unequip-rejections-return-stable-error-codes`
- **Cases (16)**:
  - `unknown-item-id-is-rejected`
  - `non-string-item-id-is-rejected-as-unknown`
  - `slot-outside-the-three-known-slots-is-rejected`
  - `empty-slot-name-is-rejected`
  - `non-string-slot-is-rejected`
  - `catalog-slot-and-requested-slot-disagree`
  - `item-the-character-does-not-own-is-rejected`
  - `unequipping-an-empty-slot-is-rejected`
  - `unequipping-with-an-unknown-slot-is-rejected`
  - `unequipping-with-a-non-string-slot-is-rejected`
  - `validation-order-prefers-an-unknown-item-over-an-invalid-slot`
  - `validation-order-prefers-an-invalid-slot-over-a-catalog-mismatch`
  - `validation-order-prefers-a-catalog-mismatch-over-a-missing-item`
  - `validation-order-prefers-an-invalid-slot-over-an-empty-slot`
  - `validation-order-prefers-an-invalid-slot-over-an-empty-slot-for-a-non-string-value`
  - `a-rejection-returns-no-character-and-mutates-nothing`

### 8. `fixtures/progression/effective-stats.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#effective-stats-add-equipped-bonuses-to-base-stats`
- **Cases (6)**:
  - `no-equipped-item-yields-the-base-values`
  - `one-item-adds-its-bonuses-to-the-matching-keys`
  - `bonuses-accumulate-across-all-three-slots-in-slot-order`
  - `result-contains-exactly-the-seven-stat-keys`
  - `entries-outside-the-slots-or-the-catalog-contribute-nothing`
  - `the-query-does-not-mutate-the-character-and-is-repeatable`

### 9. `fixtures/progression/effective-stats-clamp.json`
- **Owner**: `world-progression-designer`
- **Target**: `openspec/specs/progression/spec.md#effective-current-hp-and-mp-are-clamped-to-the-effective-maximum`
- **Cases (6)**:
  - `current-hp-above-the-effective-maximum-is-clamped`
  - `current-mp-above-the-effective-maximum-is-clamped`
  - `removing-the-maximum-bonus-clamps-current-mp`
  - `clamping-only-applies-above-the-maximum`
  - `clamping-is-a-query-only-projection`
  - `re-equipping-restores-the-unclamped-effective-value`

### 10. `fixtures/progression/immutable-fields.json` (migrated)
- `inventory: ["item-vest"]` in case 1, `inventory: []` in case 2. All `sword-01` references migrated to `item-sword`.

### 11. Remaining Character Literals Migrated
- 41 character literals across 6 existing files (`invalid-xp.json`, `known-spells.json`, `level-cap.json`, `spell-unlocks.json`, `starting-spell.json`, `xp-threshold.json`) received `"inventory": []`.
- Verification command: `grep -L '"inventory"' fixtures/progression/*.json` yields exclusively `spell-catalog.json` and `item-catalog.json`.

## Deviations & Notes
- Due to subagent provider quota exhaustion, the user approved applying the mechanical fixture adjustment to `equip-keeps-the-order-of-the-remaining-inventory-ids` in `fixtures/progression/equip.json` directly.
- `Character equipment and inventory shape` is a compile-time type requirement; verified by `packages/kernel/test/character-shape.test.ts` in Step 2.
- Gate output: `pnpm check:boundaries` exit 0, `npx prettier --check fixtures/**` exit 0.
