# Tasks

Change: combat-movement-commands
Branch: feature/SUF-58-combat-movement-commands

## Step 0: Create the feature branch

- [x] **Task 0.1**: Verify we are on the feature branch `feature/SUF-58-combat-movement-commands` (already done)

## Step 1: Spec delta and fixtures before code

Fixture envelope follows ADR-000 section 2.6: `{ "fixtureVersion": 1, "spec": "openspec/specs/<capability>/spec.md#<heading-slug>", "cases": [{ "id", "input", "expected" }] }`. Fixtures live under the repo-root `fixtures/` directory so `check:boundaries` validates them. The spec reference is the GitHub-style slug of the delta's `### Requirement:` heading; the probe resolves it against the non-archived change delta first.

### Combat-view capability delta fixtures

- [x] **Task 1.1**: Create fixture for the `move` input command under `fixtures/combat-view/command-move.json`
  - Cite `openspec/specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - Case input: path as `Cell[]` (e.g. `[{x:3,y:4},{x:3,y:5}]`); expected: tagged union with `kind: "move"` and the same path
  - Envelope: `fixtureVersion: 1`, `cases[]` with `id`/`input`/`expected`

- [x] **Task 1.2**: Create fixture for reachable-set computation under `fixtures/combat-view/reachable-set.json`
  - Cite `openspec/specs/combat-view/spec.md#hud-view-model-is-derived-solely-from-kernel-state`
  - Input: board 5x5, collision at (2,2), occupancy at (1,2) and (3,2), active at (2,1), currentMp=3
  - Expected: reachable cells with Manhattan distance ≤ 3 from (2,1), excluding blocked/occupied cells; the active combatant's own cell is included at cost 0 (kernel `reachable` semantics) and all other board occupants, living or defeated, are excluded from movement

- [x] **Task 1.3**: Create fixture for path preview under `fixtures/combat-view/path-preview.json`
  - Cite `openspec/specs/combat-view/spec.md#hud-view-model-is-derived-solely-from-kernel-state`
  - Input: same board, target cell; expected: optimal path and its MP cost (path length)

- [x] **Task 1.4**: Create fixture for two-click input mapping under `fixtures/combat-view/input-two-click.json`
  - Cite `openspec/specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - Sequence: first click a reachable cell → preview state; second click same cell → `move` command with the computed path

- [x] **Task 1.5**: Create fixture for click-drag input mapping under `fixtures/combat-view/input-click-drag.json`
  - Cite `openspec/specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - Sequence: press on active cell, drag through adjacent reachable cells, release → `move` command with the contiguous dragged path

- [x] **Task 1.6**: Create fixture for canvas overlay data (reachable + preview) under `fixtures/combat-view/canvas-overlay.json`
  - Cite `openspec/specs/combat-view/spec.md#canvas-rendering-is-a-stateless-function-of-kernel-state`
  - Input: snapshot with `reachableCells` and `previewPath`; expected: overlay data is present in the built snapshot and passed to the renderer

### Kernel-contract binding delta fixtures

- [x] **Task 1.7**: Create fixture documenting the `spendMpToMoveInCombat` binding under `fixtures/kernel-contract/spend-mp-binding.json`
  - Cite `openspec/specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat`
  - Input: `CombatCommand.move` path plus state; expected: MP deducted, position updated, log entry added

## Step 2: Failing tests before implementation

- [x] **Task 2.1**: Write failing tests for the `move` command shape in `packages/view/test/`
  - Run and record failing output in `reports/2026-12-17-failing-tests.md`

- [x] **Task 2.2**: Write failing tests for reachable-set computation in `packages/view/test/hud-movement-view-model.test.ts`
  - Run and record failing output

- [x] **Task 2.3**: Write failing tests for path preview in `packages/view/test/hud-movement-view-model.test.ts`
  - Run and record failing output

- [x] **Task 2.4**: Write failing tests for two-click input mapping in `packages/view/test/input-mapper-movement.test.ts`
  - Run and record failing output

- [x] **Task 2.5**: Write failing tests for click-drag input mapping in `packages/view/test/input-mapper-movement.test.ts`
  - Run and record failing output

