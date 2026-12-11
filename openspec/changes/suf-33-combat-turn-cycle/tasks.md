# Tasks

Change: `suf-33-combat-turn-cycle` (SUF-33). Planning artifacts: `proposal.md`, `design.md`, `specs/kernel-contract/spec.md`.

## 1. Step 0 — Feature branch

- [x] 1.1 Create branch `feature/SUF-33-combat-turn-cycle` from `origin/main` and verify `git status --short --branch` shows that branch, never `main`.

## 2. Step 1 — Spec delta and fixtures before code

- [x] 2.1 Confirm the delta `openspec/changes/suf-33-combat-turn-cycle/specs/kernel-contract/spec.md` exists with the six ADDED requirements described in `design.md`; verify with `openspec validate suf-33-combat-turn-cycle --strict`.
- [ ] 2.2 Add `fixtures/combat/start-combat.json` with the 19 cases from `design.md` (`#combat-initialization-startcombat`), including the five order-discriminating rejection cases and `start-preserves-character-current-mp`; verify each case carries `fixtureVersion: 1`, the `spec` citation and a distinguishing `expected` projection.
- [ ] 2.3 Add `fixtures/combat/turn-order.json` with the 5 cases (`#deterministic-turn-order`), including the code-unit vs locale case (`Zulu`/`alpha`) and the numeric-suffix case (`enemy-10`/`enemy-2`).
- [ ] 2.4 Add `fixtures/combat/end-turn.json` with the 12 cases (`#turn-advance-endturn`), including `advance-skips-negative-hp-enemy`, `advance-wrap-after-skipped-tail-increments-round-once`, `advance-no-living-combatant` and `advance-preserves-input-state`.
- [ ] 2.5 Add `fixtures/combat/get-active-combatant.json` with the 5 cases (`#active-combatant-getactivecombatant`).
- [ ] 2.6 Add `fixtures/combat/turn-cycle-determinism.json` and `fixtures/combat/combatant-shape.json` with the 6 cases (`#turn-cycle-determinism-and-immutability`, `#combat-state-and-combatant-shape`).
- [ ] 2.7 Add the fixture harness (map/placement builders, `prelude` `endTurn` and `override` ops, state projection) under `packages/kernel/test/` following `packages/kernel/test/grid-fixtures.ts` conventions; verify every `spec` citation in the six fixture files resolves with `pnpm check:boundaries`.

## 3. Step 2 — Failing tests before implementation

- [ ] 3.1 Add `packages/kernel/test/combat-*.test.ts` modules mirroring the six fixture files, one `it` per case, plus the non-fixture opaque-board case (`placeCombatant` on a cloned `state.board` returns `unknown-board`); verify the suite fails with missing-module/missing-export errors, not assertion typos.
- [ ] 3.2 Record the failing `pnpm test -- combat` output in `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-failing-tests.md` with the command, the failure count and the failure reason per file.

## 4. Types, turn order and `startCombat`

- [ ] 4.1 Add `packages/kernel/src/combat/types.ts` with `Combatant`, `CombatState`, `CombatantPlacement`, `StartCombatInput`, the result/error types and `BASE_AP = 6` / `BASE_MP = 3` as literal integer constants per `design.md` D1/D3; verify `pnpm typecheck` passes and the constants are typed literals.
- [ ] 4.2 Add the internal turn-order builder in `packages/kernel/src/combat/turn-order.ts` using the explicit UTF-16 code-unit comparator from `design.md` D4; verify `fixtures/combat/turn-order.json` cases `order-player-then-enemies-ascending`, `order-uses-code-unit-not-locale` and `order-numeric-suffix-is-lexicographic` pass and no `localeCompare` appears in the file.
- [ ] 4.3 Implement `startCombat` in `packages/kernel/src/combat/start-combat.ts` with the fixed validation order from `design.md` D3, player-first board placement and enemy placement ascending by id; verify the `start-player-first-round-one` and `start-preserves-character-current-mp` cases pass.
- [ ] 4.4 Add the module barrel `packages/kernel/src/combat/index.ts` and re-export the three functions, `BASE_AP`, `BASE_MP` and the public types from `packages/kernel/src/index.ts`; verify the exports resolve from `@sufob/kernel` in the test imports.
- [ ] 4.5 Make all `fixtures/combat/start-combat.json` rejection and ordering cases pass (exact error codes, first-failure-wins); verify with `pnpm test -- combat-start`.

