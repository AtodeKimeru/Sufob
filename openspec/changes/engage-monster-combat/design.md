# Design

## Context

The project has a pure-TypeScript simulation kernel with a combat phase (`packages/kernel/src/combat/`) that provides `startCombat`, `endTurn`, `castSpell`, `runEnemyTurn`, and `evaluateCombat`. The grid module provides `Cell`, `MapRules`, pathfinding, and `parseTiledMap`/`createMapRegistry`. The progression module provides `Character` and spell/item catalogs. There is no overworld phase yet — this change introduces it.

## Goals / Non-Goals

**Goals:**
- Create `packages/kernel/src/overworld-phase/` with `OverworldState`, `EngageMonster` command, and `engageMonster` transition function.
- The `engageMonster` function selects a combat map from the registry, computes spawn cells, and calls existing `startCombat`.
- All logic is pure, deterministic, integer-only, and follows the kernel's error envelope pattern.

**Non-Goals:**
- Overworld movement, screen transitions, or map loading (separate tickets).
- View layer integration (combat-view already renders `CombatState`).
- Save/load of `OverworldState` (separate ticket).

## Decisions

### 1. New module location: `packages/kernel/src/overworld-phase/`
**Rationale**: Follows existing kernel structure (combat/, grid/, progression/, etc.). Keeps phase boundary code together.
**Alternative considered**: Put in `packages/kernel/src/overworld/` — rejected because "phase" clarifies this is a state machine phase, not a map system.

### 2. `OverworldState` shape
```typescript
type OverworldState = {
  readonly player: Character;
  readonly currentMapId: string;
  readonly monsterGroups: ReadonlyArray<MonsterGroup>;
};

type MonsterGroup = {
  readonly id: string;
  readonly cell: Cell;
  readonly enemies: ReadonlyArray<Character>;
};
```
**Rationale**: Minimal state for the engagement transition. `cell` uses existing `grid.Cell`. `enemies` are full `Character` objects (from progression catalog or generated) so `startCombat` receives ready-to-place combatants.

### 3. `EngageMonster` command
```typescript
type EngageMonster = {
  readonly type: "engage-monster";
  readonly monsterGroupId: string;
};
```
**Rationale**: Single-field command matches kernel pattern (commands are discriminated unions by `type`). Carries only what the transition needs.

### 4. Combat map selection algorithm
Prefix match on `currentMapId` against combat map `mapId` (e.g., "forest" → "forest-combat-*"), falling back to first combat map in registry order. Uses UTF-16 code unit comparison (`<`/`>`).
**Rationale**: Deterministic, no randomness, traceable. Prefix convention matches Tiled map naming (ADR-002).

### 5. Spawn cell selection
Player: first `teamASpawns` cell (by `y, x`) with `collision === 0`. Enemies: `teamBSpawns` cells assigned in ascending enemy `id` order, each taking first free cell.
**Rationale**: Deterministic, uses existing `startCombat` placement validation. If insufficient spawns, `startCombat` returns its existing placement errors.

### 6. `engageMonster` return type
```typescript
type EngageMonsterResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: "monster-group-not-found" | "no-combat-map" | "invalid-combat-map" };
```
**Rationale**: Matches kernel's tagged-union error envelope. `"invalid-combat-map"` wraps `startCombat`'s board creation errors (`invalid-map-class`, `invalid-dimensions`, `collision-length-mismatch`).

## Risks / Trade-offs

- [Risk] Map registry might have no combat maps → Mitigation: `"no-combat-map"` error is explicit; caller can handle.
- [Risk] Spawn cells exhausted → Mitigation: `startCombat` returns `occupied-cell` / `out-of-bounds` / `blocked-cell`; propagated as `"invalid-combat-map"`.
- [Risk] `MonsterGroup.enemies` might not match combat map's team B spawn count → Mitigation: `startCombat` validates placement; error propagates.
- [Trade-off] `OverworldState` does not include party members (single-player only per constraints) → No multi-character party support in this change.

## Migration Plan

1. Create `packages/kernel/src/overworld-phase/` with types, command, and `engageMonster` function.
2. Add unit tests for each scenario in the spec delta.
3. Export from `packages/kernel/src/index.ts`.
4. No migration needed — new module, no existing callers.

## Open Questions

None — all decisions resolved by spec and existing kernel patterns.
