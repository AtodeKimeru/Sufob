# Tasks

Change: `2026-12-12-suf-7-equip-unequip-items` (Jira SUF-7, branch `feature/SUF-7-equip-unequip-items`).
Every report path below is under `openspec/changes/2026-12-12-suf-7-equip-unequip-items/reports/`.

## Step 0: Create the feature branch (MUST BE FIRST)

- [x] 0.1 Confirm the worktree is on `feature/SUF-7-equip-unequip-items`, created from `main` at `1e4a4f2` — verify: `git branch --show-current` prints `feature/SUF-7-equip-unequip-items` and `git merge-base --is-ancestor main HEAD` exits 0. Never work on `main`.
- [x] 0.2 Re-run the baseline gate before the first code change — verify: `pnpm verify` exits 0 with 16 test files / 237 tests and 21 fixture probes; append the run to `2026-12-12-setup-and-intake.md` (the recorded baseline is `/tmp/opencode/suf-7-baseline.log`).

## Step 1: Spec deltas and fixtures before code

- [x] 1.1 Confirm the three deltas are complete and coherent — verify: `pnpm spec:validate` reports `✓ change/2026-12-12-suf-7-equip-unequip-items` and `openspec show 2026-12-12-suf-7-equip-unequip-items --json --deltas-only` lists 10 ADDED (7 progression, 3 kernel-contract) and 2 MODIFIED (1 progression, 1 character-creation) requirements.
- [x] 1.2 `fixtures/progression/item-catalog.json` (world-progression-designer): the four frozen entries in catalog order, their bonus records, and lookup for a known id, an unknown id and the non-string `42` — verify: `spec` cites `openspec/specs/progression/spec.md#static-immutable-item-catalog`, every case id names its scenario, `pnpm check:boundaries` resolves the reference.
- [x] 1.3 `fixtures/progression/equip.json` (world-progression-designer): equip into an empty slot, order preservation across a 3-id inventory, and the "every other field untouched" case including `currentMp` unchanged — verify: cases reproduce the *Equipping an item fills an empty slot* scenarios exactly.
- [x] 1.4 `fixtures/progression/equip-replace.json` (world-progression-designer): replacement returns the displaced id last, appends after the remaining ids, and never duplicates an id — verify: matches *Equipping into an occupied slot replaces the equipped item*.
- [x] 1.5 `fixtures/progression/unequip.json` (world-progression-designer): slot key absent after unequip, id appended last, no base/HP/MP change, and an equipped id absent from the catalog returning to the inventory — verify: matches *Unequipping an item empties its slot*.
- [x] 1.6 `fixtures/progression/equip-rejections.json` (world-progression-designer): all five codes plus the three equip ordering cases and the two unequip ordering cases, each with the exact expected `error` — verify: matches *Equip and unequip rejections return stable error codes* case for case, and a rejected case records that no `value` is produced.
- [x] 1.7 `fixtures/progression/effective-stats.json` (world-progression-designer): no equipment, one item, all three slots, exactly seven keys, and the out-of-catalog/out-of-slot entry case — verify: the numeric expectations equal the spec scenarios (`{ attack: 12, defense: 13, speed: 12, maxHp: 15, maxMp: 5, currentHp: 8, currentMp: 2 }` for the three-slot case).
- [x] 1.8 `fixtures/progression/effective-stats-clamp.json` (world-progression-designer): clamp above max, no clamp below max, clamp after losing a bonus, re-equip exposing the unclamped value, and the stored value never changing — verify: matches *Effective current HP and MP are clamped to the effective maximum*.
- [x] 1.9 `fixtures/kernel/equipment-result.json` (simulation-architect): success carries `value` and no `error`; each rejection carries `error` and no `value` — verify: `spec` cites `openspec/specs/kernel-contract/spec.md#equip-and-unequip-result-envelope`.
- [x] 1.10 `fixtures/kernel/equipment-purity.json` (simulation-architect): input projection unchanged, repeated calls deep-equal, non-string id returns without throwing, returned map and array are new references — verify: `spec` cites `openspec/specs/kernel-contract/spec.md#equip-and-unequip-purity`.
- [x] 1.11 Migrate every `Character` literal in `fixtures/progression/**` (world-progression-designer): add `inventory` to the 7 files that carry a character and rename `sword-01` to `item-sword` in the 4 places in `immutable-fields.json` — verify: `grep -L '"inventory"' fixtures/progression/*.json` returns only `spell-catalog.json` and `item-catalog.json`, neither of which contains a character literal, and `sword-01` no longer appears, and `pnpm check:boundaries` exits 0.

## Step 2: Failing tests before implementation

