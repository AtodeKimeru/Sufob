# Design

## Context

See `proposal.md` for motivation. SUF-52 (Jira) makes one fight playable end to end.

Kernel state verified on disk before writing this design:

- `packages/kernel/src/combat/cast-spell.ts` validates the active combatant, the catalog entry, a positive integer `apCost`, spell knowledge and available AP, then deducts AP. It has no target parameter and never touches `character.currentHp`.
- `packages/kernel/src/combat/end-turn.ts` advances `activeIndex` to the next living combatant (`character.currentHp > 0`), refreshes only the newly active combatant to 6 AP / 3 MP, and increments `round` exactly on wraparound. It returns `no-living-combatant` when nobody else is alive.
- `packages/kernel/src/combat/get-active-combatant.ts` resolves the active combatant or `invalid-combat-state`.
- `Characters` are immutable values; the combat HP authority is `combatant.character.currentHp`. `endTurn` already reads it, so a defeat predicate exists in code but not as a query.
- `packages/kernel/src/spells/catalog.ts` exposes `spellCatalog` and `getSpell`; entries carry exactly `id`, `name`, `apCost`, `unlockLevel`.
- The canonical `progression` spec pins each catalog entry to those four fields, and `listKnownSpells` to `{ id, name, apCost }`. Adding a `damage` field to `SpellCatalogEntry` would require a MODIFY delta on the `progression` capability, which this change does not own.
- `packages/kernel/src/index.ts` exports `startCombat` but not `endTurn`, `getActiveCombatant` or `castSpell`.
- `packages/kernel/test/combat-harness.ts` drives JSON fixtures with `prelude` (`endTurn`, `castSpell`, `override`) and `action` (`start`, `endTurn`, `getActive`, `castSpell`); `checkProjection` matches `expected` as a subset via `toMatchObject`.
- View: `packages/view/src/projection.ts` imports `Cell` from `@sufob/kernel`; `CanvasController` and `HudRoot` are stubs (see the `combat-view` delta written in parallel).

Constraints that shape this design: integer-only determinism, no `Math.random`/`Date.now`/timers, supercover LoS for any future range check, single-player (no server, no netcode), and fixtures cited by canonical spec path.

## Goals / Non-Goals

**Goals:**

- Targeted `castSpell(state, spellId, targetId?)` that reduces a living target's `character.currentHp` by a fixed per-spell integer, clamped at 0, while keeping the no-target call byte-for-byte compatible.
- A pure `evaluateCombat(state)` returning `player-win`, `player-loss` or `ongoing`, with an explicit precedence rule.
- A pure `runEnemyTurn(state)` that chooses exactly one deterministic action (cast or end turn) and returns the new state plus the ordered events it emitted.
- A minimal, ordered `CombatEvent` stream for the AI turn so the view can log and animate without diffing snapshots.
- Fixtures for every numeric rule, injected error order and tie-break, plus the test-harness protocol needed to run them.

**Non-Goals:**

- Attack/defense scaling, resistances, damage variance, critical hits, healing, AoE shapes, status effects, range or line-of-sight checks on spells. Owned by a later `combat-rules` change.
- Movement, pathfinding or MP spending during combat.
- A Command/Event reducer in the kernel. This change adds function-level results, not a state machine; the Phase union (`Overworld | CombatPrep | CombatActive | CombatResolution`) and the overworld `CombatEndedEvent` hand-off remain untouched.
- Save/load, `saveVersion` changes, Tiled authoring, renderer implementation.
- Editing `packages/kernel/src/spells/catalog.ts`, `packages/kernel/src/character/character.ts` or `openspec/specs/**`.

## Decisions

### D1: Fixed damage is a combat-owned lookup, not catalog metadata

**Decision.** The kernel's combat package owns a frozen static table, read through a pure `getSpellDamage(spellId): number` helper (unknown id returns `0`, unreachable through `castSpell` because the catalog lookup runs first):

| Spell id       | `apCost` | Fixed damage | Notes                          |
| -------------- | -------- | ------------ | ------------------------------ |
| `spell-strike` | 3        | 4            |                                |
| `spell-spark`  | 3        | 3            |                                |
| `spell-mend`   | 4        | 0            | healing is out of scope        |
| `spell-shove`  | 2        | 2            |                                |
| `spell-burst`  | 4        | 6            |                                |
| any other id   | —        | 0            | defensive default; never cast  |

