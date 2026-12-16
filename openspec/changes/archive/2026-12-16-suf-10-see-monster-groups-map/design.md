# Design

## Context

The `world-and-encounters` spec (in `openspec/specs/world-and-encounters/spec.md`) already defines the complete contract for overworld mob groups: map parsing, spawn candidate selection, respawn behavior, query API, and engagement. The kernel implementation exists in `packages/kernel/src/world/` with all functions implemented.

However, two gaps exist:
1. **No monster template catalog**: The `overworld-phase` spec requires `OverworldState.monsterGroups: MonsterGroup[]` where `MonsterGroup = { id, cell, enemies: Character[] }`. The current `createOverworldState` returns `MobGroupState` with only the `anchor` reference, not expanded `Character` enemies. A `monster-templates` capability is needed to instantiate `Character` enemies from `MobGroupAnchor.monsterTemplateIds`.
2. **No test coverage**: The world module had no test file. The fixtures `mob-group-parsing.json` and `monster-templates.json` cover map parsing and the template catalog; the six legacy fixtures that serialized the pre-change `OverworldState` shape (`query-mob-groups.json`, `engage-mob-group.json`, `advance-overworld-turn.json`, `events.json`, `mob-group-respawn.json`, `spawn-candidate-selection.json`) are RETIRED (deleted) in this change. Tests are self-contained in `world-overworld-state.test.ts` and `world-overworld-playtest.test.ts`.

The `Character` type (in `packages/kernel/src/character/character.ts`) has fields: `id`, `name`, `level`, `experience`, `attack`, `defense`, `speed`, `vitality`, `maxHp`, `currentHp`, `maxMp`, `currentMp`, `availableStatPoints`, `spells`, `equipment`, `inventory`. Monster templates need to provide base values for these.

## Goals / Non-Goals

**Goals:**
- Add `monster-templates` capability: a pure TypeScript catalog (`packages/kernel/src/monsters/templates.ts`) with MVP templates (`goblin`, `goblin-archer`, `orc`, `slime`) and functions `getMonsterTemplate(id)`, `createMonsterCharacter(templateId, instanceId)`.
- Update `createOverworldState` to accept `monsterTemplates` map and construct `MonsterGroup.enemies: Character[]` with deterministic IDs (`${groupId}-${index}`).
- Align `OverworldState` with `overworld-phase` spec: use `monsterGroups: MonsterGroup[]` (with `enemies`) instead of `mobGroups: MobGroupState[]` (with `anchor` only).
- Add fixture-driven test file `packages/kernel/test/world-overworld-state.test.ts` using existing fixtures + new `monster-templates.json`.
- Wire exports through `world/index.ts` and `kernel/index.ts`.

**Non-Goals:**
- View layer rendering (PixiJS sprites, React HUD tooltips) -- separate ticket.
- Combat engagement logic changes -- SUF-14 already handles `engageMonster` transition.
- Dynamic/roaming mob groups -- MVP is static only (SP-04).

## Decisions

### 1. MonsterTemplate structure mirrors Character base stats
**Decision**: `MonsterTemplate` contains `id`, `level`, `stats: BaseStats` (36 integer fields: `hp`, `mp`, `ap`, `wp`, `mpMax`, `apMax`, `wpMax`, initiative/prospecting/wisdom/vitality/strength/intelligence/chance/agility, dodge/tackle/damage/resistance/bonus fields), and `spells: readonly string[]`.

**Rationale**: `createMonsterCharacter` maps `stats` into `Character`: `maxHp = stats.hp`, `currentHp = stats.hp`, `maxMp = stats.mpMax`, `currentMp = stats.mp`, `currentAp = stats.ap`, `currentWp = stats.wp`, `attack = stats.strength`, `defense = stats.agility`, `speed = stats.agility`, `vitality = stats.vitality`, `id = instanceId`, `name = \`${templateId}-${instanceId}\``, `level = template.level`, `experience = 0`, `availableStatPoints = 0`, `spells = template.spells`, `equipment = {}`, `inventory = []`, `templateId`, `team = "B"`, `isPlayer = false`, `spellXp = {}`, `position = { x: 0, y: 0 }`. This keeps templates minimal and Character construction deterministic.

