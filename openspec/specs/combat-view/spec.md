# combat-view Specification

## Purpose

The combat-view capability defines the browser presentation and interaction layer for a single fight: how kernel combat state becomes a canvas rendering, a coarse HUD view model, typed input commands, and an ordered game-loop transition. It exists so a user can play a fight end to end in the browser while the view remains a stateless function of kernel state and never owns game rules.

## Requirements

### Requirement: HUD view model is derived solely from kernel state

The view SHALL derive a coarse HUD view model from the current `CombatState` with a pure function that performs no rendering and no mutation. The view model SHALL expose the active combatant's id, current AP, current MP, current and maximum HP, the round number, the list of known spells of the active combatant with their AP costs, and whether each spell is currently castable. The view model SHALL also expose the active combatant's `currentMp` and `maxMp` (always 3 for player), the set of reachable cells within current MP, and the currently previewed path (if any) with its MP cost.

#### Scenario: Active combatant fields are projected

- **WHEN** a `CombatState` is passed to the HUD view-model builder
- **THEN** the returned view model's `activeId`, `ap`, `mp`, `hp`, `maxHp` and `round` equal the active combatant's `currentAp`, `currentMp`, and `character.currentHp`/`maxHp`, plus the state `round`

#### Scenario: Spell castability tracks AP

- **WHEN** the active combatant has 3 AP and knows a spell costing 3 AP and a spell costing 4 AP
- **THEN** the first spell is marked castable and the second is marked not castable in the view model

#### Scenario: Builder does not mutate input

- **WHEN** the HUD view-model builder is called twice with the same `CombatState`
- **THEN** it returns deeply equal view models and the input state is unchanged

#### Scenario: HUD view model includes MP and reachable cells

- **WHEN** a `CombatState` where the active combatant has `currentMp: 3` is passed to the HUD view-model builder
- **THEN** the returned view model includes `currentMp: 3`, `maxMp: 3`, and `reachableCells` containing exactly the cells the active combatant can reach within 3 MP (using the grid `reachable` function with the board's collision and occupancy, excluding the active combatant's own cell from occupancy)

#### Scenario: HUD view model includes preview path and its cost

- **WHEN** the player has selected a reachable target cell and a path preview is active
- **THEN** the returned view model includes `previewPath: Cell[]` and `previewMpCost: number` equal to the path length

#### Scenario: Preview target outside the reachable set yields an empty preview

- **WHEN** the preview target is blocked, occupied by another combatant, the active combatant's own cell, or not reachable within the active combatant's `currentMp`
- **THEN** the returned view model has `previewPath: []` and `previewMpCost: 0`

#### Scenario: Reachability and preview occupancy match the kernel

- **WHEN** a defeated combatant still occupies a board cell
- **THEN** that cell is treated as occupied for both `reachableCells` and `previewPath` (matching `spendMpToMoveInCombat`, which rejects any non-active occupant)

### Requirement: Canvas rendering is a stateless function of kernel state

The canvas controller SHALL render the combat grid and combatant display objects from a `CombatState` snapshot and the map dimensions, using the view `projection` module for all coordinate transforms, and SHALL hold no game state on display objects. Re-rendering from the same snapshot SHALL produce the same visual layout. The renderer SHALL also draw the reachable-set overlay and the path preview when present in the view model, layered above ground tiles and combatant sprites.

#### Scenario: Grid is drawn to the state bounds

- **WHEN** the canvas controller renders a state whose board is `width` by `height`
- **THEN** it draws exactly `width × height` ground tiles positioned by `projection.gridToScreen`

#### Scenario: Each combatant is positioned by the projection

- **WHEN** a combatant stands on cell `(x, y)`
- **THEN** its sprite is placed at `projection.gridToScreen({ x, y })` and its depth order is `projection.depthKey({ x, y })`

#### Scenario: Rendering rebuilds from snapshot after events

- **WHEN** the controller is asked to render a new snapshot after a kernel event batch
- **THEN** display object positions, HP text and AP/MP text match the new snapshot only

#### Scenario: Reachable cells are highlighted as an overlay

- **WHEN** the view model contains a non-empty `reachableCells` set
- **THEN** the renderer draws a semi-transparent highlight on each cell in `reachableCells` using `projection.gridToScreen` for positioning, distinct from ground tiles and combatant sprites

#### Scenario: Overlays render above tiles and combatant sprites

- **WHEN** the renderer draws the reachable-cell or preview-path overlays
- **THEN** each overlay has a depth order strictly greater than every ground tile and every combatant sprite, so no tile with a higher cell index can cover an overlay

#### Scenario: Preview path is drawn with step markers

- **WHEN** the view model contains a non-empty `previewPath`
- **THEN** the renderer draws a line connecting the centers of consecutive cells in `previewPath` and places a step-number marker at each cell, using `projection.gridToScreen` for positioning

#### Scenario: Initial render shows the reachable overlay

- **WHEN** the fight finishes booting with the starting state
- **THEN** the first canvas render includes the starting state's `reachableCells` overlay rather than empty overlay arrays

### Requirement: Screen input maps to typed kernel commands

