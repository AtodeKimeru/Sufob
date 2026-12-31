# SUF-56 Enriched — Combat Movement: View/UX

## Original

**Key:** SUF-56
**Summary:** [Story] Combat Movement: View/UX - Range preview, path preview, movement animation, MP cost display
**Status:** En curso
**Priority:** High
**Type:** Historia
**Labels:** animation, combat, movement, ux, view
**Description:** _(none)_
**Acceptance criteria:** _(none)_

**Subtasks:** SUF-67 (Range preview highlight on canvas), SUF-68 (Path preview on hover), SUF-69 (MP cost display in HUD/tooltip), SUF-70 (Movement animation along path), SUF-71 (Keyboard support: M key, Escape, arrows) — all "Por hacer", no descriptions, no acceptance criteria.

---

## Enhanced

### Purpose

Provide the view-layer UX for combat movement: highlight reachable cells on the canvas, show a path preview with MP cost as the player hovers/drags, display MP cost in the HUD, animate movement along the chosen path, and support keyboard commands (M key, Escape, arrow keys). The view remains a stateless function of kernel state and never owns game rules.

### Scope (in bounds)

- Range preview: canvas highlight overlay of all cells reachable within active combatant's `currentMp`
- Path preview: canvas line + step-number markers for the dragged/hovered path
- MP cost display: HUD view model exposes `previewMpCost`, `currentMp`, `maxMp`
- Keyboard support: mapKey for end-turn keys, M key, Escape, arrow keys
- Canvas controller: overlays render above tiles and sprites, correct zIndex ordering

### Scope (out of bounds)

- Movement animation along path (SUF-70): no animation infrastructure exists in the view layer; no PixiJS ticker/animation loop; this is a future capability
- Kernel movement rules (SUF-63/64/65/66): already implemented and archived

### Acceptance criteria (testable, Given/When/Then)

#### SUF-67: Range preview highlight on canvas

**AC-67.1** Given a `CanvasSnapshot` with non-empty `reachableCells`, when `CanvasController.render(snapshot)` is called, then the renderer draws a semi-transparent highlight on each cell in `reachableCells` using `projection.gridToScreen` for positioning.

**AC-67.2** Given a `CanvasSnapshot` with empty `reachableCells`, when rendered, then no reachable overlay is drawn.

**AC-67.3** Given both reachable and preview overlays are present, when rendered, then each overlay has a `zIndex` strictly greater than every ground tile and every combatant sprite.

#### SUF-68: Path preview on hover

**AC-68.1** Given a `CanvasSnapshot` with non-empty `previewPath`, when `CanvasController.render(snapshot)` is called, then the renderer draws a line connecting consecutive cells in `previewPath` using `projection.gridToScreen` for positioning.

**AC-68.2** Given a non-empty `previewPath`, when rendered, then step-number markers are placed at each cell in the path.

**AC-68.3** Given `buildCanvasSnapshot(state, reachableCells, previewPath)`, when called, then the returned snapshot includes exactly the provided `reachableCells` and `previewPath`.

#### SUF-69: MP cost display in HUD/tooltip

**AC-69.1** Given a `CombatState` where the active combatant has `currentMp: 3`, when `buildHudViewModel(state)` is called, then the returned view model includes `currentMp: 3` and `maxMp: 3`.

**AC-69.2** Given a preview target that is reachable, when `buildHudViewModel(state, null, target)` is called, then the returned view model includes `previewMpCost` equal to the path length.

**AC-69.3** Given no preview target or an unreachable target, when `buildHudViewModel` is called, then `previewPath` is `[]` and `previewMpCost` is `0`.

#### SUF-70: Movement animation along path

**AC-70.1** (No animation infrastructure exists in the view layer — no PixiJS ticker, no animation loop, no interpolated entity movement.) This subtask is documented as not yet implemented; no acceptance criteria can be verified until animation infrastructure is added.

