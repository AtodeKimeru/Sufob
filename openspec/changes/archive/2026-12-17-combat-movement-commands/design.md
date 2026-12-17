# Design

## Context

The kernel already implements `spendMpToMoveInCombat` (in `packages/kernel/src/combat/spend-mp-to-move-in-combat.ts`), which validates and executes a movement path, spending 1 MP per step. The grid module provides `reachable` (Dijkstra) and `astar` (A*) for computing reachable cells and optimal paths. The arena map in `fight-setup.ts` keeps a single pillar at `(2,2)`; the previous collision at `(4,3)` coincided with the enemy spawn cell and was removed so the enemy can stand on the board. The view layer (`packages/view/src/`) has:

- **Commands** (`input/commands.ts`): `CombatCommand` union with `selectSpell`, `castSpell`, `endTurn`
- **Input Mapper** (`input/InputMapper.ts`): Maps pointer/keyboard to commands; `mapPointer` returns a cell and optionally a `castSpell` command when a spell is selected and the cell holds a living enemy
- **HUD View Model** (`hud/view-model.ts`): Pure function deriving `HudViewModel` from `CombatState`; includes `mp` but not reachable cells or path preview
- **Game Loop** (`game/game-loop.ts`): Applies `KernelCombatCommand` (`castSpell` or `endTurn`) via `applyKernelCommand`, then runs enemy turns
- **Canvas Controller** (`canvas/CanvasController.ts`): Renders ground tiles and combatant entities from a `CanvasSnapshot`; emits raw pointer events
- **Projection** (`projection.ts`): Bidirectional grid↔screen transform

The gap is the view-side binding for movement: command type, input mapping (two-click or click-drag), reachable-set preview, HUD integration, and game-loop dispatch.

## Goals / Non-Goals

**Goals:**

1. Add `move` command to `CombatCommand`/`KernelCombatCommand` carrying a `Cell[]` path
2. Extend `InputMapper` to support two interaction modes for path selection:
   - Two-click: click a reachable cell to preview path, click again to confirm
   - Click-drag: press on active combatant, drag through adjacent cells, release to confirm
3. Extend `HudViewModel` with `reachableCells` (Set/Cell[]), `previewPath` (Cell[]), `previewMpCost` (number), `maxMp`
4. Extend `applyKernelCommand` in game-loop to handle `move` via `spendMpToMoveInCombat`
5. Extend `CanvasController` to render reachable-cell highlights and path preview lines/markers
6. Wire reachable-set computation using kernel's `reachable` function with board collision and occupancy (excluding active combatant's own cell)

**Non-Goals:**

- Enemy movement (enemy AI uses `runEnemyTurn` which already handles its own actions)
- Pathfinding visualization for enemies
- Keyboard-only movement (pointer-first; keyboard can be added later)
- Multi-step undo/redo of path preview
- Animated movement along the path (instant reposition is sufficient for MVP)

## Decisions

### 1. Interaction Model: Two-click + Click-drag

**Choice:** Support both two-click and click-drag for path selection. Two-click is more accessible; click-drag feels more direct.

**Rationale:**
- Two-click: First click on a reachable cell shows the preview path (computed via `astar` from active position to target). Second click on the same cell confirms and emits `move`. Clicking elsewhere cancels the preview.
- Click-drag: Press on the active combatant's cell, drag through adjacent free cells. On release, the path is the contiguous cells traversed (validated), and a `move` command is emitted.
- Both modes reuse the same reachable-set and path computation logic, and both enforce the `currentMp` length budget before emitting a `move` command.
- The input mapper remains pure: it receives `reachableCells` (precomputed `Set<string>` keyed `"x,y"`), `currentMp` and `activeCell` as context, validates contiguity, reachability and path length, and emits the command.
- Entry-point wiring: `CanvasController` emits raw canvas coordinates for `pointerdown` (`onPick`), `pointermove` and `pointerup`. `main.tsx` owns the drag state: pressing on the active cell with no spell selected enters `dragging`, pointer moves over adjacent reachable cells extend (or backtrack) the dragged path within `currentMp`, the preview overlay shows the dragged path, and release runs the mapper in `dragging` mode to emit `move`. The caller still owns `screenToGrid`; the controller picks no cell.

**Alternatives considered:**
- Click-click on start then target: Requires selecting the active combatant first, which is always the mover — redundant.
- Single click on target with auto-confirm: Risk of accidental moves; two-click adds confirmation.
- Drag from active combatant only: Click-drag from the active combatant's cell is natural but fails if the player clicks an empty reachable cell first. Two-click covers that case.

### 2. Reachable Set Computation in View Model Builder

**Choice:** Compute reachable cells in `buildHudViewModel` using the kernel's `reachable` function with `GridRules` built from the board's `collision` and occupancy (excluding the active combatant).

**Rationale:**
- The `reachable` function is pure and deterministic, taking `GridRules` with `bounds`, `collision`, and `occupancy` (Map<cellIndex, boolean>).
- Occupancy for movement excludes the active combatant's current cell (they can move out of it) but includes all other combatants (living or defeated), matching the kernel's `spendMpToMoveInCombat` occupant check.
- `maxMp` for the player is always 3 (per `startCombat`); the active combatant's `currentMp` is the budget.
- This keeps the view model a pure function of kernel state — no extra input needed.

**Alternatives considered:**
- Compute in input mapper on demand: Would duplicate logic and require passing more context.
- Compute in canvas controller: Mixes rendering concerns with game logic.

### 3. Path Preview Computation