## 5. `endTurn` and `getActiveCombatant`

- [ ] 5.1 Implement `endTurn` in `packages/kernel/src/combat/end-turn.ts` with the `n - 1` step bounded scan, wraparound, refresh-only-the-new-active rule, single round increment on wrap, and the `invalid-combat-state` / `no-living-combatant` errors from `design.md` D7; verify all 12 `fixtures/combat/end-turn.json` cases pass.
- [ ] 5.2 Implement `getActiveCombatant` in `packages/kernel/src/combat/get-active-combatant.ts` returning the tagged union from `design.md` D8 with no defeat evaluation; verify all 5 `fixtures/combat/get-active-combatant.json` cases pass.
- [ ] 5.3 Make the determinism, shape and opaque-board cases pass (`fixtures/combat/turn-cycle-determinism.json`, `fixtures/combat/combatant-shape.json`, the cloned-board unit test); verify repeated calls produce deep-equal projections and `Number.isInteger` holds for every AP/MP/round/index value.

## 6. Step 3 — Review and update existing tests

- [ ] 6.1 Run the full `pnpm test` and confirm no existing kernel test changes behavior because of this change; record the review and any deletion justification in `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-test-review.md`.

## 7. Step 4 and 5 — Gate twice, boundary probes

- [ ] 7.1 Run `pnpm verify` twice in a row with both runs passing, then run `pnpm spec:validate`; save commands, pass/fail counts and any deviation to `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-verify.md`.
- [ ] 7.2 Run `pnpm check:boundaries` separately and record the result in `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-boundary-probes.md`, noting that the script is already part of the `pnpm verify` chain.

## 8. Step 6 — Adversarial review

- [ ] 8.1 Launch `adversarial-reviewer` with the change name and commit range; verify every finding is fixed in artifacts and code, or explicitly accepted by the user, with the outcome recorded in `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-adversarial-review.md`.

## 9. Step 7 — Manual playtest (headless)

- [ ] 9.1 Run a scripted headless fight (start combat, advance through a full round with one defeated enemy, confirm order, round and AP/MP refresh) and save the command and its output to `openspec/changes/suf-33-combat-turn-cycle/reports/2026-12-10-manual-playtest.md`; no human playtest and no Playwright run apply because `packages/view/**` is unchanged.

## 10. Step 8 — Technical documentation

- [ ] 10.1 Confirm the change adds no ADR (the contract is additive and its persistence footprint is declared in `design.md` D9) and updates no `README`, `AGENTS.md` or `openspec/specs/**`; verify `git diff --stat` shows no edits to those paths and record the confirmation in the verify report.

## Deviations

- The proposal names a single fixture file `fixtures/combat/turn-cycle.json`; this task list follows `design.md` (Fixture and test plan) and splits the set into six files. Reason: ADR-000 §2.6 allows one `spec` citation per fixture file and this change adds six requirements.
- Step 5 boundary probes are run and reported separately even though `check:boundaries` is already inside `pnpm verify`. Reason: `docs/openspec-tasks-mandatory-steps.md` Step 5 requires its own report file.
- Step 7 is a scripted headless run instead of a human playtest. Reason: the change is kernel-only and no view or input path changes.

## Workflow follow-up

- Sync the `kernel-contract` delta into `openspec/specs/kernel-contract/spec.md`, then archive the change to `openspec/changes/archive/` with the `YYYY-MM-DD-` prefix.
- Move SUF-33 to Done on the Jira board and comment the commit list; close SUF-13 as superseded by SUF-33.
- Open the pull request for `feature/SUF-33-combat-turn-cycle` referencing SUF-33.
