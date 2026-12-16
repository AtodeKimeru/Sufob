# Fixture remediation and combat-map resolution — 2026-12-16

## Deviations recorded

### 1. Deleted six legacy world fixtures (deviation from tasks.md §2.1 / §5.1)
Deleted (fixture-owner `simulation-architect` authorized the removal):
- `fixtures/world/query-mob-groups.json`
- `fixtures/world/engage-mob-group.json`
- `fixtures/world/advance-overworld-turn.json`
- `fixtures/world/events.json`
- `fixtures/world/mob-group-respawn.json`
- `fixtures/world/spawn-candidate-selection.json`

Reason: all six serialized the pre-change `OverworldState` shape (`mobGroups`,
`currentMapRules`, `playerPosition`). Sunsetting them is cheaper and safer than rewriting six
large fixtures, and the rewritten `world-overworld-state.test.ts` is self-contained. The
`engage-mob-group.json` fixture additionally encoded a contradictory semantics for
`MobGroupAnchor.groupId` (it stored the combat-map id `arena-01`, while
`mob-group-parsing.json` stores the group name `goblin-camp`).

Retained fixtures:
- `fixtures/world/mob-group-parsing.json` (map parsing; correct shape)
- `fixtures/world/monster-templates.json` (monster template catalog; correct shape)

### 2. Combat-map resolution rule (deviation from prior design Q3/Q5)
**Rule:** `engageMobGroup(state, mapId, groupId, playerCharacter, registry)` keeps `registry`
as its 5th parameter and resolves the combat map as the first map in the registry with
`mapClass === 'combat'`. If none exists it returns `{ ok: false, error: 'combat-map-not-found' }`.

Reason: `MonsterGroup` carries no combat-map reference, and `MobGroupAnchor.groupId` is the
group name (e.g. `goblin-camp`), not a map id. The prior design assumed `group.id` doubled as
the combat-map id, which only held for the deleted legacy fixture. `design.md` Q3/Q5 and the
`world-and-encounters` spec delta were updated to state this rule.

### 3. Test strategy deviation
`world-overworld-state.test.ts` no longer iterates the deleted fixtures. It is self-contained:
it parses `mob-group-parsing.json`, builds combat maps in-test, and asserts the spec-delta
scenarios — including independent timers, empty/non-current-map queries, unavailable-group
`respawnTurnsRemaining`, injected-catalog instantiation, and anchor sorting by `(y, x)`.
`world-overworld-playtest.test.ts` continues to exercise the full headless flow.
