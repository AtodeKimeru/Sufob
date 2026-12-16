# Tasks

## 0. Feature Branch (Step 0)

- [x] 0.1 Branch `feature/SUF-54-combat-movement-kernel-sync` created and worktree active
- [x] 0.2 Verify we are not on `main` and branch tracks SUF-54

## 1. Spec Delta and Fixtures — `types.ts` (Step 1)

- [ ] 1.1 Verify spec delta exists at `openspec/changes/combat-movement-kernel-sync/specs/kernel-contract/spec.md` covering `SpendMpToMoveInCombatError`, `SpendMpToMoveInCombatResult`, and MP sync rules
- [ ] 1.2 Create fixture case for error type taxonomy (first-wins order): `openspec/changes/combat-movement-kernel-sync/fixtures/combat/types-errors.json` citing `openspec/specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat`
- [ ] 1.3 Create fixture case for `SpendMpToMoveInCombatResult` shape: `openspec/changes/combat-movement-kernel-sync/fixtures/combat/types-result.json` citing same anchor

## 2. Failing Tests — `types.ts` (Step 2)

- [ ] 2.1 Write failing vitest tests in `packages/kernel/test/types.test.ts` (or new `types-combat.test.ts`) for the new error/result types, using the fixtures from Step 1; record output in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-failing-tests.md`
- [ ] 2.2 Run `pnpm test -- packages/kernel/test/types-combat.test.ts` (or equivalent) and confirm tests fail for the right reason (types not yet defined)

## 3. Implementation — `types.ts` (Step 3 partial)

- [ ] 3.1 Add `SpendMpToMoveInCombatError` union type to `packages/kernel/src/combat/types.ts`
- [ ] 3.2 Add `SpendMpToMoveInCombatResult` type to `packages/kernel/src/combat/types.ts`
- [ ] 3.3 Run `pnpm test -- packages/kernel/test/types-combat.test.ts` and confirm tests pass
- [ ] 3.4 Run `pnpm verify` once; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-types.md`

## 4. Spec Delta and Fixtures — `start-combat.ts` MP sync (Step 1)

- [ ] 4.1 Verify spec delta covers MP sync: each combatant `currentMp` from `character.currentMp`, then player override to 3
- [ ] 4.2 Create fixture: player MP override scenario (`openspec/changes/combat-movement-kernel-sync/fixtures/combat/start-combat-mp-sync.json`) citing `openspec/specs/kernel-contract/spec.md#combat-initialization-startcombat`
- [ ] 4.3 Create fixture: enemy MP sync from character sheet (e.g. `character.currentMp: 2` → combatant `currentMp: 2`) citing same anchor

## 5. Failing Tests — `start-combat.ts` MP sync (Step 2)

- [ ] 5.1 Write failing vitest tests in `packages/kernel/test/combat-start-mp-sync.test.ts` for MP sync scenarios using fixtures; record output in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-failing-tests.md`
- [ ] 5.2 Run tests and confirm they fail (MP sync not yet implemented)

## 6. Implementation — `start-combat.ts` MP sync (Step 3 partial)

- [ ] 6.1 Modify `packages/kernel/src/combat/start-combat.ts` to sync `currentMp` from `character.currentMp` for all combatants after validation
- [ ] 6.2 Override player combatant `currentMp` to `BASE_MP` (3)
- [ ] 6.3 Ensure `character` object reference is not mutated; `currentMp` lives on new `Combatant`
- [ ] 6.4 Run `pnpm test -- packages/kernel/test/combat-start-mp-sync.test.ts` and confirm pass
- [ ] 6.5 Run existing `combat-start.test.ts` and ensure no regression; update if needed (record in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-test-review.md`)
- [ ] 6.6 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-start-combat.md`

## 7. Spec Delta and Fixtures — `end-turn.ts` MP sync back (Step 1)

- [ ] 7.1 Verify spec delta covers outgoing combatant `currentMp` → `character.currentMp` sync before advancing
- [ ] 7.2 Create fixture: player MP sync back (`openspec/changes/combat-movement-kernel-sync/fixtures/combat/end-turn-mp-sync.json`) citing `openspec/specs/kernel-contract/spec.md#turn-advance-endturn`
- [ ] 7.3 Create fixture: enemy MP sync back (same anchor)

## 8. Failing Tests — `end-turn.ts` MP sync back (Step 2)

