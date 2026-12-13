# Step 5 Boundary Probes Report

**Change:** `2026-12-12-suf-7-equip-unequip-items`  
**Date:** 2026-12-12  
**Author:** spec-driven-dev orchestrator

## Command
`node scripts/check-boundaries.mjs` (standalone, per mandatory step 5.1)

**Exit code:** 0

## Result

`pnpm check:boundaries` passes on its own:
- DOM probe OK: `document` is not found (kernel isolation holds).
- Lint probe OK: `Math.random()` triggers `no-restricted-syntax` (kernel boundary holds).
- Every fixture `spec` reference resolves:
  - `fixtures/kernel/character-creation.json` → `character-creation/spec.md#character-creation-succeeds-for-a-valid-name` (change delta)
  - `fixtures/kernel/equipment-purity.json` → `kernel-contract/spec.md#equip-and-unequip-purity` (change delta)
  - `fixtures/kernel/equipment-result.json` → `kernel-contract/spec.md#equip-and-unequip-result-envelope` (change delta)
  - `fixtures/progression/equip.json` → `progression/spec.md#equipping-an-item-fills-an-empty-slot` (change delta)
  - `fixtures/progression/equip-replace.json` → `progression/spec.md#equipping-into-an-occupied-slot-replaces-the-equipped-item` (change delta)
  - `fixtures/progression/equip-rejections.json` → `progression/spec.md#equip-and-unequip-rejections-return-stable-error-codes` (change delta)
  - `fixtures/progression/unequip.json` → `progression/spec.md#unequipping-an-item-empties-its-slot` (change delta)
  - `fixtures/progression/effective-stats.json` → `progression/spec.md#effective-stats-add-equipped-bonuses-to-base-stats` (change delta)
  - `fixtures/progression/effective-stats-clamp.json` → `progression/spec.md#effective-current-hp-and-mp-are-clamped-to-the-effective-maximum` (change delta)
  - `fixtures/progression/item-catalog.json` → `progression/spec.md#static-immutable-item-catalog` (change delta)
  - All remaining `fixtures/*` resolve to their canonical spec paths (main specs).

All nine new SUF-7 fixtures resolve to their change-delta targets per ADR-000 §2.6, and kernel isolation is proven intact.
