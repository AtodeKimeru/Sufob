# Proposal

## Why

The player needs to transition from overworld exploration to turn-based combat when interacting with a monster group. This is the core gameplay loop entry point: exploration leads to combat, which leads to rewards and progression. Without this transition, the combat system exists in isolation and cannot be reached from the overworld.

## What Changes

- **New Capability**: `overworld-phase` — the overworld phase state machine and its transition to combat. This capability owns the phase boundary: the `OverworldState` type, the `EngageMonster` command, and the deterministic function that produces a `CombatState` from an overworld encounter.
- **Modified Capability**: `kernel-contract` — the `startCombat` function already exists and is called by the overworld phase to begin a fight. No new kernel-contract requirements; the existing `startCombat` contract is sufficient. The delta spec will document how the overworld phase uses it (enemy group composition, spawn cell selection, map selection) so the contract's call sites are traceable.

## Capabilities

### New Capabilities

- `overworld-phase`: The overworld phase state machine, `OverworldState`, the `EngageMonster` command, and the pure function that builds `CombatState` from an overworld encounter (monster group, combat map, spawn cells). This capability covers the phase boundary only; combat rules remain in `kernel-contract` and `grid`.

### Modified Capabilities

- `kernel-contract`: No requirement changes. The delta spec records how the overworld phase calls `startCombat` with enemy group composition, selected combat map, and spawn cells derived from the overworld encounter, so future readers can trace the call site without guessing.

## Impact

- **Code**: New `packages/kernel/src/overworld-phase/` module (types, command, transition function). New delta spec under `openspec/specs/kernel-contract/` referencing the existing `startCombat` contract. New main spec under `openspec/specs/overworld-phase/`.
- **APIs**: `EngageMonster` command type added to kernel boundary; `startCombat` called with enemy group data.
- **Dependencies**: None new. Uses existing `kernel-contract` (`startCombat`, `MapRules`), `grid` (`Cell`, `MapRules`), `progression` (enemy character data), `character-creation` (player character shape).
- **Systems**: Overworld phase (new), combat phase (existing), save/load (later), view (later — combat-view already renders a `CombatState`).