- [ ] 8.1 Write failing vitest tests in `packages/kernel/test/combat-end-turn-mp-sync.test.ts` using fixtures; record output in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-failing-tests.md`
- [ ] 8.2 Run tests and confirm they fail (MP sync back not yet implemented)

## 9. Implementation — `end-turn.ts` MP sync back (Step 3 partial)

- [ ] 9.1 Modify `packages/kernel/src/combat/end-turn.ts` to sync outgoing active combatant's `currentMp` to `character.currentMp` before advancing turn
- [ ] 9.2 Create new `character` object with updated `currentMp` (spread original, overwrite `currentMp`)
- [ ] 9.3 Run `pnpm test -- packages/kernel/test/combat-end-turn-mp-sync.test.ts` and confirm pass
- [ ] 9.4 Run existing `combat-end-turn.test.ts` and ensure no regression; update if needed (record in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-test-review.md`)
- [ ] 9.5 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-end-turn.md`

## 10. Spec Delta and Fixtures — `board.ts` supporting functions (Step 1)

- [ ] 10.1 Verify design §11 requires `isCellBlocked(board, cell)` and `moveCombatant(board, combatantId, fromCell, toCell)` in `packages/kernel/src/grid/board.ts`
- [ ] 10.2 Create fixture: `isCellBlocked` returns true for collision cells (`openspec/changes/combat-movement-kernel-sync/fixtures/grid/board-isCellBlocked.json`) citing `openspec/specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat`
- [ ] 10.3 Create fixture: `moveCombatant` moves combatant from origin to target, clears origin (`openspec/changes/combat-movement-kernel-sync/fixtures/grid/board-moveCombatant.json`) citing same anchor

## 11. Failing Tests — `board.ts` supporting functions (Step 2)

- [ ] 11.1 Write failing vitest tests in `packages/kernel/test/board-movement.test.ts` for `isCellBlocked` and `moveCombatant` using fixtures; record output in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-failing-tests.md`
- [ ] 11.2 Run tests and confirm they fail (functions not yet implemented)

## 12. Implementation — `board.ts` supporting functions (Step 3 partial)

- [ ] 12.1 Add `isCellBlocked(board: CombatBoard, cell: Cell): boolean` to `packages/kernel/src/grid/board.ts` — queries collision via internal WeakMap
- [ ] 12.2 Add `moveCombatant(board, combatantId, fromCell, toCell): PlacementResult` — validates board known, id non-empty, fromCell in bounds & occupied by id, toCell in bounds, not blocked, not occupied by another; returns new board with mover at target, origin cleared
- [ ] 12.3 Export both from `board.ts` and re-export from `packages/kernel/src/combat/index.ts`
- [ ] 12.4 Run `pnpm test -- packages/kernel/test/board-movement.test.ts` and confirm pass
- [ ] 12.5 Run existing board tests (`board.test.ts`) and ensure no regression; update if needed (record in test-review report)
- [ ] 12.6 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-board.md`

## 13. Spec Delta and Fixtures — `spend-mp-to-move-in-combat.ts` (Step 1)

- [ ] 13.1 Verify spec delta §"Combat movement operation" covers all validation order and MP deduction rules
- [ ] 13.2 Create fixture: valid move spends MP, position + currentMp updated, character.currentMp unchanged (`openspec/changes/combat-movement-kernel-sync/fixtures/combat/spend-mp-move-valid.json`) citing `openspec/specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat`
- [ ] 13.3 Create fixtures for each error case (insufficient-mp, invalid-path non-contiguous, invalid-path blocked cell, invalid-path occupied intermediate, target-occupied, out-of-bounds, invalid-combat-state), each as separate fixture file citing same anchor

## 14. Failing Tests — `spend-mp-to-move-in-combat.ts` (Step 2)

- [ ] 14.1 Write failing vitest tests in `packages/kernel/test/combat-movement.test.ts` for all scenarios using fixtures; record output in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-failing-tests.md`
- [ ] 14.2 Run tests and confirm they fail (function not yet implemented)

## 15. Implementation — `spend-mp-to-move-in-combat.ts` (Step 3 partial)

