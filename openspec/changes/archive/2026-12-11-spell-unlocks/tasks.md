# Tasks

## 1. Branch and planning artifacts (Steps 0–1)

- [x] 1.1 Create the feature branch `feature/SUF-12-spell-unlocks` from `origin/main`. Verify: `git branch --show-current` prints `feature/SUF-12-spell-unlocks` and `git rev-list --left-right --count origin/main...HEAD` prints `0 0` at branch time.
- [x] 1.2 Confirm the capability deltas and fixtures exist: `openspec/changes/spell-unlocks/specs/progression/spec.md` (ADDED catalog/unlock/query/seed requirements plus the MODIFIED `Unchanged character fields` requirement), `specs/character-creation/spec.md`, and the four new `fixtures/progression/spell-*.json` / `known-spells.json` files. Verify: `pnpm spec:validate` passes and `pnpm check:boundaries` resolves every new fixture `spec` path.
- [x] 1.3 Confirm the standing data changed by the rule is updated: `fixtures/progression/xp-threshold.json` expects `spell-spark` on the two awards that cross level 3. Verify: the fixture parses and its cases match the unlock requirement.

## 2. Failing tests before implementation (Step 2)

- [ ] 2.1 Add `packages/kernel/test/spells.test.ts` covering the four fixtures (`spell-catalog.json`, `spell-unlocks.json`, `known-spells.json`, `starting-spell.json`) and the non-fixture rules (catalog frozen, query purity, invalid XP rejects before any unlock). Verify: every new test fails because the catalog/query/exports do not exist yet, not because of a typo or a bad import.
- [ ] 2.2 Update the existing tests the rule changes: `progression.test.ts` picks up the amended `xp-threshold` expectations automatically; `character-creation.test.ts` still asserts `spells` `[]` and must fail against the new seed before the implementation changes. Verify: the failure output names the `spells` assertion.
- [ ] 2.3 Save the real failing output (command, test ids, assertion messages) to `openspec/changes/spell-unlocks/reports/2026-12-11-failing-tests.md`. Verify: the report exists and is not a prediction.

## 3. Spell catalog and lookup

- [ ] 3.1 Implement `packages/kernel/src/spells/catalog.ts`: frozen five-entry catalog in catalog order, `getSpell` returning the entry or `undefined`, and the `SpellCatalogEntry` type. Verify: catalog and lookup fixture cases pass, the immutability test passes, and `getSpell("spell-unknown")` returns `undefined` without throwing.
- [ ] 3.2 Export `spellCatalog`, `getSpell`, and `SpellCatalogEntry` from `packages/kernel/src/index.ts`. Verify: `pnpm typecheck` passes and the new test file imports them from the package entry point, not a deep path.

## 4. Level-up unlock integration

- [ ] 4.1 Extend `awardXp` to append crossed catalog ids (`preLevel < unlockLevel <= postLevel`) in catalog order, skipping ids already present and keeping existing positions, only after XP validation and only when the level rose. Verify: all `spell-unlocks.json` cases pass; the existing `xp-threshold`, `level-cap`, `invalid-xp`, and `immutable-fields` cases stay green with their updated/new expectations.
- [ ] 4.2 Confirm the no-backfill behavior explicitly: a level-up crossing no `unlockLevel` leaves `spells` byte-identical, including a level-3 character with `spells` `[]`. Verify: the `already-reached-spells-are-not-appended` and `award-at-level-cap-appends-no-spell` cases pass and the input character is not mutated.

## 5. Starting spell at creation

- [ ] 5.1 Seed `createCharacter` with exactly `["spell-strike"]` and no other spell. Verify: `starting-spell.json` cases pass and the updated `character-creation.test.ts` spells assertion passes.
- [ ] 5.2 Confirm creation-time seed and `awardXp` stays non-overlapping: creating then awarding XP does not duplicate `spell-strike`. Verify: a test creates a character, awards 200 XP, and asserts `spells` is `["spell-strike", "spell-spark"]`.

## 6. Known-spells query

- [ ] 6.1 Implement `listKnownSpells(character)` in `packages/kernel/src/spells/` and the `KnownSpell` type; iterate the catalog in catalog order, emit exactly `id`, `name`, `apCost`, dedupe stored ids, ignore unknown ids, never consult `level`, never mutate, never throw. Verify: all `known-spells.json` cases pass, including empty input, duplicates, unknown ids, and level independence.
- [ ] 6.2 Export `listKnownSpells` and `KnownSpell` from `packages/kernel/src/index.ts`. Verify: `pnpm typecheck` passes and the query test imports from the package entry point.

## 7. Existing tests and fixtures review (Step 3)

