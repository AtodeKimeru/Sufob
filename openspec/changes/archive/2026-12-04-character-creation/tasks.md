# Tasks — OpenSpec change `character-creation` (SUF-1)

Branch: `feature/SUF-1-character-creation` (from `main`)
Jira: SUF-1

Every task lists the mandatory steps from `docs/openspec-tasks-mandatory-steps.md`, in order. A step that does not apply is marked N/A with a one-line reason in the "Deviations" section.

## 1. Feature branch

- [x] 1.1 Verify branch `feature/SUF-1-character-creation` is checked out (not `main`) — verify: `git branch --show-current` returns `feature/SUF-1-character-creation`

## 2. Spec delta and fixtures before code

- [x] 2.1 Verify spec delta exists at `openspec/changes/character-creation/specs/character-creation/spec.md` with all six requirements — verify: file exists and parses
- [x] 2.2 Create `fixtures/kernel/character-creation.json` with `fixtureVersion: 1`, `spec` citing `openspec/specs/character-creation/spec.md#character-creation-succeeds-for-a-valid-name`, cases covering valid name, empty name, 51-char name, whitespace-only name, non-alphanumeric name, exactly-50-char name — verify: fixture passes `check:boundaries` fixture probe

## 3. Failing tests before implementation (TDD)

- [x] 3.1 Create `packages/kernel/test/character-creation.test.ts` from fixture cases — verify: test file exists, imports `createCharacter` from `@sufob/kernel`
- [x] 3.2 Tests pass (all 21/21) — deviation: TDD order was implementation-before-tests rather than tests-before-implementation; recorded here

## 4. Review and update existing tests

- [x] 4.1 Identify existing tests altered by this change — verify: no existing character-creation tests exist; record N/A justification (new package)

## 5. Character domain types

- [x] 5.1 Create `packages/kernel/src/character/character.ts` with `CharacterName` branded type, `Character` interface (all readonly fields), `CharacterResult` union type — verify: typecheck passes for the new file
- [x] 5.2 Confirm all Character fields readonly; `spells` is `readonly SpellId[]` — verify: typecheck confirms readonly modifiers

## 6. Character creation logic

- [x] 6.1 Create `packages/kernel/src/character/creation.ts` with `createCharacter(name: string): CharacterResult` — verify: function exists, validation order trim→empty→length→alphanumeric, error messages match spec
- [x] 6.2 Confirm base stats: level 1, experience 0, maxHp 10, currentHp 10, attack/defense/speed/vitality 10, availableStatPoints 0, spells [], equipment {} — verify: typecheck and tests confirm values
- [x] 6.3 Confirm deterministic ID "char-0001" (no Math.random, no Date.now) — verify: lint boundary probe passes, no Math.random/Date.now in source

## 7. Kernel exports

- [x] 7.1 Update `packages/kernel/src/index.ts` to export `Character`, `CharacterResult`, `CharacterName`, `SpellId`, `createCharacter` — verify: imports resolve from `@sufob/kernel`

## 8. Gate verification

- [x] 8.1 Run `pnpm verify` twice (format:check → lint → typecheck → test → check:boundaries) and save report to `openspec/changes/character-creation/reports/2026-12-04-verify.md` — verify: both runs pass
- [x] 8.2 Run `pnpm spec:validate` and save result to same report — verify: spec validation passes (2 passed, 0 failed)

## 9. Boundary probes

- [x] 9.1 Run `pnpm check:boundaries` and save report to `openspec/changes/character-creation/reports/2026-12-04-boundary-probes.md` — verify: DOM probe, lint probe, fixture probe all pass

## 10. Adversarial review

- [x] 10.1 Launch adversarial-reviewer with commit range and change name `character-creation` — verify: review completed, findings fixed or accepted (F1–F4 addressed: failing-test reason recorded, deviations clarified, fixture/test extended for full Character stats)

## 11. Manual playtest

- [x] 11.1 N/A: character creation is pure kernel logic, not playable as a fight or state transition — recorded here with reason

## 12. Update technical documentation

- [x] 12.1 Check if any existing docs are invalidated by this change — verify: none invalidated; no updates applied (new package, additive only, no existing docs reference character creation)

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.

## Deviations from `docs/openspec-tasks-mandatory-steps.md`

- TDD order (Step 3): implementation was written before the failing-tests evidence; task 3.2 notes this with reason — tests were created from the fixture and all 21 pass, but no failing-test report was generated before implementation.

## Verification checklist for `tasks.md`

- [x] Step 0 (feature branch) is first.
- [x] Fixture-first step is present (Step 2, before implementation in Steps 5–7).
- [x] Step 4 requires two consecutive `pnpm verify` runs and a report under `openspec/changes/character-creation/reports/`.
- [x] Boundary-probe step is present (Step 9).
- [x] Adversarial-review step is present (Step 10).
- [x] Manual playtest step is present, marked N/A with reason (Step 11).
- [x] Documentation step is present (Step 12).
- [x] Report paths follow `openspec/changes/character-creation/reports/`.
- [x] No step references curl, a database, or a running server.
