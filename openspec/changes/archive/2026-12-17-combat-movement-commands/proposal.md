# Proposal

## Why

The player needs to move their character during combat using Movement Points (MP). The kernel already provides `spendMpToMoveInCombat` (in `kernel-contract`), but the combat view layer lacks the command types, input mapping, path preview, and HUD integration to let the player actually use it. Without this, combat is static — the player can only cast spells or end turn.

## What Changes

- **Modified Capability**: `combat-view` — add movement command support:
  - New `move` command type in the kernel command union (referencing the existing `spendMpToMoveInCombat` function)
  - Input mapper: click-drag or click-click to define a path, showing reachable cells and path preview
  - HUD view model: expose current MP, reachable cells and the preview path cost
  - Game loop: apply `move` command through `spendMpToMoveInCombat`, update state, re-render
- **Modified Capability**: `kernel-contract` — no new requirements; the `spendMpToMoveInCombat` function already exists with full validation. The delta spec will document the command binding so the call site is traceable.

## Capabilities

### New Capabilities

- None

### Modified Capabilities

- `combat-view`: Add movement command type, input mapping for path selection (click-drag or two-click), reachable-set preview, MP display in HUD, and game-loop integration for `move` commands. This connects the existing `spendMpToMoveInCombat` kernel function to the view.
- `kernel-contract`: No requirement changes. The delta spec records how the view's `move` command binds to `spendMpToMoveInCombat` with the selected path, so future readers can trace the call site without guessing.

## Impact

- **Code**: `packages/view/src/` — `input/` (commands, mapper), `hud/` (view model, log), `canvas/` (snapshot, controller), `game/` (game loop, log) and `main.tsx` wiring.
- **APIs**: `CombatCommand` union gains `move` variant; `HUDViewModel` gains `currentMp`, `maxMp`, `reachableCells`, `previewPath`.
- **Dependencies**: Uses existing `kernel-contract` (`spendMpToMoveInCombat`), `grid` (`reachable`, `astar`, `Cell`), `combat-view` (existing rendering and loop).
- **Systems**: Combat view (input, HUD, loop), kernel (existing movement function).