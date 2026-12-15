# combat-view Specification

## Purpose

The combat-view capability defines the browser presentation and interaction layer for a single fight: how kernel combat state becomes a canvas rendering, a coarse HUD view model, typed input commands, and an ordered game-loop transition. It exists so a user can play a fight end to end in the browser while the view remains a stateless function of kernel state and never owns game rules.

## Requirements

### Requirement: HUD view model is derived solely from kernel state

The view SHALL derive a coarse HUD view model from the current `CombatState` with a pure function that performs no rendering and no mutation. The view model SHALL expose the active combatant's id, current AP, current MP, current and maximum HP, the round number, the list of known spells of the active combatant with their AP costs, and whether each spell is currently castable.

#### Scenario: Active combatant fields are projected

- **WHEN** a `CombatState` is passed to the HUD view-model builder
- **THEN** the returned view model's `activeId`, `ap`, `mp`, `hp`, `maxHp` and `round` equal the active combatant's `currentAp`, `currentMp`, and `character.currentHp`/`maxHp`, plus the state `round`

#### Scenario: Spell castability tracks AP

- **WHEN** the active combatant has 3 AP and knows a spell costing 3 AP and a spell costing 4 AP
- **THEN** the first spell is marked castable and the second is marked not castable in the view model

#### Scenario: Builder does not mutate input

- **WHEN** the HUD view-model builder is called twice with the same `CombatState`
- **THEN** it returns deeply equal view models and the input state is unchanged

### Requirement: Canvas rendering is a stateless function of kernel state

The canvas controller SHALL render the combat grid and combatant display objects from a `CombatState` snapshot and the map dimensions, using the view `projection` module for all coordinate transforms, and SHALL hold no game state on display objects. Re-rendering from the same snapshot SHALL produce the same visual layout.

#### Scenario: Grid is drawn to the state bounds

- **WHEN** the canvas controller renders a state whose board is `width` by `height`
- **THEN** it draws exactly `width × height` ground tiles positioned by `projection.gridToScreen`

#### Scenario: Each combatant is positioned by the projection

- **WHEN** a combatant stands on cell `(x, y)`
- **THEN** its sprite is placed at `projection.gridToScreen({ x, y })` and its depth order is `projection.depthKey({ x, y })`

#### Scenario: Rendering rebuilds from snapshot after events

- **WHEN** the controller is asked to render a new snapshot after a kernel event batch
- **THEN** display object positions, HP text and AP/MP text match the new snapshot only

### Requirement: Screen input maps to typed kernel commands

The view SHALL map pointer and keyboard input to typed combat commands through `projection.screenToGrid` and a pure input mapper. The input mapper SHALL NOT validate game rules; it only chooses a command from the current selection state and the picked cell.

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

### Requirement: Game loop applies commands and runs the enemy turn

The view SHALL provide a game-loop transition that, given the current `CombatState` and one typed command, applies the command to the kernel, then if the fight is still ongoing and the active combatant is an enemy, applies one deterministic enemy-AI turn, and returns the resulting state, appended log entries, and an outcome of `ongoing`, `player-win` or `player-loss`. The loop SHALL append one log entry per applied kernel action.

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