- [ ] 7.1 Update `packages/kernel/test/character-creation.test.ts` to assert the seeded `spells` value instead of `[]`; no other test should need a behavioral change beyond the data already updated in `xp-threshold.json`. Verify: `pnpm test` passes in the affected files.
- [ ] 7.2 Write `openspec/changes/spell-unlocks/reports/2026-12-11-test-review.md` listing each updated test and why; state explicitly that no test was deleted. Verify: the report exists and names every changed test file.

## 8. Gate and boundary probes (Steps 4–5)

- [ ] 8.1 Run `pnpm verify` twice consecutively from a clean tree state and save both runs to `openspec/changes/spell-unlocks/reports/2026-12-11-verify.md` with pass/fail counts and any deviation. Verify: both runs pass; the second run is the idempotence proof.
- [ ] 8.2 Run `pnpm spec:validate` and `pnpm check:boundaries` and save the summary to `openspec/changes/spell-unlocks/reports/2026-12-11-boundary-probes.md`. Verify: the change validates, the DOM and lint probes pass, and every fixture `spec` reference resolves.

## 9. Adversarial review (Step 6)

- [ ] 9.1 Launch `adversarial-reviewer` with the commit range and the change name; fix or record every finding in `openspec/changes/spell-unlocks/reports/2026-12-11-adversarial-review.md`. Verify: the report lists each finding, its resolution or explicit user acceptance, and a clean re-run.

## 10. Headless playtest (Step 7)

- [ ] 10.1 Run a scripted headless state transition: create a character, award XP to level 9 in one or more awards, then call `listKnownSpells`; save the command and output to `openspec/changes/spell-unlocks/reports/2026-12-11-manual-playtest.md`. Verify: the output shows five known spells in catalog order and the expected AP costs.

## 11. Documentation (Step 8)

- [ ] 11.1 Review ADRs, `README.md`, and `AGENTS.md` for invalidation. Expected: no ADR (this is not an architectural change), no setup step, no agent rule. Record the N/A with its reason in `openspec/changes/spell-unlocks/reports/2026-12-11-docs.md`. Verify: the report exists and names the files reviewed.

## Deviations

- **Fixture coverage for three rules.** Catalog immutability, query purity, and "invalid XP rejects before any unlock" are covered by unit tests rather than fixtures. ADR-000 §2.6 requires `input → expected` data that separates a rule from its neighbours; these rules produce no distinguishable state transition, so a fixture would be a weak duplicate. Recorded here per the mandatory-steps rule.
- **Character-creation fixture.** `fixtures/kernel/character-creation.json` does not assert `spells`, so the modified `character-creation` scenario is proven by `fixtures/progression/starting-spell.json` plus the updated `character-creation.test.ts`. No `fixtures/kernel/**` edit is needed; that path belongs to simulation-architect.
- **Manual playtest scope.** The change has no UI or combat loop; the scripted headless transition in 10.1 is the applicable form of Step 7.
- **Boundary probes.** The script exists, so Step 5 is executed, not marked N/A.
- **Adversarial review deviations:**
  - **Finding 1 (Duplicate SpellId):** The `SpellId` type is defined in `character.ts` and re-exported there as the canonical definition. `types.ts` re-exports it from `character.ts` to maintain unified typing. This ensures `SpellCatalogEntry.id` uses the same `SpellId` type as `Character.spells`. Recorded in report: `reports/2026-12-11-adversarial-review.md`.
  - **Finding 2 (xp-threshold.json):** The `xp-threshold.json` fixture tests the ORIGINAL progression spec (level transitions without spell unlocks). It correctly tests XP accumulation and level-up behavior. The spell unlock tests are in `spell-unlocks.json`. The test cases use `spells: []` as input for level 1→3 crossing, which adds `spell-spark` without requiring `spell-strike` (unlock rule: `preLevel < unlockLevel <= postLevel`). This is valid for testing the unlock logic independently of character creation seeding.
  - **Finding 3 (immutable-fields.json):** The fixture uses `spells: ["spell-01"]` (non-catalog spell ID), so no spells are unlocked during level-up. The `spells` array remains unchanged, which is consistent with the test expectation. No modification needed.
  - **Finding 4 (missing no-backfill test):** Addressed in task 4.2 - the `already-reached-spells-are-not-appended` case in `spell-unlocks.json` covers this scenario by having a level 3 character with empty spells award 300 XP (crossing to level 4) with expected output spells remaining empty.

## Workflow follow-up

- Move SUF-12 to review, comment the commit list and PR link, and create the follow-up SUF task for the HUD spell list (blocked on the view playback/HUD-snapshot slice).
- Run `openspec-archive-change`, sync the `progression` and `character-creation` deltas into `openspec/specs/**`, and run `pnpm spec:validate`.
- Commit with the conventional message referencing SUF-12; push and open the PR.
