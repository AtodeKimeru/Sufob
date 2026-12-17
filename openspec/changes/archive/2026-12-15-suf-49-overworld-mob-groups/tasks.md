# Tasks

## 1. Types and Type Extensions

- [x] 1.1 Add `MobGroupAnchor` type to `packages/kernel/src/types.ts` (or `kernel-contract` types) and verify it compiles with all required fields: `cell`, `groupId`, `monsterTemplateIds`, `respawnTurns`, `direction`
- [x] 1.2 Extend `MapRules` type in `packages/kernel/src/map/types.ts` to include `mobGroupAnchors: readonly MobGroupAnchor[]` and verify combat maps have empty array
- [x] 1.3 Add `OverworldState`, `MobGroupState`, `MobGroupView`, `EngageResult`, `EngageError` types to `packages/kernel/src/world/types.ts` (new file)
- [x] 1.4 Add `MobGroupEngaged` and `OverworldStateChanged` event types to `packages/kernel/src/events/types.ts` (or kernel-contract events)
- [x] 1.5 Extend command/event envelopes in `packages/kernel/src/command-envelope.ts` and `packages/kernel/src/event-envelope.ts` to include new commands/events and verify TypeScript compiles

## 2. Fixtures (Step 1: Spec delta and fixtures before code)

- [x] 2.1 Create `fixtures/world/mob-group-parsing.json` with cases for: valid overworld without mob-groups, valid overworld with mob-groups, non-point objects rejected, missing properties rejected, duplicate cells rejected, anchors sorted by (y,x)
- [x] 2.2 Create `fixtures/world/spawn-candidate-selection.json` with cases for: selects from target combat map, clamps to free cells, empty when map not found, empty when no teamASpawns, filters collision-blocked cells
- [x] 2.3 Create `fixtures/world/mob-group-respawn.json` with cases for: unengaged available, engaged unavailable, timer starts at respawnTurns, timer decrements, becomes available at 0, multiple independent timers
- [x] 2.4 Create `fixtures/world/query-mob-groups.json` with cases for: returns all with availability, empty for no groups, available shows null timer, unavailable shows positive timer
- [x] 2.5 Create `fixtures/world/engage-mob-group.json` with cases for: successful engagement, unavailable group, not found, combat map not found, no spawn candidates, defeated player, error precedence order
- [x] 2.6 Create `fixtures/world/advance-overworld-turn.json` with cases for: advances all timers, timer at 1 becomes available, available groups unaffected, input not mutated
- [x] 2.7 Create `fixtures/world/events.json` with cases for: MobGroupEngaged emitted on success, not emitted on failure, OverworldStateChanged emitted when group available, not emitted when none available, multiple groups emit multiple events

## 3. Tiled Parser Extensions (grid capability)

- [x] 3.1 Extend `parseTiledMap` in `packages/kernel/src/map/tiled.ts` to accept optional `mob-groups` object layer on overworld maps
- [x] 3.2 Add validation for mob-group anchor properties: `groupId` (slug), `monsterTemplateIds` (non-empty array of slugs), `respawnTurns` (positive int), `direction` (N/E/S/W, default S)
- [x] 3.3 Add duplicate cell detection for mob-group anchors on the same layer
- [x] 3.4 Ensure mobGroupAnchors are sorted by (y, x) ascending
- [x] 3.5 Ensure combat maps have empty `mobGroupAnchors` array
- [x] 3.6 Run failing tests from fixtures (Step 2) and verify they pass

## 4. World-and-Encounters Module Implementation

- [x] 4.1 Create `packages/kernel/src/world/index.ts` with exports
- [x] 4.2 Implement `selectSpawnCandidates(mapRules, anchor, partyLevel, registry)` with clamping and sorting
- [x] 4.3 Implement `isMobGroupAvailable(state, groupId)` query
- [x] 4.4 Implement `advanceOverworldTurn(state)` with timer decrements and availability transitions
- [x] 4.5 Implement `queryMobGroups(overworldState, mapId)` returning sorted MobGroupView[]
- [x] 4.6 Implement `engageMobGroup(overworldState, mapId, groupId, playerCharacter)` with error precedence and state update
- [x] 4.7 Implement `createOverworldState(mapRegistry, startMapId, startCell)` for initial state creation
- [x] 4.8 Run failing tests from fixtures (Step 2) and verify they pass

## 5. Kernel Contract Envelope Extensions

- [x] 5.1 Add `queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn` to command envelope
- [x] 5.2 Add `MobGroupEngaged`, `OverworldStateChanged` to event envelope
- [x] 5.3 Verify envelope validation compiles and existing command/event tests still pass

## 6. Tests and Verification

- [x] 6.1 Convert all fixtures to Vitest tests in `packages/kernel/test/world-*.test.ts` (Step 2: Failing tests before implementation)
- [x] 6.2 Run `pnpm test` and record output in `openspec/changes/suf-49-overworld-mob-groups/reports/YYYY-MM-DD-failing-tests.md`
- [x] 6.3 Review existing tests for any behavior changes (Step 3) - update `packages/kernel/test/map/tiled.test.ts` for new parser behavior, record in `reports/YYYY-MM-DD-test-review.md`
- [x] 6.4 Run `pnpm verify` twice consecutively (Step 4) and save to `reports/YYYY-MM-DD-verify.md`
- [x] 6.5 Run `pnpm check:boundaries` (Step 5) and save to `reports/YYYY-MM-DD-boundary-probes.md`
- [x] 6.6 Run `pnpm spec:validate` and confirm all specs pass

## 7. Adversarial Review and Playtest

- [x] 7.1 Launch adversarial-reviewer with commit range and change name (Step 6), record findings in `reports/YYYY-MM-DD-adversarial-review.md`
- [x] 7.2 Fix any blocking findings or record acceptance
- [x] 7.3 Run headless playtest: create overworld state, query mob groups, engage a group, advance turns, verify respawn (Step 7), save to `reports/YYYY-MM-DD-manual-playtest.md`

## 8. Documentation

- [x] 8.1 Update any affected ADRs (none expected for this change)
- [x] 8.2 Update README if setup steps change (none expected)
- [x] 8.3 Update AGENTS.md only if a rule changed (none expected)

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied
- Verify the archived result with `openspec-archive-change` skill
- Move Jira ticket SUF-49 to "En revisión" with PR link