**AC-70.2** The existing `CanvasController` renders entities at their current cell position immediately (no interpolation). Movement is instant, not animated.

#### SUF-71: Keyboard support (M key, Escape, arrows)

**AC-71.1** Given `mapKey(key, ctx)`, when `key` is `' '`, `'Spacebar'`, or `'Enter'`, then it returns `{ kind: 'endTurn' }`; any other key returns `null`.

**AC-71.2** M key, Escape, and arrow keys are not currently bound in `mapKey`; they return `null`. This is a gap for future work.

### Files/modules involved

| Module                                               | Role                                                                                | SUF-67 | SUF-68 | SUF-69 | SUF-70 | SUF-71      |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | ------ | ------ | ------ | ------ | ----------- |
| `packages/view/src/projection.ts`                    | screenToGrid, gridToScreen, depthKey, zIndexFor                                     | ✓      | ✓      |        |        |             |
| `packages/view/src/input/InputMapper.ts`             | mapPointer, mapKey                                                                  |        |        |        |        | ✓ (partial) |
| `packages/view/src/input/commands.ts`                | CombatCommand union incl. move                                                      |        |        |        |        |             |
| `packages/view/src/hud/view-model.ts`                | buildHudViewModel with reachableCells, previewPath, previewMpCost, currentMp, maxMp |        |        | ✓      |        |             |
| `packages/view/src/canvas/snapshot.ts`               | buildCanvasSnapshot with reachableCells, previewPath                                | ✓      | ✓      |        |        |             |
| `packages/view/src/canvas/CanvasController.ts`       | reachable overlay + preview overlay with markers, zIndex ordering                   | ✓      | ✓      |        |        |             |
| `packages/view/src/game/game-loop.ts`                | applyCommand handles move/castSpell/endTurn                                         |        |        |        |        |             |
| `packages/view/test/hud-view-model.test.ts`          | HUD view model unit tests                                                           |        |        | ✓      |        |             |
| `packages/view/test/hud-movement-view-model.test.ts` | movement fields unit tests                                                          |        |        | ✓      |        |             |
| `packages/view/test/canvas-controller.test.ts`       | canvas overlay unit tests                                                           | ✓      | ✓      |        |        |             |
| `packages/view/test/input-mapper-movement.test.ts`   | movement input unit tests                                                           |        |        |        |        | ✓ (partial) |
| `openspec/specs/combat-view/spec.md`                 | view spec covering range preview, path preview, MP cost                             | ✓      | ✓      | ✓      |        |             |

### Definition of done

- [ ] Ticket enriched with testable ACs (this document)
- [ ] ACs verified against existing tests: `pnpm verify` passes (557 tests, 43 files)
- [ ] OpenSpec change created for SUF-56 (proposal, design, tasks) — skip_specs: true since no spec-level behavior changes
- [ ] `pnpm spec:validate` passes for the change
- [ ] SUF-56 moved to "Revisar" with PR link on completion

### Non-functional requirements

- **Purity:** `buildHudViewModel`, `buildCanvasSnapshot`, `mapPointer`, `mapKey` are pure: no DOM, no kernel state mutation, no side effects, deterministic.
- **No throws:** All functions return values or tagged results; invalid inputs produce empty/safe outputs, never exceptions.
- **Immutability:** Input `CombatState` is never mutated; view model and snapshot are new values.
- **Type safety:** All modules fully typed; `CombatCommand` is a closed union.

### Notes

SUF-56's core view/UX features (range preview, path preview, MP cost display) are already implemented and tested. Subtasks SUF-67, SUF-68, SUF-69 are covered by existing code and tests. SUF-70 (movement animation) and SUF-71 (keyboard M/Escape/arrows) have no dedicated infrastructure — `mapKey` only handles end-turn keys (`' '`, `'Spacebar'`, `'Enter'`), and there is no animation loop. This OpenSpec change formalizes the existing implementation through the OpenSpec lifecycle.