- [ ] 15.1 Create `packages/kernel/src/combat/spend-mp-to-move-in-combat.ts` with `spendMpToMoveInCombat(state, path)` function
- [ ] 15.2 Implement validation order: invalid-combat-state → not-active-combatant-turn (reserved) → insufficient-mp → invalid-path (adjacency, bounds, blocked, intermediate occupied) → target-occupied
- [ ] 15.3 Use `isCellBlocked` and `combatantAt`/`combatantsOnBoard` for path validation; use `moveCombatant` for board mutation
- [ ] 15.4 Deduct MP from active combatant's `currentMp` (path.length); build new combatants array with updated `currentMp`; `character` reference unchanged
- [ ] 15.5 Return new `CombatState` with updated combatants and board
- [ ] 15.6 Run `pnpm test -- packages/kernel/test/combat-movement.test.ts` and confirm all pass
- [ ] 15.7 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-spend-mp.md`

## 16. Integration — `index.ts` exports (Step 1/3 combined)

- [ ] 16.1 Add exports to `packages/kernel/src/combat/index.ts`: `spendMpToMoveInCombat`, `SpendMpToMoveInCombatError`, `SpendMpToMoveInCombatResult`, and re-export `moveCombatant`, `isCellBlocked` from `../grid/board`
- [ ] 16.2 Run `pnpm typecheck` and confirm no type errors
- [ ] 16.3 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-exports.md`

## 17. Harness Update — `combat-harness.ts` (Step 3)

- [ ] 17.1 Add `{ op: 'move'; path: Cell[] }` to `FixtureAction` union in `packages/kernel/test/combat-harness.ts`
- [ ] 17.2 Add `case 'move': return Combat.spendMpToMoveInCombat(state, action.path);` in `runAction`
- [ ] 17.3 Run existing harness tests and confirm no regression
- [ ] 17.4 Run `pnpm verify`; save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify-harness.md`

## 18. Gate: Two Consecutive `pnpm verify` Runs (Step 4)

- [ ] 18.1 Run `pnpm verify` first time; save full output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-verify.md`
- [ ] 18.2 Run `pnpm verify` second time; confirm pass and save output to same report (append)
- [ ] 18.3 Run `pnpm spec:validate`; save output to same report
- [ ] 18.4 Verify all tests pass, lint clean, typecheck clean, format clean

## 19. Boundary Probes (Step 5)

- [ ] 19.1 Run `pnpm check:boundaries`; if script exists, save output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-boundary-probes.md`
- [ ] 19.2 If script does not exist, write "N/A: T5 pending" in the boundary-probes report

## 20. Adversarial Review (Step 6)

- [ ] 20.1 Launch `adversarial-reviewer` with commit range and change name `combat-movement-kernel-sync`
- [ ] 20.2 Record findings in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-adversarial-review.md`
- [ ] 20.3 Fix any blocking findings (update artifacts first per AGENTS.md §7, then code), re-run gate, repeat until no blocking findings or user accepts

## 21. Manual Playtest (Step 7)

- [ ] 21.1 Execute headless simulated fight: start combat → move player with `spendMpToMoveInCombat` → end turn → verify MP synced to character sheet; save command and output to `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-manual-playtest.md`
- [ ] 21.2 Verify no human-at-keyboard required (design defect if needed)

## 22. Technical Documentation Update (Step 8)

- [ ] 22.1 Update any ADRs invalidated by this change (if kernel contract changed in a way that constrains future work)
- [ ] 22.2 Update `README` setup steps if any
- [ ] 22.3 Update `AGENTS.md` only if a rule changed (not expected)
- [ ] 22.4 Do NOT edit `openspec/specs/**` (synced at archive)
- [ ] 22.5 Record documentation updates in `openspec/changes/combat-movement-kernel-sync/reports/2026-12-16-archive.md`

## 23. Archive and Sync (Step 9 — Workflow follow-up)

- Sync capability delta from `openspec/changes/combat-movement-kernel-sync/specs/kernel-contract/spec.md` to `openspec/specs/kernel-contract/spec.md`
- Run `pnpm spec:validate`
- Run `openspec-archive-change` skill
- `mkdir -p openspec/changes/archive && git mv openspec/changes/combat-movement-kernel-sync openspec/changes/archive/2026-12-16-combat-movement-kernel-sync` (date prefix only if not already prefixed; stop if target exists)
- Update SUF-54 Jira card to Done with commit list
- Create PR and run `jira-move-to-review`

## Deviations

- Step 5 (boundary probes): Marked N/A if `pnpm check:boundaries` script does not exist yet (T5 pending per docs/openspec-tasks-mandatory-steps.md §5)
- Fixture files for `board.ts` functions reference combat spec anchor since board changes support combat movement; this is a cross-cutting concern documented in design §11
- The `not-active-combatant-turn` error is included in the error type for API completeness but is not reachable via the public `(state, path)` signature per design §6.1; this is a documented design decision, not a test gap