**Rationale.** The canonical `progression` requirement fixes `SpellCatalogEntry` to `id`, `name`, `apCost`, `unlockLevel`. Adding `damage` there would force a MODIFY delta on a capability owned by another spec agent and would make an MVP placeholder look like declared content. Keeping the table inside the combat package means the later `combat-rules` change can delete it in one place and move damage into a real spell definition. The numbers are deliberately ordered so the AI's "highest damage" choice is distinguishable from "cheapest", "first known" and "most expensive": `spell-burst` is the most expensive *and* the strongest, `spell-shove` is the cheapest and weakest, `spell-strike` beats `spell-spark` on equal cost.

**Damage formula and integer arithmetic.** `hpAfter = currentHp - damage`, then clamped to `0` when negative (`currentHp < damage ? 0 : currentHp - damage`). Both operands are integers, so no rounding stage exists: no division, no floor, no float. `hpAfter` is always an integer in `[0, maxHp]`. `amount` in a `damage` event is `currentHp - hpAfter`, i.e. the HP actually removed, which equals `damage` unless the hit overkills. `spell-mend` deals 0 and changes no HP.

**Alternatives considered.** Adding `damage` to `SpellCatalogEntry` (cross-capability delta, rejected). Computing damage from `character.attack` (rejected: the proposal scopes full formulas out, and it would make the fixture values depend on the character sheet).

### D2: `castSpell(state, spellId, targetId?)` validation order and closed errors

**Decision.** `SpellCastError` gains one member: `'invalid-target'`. Checks run in this fixed order, first failure wins, so the no-target path and every existing error are unchanged:

| #   | Check                                                                       | Error                                                |
| --- | --------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | `getActiveCombatant(state)` succeeds                                        | `invalid-combat-state`                               |
| 2   | `getSpell(spellId)` returns an entry                                        | `spell-not-known`                                    |
| 3   | `spell.apCost` is an integer `> 0`                                          | `invalid-combat-state`                               |
| 4   | the active combatant's `character.spells` contains `spellId`                | `spell-not-known`                                    |
| 5   | `active.currentAp >= spell.apCost`                                          | `insufficient-ap`                                    |
| 6   | only when `targetId !== undefined`: `targetId` names a combatant, is not the active combatant's id, and that combatant's `character.currentHp > 0` | `invalid-target` |
| 7   | apply: active AP `- apCost`; when targeted, target `currentHp` per D1         | —                                                    |

`targetId === active.id` is rejected, so a combatant cannot damage itself. No team check is performed inside `castSpell`: in the MVP team shape (the player side is exactly `playerId`, every other combatant is the opposing side) a combatant's only non-self combatants are enemies, so a team predicate would be unreachable code. The view only emits targets picked from enemy cells; the AI picks targets per D5.

**Immutability.** A successful cast returns a new frozen state with a new `combatants` array; only the active combatant (new object, new `currentAp`) and, when targeted, the target (new object with a new `character` value whose `currentHp` is `hpAfter`) are new objects. Every other combatant and every input `character` object is reused unchanged. A rejected cast returns no state, so no caller can observe a partial mutation; the implementation must still never mutate `state` or any embedded `Character` (asserted by the purity scenario and a kernel unit test). A defeated combatant stays in `combatants`, in `turnOrder` and on the board: `endTurn` already skips it, `evaluateCombat` reads it, and this change adds no board mutation.

