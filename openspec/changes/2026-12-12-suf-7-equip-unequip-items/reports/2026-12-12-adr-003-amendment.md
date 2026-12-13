# Step 8.1 ADR-003 Amendment Report

**Change:** `2026-12-12-suf-7-equip-unequip-items` (Jira SUF-7)
**Date:** 2026-12-12
**Owner:** simulation-architect (edits); spec-driven-dev orchestrator (report + verification + commit)
**Target file:** `docs/adr/ADR-003-persistence-desktop-packaging.md`

## Edits made

### Edit 1 — `CharacterSaveV1` key list includes `inventory` (§D3 Payload)

Line 76: The Version 1 key list now ends with `...spells (known spell ids), equipment, inventory`, and the field-to-DTO mapping sentence was extended so `inventory` maps from `Character.readonly inventory: readonly ItemId[]`. `equipment` remains in the list.

### Edit 2 — Active catalog + slot reference check (Check 7)

Line 110: Replaced the deferred paragraph ("Version 1 has no reference check…") with an active **Check 7 (reference check)**:

> every item id in `inventory` exists in the item catalog (`getItem(itemId) !== undefined`), every equipped item id in `equipment` exists in the catalog, and every key in `equipment` is a valid slot (`'weapon'`, `'armor'` or `'accessory'`). Any failure rejects with `SAVE_UNKNOWN_REFERENCE`. Catalogs are static modules, so the check stays pure and sync. Any later change that removes or renames a catalog id bumps `saveVersion`, with a migration that maps or drops that id.

### Edit 3 — `SAVE_UNKNOWN_REFERENCE` in code list (§D5)

Line 133: Added `The catalog change adds `SAVE_UNKNOWN_REFERENCE`.` to the `SaveParseErrorCode` list.

## What was NOT touched

- No kernel source or test files were changed — docs-only.
- `pnpm format` was not run (denied).
- No `packages/view/**` change.

## Verification

Still pending: `pnpm typecheck` and `pnpm spec:validate` (to be run by the orchestrator). The edit is docs-only so neither is expected to break.

## Why

SUF-7 added `inventory` to `Character` and the equip/unequip subsystem. The save envelope must carry `inventory` and validate item ids and slot keys against the catalog so a stored save can never reference a missing item or an invalid slot. SUF-36 (save contract S1) remains blocked until this lands; its delta implements `CharacterSaveV1` + check 7 in code.

**Report file:** `openspec/changes/2026-12-12-suf-7-equip-unequip-items/reports/2026-12-12-adr-003-amendment.md`

**Status:** Edits applied; verification pending.
