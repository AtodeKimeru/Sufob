# Design

## Context

The project has a working combat simulation (SUF-52) with a 6×6 arena, deterministic turn-based combat, spell casting, and enemy AI. The kernel provides:
- `grid` capability: Cell/GridBounds types, A* pathfinding, Dijkstra reachable set, Supercover LoS, Tiled map parser for combat maps
- `kernel-contract` capability: Combat state, board, placement, turn order, combat initialization, command/event envelopes
- `combat-view` capability: PixiJS v8 canvas, React HUD, input mapper, game loop

ADR-002 §5 F8 specifies the overworld mob-group layer as a prerequisite for SUF-10 (Monsters on map) and SUF-14 (Engage monster group to start combat). The Tiled parser already handles combat maps with 6 required layers; it needs to accept overworld maps with the optional `mob-groups` object layer.

## Goals / Non-Goals

**Goals:**
- Extend `parseTiledMap` to parse `mob-groups` object layer on overworld maps into `MobGroupAnchor[]`
- Add `world-and-encounters` module with `OverworldState`, `MobGroupState`, and pure functions for spawn selection, respawn tracking, engagement, and turn advancement
- Extend `kernel-contract` command/event envelopes with `queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn`, `MobGroupEngaged`, `OverworldStateChanged`
- Add fixtures for all new parsing, selection, respawn, and engagement scenarios

**Non-Goals:**
- Monster template catalog or stats (future: `monster-templates` capability)
- Overworld player movement (SUF-5, separate)
- View layer rendering of mob groups (future: `view-developer` work)
- Save/load of overworld state (ADR-003, separate)
- Combat map transition animation (view-only)

## Decisions

### 1. MobGroupAnchor lives in MapRules, not a separate registry

**Rationale:** Anchors are static map content, like exits and spawns. They belong in `MapRules` so the parser validates them once at load time. The `MapRegistry` already cross-validates exits; we reuse it for `groupId → combat mapId` lookup.

**Alternative considered:** Separate `MobGroupRegistry` — rejected because it duplicates the mapId→MapRules lookup and adds a new content boundary.

### 2. selectSpawnCandidates uses target combat map's teamASpawns

**Rationale:** ADR-002 §2.4 says spawn points are on the combat map. The overworld anchor only references the combat map by `groupId`. This keeps spawn geometry on the combat map where it belongs.

**Alternative considered:** Store spawn offsets on the anchor — rejected because it ties overworld content to combat map geometry and makes map authoring harder.

### 3. Respawn timer decrements on advanceOverworldTurn, not real time

**Rationale:** Determinism requirement (ADR-000 §2.5). Overworld time advances only when the player takes an action that advances the turn (moving, waiting, exiting combat). No `Date.now` or timers.

**Alternative considered:** Real-time respawn — rejected as non-deterministic and unsuitable for single-player turn-based game.

### 4. engageMobGroup returns combat setup data, does not start combat

**Rationale:** Separation of concerns. The kernel returns `{ combatMapId, spawnCandidates, playerStartCell }` and emits `MobGroupEngaged`. The view (or a higher-level orchestrator) calls `startCombat` with that data. This keeps `engageMobGroup` pure and testable.

**Alternative considered:** engageMobGroup internally calls startCombat — rejected because it mixes overworld and combat boundaries and makes the function impure (returns CombatState instead of engagement data).

### 5. MobGroupEngaged event carries spawnCandidates for the view

**Rationale:** The view needs to know where enemies will spawn to show the transition correctly. Including `spawnCandidates` in the event avoids a second query.

### 6. OverworldStateChanged emits per-group, not batched

**Rationale:** Simpler for the view to handle one event per group becoming available. The view can batch-render if needed.

**Alternative considered:** Single event with array of groups — rejected because it complicates the event type and most turns will have 0 or 1 group available.

### 7. Error precedence in engageMobGroup: not-found → unavailable → combat-map → spawns → player

**Rationale:** Fail fast on input validity before checking state. "not-found" is a programming/content error; "unavailable" is a game state; "combat-map-not-found" is a content link error; "no-spawn-candidates" is a combat map authoring error; "player-defeated" is a runtime state.

### 8. Monster template IDs are strings, validated at engagement

**Rationale:** Monster templates don't exist yet. Using strings keeps the overworld layer decoupled. Validation happens when the combat map is loaded and enemies are instantiated.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| Circular dependency: world imports grid (MapRules), grid imports world (MobGroupAnchor) | MobGroupAnchor type defined in `kernel-contract` or a shared `types.ts`; grid parser imports only the type, world imports grid functions |
| Content authoring complexity: anchor groupId must match combat mapId exactly | Registry validation catches mismatches at load time; fixtures document the contract |
| Spawn candidate clamping: fewer free spawns than monsters | Spec clamps to available cells; engagement fails with "no-spawn-candidates" if zero |
| Respawn timer granularity: what counts as an "overworld turn"? | Only `advanceOverworldTurn` advances timers; player movement on the overworld map calls it |
| View needs to know mob group facing direction for sprite | `direction` field on anchor defaults to "S"; view reads it |

## Migration Plan

1. Add `MobGroupAnchor` type to `kernel-contract` (or shared types)
2. Extend `MapRules` with `mobGroupAnchors: readonly MobGroupAnchor[]`
3. Extend `parseTiledMap` in `grid` to parse `mob-groups` layer
4. Create `world-and-encounters` module with types and pure functions
5. Extend `kernel-contract` command/event envelopes
6. Write fixtures under `fixtures/world/`
7. Implement parser changes, world functions, and envelope extensions
8. Run `pnpm verify` twice consecutively
9. Archive change

## Open Questions

- **Monster template catalog location:** Will live in a future `monster-templates` capability. For now, template IDs are opaque strings.
- **Overworld player movement integration:** `advanceOverworldTurn` will be called by the movement system (SUF-5). The exact integration point is TBD but the function signature is fixed.
- **Initial overworld state creation:** Need a `createOverworldState(mapRegistry, startMapId, startCell)` function. Not in current specs; will be added when SUF-5/SUF-10 land.