**Alternatives considered.** Making `targetId` required (breaks the 331 existing tests and the canonical `castSpell(state, spellId)` requirement). Applying damage to a defeated target as a no-op while still charging AP (silently burns the player's AP for nothing; rejected in favour of an explicit error the HUD can surface).

### D3: `evaluateCombat(state)` is a total pure function with player-loss precedence

**Decision.** `CombatOutcome = 'player-win' | 'player-loss' | 'ongoing'`. `evaluateCombat(state): CombatOutcome` takes the state, never throws and returns no envelope. Defeat predicate: `character.currentHp <= 0`. Evaluation order is fixed:

1. If no combatant has `id === state.playerId`, or that combatant's `character.currentHp <= 0` → `player-loss`.
2. Else if every combatant whose `id !== state.playerId` has `character.currentHp <= 0` → `player-win`. With zero non-player combatants this is vacuously true.
3. Else → `ongoing`.

**Rationale.** The order makes the both-dead case deterministic: the player check wins, so a mutual kill is a loss. A state without the player combatant cannot be a win or ongoing, so treating it as a loss keeps the function total instead of adding a second result envelope. The function reads only `playerId` and `combatants[].character.currentHp`: no board, no randomness, no mutation, integer comparisons only.

**Alternatives considered.** Returning `{ ok, outcome }` (forces every caller to unwrap a result that can never fail). Making `player-win` win a mutual kill (contradicts "the player must be alive to win"; rejected).

### D4: `runEnemyTurn(state)` picks one deterministic action and returns state plus events

**Decision.**

- Result: `EnemyTurnResult = { ok: true; value: { state: CombatState; events: readonly CombatEvent[] } } | { ok: false; error: EnemyTurnError }`.
- `EnemyTurnError = 'invalid-combat-state' | 'not-enemy-turn' | 'no-living-combatant'`.
- Errors, first failure wins: (1) `getActiveCombatant(state)` fails → `invalid-combat-state`; (2) `active.id === state.playerId` → `not-enemy-turn`; (3) no living opponent → call `endTurn(state)` and propagate its error (`no-living-combatant`).
- Team model: the player side is exactly `{ state.playerId }`; every other combatant is on the enemy side. An active enemy's opponent set is the living combatants with `id === state.playerId`. If that set ever held more than one id (future allied unit), the target is the lowest id in UTF-16 code-unit order (`a < b ? -1 : a > b ? 1 : 0`, never `localeCompare`). In today's single-player shape the set has at most one element, so the tie-break is defined and vacuous.
- Spell choice: candidates are the active enemy's `character.spells` filtered to (a) an entry that exists in `getSpell`, (b) integer `apCost > 0`, (c) `apCost <= active.currentAp`. The enemy casts the candidate with the highest fixed damage per D1; ties break on the lowest spell id in UTF-16 code-unit order. The spell-id tie-break is defined for future catalog entries whose damage values collide; no present pair collides.
- If a candidate and a living opponent exist, the enemy calls `castSpell(state, spellId, targetId)`; all of `castSpell`'s preconditions are established by the filters above, so the cast can only succeed. If no candidate or no opponent exists, the enemy calls `endTurn(state)`.
- No other action exists: no movement, no pass-without-end-turn, no partial-AP spend. Exactly one action per call; the game loop calls it once per enemy turn.

**Rationale.** "Castable" is defined strictly as `apCost <= currentAp`, matching the proposal, so the rule has no hidden exceptions and the zero-damage `spell-mend` case stays reachable and testable. Choosing max damage over "first known" makes the AI independent of the order of `character.spells`, which is player-authored data and must not influence determinism. Opponent selection by team (not "lowest living id that is not me") keeps enemies from attacking each other. Determinism holds because every set is enumerated from a sorted array or filtered in `combatants` order, with explicit comparators and no iteration over object keys or `Set` insertion order.

**Known oddity (accepted for MVP).** An enemy that knows only `spell-mend` (0 damage) casts it at the player every turn: 4 AP are spent, no HP changes, and the enemy's turn ends via the loop's next `endTurn`. This is consistent with "castable means affordable" and is revisited when `combat-rules` gives spells real effects. See Open Questions.

### D5: Minimal ordered `CombatEvent` stream, emitted only by `runEnemyTurn`

**Decision.** The kernel defines one closed event union:

- `{ type: 'spell-cast'; combatantId: string; spellId: string; targetId: string; apCost: number }`
- `{ type: 'damage'; combatantId: string; amount: number; hpAfter: number }`
- `{ type: 'turn-end'; fromId: string; toId: string; round: number }`
- `{ type: 'combat-end'; outcome: Exclude<CombatOutcome, 'ongoing'> }`

Order is fixed by the action taken:

- A cast emits `spell-cast`, then `damage` only when `amount > 0`, then `combat-end` when `evaluateCombat(nextState)` is not `ongoing`.
- An end turn emits `turn-end` (`fromId` the enemy that ended, `toId` the new active id, `round` the new round), then `combat-end` when the outcome is not `ongoing` (unreachable today, specified for completeness).

`events` is a fresh frozen array on every call; repeated calls on deeply equal states produce deeply equal arrays. Event payloads carry plain strings and integers only, no state references.

**Why events exist for the AI turn only.** `runEnemyTurn` hides a decision the view cannot observe from the command alone: which spell an enemy picked and whom it hit. Without events the view would have to diff two snapshots to reconstruct it. `castSpell` keeps its existing `{ ok, value: CombatState }` envelope because the canonical `castSpell` requirement and 331 tests depend on it; the view already knows the player's command, so it derives the player log line from the command plus the before/after snapshot (one entry per applied command, see the `combat-view` delta).

**Alternatives considered.** Adding a `state, events` envelope to `castSpell` (breaking envelope change across existing tests and fixtures; rejected). A kernel Event union covering all commands (a reducer/state machine, explicitly out of scope for this change). No events at all (the `combat-view` loop and `proposal.md` "returns the new state plus the events it emitted" both assume them; rejected).

### D6: Interaction with turn advance, combat end and the game loop

**Decision.** The kernel functions do not advance the turn on a cast and do not stop the loop. The view's game loop owns orchestration:

1. Apply the player's command (`castSpell` or `endTurn`) to the current state.
2. Evaluate `evaluateCombat(result)`.
3. If the outcome is `ongoing` and the active combatant (via `getActiveCombatant`) is not `playerId`, call `runEnemyTurn`, then evaluate again.
4. Stop when the outcome is not `ongoing`; the view shows `player-win` or `player-loss`.

Because the loop stops on a non-ongoing outcome, `endTurn`'s `no-living-combatant` error and `runEnemyTurn`'s `no-living-combatant` error are unreachable in a healthy loop; both remain specified because the kernel primitives are independently callable. The player's turn ends by explicit `endTurn`, not automatically at 0 AP. Battle-end hand-off to the overworld (`CombatEndedEvent`) is out of scope for this change; no overworld XP/inventory mutation happens here.

### D7: Fixture runner protocol (test harness, not kernel source)

**Decision.** The kernel test harness (`packages/kernel/test/combat-harness.ts`) is extended as follows; no kernel production module changes to accommodate tests.

- `FixturePreludeOp.castSpell` and `FixtureAction.castSpell` gain optional `targetId?: string`, forwarded as `Combat.castSpell(state, spellId, targetId)`.
- New `FixtureAction` members: `{ op: 'evaluate' }` (returns `{ ok: true, outcome }` from `evaluateCombat(state)`) and `{ op: 'enemyTurn' }` (runs `runEnemyTurn(state)`).
- The enemy-turn projection is `{ ok: true, activeId, round, activeAp, combatants: [{ id, currentAp, currentMp, currentHp, characterCurrentMp }], events }` or `{ ok: false, error }`; `expected` is subset-matched element-wise as today.
- Per-entity `spells` in fixture `input.player.spells` / `input.enemies[].spells` continue to work when no top-level `input.spells` is present (existing harness precedence).
- `evaluate` and `enemyTurn` run after `start` and after applying `prelude`, in the order `start → prelude → action`, matching the existing runner shape.

**Fixtures produced by this change** (each cites the canonical spec path; resolved against the change delta until archive):

- `fixtures/combat/damage.json` → `openspec/specs/kernel-contract/spec.md#damage-on-spell-cast-castspell-targeting` (12 cases: per-spell damage, clamp, no-target compatibility, `invalid-target` variants, error-order cases, enemy-damages-player).
- `fixtures/combat/victory.json` → `openspec/specs/kernel-contract/spec.md#combat-outcome-evaluation-evaluatecombat` (6 cases including both-dead precedence).
- `fixtures/combat/enemy-ai.json` → `openspec/specs/kernel-contract/spec.md#deterministic-enemy-ai-turn-runenemyturn` (12 cases: cast, highest damage, unaffordable skip, zero-damage cast, end-turn variants, target-is-player, no-living-opponent, error order, enemy-order permutation pair).
- `fixtures/combat/enemy-ai-events.json` → `openspec/specs/kernel-contract/spec.md#enemy-ai-action-events` (4 cases: cast+damage, zero-damage single event, clamped damage + `combat-end`, `turn-end`).

### D8: Public exports consumed by the view

**Decision.** `packages/kernel/src/combat/index.ts` exports `castSpell`, `evaluateCombat`, `runEnemyTurn` and the new types (`CombatOutcome`, `CombatEvent`, `EnemyTurnError`, `EnemyTurnResult`, extended `SpellCastError`). The root barrel `packages/kernel/src/index.ts` re-exports the combat surface the view needs: `startCombat`, `endTurn`, `getActiveCombatant`, `castSpell`, `evaluateCombat`, `runEnemyTurn`, `BASE_AP`, `BASE_MP`, and the state/combatant/event/error types. This is additive; no existing export changes shape. `@sufob/kernel` stays free of DOM, React and Node dependencies.

Commands the view sends into the kernel: `castSpell(state, spellId, targetId)` and `endTurn(state)` (plus `startCombat` to create the fight). Queries the view reads: `getActiveCombatant`, `evaluateCombat`, `combatantsOnBoard`, `combatantAt`. Events the kernel emits: the `CombatEvent` union of D5, only from `runEnemyTurn`.

## Risks / Trade-offs

- **Placeholder damage.** One fixed integer per spell ignores attack, defense, resistances and variance. Every number here is expected to be replaced by the `combat-rules` change; the spec requirement text names the table so the replacement is a visible MODIFY, not a silent drift.
- **No range or line-of-sight check.** Any living non-self combatant is a legal target anywhere on the board. Accepted for the first playable fight (no movement), and it keeps this change off the supercover LoS path; range belongs to `combat-rules`.
- **Optional target can waste AP.** `castSpell(state, spellId)` still succeeds without a target. The view always supplies one; the kernel keeps the legacy contract for backward compatibility.
- **Event asymmetry.** Only `runEnemyTurn` returns events; the player's command log is derived by the view from command plus snapshot. Two code paths produce log entries. Accepted to avoid a breaking envelope change on `castSpell`; a future reducer change (`kernel-contract` Command/Event boundary) can unify them.
- **Zero-damage AI cast (D4).** An enemy knowing only `spell-mend` spends AP on a no-op each turn. Harmless for playability (the player still wins by attacking), but it can look silly in the log.
- **`invalid-target` is additive to a closed union.** Any exhaustive `switch` over `SpellCastError` outside the kernel must handle it; today none exists in `packages/view`.
- **Defeated combatants stay on the board.** Sprites of 0-HP combatants must be shown as defeated or hidden by the renderer; the board contract does not remove them.
- **Fixture anchors resolve via the change delta until archive.** `check:boundaries` resolves requirement headings from non-archived change specs first, so `pnpm check:boundaries` must run while this change is open and again after archive.

## Migration Plan

- No persistence migration: `CombatState`, `Character` and the save envelope are unchanged, and `saveVersion` is untouched. `CastSpellError` gains `'invalid-target'` at runtime with no serialized data affected.
- Backward compatibility is structural: `targetId` is optional and target validation runs after all existing checks, so every existing `castSpell(state, spellId)` call and all 331 kernel tests keep their behavior and error codes.
- Rollout in PR-sized slices, in order (fixtures before implementation in each slice):
  - **Slice 1 (kernel, damage):** `SpellCastError` `'invalid-target'`, D1 damage lookup, D2 `castSpell` targeting; harness `targetId` support; `fixtures/combat/damage.json` + kernel tests.
  - **Slice 2 (kernel, outcome):** `evaluateCombat` and `CombatOutcome`; harness `evaluate` action; `fixtures/combat/victory.json` + kernel tests.
  - **Slice 3 (kernel, enemy AI + events):** `CombatEvent` union, `runEnemyTurn`; harness `enemyTurn` action; `fixtures/combat/enemy-ai.json` and `fixtures/combat/enemy-ai-events.json` + kernel tests; root barrel exports (D8).
  - **Slice 4 (view, tracked by `combat-view`):** `CanvasController`, `HudRoot`, input mapper, game loop per D6 and the `combat-view` delta.
- Slices 1–3 are independent of `packages/view/**`; Slice 4 depends on Slice 3's exports.
- After archive, the four fixture `spec` citations resolve to the canonical `openspec/specs/kernel-contract/spec.md` headings with no fixture edit.

## Open Questions

1. **Should the enemy AI skip 0-damage spells?** Today "castable" means `apCost <= currentAp`, so an enemy that knows only `spell-mend` casts it as a no-op. Adding `damage > 0` to the candidate filter would make that enemy end its turn instead; it would also remove the `enemy-casts-zero-damage-spell` and `events-zero-damage-cast-emits-no-damage-event` cases and leave the "damage event only when amount > 0" rule unexercised. Current spec keeps the literal rule; confirm before Slice 3.
2. **Targeting an ally in `castSpell`.** The MVP has no allies, so `castSpell` has no team check. Should `castSpell` reject same-side targets once allies exist, or should that live in the view? Current spec: no team check.
3. **Does the view need `combat-end` emitted for player actions too?** The kernel emits `combat-end` only inside `runEnemyTurn` events; the view computes the outcome via `evaluateCombat` after every command. Confirm the view does not expect a kernel event for a player-delivered killing blow.
4. **Fixture `expected` for `enemyTurn` on an error.** The proposed projection is `{ ok: false, error }` only (no state, matching `castSpell`). Confirm the `enemy-ai.json` cases `enemy-with-no-living-opponent-ends-turn`, `enemy-turn-rejected-when-player-active` and `enemy-turn-rejected-on-invalid-state` are sufficient without a state projection.