- [x] **Task 2.6**: Write failing tests for canvas overlay data and rendering in `packages/view/test/canvas-controller.test.ts`
  - Run and record failing output

- [x] **Task 2.7**: Write failing tests for game-loop `move` handling (success, invalid path, enemy turn) in `packages/view/test/game-loop-movement.test.ts`
  - Run and record failing output

## Step 3: Review and update existing tests

- [x] **Task 3.1**: Update `commands` tests for the extended `CombatCommand` union
  - Record any deletions in `reports/2026-12-17-test-review.md`

- [x] **Task 3.2**: Update input-mapper tests for the new input context fields (`reachableCells`, `activeCell`, `movementMode`, `previewTarget`, `previewPath`, `currentMp`)
  - Record any deletions in `reports/2026-12-17-test-review.md`

- [x] **Task 3.3**: Update view-model tests for extended `HudViewModel` fields
  - Record any deletions in `reports/2026-12-17-test-review.md`

- [x] **Task 3.4**: Update canvas tests for the extended snapshot type
  - Record any deletions in `reports/2026-12-17-test-review.md`

- [x] **Task 3.5**: Update game-loop tests for the `applyKernelCommand` move case
  - Record any deletions in `reports/2026-12-17-test-review.md`

## Step 4: Implementation

### Combat-view capability implementation

- [x] **Task 4.1**: Extend `CombatCommand` and `KernelCombatCommand` in `packages/view/src/input/commands.ts` with the `move` variant (`{ kind: 'move'; path: readonly Cell[] }`)

- [x] **Task 4.2**: Extend `InputContext` in `packages/view/src/input/InputMapper.ts` with `reachableCells: Set<string>` (keys `"x,y"`), `activeCell: Cell`, `movementMode`, `previewTarget: Cell | null`, `previewPath: readonly Cell[]`, `currentMp: number`

- [x] **Task 4.3**: Implement reachable-set computation in the view model using the kernel `reachable` function with grid rules from board collision/occupancy, including the active combatant's own cell at cost 0 and treating every other board occupant, living or defeated, as blocking

- [x] **Task 4.4**: Implement two-click logic in `mapPointer` (first click previews, second click on the same cell emits the move command, click elsewhere cancels or re-previews)

- [x] **Task 4.5**: Implement click-drag logic in `mapPointer` (press on active cell starts drag, dragging over adjacent reachable cells extends the path, release validates contiguity, reachability and the `currentMp` length budget before emitting `move`)

- [x] **Task 4.6**: Extend `HudViewModel` in `packages/view/src/hud/view-model.ts` with `reachableCells`, `previewPath`, `previewMpCost`, `maxMp`

- [x] **Task 4.7**: Implement the reachable-set computation in the view-model builder using the kernel `reachable` function and the active combatant's `currentMp` budget

- [x] **Task 4.8**: Implement preview-path computation in the view-model builder using the kernel `astar` when a preview target is set, gated on the target being in `reachableCells` within `currentMp`

- [x] **Task 4.9**: Extend `CanvasSnapshot` in `packages/view/src/canvas/snapshot.ts` with optional `reachableCells` and `previewPath`, and thread them through `buildCanvasSnapshot`

- [x] **Task 4.10**: Extend `CanvasController.render` in `packages/view/src/canvas/CanvasController.ts` to draw reachable-cell highlights (semi-transparent, distinct from ground/entities) and the preview path (line plus numbered step markers) positioned through the projection

- [x] **Task 4.11**: Extend `applyKernelCommand` in `packages/view/src/game/game-loop.ts` to handle `move` by calling `spendMpToMoveInCombat(state, command.path, state.playerId)`, so a move received on an enemy turn returns `not-active-combatant-turn`

- [x] **Task 4.12**: Add the movement log entry (path, MP cost) and the `move` log kind in `packages/view/src/game/log.ts` and the HUD log component

- [x] **Task 4.13**: Wire reachable computation, preview/confirm handling and overlay rendering in the view entry point (`packages/view/src/main.tsx`)

### Adversarial review fixes (blocking findings 1–7 of 2026-12-17)

