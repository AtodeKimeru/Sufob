# Proposal

## Why

SUF-10 implements the "See monster groups on the map" requirement (FR-8 from `sufob-mvp.md`). The player must see static monster groups placed on overworld maps, rendered at their anchor positions as defined in Tiled map files. These groups serve as visible encounters the player can approach to trigger combat (FR-9, handled by SUF-14 / `engage-monster-combat`).

The `world-and-encounters` spec already defines the complete contract: map parsing (`mob-groups` object layer → `MobGroupAnchor`), spawn candidate selection, respawn behavior, query API (`queryMobGroups` returning `MobGroupView[]`), and engagement (`engageMobGroup`). The kernel implementation exists in `packages/kernel/src/world/` but has two gaps:
1. No monster template catalog to expand `monsterTemplateIds` into `Character[]` for `MonsterGroup.enemies` (required by `overworld-phase` spec's `OverworldState`)
2. No test coverage for the world module functions

This change closes those gaps so the view layer can query and display visible monster groups.

## What Changes

- **New Capability**: `monster-templates` — a pure TypeScript catalog of monster templates (base stats, level, spells) that the kernel uses to instantiate `Character` enemies from `MobGroupAnchor.monsterTemplateIds`.
- **Modified Capability**: `world-and-encounters` — the existing spec is complete, but the implementation must now construct `MonsterGroup.enemies: Character[]` from templates (currently returns `MobGroupState` with `anchor` only). This is a requirement-level change because `overworld-phase` spec's `OverworldState` requires `MonsterGroup = { id, cell, enemies: Character[] }`.
- **New Tests**: Fixture-driven test file `world-overworld-state.test.ts` covering `createOverworldState`, `queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn`, `isMobGroupAvailable`, `selectSpawnCandidates` using existing fixtures.
- **New Fixture**: `monster-templates.json` defining MVP templates (`goblin`, `goblin-archer`, `orc`, `slime`) matching existing fixture IDs.

## Capabilities

### New Capabilities

- `monster-templates`: Pure TypeScript catalog of monster templates (base stats, level, spells) with deterministic `Character` instantiation. Used by `createOverworldState` to expand `MobGroupAnchor.monsterTemplateIds` into `MonsterGroup.enemies: Character[]`.

### Modified Capabilities

- `world-and-encounters`: The existing spec already requires `MobGroupAnchor.monsterTemplateIds` and `queryMobGroups` returning `monsterTemplateIds`. The implementation must now also construct `OverworldState.monsterGroups` as `MonsterGroup[]` with `enemies: Character[]` per `overworld-phase` spec, using the new `monster-templates` capability. This is a requirement-level change because the runtime type contract changes from `MobGroupState` (anchor-only) to `MonsterGroup` (with instantiated enemies).

## Impact

### Affected Code

- **New**: `packages/kernel/src/monsters/templates.ts` — monster template catalog and `getMonsterTemplate`, `createMonsterCharacter`
- **New**: `packages/kernel/src/monsters/index.ts` — exports
- **Modified**: `packages/kernel/src/world/create-overworld-state.ts` — accept `monsterTemplates` map, construct `MonsterGroup.enemies` from `anchor.monsterTemplateIds`
- **Modified**: `packages/kernel/src/world/types.ts` — add `MonsterGroup` type alias (or import from `overworld-phase` shared types), remove `MobGroupState` if no longer used
- **Modified**: `packages/kernel/src/world/index.ts` — re-export `createOverworldState` with new signature, export monster template functions
- **Modified**: `packages/kernel/src/index.ts` — re-export world and monsters additions
- **New**: `packages/kernel/test/world-overworld-state.test.ts` — fixture-driven tests for world module
- **New**: `fixtures/world/monster-templates.json` — MVP monster templates

### APIs

- `getMonsterTemplate(id: string): MonsterTemplate | undefined`
- `createMonsterCharacter(templateId: string, instanceId: string): Character`
- `createOverworldState(mapRules, player, monsterTemplates): OverworldState` — new required `monsterTemplates` parameter

### Dependencies

- `packages/kernel/src/character/` — uses `Character` type and construction
- `packages/kernel/src/world/events/types.ts` — uses `OverworldState`, `MobGroupView`, `OverworldEvent`
- `packages/kernel/src/map/tiled.ts` — uses `MobGroupAnchor` from parse result