- [x] 2.1 `packages/kernel/test/equipment.test.ts` (kernel-developer) derived from fixtures 1.2–1.6: catalog order and freezing, lookup, equip, replacement, unequip, all rejection codes and the validation order — verify: the suite fails because `packages/kernel/src/items/**` and `equipment/**` do not exist yet, not because an expectation is wrong.
- [x] 2.2 `packages/kernel/test/effective-stats.test.ts` (kernel-developer) derived from fixtures 1.7–1.8 — verify: fails for the missing module only.
- [x] 2.3 `packages/kernel/test/equipment-contract.test.ts` (kernel-developer) derived from fixtures 1.9–1.10 — verify: fails for the missing module only.
- [x] 2.4 `packages/kernel/test/character-shape.test.ts` (kernel-developer): a compile-test module using `@ts-expect-error` for the `"helmet"` slot key, the numeric equipment value and a push into `inventory` — verify: `pnpm typecheck` reports no unused `@ts-expect-error`, proving each rejection is real and each error is currently raised for the intended reason.
- [x] 2.5 Record the red run in `2026-12-12-failing-tests.md` — verify: the report holds the command, exit code, and one line per failing file naming the missing module or missing field; "it would have failed" is not accepted.

## Step 3: Implementation and existing-test review

### 3A Character shape and fixture-compatible migration (design slice 1)

- [x] 3.1 `packages/kernel/src/character/character.ts`: add `ItemId` and `EquipmentSlot`, narrow `equipment` to the readonly partial slot map, add required `readonly inventory` — verify: `pnpm typecheck` fails only on the literals that must be migrated, which is the compiler enumerating the ripple.
- [x] 3.2 `packages/kernel/src/character/creation.ts` returns `equipment: {}` and `inventory: []`; `packages/kernel/src/progression/progression.ts` copies both through `awardXp` — verify: `packages/kernel/test/character-creation.test.ts` asserts both empties and `progression.test.ts` asserts both survive a level-up.
- [x] 3.3 Migrate the remaining test literals: `packages/kernel/test/spells.test.ts`, `packages/kernel/test/movement.test.ts`, `packages/kernel/test/combat-harness.ts` — verify: `pnpm test` green with no `.skip` and no `.todo` added.
- [x] 3.4 `character-shape.test.ts` passes and every `@ts-expect-error` is consumed — verify: `pnpm typecheck` exits 0.
- [x] 3.5 Test review in `2026-12-12-test-review.md`: list every existing test file updated and why, and record any deleted test with a one-line justification — verify: the report accounts for all 5 edited test files; expected deletions are zero.

### 3B Item catalog

- [x] 3.6 `packages/kernel/src/items/types.ts` and `packages/kernel/src/items/catalog.ts`: the frozen four-entry catalog in the specified order plus `getItem` — verify: catalog cases in `equipment.test.ts` pass, including `getItem(42)` returning `undefined` without throwing and both `Object.isFrozen` checks.
- [x] 3.7 `packages/kernel/src/index.ts` exports `itemCatalog`, `getItem`, `ItemId`, `ItemCatalogEntry` — verify: a root import of each name typechecks and `pnpm check:boundaries` still passes.

### 3C Equip, replacement and unequip

- [x] 3.8 `packages/kernel/src/equipment/types.ts`: `EquipmentResult`, `EquipmentError` with exactly the five codes — verify: typecheck rejects a sixth literal in a scratch assertion inside the test module, and the union is exported.
- [x] 3.9 `packages/kernel/src/equipment/equip.ts`: validation in the fixed order `unknown-item` → `invalid-slot` → `catalog-slot-mismatch` → `item-not-in-inventory`, then fill or replace with the displaced id appended last — verify: the equip, replace and ordering cases in `equipment.test.ts` pass.
- [x] 3.10 `packages/kernel/src/equipment/unequip.ts`: `invalid-slot` → `slot-empty`, then the absent key and appended id without catalog lookup — verify: the unequip and unequip-ordering cases pass, including the absent-from-catalog id.
- [x] 3.11 Envelope and purity held by `equipment-contract.test.ts` — verify: the suite passes and asserts the returned `equipment` map and `inventory` array are different references from the input's.
- [x] 3.12 Export `equipItem`, `unequipItem`, `EquipmentResult`, `EquipmentError` from `packages/kernel/src/index.ts` — verify: `pnpm typecheck` and `pnpm check:boundaries` pass.

### 3D Effective stats

- [x] 3.13 `packages/kernel/src/equipment/effective-stats.ts`: the seven-key projection summed in slot order and integer-only, then the `min` clamp applied last — verify: `effective-stats.test.ts` passes every fixture case, including the out-of-slot and out-of-catalog entries contributing nothing and the stored character being unchanged after the query.
- [x] 3.14 Export `getEffectiveStats` and its result type from `packages/kernel/src/index.ts` — verify: `pnpm typecheck` passes and the export name matches the one the progression delta uses.