**Alternative considered**: Store full `Character` in template and clone. Rejected because `Character` has `id`/`name` which must be per-instance, and `currentHp`/`currentMp` which reset on spawn.

### 2. Monster catalog is a `Map<string, MonsterTemplate>` not a module-level const
**Decision**: Export `const monsterTemplates: Map<string, MonsterTemplate>` and `getMonsterTemplate(id)`, `createMonsterCharacter(templateId, instanceId)`.

**Rationale**: Map allows O(1) lookup, easy to extend, and `getMonsterTemplate` returns `MonsterTemplate | undefined` for graceful error handling in `createOverworldState`. Module-level const array would require linear search.

**Alternative considered**: Array + `find`. Rejected for O(n) lookup and no clear benefit given small catalog size.

### 3. `createOverworldState` signature change: add required `monsterTemplates` parameter
**Decision**: Change from `createOverworldState(mapRegistry, startMapId, startCell)` to `createOverworldState(mapRules, player, monsterTemplates)` returning `{ ok: true, value: OverworldState } | { ok: false, error: "unknown-monster-template" }`.

**Rationale**: 
- Takes `MapRules` directly (not registry + mapId) because caller already has parsed rules from `parseTiledMap`.
- Takes `player: Character` (not startCell) because `OverworldState` needs full player character.
- Returns error envelope (not throws) per kernel contract.
- Returns `{ ok, value }` envelope for consistency with `engageMobGroup`, `selectSpawnCandidates`.

**Alternative considered**: Keep registry + mapId, look up inside. Rejected because it couples to registry and hides the fact that only one map's rules are used.

### 4. `OverworldState` type alignment with `overworld-phase` spec
**Decision**: Replace `MobGroupState` (with `anchor`) with `MonsterGroup` (with `enemies: Character[]`) in `OverworldState.monsterGroups`. Keep respawn timer tracking separate (internal to world module, not on `MonsterGroup`).

**Rationale**: `overworld-phase` spec explicitly requires `monsterGroups: MonsterGroup[]` with `enemies: Character[]`. The world module's `MobGroupState` was an internal representation that doesn't match the cross-capability contract. Respawn timer is tracked in a parallel `Map<string, number>` keyed by `groupId` inside the world module's closure, or as a separate field in a wrapper returned by `createOverworldState`. Since `OverworldState` is frozen and pure, timer updates happen via `advanceOverworldTurn` returning new state.

**Alternative considered**: Add `respawnTimer` to `MonsterGroup`. Rejected because `MonsterGroup` is defined in `overworld-phase` spec and shared across capabilities; respawn is a `world-and-encounters` concern.

### 5. Deterministic enemy IDs: `${groupId}-${index}`
**Decision**: `createMonsterCharacter(templateId, \`${anchor.groupId}-\${index}\`)`

**Rationale**: Matches `overworld-phase` spec's deterministic spawn cell selection (by ascending enemy `id` order). Using index within `monsterTemplateIds` (which is ordered as parsed from Tiled, sorted by anchor `(y, x)`) ensures stable, predictable IDs across runs.

### 6. Test file pattern mirrors `map-tiled.test.ts`
**Decision**: `world-overworld-state.test.ts` imports fixtures with `with: { type: 'json' }`, defines case types, loops through cases calling functions and asserting with `expect`.

**Rationale**: Consistent with existing kernel test patterns. Fixtures already exist for all requirements.

### 7. `Character` interface extended for monster characters
**Decision**: Extend the `Character` interface in `packages/kernel/src/character/character.ts` with the fields required by `createMonsterCharacter`. Do **not** create a separate `EnemyCharacter`/`superset` type, and do **not** keep `Character` unchanged.

**Rationale**: The `monster-templates` spec delta explicitly requires `createMonsterCharacter(templateId, instanceId)` to return a `Character`. A separate superset type would contradict that requirement and force combat code (which expects `team`/`isPlayer` on any combatant) to handle two character shapes. Extending `Character` keeps a single combatant type shared by the player character and enemies, which is what combat command handlers need.

