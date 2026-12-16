# Tasks

## 0. Feature Branch (MUST BE FIRST)

- [x] 0.1 Branch `feature/SUF-10-see-monster-groups-map` created and worktree set up at `.worktrees/feature/SUF-10-see-monster-groups-map` (verified: `git branch --show-current` outputs the branch name)

## 1. Fixtures First -- Monster Templates

- [x] 1.1 Create `fixtures/world/monster-templates.json` with MVP templates (`goblin`, `goblin-archer`, `orc`, `slime`) citing `openspec/specs/monster-templates/spec.md#monster-template-catalog-defines-base-stats-and-spells`
  - Verify: file exists and is valid JSON with `fixtureVersion`, `spec`, and `cases` array
- [x] 1.2 Verify fixture structure matches `MonsterTemplate` type from spec delta (id, level, stats with all 36 BaseStats fields, spells array)
  - Verify: `openspec validate suf-10-see-monster-groups-map --type change` and `check:boundaries` fixture probe pass

## 2. Fixtures First -- World Module (existing fixtures review)

- [x] 2.1 Review existing fixtures in `fixtures/world/` against `openspec/changes/suf-10-see-monster-groups-map/specs/world-and-encounters/spec.md` modified requirements:
  - `mob-group-parsing.json` -> map parsing requirements (retained; correct shape)
  - Retire the six legacy fixtures that serialized the pre-change `OverworldState` shape (`query-mob-groups.json`, `engage-mob-group.json`, `advance-overworld-turn.json`, `events.json`, `mob-group-respawn.json`, `spawn-candidate-selection.json`); the rewritten `world-overworld-state.test.ts` is self-contained instead
  - Verify: remaining fixtures cover map parsing and monster templates; deviation recorded in `reports/2026-12-16-fixture-remediation.md`

## 3. Implementation -- Monster Templates Module

- [x] 3.1 Create `packages/kernel/src/monsters/templates.ts` with `MonsterTemplate`, `BaseStats`, `monsterTemplates`, `getMonsterTemplate`, `createMonsterCharacter`
  - Verify: `pnpm typecheck` passes
- [x] 3.2 Create `packages/kernel/src/monsters/index.ts` exporting the module surface
  - Verify: `pnpm typecheck` passes
- [x] 3.3 Create `packages/kernel/test/monster-templates.test.ts` fixture-driven tests using `fixtures/world/monster-templates.json`
  - Verify: passes under `pnpm test`

## 4. Implementation -- World Module Updates

- [x] 4.1 Update `packages/kernel/src/world/types.ts` with `MonsterGroup` type
  - Verify: `pnpm typecheck` passes
- [x] 4.2 Update `packages/kernel/src/world/create-overworld-state.ts` to new signature and error envelope
  - Verify: `pnpm typecheck` passes
- [x] 4.3 Update `packages/kernel/src/world/query-mob-groups.ts` to derive `monsterTemplateIds` from enemies
  - Verify: `pnpm typecheck` passes
- [x] 4.4 Update `packages/kernel/src/world/engage-mob-group.ts` for the new state shape; combat map resolved as first registry map with `mapClass === 'combat'`
  - Verify: `pnpm typecheck` passes
- [x] 4.5 Update `packages/kernel/src/world/advance-overworld-turn.ts` to preserve enemies
  - Verify: `pnpm typecheck` passes
- [x] 4.6 Update `packages/kernel/src/world/index.ts` exports
  - Verify: `pnpm typecheck` passes
- [x] 4.7 Update `packages/kernel/src/index.ts` barrel exports
  - Verify: `pnpm typecheck` passes

## 5. Implementation -- Tests for World Module

- [x] 5.1 Rewrite `packages/kernel/test/world-overworld-state.test.ts` as a self-contained, fixture-light suite (imports only `mob-group-parsing.json` and `monster-templates.json`); covers all spec scenarios and error envelopes
  - Verify: `pnpm test packages/kernel/test/world-overworld-state.test.ts` passes

## 6. Gate -- Two Consecutive pnpm verify Runs

- [x] 6.1 Run `pnpm verify` first time, output saved to `reports/2026-12-16-verify-1.md` (exit 0)
- [x] 6.2 Run `pnpm verify` second time, output saved to `reports/2026-12-16-verify-2.md` (exit 0)
- [x] 6.3 Run `pnpm spec:validate`, output saved to `reports/2026-12-16-spec-validate.md`. Scoped validation of this change is valid; the `--all` run fails only on the unrelated pre-existing orphan change `render-spell-icons-hud` (no `specs/` deltas), which this change does not own or modify.

## 7. Boundary Probes (N/A: T5 pending)

- [x] 7.1 Recorded `reports/2026-12-16-boundary-probes.md` with "N/A: T5 pending"

## 8. Adversarial Review

- [x] 8.1 Launch `adversarial-reviewer` with the change name `suf-10-see-monster-groups-map`
  - Verify: findings are fixed or explicitly accepted, recorded in `reports/2026-12-16-adversarial-review.md`

## 9. Manual Playtest (Headless Simulation)

- [x] 9.1 Headless simulation playtest executed via `packages/kernel/test/world-overworld-playtest.test.ts` (parse -> state -> query -> engage -> advance -> verify events); command and output saved to `reports/2026-12-16-manual-playtest.md` (3 tests pass)

## 10. Documentation Updates

- [x] 10.1 No ADRs or README steps are invalidated by this change
  - Verify: docs remain current
- [x] 10.2 No direct changes to `openspec/specs/**` in this step (canonical specs produced from deltas at archive time)

## Workflow Follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