## Step 4: Verification gate

- [x] 4.1 Run `pnpm verify` twice consecutively — verify: both runs exit 0 with `format:check`, `lint`, `typecheck`, `test` and `check:boundaries` green; the second run's file and test counts are recorded in `2026-12-12-verify.md`, and a second-run failure is treated as a non-idempotent gate, not as a flake.
- [x] 4.2 Run `pnpm spec:validate` and record it in the same report — verify: `7 passed, 0 failed`, plus any deviation such as the inherited >500-character warning on the MODIFIED *Unchanged character fields*.

## Step 5: Boundary probes

- [x] 5.1 Run `pnpm check:boundaries` on its own and record `2026-12-12-boundary-probes.md` — verify: exit 0 with every fixture `spec` reference resolving, including the four new `fixtures/progression/` files and the two `fixtures/kernel/` files, and with kernel isolation still proven.

## Step 6: Adversarial review

- [x] 6.1 Launch `adversarial-reviewer` with the change name and the commit range `1e4a4f2..HEAD` — verify: findings are fixed in artifacts and code, or accepted by the user and recorded, in `2026-12-12-adversarial-review.md`. The agent under review never reviews itself. Findings: F-1 resolved (commit 188250a); state-drift, boundary, AGENTS.md all verified clean; F-4 `spec:validate` confirmed `7 passed, 0 failed` via `2026-12-12-verify.md`. No blocking findings remain.

## Step 7: Manual playtest

- [x] 7.1 Run a headless scripted transition and record command plus output in `2026-12-12-manual-playtest.md`: create a character, equip `item-vest`, query effective stats, equip `item-staff` over `item-sword`, unequip the armor slot, and print `equipment`, `inventory` and the effective stats after each step — verify: the printed sequence matches the spec scenarios step for step, including the displaced id appended last. Playwright is N/A because `packages/view/**` does not change. Recorded in `2026-12-12-manual-playtest.md`: displaced id `item-sword` appended last after `item-staff` replaces it; unequip deletes slot key and appends `item-vest` last; effective stats summed correctly; no input mutation; Playwright N/A.

## Step 8: Documentation

- [x] 8.1 Have simulation-architect amend `docs/adr/ADR-003-persistence-desktop-packaging.md` §D3 so `CharacterSaveV1` carries `inventory` and validates item ids and slots against the catalog — verify: the ADR's key list and validation checks show both changes, and the SUF-36 note in `2026-12-12-verify.md` says SUF-36 stays blocked until this lands. Done: `inventory` added to the v1 key list (line 76), Check 7 active (line 110), `SAVE_UNKNOWN_REFERENCE` added (line 133). `pnpm typecheck` exit 0; `pnpm spec:validate` 7 passed, 0 failed. Reported in `2026-12-12-adr-003-amendment.md`.
- [x] 8.2 Confirm nothing else is invalidated — verify: no README setup step and no AGENTS.md rule changed, recorded as a one-line N/A with its reason in the Step 4 report. Done: `git status` shows only `docs/adr/ADR-003-persistence-desktop-packaging.md` and `tasks.md` modified plus two new report files; no README, no AGENTS.md change. N/A — SUF-7 adds no setup step and changes no AGENTS.md rule.

## Deviations

- `design.md` Slice 2 places the kernel-contract fixtures after the operations, "because a fixture cannot call a function that does not exist". They land in Step 1 with every other fixture: an ADR-000 §2.6 fixture is declarative golden data, and the mandatory steps require fixtures before code. The design's ordering constraint is relaxed, not its content.
- Step 5 repeats `pnpm check:boundaries`, which `pnpm verify` already runs, because the mandatory steps require a separate `boundary-probes` report.
- Fixtures are split between two owners because `kernel-developer` cannot write `fixtures/**`: `world-progression-designer` owns `fixtures/progression/**`, `simulation-architect` owns `fixtures/kernel/**`. Tests and source stay with `kernel-developer`.
- Step 7 is headless, not an at-keyboard playtest, because this change touches no view package; Playwright is marked N/A for that reason.

## Workflow follow-up

- Archive with the OpenSpec archive skill after review, syncing `progression`, `character-creation` and `kernel-contract` deltas into `openspec/specs/**`, then `pnpm spec:validate`, then `git mv` with the date prefix.
- Move SUF-7 to Revisar when the PR opens and to Listo after merge, and comment the commit list on the card.
- SUF-36 remains blocked by this change; its delta must add `inventory` to `CharacterSaveV1` and validate item and slot references once task 8.1 lands.