**Choice:** When a target cell is selected (hover or first click), compute the path via `astar` from the active combatant's cell to the target using the same `GridRules`. Show the preview only when the target is in the active combatant's `reachableCells` (computed within `currentMp`) and the path length is at most `currentMp`; otherwise `previewPath` is `[]` and `previewMpCost` is `0`. The mapper refuses to confirm a preview whose path is empty or over budget, and the view entry point only previews reachable, non-active cells while no spell is selected.

**Rationale:**
- `astar` returns the optimal path (Manhattan heuristic, 4-directional). Since `reachable` uses Dijkstra (same edge weights), a cell in `reachableCells` guarantees `astar` finds a path with cost ≤ budget.
- The preview path and its cost (`previewMpCost`) are added to the view model.
- If the target is not reachable, no preview is shown (the cell is not highlighted as reachable).

### 4. Canvas Overlay Rendering

**Choice:** Extend `CanvasController.render(snapshot)` to accept optional overlay data (reachable cells, preview path) via an extended snapshot type or a separate overlay parameter.

**Rationale:**
- The current `CanvasSnapshot` is a pure projection of `CombatState`. Adding overlay data keeps it a render input.
- Two options:
  - A) Extend `CanvasSnapshot` with optional `reachableCells?: Cell[]`, `previewPath?: Cell[]`
  - B) Pass overlays as a second argument to `render()`
- Option A keeps the render call simple and the snapshot self-contained. The snapshot builder (`buildCanvasSnapshot`) can be extended to include overlays when provided.
- Highlights use semi-transparent colored rectangles (distinct from ground tiles). Path preview uses lines connecting cell centers with step-number markers.
- Z-order: overlays are drawn above every ground tile and combatant sprite. `world.sortableChildren` sorts siblings globally, so a fixed low `zIndex` (e.g. 1) is hidden under tiles whose `depthKey * 2` is ≥ 2. The overlays use a `zIndex` strictly greater than the maximum tile/entity slot (`(width * height - 1) * 2 + 1`): reachable = max + 1, preview = max + 2.
- The initial render after fight setup is built from `buildHudViewModel(initialState, null, null)` so the starting reachable overlay is visible immediately.

### 5. Game Loop Integration

**Choice:** Extend `applyKernelCommand` to handle `move` by calling `spendMpToMoveInCombat(state, command.path, state.playerId)`, so the kernel rejects a move received while an enemy is active with `not-active-combatant-turn`.

**Rationale:**
- The existing `applyKernelCommand` already handles `castSpell` and `endTurn` with a tagged-union result.
- `spendMpToMoveInCombat` returns the same result shape (`{ ok, value }` / `{ ok, error }`).
- On success: state updated, log entry added containing the traversed path and the MP cost.
- On error: state unchanged, error logged, returned to view for HUD error display.

**Alternatives considered:**
- Separate `applyMoveCommand` function: Unnecessary; the pattern is identical.

### 6. Command Type Extension

**Choice:** Add `{ readonly kind: 'move'; readonly path: readonly Cell[] }` to `CombatCommand` and `KernelCombatCommand`.

**Rationale:**
- Minimal change to existing union.
- `path` is `Cell[]` (not including the start cell — the active combatant's current position). The kernel's `spendMpToMoveInCombat` expects the path from the first step to the target.
- The input mapper constructs this path from the preview.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| Input mapper complexity grows with two interaction modes | Keep each mode in a small pure function; shared validation for contiguity/reachability |
| Reachable set computation performance on large boards | Boards max 256×256 (kernel-contract); `reachable` is O(cells log cells) with binary heap; budget ≤ 3 for player — negligible |
| Click-drag path may not match `astar` optimal path | Click-drag records the actual dragged cells; validate contiguity and that each step is in `reachableCells`. If valid, use dragged path (player intent). If invalid (non-contiguous or leaves the reachable set), emit no command. |
| Canvas overlay z-ordering with entities | Draw overlays in a separate container between ground and entities, or as children of world with zIndex between ground and entity layers |
| `occupancy` Map creation on every view-model build | Build a `Uint8Array` or `Map<number, boolean>` from `combatantsOnBoard` excluding active combatant; cheap at combat scale (≤ 10 combatants) |
| Two-click confirmation UX ambiguity (click elsewhere to cancel) | Clear visual feedback: preview path shown in distinct color; clicking any non-target cell cancels preview and re-selects if that cell is reachable |

## Migration Plan

1. **Commands** (`input/commands.ts`): Add `move` variant to `CombatCommand`; update `KernelCombatCommand` (auto via `Exclude`).
2. **Input Mapper** (`input/InputMapper.ts`): Add `reachableCells: Set<string>`, `currentMp: number` and `activeCell` to `InputContext`; implement `mapPointer` logic for movement mode (no spell selected, player's turn); add two-click and click-drag handlers that enforce path contiguity, reachable-set membership and the `currentMp` length budget.
3. **HUD View Model** (`hud/view-model.ts`): Add `reachableCells`, `previewPath`, `previewMpCost`, `maxMp` to `HudViewModel`; compute reachable set in `buildHudViewModel` using kernel `reachable`.
4. **Canvas Snapshot** (`canvas/snapshot.ts`): Extend `CanvasSnapshot` with optional `reachableCells`, `previewPath`; update `buildCanvasSnapshot` to accept and include them.
5. **Canvas Controller** (`canvas/CanvasController.ts`): Add overlay rendering in `render()` — reachable highlights and path preview lines/markers.
6. **Game Loop** (`game/game-loop.ts`): Import `spendMpToMoveInCombat`; extend `applyKernelCommand` to handle `move`; add movement log entry in `describeTransition`.
7. **Integration** (`main.tsx` / fight setup): Wire reachable set computation into view model build; pass overlays to canvas controller.

## Open Questions

- None. All decisions are resolvable from existing code and specs.