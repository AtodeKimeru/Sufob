# Adversarial Review Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17
**Reviewer:** `adversarial-reviewer` (read-only)
**Commit range:** `origin/main..HEAD` at review start (`04aa9f0`, `23d7062`, `6c28f1d`; base `2c02268`)
**Change name:** `combat-movement-commands`

## Blocking findings (all fixed in artefacts and code before re-gate)

1. **Click-drag not wired into the view.** `CanvasController` subscribed only to `pointerdown`; `'dragging'` was never produced in production code; `main.tsx` never handled pointer moves or release. Fixed by adding `pointermove`/`pointerup` emission in `CanvasController` and drag-state wiring in `main.tsx` (tasks 4.17), plus the spec scenario requiring the entry-point wiring.
2. **Overlays sorted below tiles and entities.** Reachable overlay had fixed `zIndex = 1` and preview `2`, while tile/entity slots use `depthKey * 2` / `depthKey * 2 + 1`, so almost every tile covered the overlays. Fixed by giving overlays a `zIndex` strictly above the maximum tile/entity slot (task 4.18) and adding a z-order test and spec scenario.
3. **Two-click confirm emitted invalid moves.** `computePreviewPath` ran A* without checking the reachable set or MP budget, and `main.tsx` previewed any clicked cell. Fixed by gating preview paths on the reachable set/`currentMp` in `view-model.ts` (task 4.16), forcing `main.tsx` to preview only reachable non-active cells while no spell is selected (task 4.20), and requiring a valid preview path to confirm in `InputMapper` (task 4.15).
4. **Drag-path validation omitted the MP-length constraint.** Added `currentMp` to `InputContext` and rejected dragged paths longer than `currentMp` (tasks 4.15), with a new fixture case and test.
5. **Defeated combatants treated as non-blocking in the view model.** Removed the defeated skip in `buildOccupancyMap` so occupancy matches the kernel's occupant check (task 4.16), with a test.
6. **Initial render omitted the reachable overlay; active cell could enter preview.** Boot now builds the snapshot from the initial HUD view model, and `handlePick` ignores active-cell clicks and spell-selected movement previews (task 4.20).
7. **Movement log entry lacked the path.** `log.ts` now includes the traversed path and MP cost in the move log line; tests and the `spend-mp-binding` fixture were updated (task 4.19).

## Non-blocking findings addressed

- Spell-selected clicks creating a movement preview: guarded in `main.tsx` (task 4.20).
- Stale `fight-setup.ts` comment about two pillars: corrected to one pillar (task 4.21).
- Artifact drift: spec contradiction between "SHALL NOT validate game rules" and path preconditions clarified; `InputContext` documented as `Set<string>` plus `currentMp` with computation in the view model; tasks 2.2/2.3 test file names corrected; proposal HUD wording aligned.
- Manual playtest reproducibility: the playtest script is stored in the change directory and the exact command is recorded in `reports/2026-12-17-manual-playtest.md`.
- Playwright deviation clarified in `tasks.md` Deviations for user acceptance or rejection.

## Verified clean

- No gate files (`package.json` scripts, lint/vitest/tsconfig, `scripts/**`) were modified.
- No boundary leaks: view imports only `@sufob/kernel` public entry; kernel change is public re-exports only.
- Move binding passes `state.playerId` to `spendMpToMoveInCombat`, rejecting enemy-turn moves with `not-active-combatant-turn` and preserving `character.currentMp`.
- All seven fixtures carry the ADR-000 envelope and their spec references resolve.

**Outcome:** blocking findings 1–7 are fixed in code, tests, fixtures and spec deltas; the gate was re-run and a second adversarial review pass was requested on the fix commit.

### Re-review Summary (Round 2)

**Date:** 2026-12-17 (re-review after provider limit recovery)
**Commit range:** `origin/main..HEAD` (all 4 commits: 04aa9f0, 23d7062, 6c28f1d, a964632)

#### Verified Implementations
- Budgeting and reachability: `InputMapper.ts` `isValidMovePath` correctly enforces `currentMp` limits and `reachableCells` membership
- Gesture wire-up: `main.tsx` integrates `handlePointerMove` and `handlePointerRelease` with `CanvasController`, maintaining drag state properly
- Move logging: `log.ts` `describeTransition` accepts optional `movePath` and correctly formats path + MP cost
- Overlay/rendering: `CanvasController` receives `reachableCells` and `previewPath` via `buildCanvasSnapshot`
- Turn gating: `game-loop.ts` verifies `state.playerId` against active combatant before invoking kernel move function

#### Unverified Hypotheses (not blocking)
- State drift: Logic in `InputMapper` and `main.tsx` appears pure; React/View architecture assumed to maintain immutability
- Determinism: Code structure follows patterns; full test suite not run by reviewer
- Symlink/artifact integrity: All files in correct locations; no broken symlinks detected

**Final Outcome:** No blocking findings. Implementation aligns with requirements. Ready for verification and archive.