- [x] **Task 4.15**: Add `currentMp` to `InputContext` and enforce path length ≤ `currentMp` plus reachable-set membership on both two-click confirmation and click-drag release in `packages/view/src/input/InputMapper.ts`
- [x] **Task 4.16**: Gate `computePreviewPath` in `packages/view/src/hud/view-model.ts` on the reachable set (empty path and cost 0 for unreachable/blocked/occupied/active targets) and include defeated board occupants in movement occupancy to match the kernel
- [x] **Task 4.17**: Emit `pointermove` and `pointerup` events from `CanvasController` and wire the click-drag gesture (press on active cell → drag adjacent reachable cells within `currentMp` → release emits `move`) in `packages/view/src/main.tsx`
- [x] **Task 4.18**: Draw reachable and preview overlays with a `zIndex` strictly above every tile and entity slot so overlays are visible over the board
- [x] **Task 4.19**: Include the traversed path and MP cost in the movement log entry in `packages/view/src/game/log.ts`, and update its tests and fixture expectation
- [x] **Task 4.20**: Render the starting reachable overlay on boot and ignore active-cell clicks and movement previews while a spell is selected in `packages/view/src/main.tsx`
- [x] **Task 4.21**: Fix the stale `fight-setup.ts` arena comment so it matches the single pillar cell

### Kernel-contract binding documentation (delta only)

- [x] **Task 4.14**: No kernel code changes — `spendMpToMoveInCombat` already exists. The delta spec documents the binding only.

## Step 5: Run the gate twice and save the report

- [x] **Task 5.1**: Run `pnpm verify` (first run) — record output in `reports/2026-12-17-verify.md`
- [x] **Task 5.2**: Run `pnpm verify` (second run) and confirm it passes — append to the report
- [x] **Task 5.3**: Run `pnpm spec:validate` — append the result to the report

## Step 6: Boundary probes

`check:boundaries` now exists and is the last step of `pnpm verify`, so a passing `pnpm verify` already runs the DOM probe, the `Math.random` lint probe and the fixture spec-reference probe.

- [x] **Task 6.1**: Confirm the fixture-spec probe resolves every new fixture reference and record the relevant output in `reports/2026-12-17-boundary-probes.md`

## Step 7: Adversarial review

- [ ] **Task 7.1**: Launch `adversarial-reviewer` with the commit range and the change name "combat-movement-commands"
- [ ] **Task 7.2**: Record findings in `reports/2026-12-17-adversarial-review.md`
- [ ] **Task 7.3**: Fix blocking findings in artifacts and code, then re-run the gate

## Step 8: Manual playtest

- [x] **Task 8.1**: Run a headless simulated fight exercising the view game loop and input mapping, and record the reproducible command and output in `reports/2026-12-17-manual-playtest.md`
- [x] **Task 8.2**: Confirm movement, MP deduction and enemy turns run headlessly (no human at the keyboard required)

## Step 9: Update technical documentation

- [x] **Task 9.1**: Update any affected docs (README setup if needed, ADR if the change makes a new decision)
  - Note: no ADR expected — binding an existing kernel function is not a new architectural decision

## Deviations

- Step 1 ordering: the implementation slices in `packages/view/src/**` were authored in an earlier session before the remaining fixtures and tests. The two initial fixtures were later found to be in the wrong location (`openspec/changes/.../fixtures/`) and in the wrong envelope, so Step 1 is being re-done against root `fixtures/**` with the ADR-000 envelope. Recorded in `reports/2026-12-17-failing-tests.md`; restoring the pre-implementation sources (`2c02268`) while keeping the new tests demonstrated the failures.
- Step 6: previously marked "N/A: T5 pending". T5 has landed; `check:boundaries` now exists and is part of `pnpm verify`, so Step 6 is a real task.
- Adversarial review round 1: seven blocking findings were fixed after review (tasks 4.15–4.21); the spec deltas, design and tests were updated before the code fixes. Recorded in `reports/2026-12-17-adversarial-review.md`.
- Step 8: Playwright E2E is not run because Playwright is not configured in this repo (no `playwright.config.*` and no browser-test dependency in `package.json`); the mandatory-steps phrasing ("only after that package exists") is ambiguous for a non-Playwright view. This deviation is recorded for the user to accept or reject: the headless playtest script is the playtest evidence in `reports/2026-12-17-manual-playtest.md`.