**Fields added to `Character`:**

| Field | Type | Notes |
|-------|------|-------|
| `templateId` | `string \| undefined` | Template the monster was instantiated from; `undefined` for player characters. The spec delta says `string` on the monster return, which is always satisfied for monsters; the shared interface allows `undefined` for player. |
| `team` | `"A" \| "B"` | Combat side. Player = `"A"`, monsters = `"B"`. |
| `isPlayer` | `boolean` | `true` for the player character, `false` for monsters. |
| `currentAp` | `number` | Current action points in combat. |
| `currentWp` | `number` | Current Wakfu points in combat. |
| `spellXp` | `Record<string, number>` | Per-spell experience; `{}` for freshly spawned monsters. |
| `position` | `{ x: number; y: number }` | Logical orthogonal grid cell (integer coords only; no pixels/diamonds/staggered indices). |

**Existing field mappings (NOT added as duplicates):**
- `xp` → existing `experience: number` (spec's `xp: 0` maps to `experience = 0`).
- `knownSpells` → existing `spells: readonly SpellId[]` (spec's `knownSpells` maps to `spells`).
- `currentHp`, `currentMp`, `maxHp`, `maxMp`, `level`, `id`, `name`, `attack`, `defense`, `speed`, `vitality`, `equipment`, `inventory` — all already exist on `Character`; `createMonsterCharacter` populates them from `baseStats`/template.

**`BaseStats` is NOT merged into `Character`:** `BaseStats` (40 integer fields) remains a separate type on `MonsterTemplate.stats`. Only `vitality` overlaps with `Character.vitality`. `createMonsterCharacter` copies scalar values (`hp`→`maxHp`/`currentHp`, `mp`→`maxMp`/`currentMp`, `ap`→`currentAp`, `wp`→`currentWp`) but does not add the full `BaseStats` shape to `Character`.

**Affected spec deltas:**
- `monster-templates` spec delta: UNAFFECTED. It already requires these fields on the returned `Character`; this decision makes it implementable as written. No change to `specs/monster-templates/spec.md`.
- `kernel-contract` spec delta: NOT PRESENT in this change (no `specs/kernel-contract/` directory under this change). No effect.

## Risks / Trade-offs

| Risk | Mitigation |
|------|------------|
| `OverworldState` type change breaks `overworld-phase` consumers | `overworld-phase` already expects `MonsterGroup` with `enemies`; this change aligns implementation with spec. Run `pnpm verify` to catch type errors. |
| `createOverworldState` signature change breaks callers | Only caller is view layer initialization (not yet implemented) and tests. Update tests in same change. |
| Unknown `monsterTemplateIds` in map data causes runtime error | `createOverworldState` returns error envelope `{ ok: false, error: "unknown-monster-template" }`; caller must handle. Add fixture case. |
| Determinism of enemy ID ordering depends on `mobGroupAnchors` sort order | Parser already sorts anchors by `(y, x)`. `monsterTemplateIds` order within anchor is as-defined in Tiled (array order preserved by JSON). Document in code. |
| `Character` type lacked `team`/`isPlayer` fields | Resolved (Decision 7): `Character` extended with `templateId`, `team`, `isPlayer`, `currentAp`, `currentWp`, `spellXp`, `position`. No separate type needed. |
| MVP templates may not cover all fixture `monsterTemplateIds` | Fixtures reference `goblin`, `goblin-archer`, `orc`, `slime`. Define all four. |

## Migration Plan

1. Create `packages/kernel/src/monsters/templates.ts` and `index.ts`.
2. Update `packages/kernel/src/world/create-overworld-state.ts` with new signature and `MonsterGroup` construction.
3. Update `packages/kernel/src/world/types.ts` -- add `MonsterGroup` type alias, deprecate `MobGroupState` (or keep for internal use if needed by other world functions).
4. Update `packages/kernel/src/world/index.ts` -- re-export monster functions.
5. Update `packages/kernel/src/index.ts` -- re-export.
6. Create `fixtures/world/monster-templates.json`.
7. Create `packages/kernel/test/world-overworld-state.test.ts`.
8. Run `pnpm verify` -- fix any type/lint/test failures.
9. All existing world functions (`queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn`, `isMobGroupAvailable`, `selectSpawnCandidates`) should work with new `OverworldState` shape; verify in tests.

## Open Questions — RESOLVED

### Q1: OverworldState exact shape
**Decision**: `OverworldState` (in `packages/kernel/src/world/events/types.ts`) is replaced entirely by the `overworld-phase` shape plus a respawn-timer field:

```ts
export type OverworldState = {
  readonly player: Character;
  readonly currentMapId: string;
  readonly monsterGroups: readonly MonsterGroup[];
  readonly respawnTimers: readonly Record<string, number>;
};
```

- `playerPosition: Cell` → removed; replaced with `player: Character` to match `overworld-phase` spec.
- `mobGroups: readonly MobGroupState[]` → removed; replaced with `monsterGroups: readonly MonsterGroup[]` (defined in `world/types.ts`, matches `overworld-phase` spec).
- `currentMapRules` → removed from state. Combat map lookup is done via `MapRegistry` passed at engagement time (see Q3).
- `respawnTimers: readonly Record<string, number>` — keyed by `groupId`, values are remaining turns (0 = available). Stored on `OverworldState` itself (not a separate wrapper, not on `MonsterGroup`). Matches Decision 4 ("Keep respawn timer tracking separate").

Rationale: The spec delta requires `OverworldState` from `overworld-phase` spec for `queryMobGroups`, `engageMobGroup`, `advanceOverworldTurn`. Timers must be separate from `MonsterGroup` (Decision 4). Putting `respawnTimers` on `OverworldState` keeps state self-contained for `advanceOverworldTurn` (returns new state with new timers) without a parallel wrapper type.

### Q2: Respawn timers storage
**Decision**: Stored as `respawnTimers: readonly Record<string, number>` field directly on `OverworldState`. Key = `groupId`, value = remaining turns (0 when available). Not on `MonsterGroup`, not a separate wrapper type.

### Q3: engageMobGroup signature
**Decision**: Keep `registry: MapRegistry` as a 5th parameter:
```ts
engageMobGroup(state, mapId, groupId, playerCharacter, registry): { result, state, events }
```
The combat map is resolved as **the first map in `registry` whose `mapClass === 'combat'`**. If no such map exists, the function returns `{ ok: false, error: 'combat-map-not-found' }`.

Rationale: `registry` is required because `currentMapRules` was removed from state (Q1), so the combat map must be found somewhere and the map registry is the only source of parsed map rules. The combat map cannot be looked up by group id: `MonsterGroup` carries no anchor and no combat-map field, and `MobGroupAnchor.groupId` is the group name (e.g. `"goblin-camp"`), not a map id. Selecting the first `mapClass === 'combat'` map is the only resolution rule consistent with map parsing, and it is deterministic given `MapRegistry` iteration order. The previously assumed behaviour (looking up `registry.get(anchor.groupId)` with `anchor.groupId === "arena-01"`) matched a fixture (`engage-mob-group.json`) that contradicted the parsing fixture, so that fixture was deleted rather than preserved.

The `respawnTurns` used when the group is engaged still comes from the matching `MobGroupAnchor` in the overworld map: `overworldMap.mobGroupAnchors.find(a => a.groupId === groupId)`, defaulting to `0` when absent.

### Q4: selectSpawnCandidates signature
**Decision**: Change to take `enemyCount: number` instead of `MobGroupAnchor`:
```ts
selectSpawnCandidates(combatMap: MapRules, enemyCount: number): readonly Cell[]
```
Clamps `freeCandidates` to `Math.min(freeCandidates.length, enemyCount)` instead of `anchor.monsterTemplateIds.length`. `MonsterGroup` carries `enemies` (not anchor), so caller passes `group.enemies.length`. `anchor.respawnTurns` was not used by `selectSpawnCandidates` anyway (only `anchor.monsterTemplateIds.length` for clamping). This is safe.

### Q5: currentMapRules in state
**Decision**: Removed from `OverworldState` (see Q1). `engageMobGroup` resolves the combat map from the `registry` argument as the first map with `mapClass === 'combat'` (see Q3); it never looks up a map by `groupId`.

### Q6: playerPosition → player
**Decision**: Replaced with `player: Character` to match `overworld-phase` spec. `engageMobGroup` takes `playerCharacter` as a parameter (matches existing signature), so `state.player` is not strictly needed by `engageMobGroup`, but keeps state consistent with `overworld-phase`.

### Q7: Single OverworldState / MonsterGroup type
**Decision**: The canonical `OverworldState` and `MonsterGroup` live in `overworld-phase/types.ts`. `OverworldState` gains `respawnTimers: Readonly<Record<string, number>>`. `world/types.ts` and `world/events/types.ts` re-use (re-export) these types instead of defining duplicates; the dead `MobGroupState` is removed.

**Rationale**: The delta requires the `overworld-phase` `OverworldState`. Two definitions produced API drift: the kernel barrel exported the `overworld-phase` type (without `respawnTimers`), while the world module used a separate type (with it). A single type removes the drift.

### Q8: createOverworldState instantiates from the injected catalog
**Decision**: `createOverworldState` validates and instantiates each enemy from the caller-supplied `monsterTemplates` map, not the module-global catalog. A shared internal factory maps a validated `MonsterTemplate` + instance id to a `Character`; `createMonsterCharacter(templateId, instanceId)` looks up the global catalog then calls it. Anchors are iterated sorted by `(y, x)` (a sorted copy), independent of `parseTiledMap`'s pre-sort.

**Rationale**: Validating against the injected map and then instantiating from the global map let a custom catalog pass validation but throw (or silently use global stats). Instantiating from the validated template honours the `{ ok:false, error:'unknown-monster-template' }` contract and makes the sort deterministic for any `MapRules`.

### Q9: selectSpawnCandidates sorts by (y, x)
**Decision**: `selectSpawnCandidates(combatMap, enemyCount)` returns free `teamASpawns` sorted by `(y, x)` ascending, clamped to `enemyCount`.

**Rationale**: The canonical spec and the world's own ordering use `(y, x)`; sorting by `(x, y)` contradicted the documented contract. A MODIFIED delta updates this requirement.

### Q10: queryMobGroups is current-map scoped
**Decision**: `queryMobGroups(state, mapId)` returns the state's `monsterGroups` (sorted by `(cell.y, cell.x)`) only when `mapId === state.currentMapId`; otherwise it returns `[]`. Groups carry no per-group `mapId`.

**Rationale**: `OverworldState` models the single current map. The prior constant filter already behaved this way; the delta wording and a test are aligned to it.

## Affected spec deltas
- `kernel-contract`: No `specs/kernel-contract/` directory exists under this change; no effect.
- `world-and-encounters` spec delta: the `Engage mob group command - success and errors` requirement makes the combat-map resolution rule explicit (first registry map with `mapClass === 'combat'`, else `combat-map-not-found`) and its `combat-map-not-found` scenario GIVEN is aligned with that rule. Applied to `specs/world-and-encounters/spec.md`. The remaining requirements are unaffected and continue to reference `OverworldState` from `overworld-phase` spec.

## Migration Plan updates
9a. Update `packages/kernel/src/world/events/types.ts` — replace `OverworldState` with new shape; keep `MobGroupView`, `EngageResult`, `EngageError`, `EngageResultEnvelope`, `OverworldEvent`, `OverworldCommand` unchanged.
9b. Update all 5 world functions to new `OverworldState` shape + `respawnTimers`.
9c. `engageMobGroup` keeps `registry` 5th param; resolves the combat map as the first registry map with `mapClass === 'combat'`, else returns `combat-map-not-found`.
9d. `selectSpawnCandidates` takes `enemyCount: number`.
9e. `createOverworldState` returns `{ ok: true, value } | { ok: false, error: "unknown-monster-template" }` per spec delta; initializes `respawnTimers` with all groupIds → 0.

