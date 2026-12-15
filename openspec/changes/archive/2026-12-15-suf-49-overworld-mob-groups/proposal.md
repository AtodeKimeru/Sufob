# Proposal

## Why

This change implements ADR-002 F8: Overworld map rules and mob-group layer, which specifies the `mapClass: "overworld"` contract, the `mob-groups` object layer schema and parsing, static monster group positions, spawn candidate rules, and respawn behaviors. This is a prerequisite for SUF-10 (Monsters on map) and SUF-14 (Engage monster group to start combat). The overworld layer allows players to see and interact with monster groups on the map, enabling the transition from exploration to turn-based combat.

## What Changes

- Add `world-and-encounters` capability (new) with overworld map rules, mob-group layer, spawn selection, and respawn behavior
- Extend `grid` capability (modified) - the Tiled parser in `grid` needs to accept the `mob-groups` object layer on overworld maps
- Extend `kernel-contract` capability (modified) - add commands/events for overworld state, mob-group interaction, and combat engagement

## Capabilities

### New Capabilities
- `world-and-encounters`: Overworld map rules, mob-group object layer, monster group positions, spawn candidate selection, respawn behavior, and engagement commands/events

### Modified Capabilities
- `grid`: Tiled parser accepts `mob-groups` object layer on overworld maps; no requirement changes to pathfinding/LoS
- `kernel-contract`: New commands/events for overworld state, mob-group queries, and combat engagement

## Impact

- `packages/kernel/src/map/tiled.ts`: Extend parser to validate `mob-groups` object layer on overworld maps
- `packages/kernel/src/world/`: New world state and encounter modules
- `fixtures/world/`: New fixtures for mob-group parsing, spawn selection, respawn, and registry validation
- New commands: `queryMobGroups`, `engageMobGroup`
- New events: `MobGroupEngaged`, `OverworldStateChanged`