The view SHALL map pointer and keyboard input to typed combat commands through `projection.screenToGrid` and a pure input mapper. The input mapper SHALL NOT decide game outcomes (AP, damage, turn ownership, line of sight) and never mutates kernel state; it chooses a command from the current selection state, the picked cell, and the precomputed movement context (`reachableCells`, `activeCell`, `currentMp`). Before emitting a `move` command the input mapper SHALL validate the structural path preconditions: contiguous 4-directional steps starting adjacent to the active cell, every step inside `reachableCells`, and path length no greater than `currentMp`. The command union SHALL include a `move` variant that carries a `Cell[]` path from the active combatant's current position to a target cell. The view entry point SHALL wire canvas `pointerdown`, `pointermove` and `pointerup` events so that a click-drag gesture from the active combatant's cell through adjacent reachable cells updates the preview path and emits a `move` command on release.

#### Scenario: Clicking a grid cell picks that cell

- **WHEN** a pointer event at pixel `(px, py)` inside the board is mapped for grid selection
- **THEN** the input mapper returns the integer cell from `screenToGrid(px, py)`

#### Scenario: Clicking outside the board is ignored

- **WHEN** a pointer event maps to `null` from `screenToGrid`
- **THEN** the input mapper returns no command

#### Scenario: A spell plus a target produces a cast command

- **WHEN** a spell id is selected and the player clicks a cell occupied by a living enemy
- **THEN** the input mapper returns a `castSpell` command carrying that spell id and that target combatant id

#### Scenario: End-turn key produces an end-turn command

- **WHEN** the end-turn key is pressed
- **THEN** the input mapper returns an `endTurn` command

#### Scenario: Two-click path selection produces a move command

- **WHEN** no spell is selected, the player clicks a reachable free cell, then clicks it again (or confirms) while the path preview is shown
- **THEN** the input mapper returns a `move` command carrying the computed path from the active combatant's position to that target cell

#### Scenario: Click-drag path selection produces a move command

- **WHEN** no spell is selected, the player presses on the active combatant's cell, drags through adjacent free cells to a target cell, and releases
- **THEN** the input mapper returns a `move` command carrying the contiguous path from start to release cell

#### Scenario: Move command path is validated for contiguity and reachability before emission

- **WHEN** the input mapper constructs a `move` command
- **THEN** the path is a `Cell[]` where each step is adjacent (4-directional) to the previous, the first step is adjacent to the active combatant's current cell, all cells are in-bounds and not blocked by collision or occupancy, and the path length does not exceed the active combatant's `currentMp`

#### Scenario: Confirming an unreachable or blocked preview target emits no command

- **WHEN** the mapper is in preview mode and the player clicks a `previewTarget` whose preview path is empty, longer than `currentMp`, or whose target is not in `reachableCells`
- **THEN** the input mapper returns no command and the preview is not confirmed

#### Scenario: Click-drag path longer than current MP emits no command

- **WHEN** the player drags through contiguous cells that are individually in `reachableCells` but the path visits more cells than the active combatant's `currentMp`
- **THEN** the input mapper returns no command on release

#### Scenario: Click-drag in the view updates the preview and emits on release

- **WHEN** the player presses on the active combatant's cell, moves the pointer through adjacent reachable cells, and releases on the last reachable cell
- **THEN** the entry point shows the dragged path as the preview while dragging and emits a `move` command carrying that dragged path on release

### Requirement: Game loop applies commands and runs the enemy turn

The view SHALL provide a game-loop transition that, given the current `CombatState` and one typed command, applies the command to the kernel, then if the fight is still ongoing and the active combatant is an enemy, applies one deterministic enemy-AI turn, and returns the resulting state, appended log entries, and an outcome of `ongoing`, `player-win` or `player-loss`. The loop SHALL append one log entry per applied kernel action. A rejected kernel command SHALL append an error log entry and leave the state unchanged. The command union handled by the loop includes `move`, `castSpell`, and `endTurn`. A `move` command is applied by calling the kernel's `spendMpToMoveInCombat` with the state, the path from the command, and the player's combatant id as the mover, so a `move` received while an enemy is active is rejected with `not-active-combatant-turn`. The movement log entry SHALL include the traversed path and the MP cost of the move.

#### Scenario: Player cast reduces AP and records a log line

- **WHEN** the loop applies a `castSpell` command for a known spell the player can afford
- **THEN** the resulting active AP equals the previous AP minus the spell cost, and the log gains a cast entry

#### Scenario: Enemy turn runs automatically after the player ends turn

- **WHEN** the loop applies an `endTurn` command while the next living combatant is an enemy
- **THEN** the returned state reflects the enemy's chosen action and the log gains the corresponding entries

#### Scenario: Victory is reported when all enemies are defeated

- **WHEN** applying a command leaves every enemy combatant at 0 HP
- **THEN** the loop returns outcome `player-win`

#### Scenario: Defeat is reported when the player is defeated

- **WHEN** applying a command leaves the player combatant at 0 HP
- **THEN** the loop returns outcome `player-loss`

#### Scenario: Player move command spends MP and updates position

- **WHEN** the loop applies a `move` command with a valid path of length N
- **THEN** the kernel's `spendMpToMoveInCombat` is called with the state and path, the resulting active combatant's `currentMp` is reduced by N, their position is the last cell of the path, and the log gains a movement entry with the path and MP cost

#### Scenario: Invalid move command returns an error and does not mutate state

- **WHEN** the loop applies a `move` command whose path is invalid (non-contiguous, out of bounds, blocked, occupied, or exceeds MP)
- **THEN** `spendMpToMoveInCombat` returns an error, the state is unchanged, the loop returns the original state with an error indicator, and the log gains an error entry

#### Scenario: Move command is only accepted on the player's turn

- **WHEN** the active combatant is an enemy and a `move` command is received
- **THEN** the loop rejects the command with `not-active-combatant-turn` and the state is unchanged
