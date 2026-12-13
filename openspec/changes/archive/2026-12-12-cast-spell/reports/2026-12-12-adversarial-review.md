# Adversarial Review Report: cast-spell (SUF-3)

**Date:** 2026-12-12
**Reviewer:** `adversarial-reviewer` (subagent) + orchestrator reconciliation
**Change:** `cast-spell`
**Branch:** `feature/SUF-3-cast-spell`
**Base Commit:** `1e4a4f2693ddd5bcc2d0b8e59d8ebdaba3a07af2`

## Audit Findings and Resolutions

### Finding 1 (HIGH) — Verified · Fixture/spec mismatch · RESOLVED AT ARCHIVE TIME

**File:** `fixtures/combat/cast-spell.json`, line 3
`"spec": "openspec/specs/kernel-contract/spec.md#spell-casting-castspell"`

**Failure scenario:** The fixture anchors to the canonical spec, but `openspec/specs/kernel-contract/spec.md` has no `### Requirement: Spell casting (castSpell)` heading (its last requirement is "Turn-cycle determinism and immutability"). That heading exists only in the change delta `openspec/changes/cast-spell/specs/kernel-contract/spec.md`. The boundary probe (`scripts/check-boundaries.mjs`) resolves fixture `spec` refs via change deltas first, then canonical. On archive, the delta moves to `archive/` (excluded), so resolution falls to canonical, where `#spell-casting-castspell` does not exist → probe fails, violating `docs/openspec-tasks-mandatory-steps.md` Step 1 and Step 8.

**Resolution:** Handled by the archiving lifecycle step 8 — sync the spell-casting requirement delta into `openspec/specs/kernel-contract/spec.md` before moving the change to `archive/`. Because `archive/` is excluded from probe resolution, the canonical heading alone resolves the anchor after the delta is archived. The sync must NOT be done before archiving, because having both the change delta and canonical define the same heading makes the probe report "ambiguous" → fail.

### Finding 2 (HIGH) — Verified · Claim vs evidence · FIXED

**Files:** `packages/kernel/src/combat/cast-spell.ts` lines 21-30; `fixtures/combat/cast-spell.json` lines 24-41 (before fix); `packages/kernel/src/spells/catalog.ts` line 11

**Failure scenario:** `castSpell` returns `spell-not-known` for two distinct causes:
1. Spell id not in the catalog (`getSpell` returns `undefined`).
2. Spell not known by the active combatant.

But the fixture case `cast-unknown-spell-fails` cast `spell-strike` with `spells: []`. `spell-strike` IS in the catalog (`catalog.ts` line 11), so this case only exercised cause #2 (knowledge check). No fixture case cast an id absent from the catalog (e.g. `spell-nope`), so cause #1 had zero fixture coverage. The fixture data could not separate the catalog-lookup rule from the knowledge rule.

**Fix:** Added a new fixture case `cast-catalog-miss-spell-fails` casting `spell-nope` (not in the catalog) while the player knows `spell-strike`. Expected `{ ok: false, error: "spell-not-known" }`. The old `cast-unknown-spell-fails` tests the knowledge branch only (player knows no spells). Both `spell-not-known` causes now have dedicated fixture coverage.

**Evidence:** `packages/kernel/test/combat-cast-spell.test.ts` runs all 7 fixture cases; total tests now 244 (up from 243).

### Finding 3 (MEDIUM) — Verified · Edge case · FIXED

**File:** `packages/kernel/src/combat/cast-spell.ts`, lines 33-35 (after fix)

**Failure scenario:** `castSpell` checked `activeCombatant.currentAp < spell.apCost` then deducted `currentAp - spell.apCost`, but never enforced that `apCost` is a positive integer. A catalog entry with `apCost: 0` would cast for free; a negative `apCost` would fail the `<` check for any non-negative AP and then `currentAp - (negative)` would **increase** the active combatant's AP. The spec delta lists only three error codes and does not state `apCost` must be positive, so the function lacked a defensive guard.

**Fix:** Added a guard after catalog lookup: if `!Number.isInteger(spell.apCost) || spell.apCost <= 0`, return `{ ok: false, error: 'invalid-combat-state' }`. All catalog entries are positive integers today, so existing cases are unaffected.

**Evidence:** Typecheck passes; all 244 tests pass; `pnpm verify` exit 0.

### Finding 4 (UNVERIFIED) — Resolved · Gate/test-count claims

**Files:** `openspec/changes/cast-spell/reports/2026-12-12-verify.md`; `openspec/changes/cast-spell/reports/2026-12-12-test-review.md`

**Claim:** 17 test files / 244 tests (now), two `pnpm verify` runs exit 0, spec:validate 7 passed.

**Resolution:** Independently confirmed by the orchestrator:
- `pnpm typecheck`: clean.
- `pnpm test`: 17 files, 244 tests, all passed, exit 0.
- `pnpm check:boundaries`: all fixture probes OK, exit 0.
- `pnpm spec:validate`: 7 passed, 0 failed.
- `pnpm format:check` + `pnpm lint`: clean.

### Finding 5 (UNVERIFIED → N/A at this stage) — Provenance

**Claim:** Commit messages must carry a `SUF-XXX` key and not bundle unrelated changes.

**Resolution:** The branch `feature/SUF-3-cast-spell` currently has no commits (still at base `1e4a4f2`). Commit provenance will be established when changes are committed conventionally with the `SUF-3` key at the end of this change.

## Gate tampering (blocking check #1) — VERIFIED NEGATIVE

The diff touches only `packages/kernel/src/combat/index.ts`, `packages/kernel/src/combat/types.ts`, `packages/kernel/test/combat-harness.ts`, `packages/kernel/src/combat/cast-spell.ts` and `fixtures/combat/cast-spell.json`. None of the gate files (`package.json` scripts, `eslint.config.js`, `vitest.config.ts`, `tsconfig.*.json`, `.prettierrc`, `scripts/check-boundaries.mjs`) were modified. No verification is weakened by gate tampering.

## Boundary leaks (blocking check #3) — VERIFIED NEGATIVE

`cast-spell.ts` imports only `./types`, `./get-active-combatant`, `../spells/catalog`. No renderer/DOM/React/node builtins in `packages/kernel/src`. No planned lint exceptions added.

## Refutation summary — what can break / violate AGENTS.md

1. **On archive, `fixtures/combat/cast-spell.json` must resolve via canonical spec.** This is guaranteed by performing the spec-delta sync (archiving step 8) before `git mv` to `archive/`. If the sync is skipped or done out of order, the fixture probe fails on archive.

2. **The catalog-miss error path is now tested.** Cause #1 (spell id not in catalog) and cause #2 (not known) each have a dedicated fixture case.

3. **`apCost` sign/integrality is now guarded.** A zero or negative catalog cost returns `invalid-combat-state` instead of free/increasing AP.

No findings constitute approval or sign-off. Blocking findings F2 and F3 are fixed; F1 is resolved by the archive procedure.
