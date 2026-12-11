# Design

## Context

See `proposal.md` for motivation. SUF-33 (Jira) supersedes SUF-13 as the implementation card for "Turn order and combat flow".

Current kernel state, verified before writing this design:

- `packages/kernel/src/grid/board.ts` provides `createCombatBoard` and `placeCombatant` with a closed error taxonomy (`BoardCreationError`, `PlacementError`), one combatant per cell, and an opaque `CombatBoard` whose state lives in a module-private `WeakMap`. A copied or deserialized board is unknown to the kernel.
- `packages/kernel/src/movement/movement.ts` provides `spendMpToMove(character, ...)`, which deducts `Character.currentMp` and returns a new `Character`. It is not combat-aware.
- `packages/kernel/src/character/character.ts` owns `Character`. This change MUST NOT edit it.
- No `packages/kernel/src/combat/` module exists.
- `openspec/specs/kernel-contract/spec.md` has no `CombatState`, no Command union and no Event union yet. This slice is therefore a function-level contract, not a command/event-boundary slice; no Command or Event type is added or consumed here (D10).
- `Character.currentMp` exists and is read by `spendMpToMove`; `Character` has no AP field, and adding one is out of scope.

The rules in ADR-002 (integer cells, row-major storage, deterministic ordering) and the board contract in the canonical `kernel-contract` spec are consumed unchanged. The board requirements are reused, not restated.

## Goals / Non-Goals

**Goals:**

- A pure, headless, integer-only combat turn cycle in `packages/kernel/src/combat/`: `startCombat`, `endTurn`, `getActiveCombatant`, plus their state and result types.
- Deterministic player-first turn order, enemies ascending by id, round tracking, AP/MP refresh at turn start, defeated-combatant skipping, and immutable state transitions.
- Reuse the SUF-11 board contract for bounds, collision and occupancy validation instead of reimplementing it.
- A closed error taxonomy that makes every rejection branch testable from a JSON fixture.

**Non-Goals:**

- Enemy AI, AP spending, damage/HP application, combat end, XP, overworld entry, initiative from stats, Tackle/Lock, line of sight, HUD and save/load (proposal "Out of Scope").
- Any edit to `character.ts` or `movement.ts`. The MP integration is specified as a follow-up story in D6, not implemented here.
- A Command/Event boundary. No handler, reducer or event log exists in the kernel yet.
- Persisting `CombatState`. See D9.

## Decisions

### D1: A combatant embeds a `Character`; AP/MP are turn state on the combatant

**Decision.** The module exports these readonly shapes:

```ts
export type Combatant = {
  readonly id: string;
  readonly character: Character;
  readonly currentAp: number;
  readonly currentMp: number;
};

export type CombatState = {
  readonly playerId: string;
  readonly combatants: readonly Combatant[];
  readonly turnOrder: readonly string[];
  readonly activeIndex: number;
  readonly round: number;
  readonly board: CombatBoard;
};

export type CombatantPlacement = {
  readonly character: Character;
  readonly cell: Cell;
};
```

`Combatant.id` is always `character.id`; there is one id per combatant, not a second label. `currentAp` and `currentMp` are the only per-turn AP/MP authority inside combat. `playerId` duplicates `turnOrder[0]` at construction on purpose: a later initiative story may reorder `turnOrder`, while `playerId` stays the stable identity of the player-controlled combatant. `combatants` is stored player-first then enemies ascending by id; `activeIndex` indexes `turnOrder`, and `turnOrder` is a permutation of the combatant ids.

**Rationale.** The combat sheet (name, level, spells, max HP) belongs to `Character`, and future stories (spells, damage, HUD) need it. The defeat predicate reads `character.currentHp`. SUF-6 already returns a new `Character` from a move, so a later integration story can write that value back into the combatant without changing the `Character` type. Keeping AP/MP outside `Character` satisfies the ticket rule that this story must not edit `character.ts`.

**Alternatives considered.**

- Lighter snapshot `{ id, name, currentHp, maxHp }`: avoids carrying a large sheet and removes the `currentMp` duplication, but it loses the link to spells/level, forces every future story to re-derive the sheet, and still needs a reattachment step. Rejected.
- AP/MP on `Character`: requires editing `character.ts`, which the ticket forbids, and makes every combat resource part of the persistent character value. Rejected.

### D2: `startCombat` takes placements plus `MapRules` and builds the board

**Decision.**

```ts
export type StartCombatInput = {
  readonly mapRules: MapRules;
  readonly player: CombatantPlacement;
  readonly enemies: readonly CombatantPlacement[];
};
```

`startCombat` calls `createCombatBoard(input.mapRules)` once, then `placeCombatant` for the player and for each enemy in ascending id order, threading the returned board immutably. The final board is stored in the returned state.

**Rationale.** The ticket's acceptance criteria require rejecting overlapping placement, invalid cells and duplicate ids, so the function must own the placements. Accepting a pre-populated `CombatBoard` would let a caller bypass validation, and a cloned board is already rejected as `unknown-board`, which would turn a normal caller mistake into an opaque failure. Reusing `createCombatBoard`/`placeCombatant` keeps one occupancy implementation and one board error vocabulary.

**Alternatives considered.**

- Accept a `CombatBoard` and a placement list: the caller would have to build the board first, duplicating the same loops and making the "overlapping placement" rejection impossible to test at this boundary. Rejected.
- Reimplement bounds/collision/occupancy in the combat module: duplicates SUF-11 and creates two sources of truth. Rejected.

### D3: Validation order and closed error taxonomy for `startCombat`

**Decision.** `StartCombatError` is a closed string-literal union. Checks run in this fixed order, first failure wins:

| #   | Check                                                             | Error                                                                     |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 1   | `enemies.length === 0`                                            | `no-enemies`                                                              |
| 2   | `player.character.id === ''` or any `enemies[i].character.id === ''` | `invalid-combatant-id`                                                    |
| 3   | any id occurs more than once across player plus enemies           | `duplicate-combatant-id`                                                  |
| 4   | `player.character.currentHp <= 0`                                 | `player-defeated`                                                         |
| 5   | `createCombatBoard(mapRules)`                                     | `invalid-map-class` / `invalid-dimensions` / `collision-length-mismatch`  |
| 6   | `placeCombatant(board, player.id, player.cell)`                   | `out-of-bounds` / `blocked-cell`                                          |
| 7   | `placeCombatant` for each enemy, ascending id                     | `out-of-bounds` / `blocked-cell` / `occupied-cell`                        |

```ts
export type StartCombatError =
  | 'no-enemies'
  | 'invalid-combatant-id'
  | 'duplicate-combatant-id'
  | 'player-defeated'
  | 'invalid-map-class'
  | 'invalid-dimensions'
  | 'collision-length-mismatch'
  | 'out-of-bounds'
  | 'blocked-cell'
  | 'occupied-cell';
```

**Why the id checks run before the board.** Placement must be deterministic for *any* permutation of `enemies`. If duplicates were detected only by `placeCombatant`, the error could flip between `duplicate-combatant-id` and `occupied-cell` depending on which duplicate was placed first (same id as the player, same cell as another enemy). Validating ids and duplicates over the whole input first, then placing in ascending id order, makes the error code a function of the input set, not of its order. A fixture proves this.

**Divergence from `placeCombatant`'s order is deliberate.** `placeCombatant` checks `occupied-cell` before `duplicate-combatant-id`; `startCombat` checks duplicates before any board check. Both orders are total and documented. A caller that needs the board's per-placement order can still call the board functions directly. Because ids are already known to be unique and non-empty at step 6, `placeCombatant` cannot return those two codes inside `startCombat`; the union still contains them so the shared vocabulary is not narrowed, and a defensive mapping never throws.

**Board error codes are reused unchanged**, not wrapped in a nested object. The fixture reads flat `{ ok: false, error }`.

**Rationale for step 1 before step 2.** An empty enemy list is "there is no combat to start", which is structural and map-independent. A fixture pins the choice so it cannot drift.

**`player-defeated` is the only code beyond the ticket's list.** It exists so that every state produced by this module has a living active combatant, which is the invariant `getActiveCombatant` relies on (D8). It is not a damage rule and does not end combat.

### D4: `turnOrder` includes every combatant; skipping happens at advance time

**Decision.** `turnOrder` is built as `[player.character.id, ...enemyIds ascending]`. Enemies are sorted with an explicit comparator over UTF-16 code units:

- `a < b` → `-1`, `a > b` → `1`, otherwise `0`.
- `localeCompare`, `Intl.Collator` and numeric-aware comparison are forbidden.
- The sort must use the comparator explicitly; ids are unique (step 3), so ties are impossible and the result is a total order independent of engine sort stability.

`turnOrder` contains defeated combatants too. Liveness is evaluated only when a turn is advanced.

**Rationale.** Filtering out defeated combatants at construction would make the order stale the moment a combatant is defeated mid-combat, and the next story (damage) would have to rebuild it. A fixed order plus a liveness check at advance is the smallest rule that stays correct for the whole combat.

**Discriminating ordering cases (fixtures):** `"Zulu"` vs `"alpha"` — code-unit order gives `Zulu` first (`Z` = 90 < `a` = 97) while a locale collator inverts it; `"enemy-10"` vs `"enemy-2"` — code-unit order gives `enemy-10` first while numeric-aware comparison inverts it.

### D5: Base values and refresh rule

**Decision.** The module exports `BASE_AP = 6` and `BASE_MP = 3` (literal types, integers, no arithmetic to derive them in this slice).

- Every combatant is constructed with `currentAp: 0, currentMp: 0`.
- `startCombat` refreshes the player to `6/3`; enemies stay at `0/0`.
- `endTurn` refreshes only the newly selected combatant to `6/3`; every other combatant keeps its current integers.
- Refresh assigns the base value; it never adds to the current value, so unspent points cannot carry over.

**Rationale.** Absolute assignment makes "no carry-over" structural rather than a subtraction. Constructing non-active combatants at `0/0` makes the "refresh only the new active combatant" rule observable in this slice; if everyone started at `6/3`, a bug that refreshed everyone would be invisible in every fixture because no AP/MP can be spent yet.

**Alternatives considered.**

- Initialize all combatants at `6/3`: simpler to reason about a HUD that shows enemy points, but it hides the refresh rule until the AP-spending story exists. Rejected.
- Carry unspent points and clamp to a maximum: not DOFUS behavior and contradicts the ticket. Rejected.

Only the active combatant's AP/MP are meaningful; a future HUD story decides whether to display other combatants' points. This is a representation choice, not a rule change.

### D6: `Combatant.currentMp` is the source of truth during combat

**Decision.** Inside combat, `Combatant.currentMp` and `Combatant.currentAp` are authoritative. `startCombat` and `endTurn` MUST NOT read or write `Character.currentMp`; they refresh only the combatant fields. `character.currentMp` is carried along untouched as part of the immutable sheet.

**Follow-up integration (not this story).** SUF-6's `spendMpToMove` deducts `Character.currentMp`, so calling it on a combat `Character` today would update the sheet while the authoritative combatant value stayed stale. The movement-in-combat story must pick one of:

1. **Preferred — combat-aware wrapper:** compute `computeMovementRange(start, combatant.currentMp, gridRules)`, then produce `{ ...combatant, currentMp: combatant.currentMp - cost }`. `spendMpToMove` stays as the character-level API and is not called from combat.
2. **Adapter:** call `spendMpToMove({ ...combatant.character, currentMp: combatant.currentMp }, ...)` and write `result.value.remainingMp` into `Combatant.currentMp`, ignoring the returned character's `currentMp`.

Option 2 keeps SUF-6 as-is but leaves two copies of MP in flight; option 1 is cleaner. Either way, `character.ts` and `movement.ts` are untouched in SUF-33, and no caller may treat `character.currentMp` as the combat resource in the meantime.

**Drift guard.** A fixture starts with `character.currentMp = 1` and asserts that after `startCombat` and `endTurn` the combatant's `currentMp` is `3` while the embedded `character.currentMp` is still `1`. This proves the turn functions do not touch the sheet.

### D7: `endTurn` advance, skip, wrap and round rules

**Decision.** `endTurn(state)` returns `{ ok: true, value: CombatState }` or `{ ok: false, error: EndTurnError }` with `EndTurnError = 'invalid-combat-state' | 'no-living-combatant'`.

Rule, in order:

1. Let `n = turnOrder.length`. If `n === 0`, `activeIndex` is not an integer in `[0, n - 1]`, or `turnOrder[activeIndex]` names no combatant, return `invalid-combat-state`.
2. For `step = 1 .. n - 1`, compute `candidate = (activeIndex + step) % n` and take the first candidate whose combatant has `character.currentHp > 0`. The current combatant is never a candidate: a full cycle back to itself is not a "next turn".
3. If no candidate is living, return `no-living-combatant`. No state is returned and the input is unchanged (it is immutable by contract; the function simply produces nothing).
4. `wrapped = activeIndex + step >= n`. `round' = wrapped ? round + 1 : round`. Because `step <= n - 1`, at most one wrap occurs and the round increases by exactly 0 or 1.
5. `activeIndex' = candidate`; refresh only `turnOrder[candidate]` to `6/3`; `turnOrder` and `board` are unchanged; return a new state whose `combatants` is a new array.

**Defeated predicate.** `combatant.character.currentHp <= 0`, integer comparison. Zero and negative values are both defeated; a fixture covers `0` and a negative value so the boundary is not off by one.

**Player-defeated state.** `startCombat` rejects a player at `currentHp <= 0` (D3 step 4), and `endTurn` skips a defeated active combatant when advancing, so every state produced by this module has a living active combatant. A hand-built state that violates this is still handled without throwing.

**No living combatant.** In a normal fight this means the last enemy died, i.e. combat is over. This module does not end combat (out of scope); it returns `no-living-combatant` and the combat-resolution story owns the transition. That ownership boundary is recorded here so the error is not later mistaken for a bug.

### D8: `getActiveCombatant` returns a tagged union

**Decision.**

```ts
export type ActiveCombatantError = 'invalid-combat-state';
export type ActiveCombatantResult =
  | { readonly ok: true; readonly value: Combatant }
  | { readonly ok: false; readonly error: ActiveCombatantError };
```

It resolves `turnOrder[activeIndex]`, rejects an `activeIndex` that is not an integer in `[0, turnOrder.length - 1]` or an id with no combatant, and returns `invalid-combat-state` for both. It does not evaluate defeat: the selector answers "who is active", and liveness is an invariant of the constructors.

**Rationale.** The ticket fixes the tagged-union shape for all three functions. A total `Combatant | undefined` would also be defensible because the function cannot fail on a state this module produced, but `undefined` gives the caller one failure channel with no reason, and every other kernel entry point returns a tagged union. Uniformity wins.

**Alternative considered.** Direct `Combatant` return with no failure branch: rejected because a hand-built state (JSON-parsed, replayed, or produced by a future story) could otherwise crash the view with a `undefined` dereference.

### D9: The board lives in `CombatState` as a runtime handle, not a save format

**Decision.** `CombatState.board` holds the `CombatBoard` produced by the last placement. It is a runtime value only. `CombatState` is not serializable: the board state is keyed in a module-private `WeakMap`, so `JSON.stringify`/`structuredClone` lose occupancy and a cloned board is `unknown-board` to every board function.

**Consequences.** A save story must rebuild combat state from `MapRules` plus placements (the same inputs `startCombat` takes) and must not persist `CombatState` or its board. If a later story makes combat state persistent, it needs an ADR under ADR-003 that defines that envelope; this change does not.

**Alternative considered.** Return `{ state, board }` as two values: more honest about the board being special, but every caller and future rule would thread two values instead of one, and nothing in this slice benefits. Rejected.

**Immutability mechanics.** Returned state objects, combatant objects and arrays are frozen defensively. The embedded `Character` is not frozen: it is already readonly by type and may be shared with the caller, so freezing it would mutate a value the kernel does not own. Unchanged combatants may be reused by reference inside a new `combatants` array; they are immutable values.

### D10: Commands, events, and determinism

**Commands and events.** None. This slice adds three pure functions; it consumes no Command and emits no Event. The kernel has no Command/Event union yet, and inventing one here would pre-empt the command/event-boundary story. When that boundary lands, `startCombat` maps to a combat-started event and `endTurn` to a turn-advanced event; those names are reserved for that story, not added now.

**Determinism.** No `Math.random`, `Date.now`, `new Date`, timers, locale APIs, `Object.keys` iteration or `Set` insertion-order reliance. AP, MP, `round` and indexes are safe integers. `MAX_SAFE_INTEGER` overflow is unreachable because only fixed literals, `+1` and `%` on small lengths are used. The same input always produces the same output; fixtures call each function twice and compare projections.

## Risks / Trade-offs

| Risk                                                                 | Mitigation / accepted trade-off                                                                                                                                                             |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two MP fields exist (`Combatant.currentMp`, `Character.currentMp`)    | D6 makes the combatant field authoritative and forbids turn functions from touching the sheet; a fixture guards the invariant; the movement-in-combat story must add the wrapper before any move is called in combat. |
| `CombatState` embeds a non-serializable board                        | D9; combat state is explicitly not a save format. A future save story rebuilds from placements.                                                                                              |
| A hand-built or deserialized state can break invariants              | `endTurn` and `getActiveCombatant` validate `activeIndex` and id resolution and return `invalid-combat-state` instead of throwing.                                                             |
| `no-living-combatant` has no defined consumer yet                    | D7 records that combat resolution owns the transition; the error is closed and testable now.                                                                                                 |
| Non-active combatants show `0/0` AP/MP                               | D5: only the active combatant's points are meaningful; a HUD story decides display.                                                                                                          |
| Fixed turn order ignores speed                                       | Accepted MVP trade-off stated in the proposal; `turnOrder` is a separate id list so a later initiative story can reorder it without changing `Combatant`.                                    |
| Sort order silently drifts to `localeCompare` under refactor        | D4 forbids it and a mixed-case + numeric-suffix fixture fails if the comparator changes.                                                                                                     |

## Fixture and test plan

The proposal names one fixture file, `fixtures/combat/turn-cycle.json`. ADR-000 §2.6 allows exactly one `spec` citation per fixture file, and this change adds six requirements, so the fixture set is split per requirement. `spec-driven-dev` should use this list when writing `tasks.md`; the proposal's single-file name is superseded by this split.

**Envelope.** ADR-000 §2.6: `fixtureVersion: 1`, `spec: "openspec/specs/kernel-contract/spec.md#<requirement>"`, `cases[]`.

**Harness protocol (test-only, not part of the contract).** A JSON fixture cannot encode a `CombatState` because the board is opaque, so each case describes a replay:

- `input.map`: `{ mapId?, mapClass?, width, height, blocked: number[] }`.
- `input.player` / `input.enemies[]`: `{ id, currentHp, currentMp, cell }` (other `Character` fields come from a fixture-local factory; `createCharacter` is not used because it hardcodes `char-0001`).
- `prelude`: an ordered list of `{ op: "endTurn" }` calls and `{ op: "override", id, currentAp?, currentMp?, currentHp? }` mutations applied to the state produced by `startCombat`, so cases can reach mid-combat states without a spending API.
- `action`: `{ op: "start" }`, `{ op: "endTurn" }` or `{ op: "getActive" }`.
- `expected` projection: `ok`, `error`, `activeId`, `round`, `turnOrder`, `combatants[]` as `{ id, currentAp, currentMp, currentHp, characterCurrentMp }`, and `board` as `combatantsOnBoard(state.board)`.
- `repeat: 2` marks a determinism case that runs the same action twice and compares projections.

**`fixtures/combat/start-combat.json`** — `#combat-initialization-startcombat`

| Case id                                                    | Discriminates                                                                      |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `start-player-first-round-one`                             | round 1, active player, player 6/3, enemy 0/0, board holds both placements          |
| `start-rejects-empty-enemies`                              | `no-enemies`                                                                        |
| `start-rejects-empty-player-id`                            | `invalid-combatant-id` for the player                                              |
| `start-rejects-empty-enemy-id`                             | `invalid-combatant-id` for an enemy                                                |
| `start-rejects-duplicate-player-enemy-id`                  | `duplicate-combatant-id` across player and enemy                                   |
| `start-rejects-duplicate-enemy-ids`                        | `duplicate-combatant-id` across enemies                                            |
| `start-rejects-defeated-player`                            | `player-defeated` at `currentHp: 0`                                                |
| `start-rejects-invalid-map-class`                          | `invalid-map-class` via `createCombatBoard`                                        |
| `start-rejects-invalid-dimensions`                         | `invalid-dimensions`                                                               |
| `start-rejects-collision-length-mismatch`                  | `collision-length-mismatch`                                                        |
| `start-rejects-player-out-of-bounds`                       | `out-of-bounds` at player placement                                                |
| `start-rejects-enemy-blocked-cell`                         | `blocked-cell` at enemy placement                                                  |
| `start-rejects-overlapping-enemy-cells`                    | `occupied-cell` for the second enemy in ascending id order                         |
| `start-error-no-enemies-before-invalid-map`                 | order: step 1 wins over step 5                                                     |
| `start-error-empty-id-before-invalid-map`                  | order: step 2 wins over step 5                                                     |
| `start-error-defeated-player-before-invalid-map`           | order: step 4 wins over step 5                                                     |
| `start-error-invalid-map-before-out-of-bounds`             | order: step 5 wins over step 7                                                     |
| `start-error-duplicate-before-blocked-cell`                | order: step 3 wins over step 7                                                     |
| `start-preserves-character-current-mp`                     | D6 drift guard: combatant MP 3, embedded `character.currentMp` still 1              |

**`fixtures/combat/turn-order.json`** — `#deterministic-turn-order`

| Case id                                     | Discriminates                                                                 |
| ------------------------------------------- | ----------------------------------------------------------------------------- |
| `order-player-then-enemies-ascending`       | shuffled enemy input `["enemy-b","enemy-a","enemy-c"]` → `["player","enemy-a","enemy-b","enemy-c"]` |
| `order-uses-code-unit-not-locale`           | `"Zulu"` sorts before `"alpha"`                                               |
| `order-numeric-suffix-is-lexicographic`     | `"enemy-10"` sorts before `"enemy-2"`                                         |
| `order-independent-of-input-permutation`    | two permutations of the same enemies produce identical `turnOrder` and state   |
| `order-includes-defeated-combatant`         | an enemy at `currentHp: 0` still appears in `turnOrder`                       |

**`fixtures/combat/end-turn.json`** — `#turn-advance-endturn`

| Case id                                              | Discriminates                                                                 |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| `advance-player-to-first-enemy`                      | active enemy-a, 6/3, round unchanged                                          |
| `advance-refreshes-only-new-active`                  | enemy-a 6/3 while enemy-b stays 0/0 and player stays 6/3                      |
| `advance-no-carry-over`                              | prelude sets player 2/1, three `endTurn` calls wrap to the player → 6/3, not 8/4 |
| `advance-skips-defeated-enemy`                       | enemy-a `currentHp: 0` → enemy-b becomes active                               |
| `advance-skips-negative-hp-enemy`                    | `currentHp: -3` is defeated                                                   |
| `advance-skips-consecutive-defeated`                 | two defeated enemies skipped in one advance                                   |
| `advance-wraps-to-player-and-rounds-up`              | last enemy ends → player active, round 2                                      |
| `advance-round-stable-within-round`                  | player→enemy and enemy→enemy keep round 1                                     |
| `advance-wrap-after-skipped-tail-increments-round-once` | active b, c defeated, wrap to player → round 2, not 3                      |
| `advance-no-living-combatant`                        | player plus one `currentHp: 0` enemy → `no-living-combatant`, no `value`      |
| `advance-rejects-invalid-active-index`               | hand-built state with `activeIndex: 9` → `invalid-combat-state`               |
| `advance-preserves-input-state`                      | input `activeIndex`, `round` and combatant AP/MP unchanged after the call     |

**`fixtures/combat/get-active-combatant.json`** — `#active-combatant-getactivecombatant`

| Case id                                  | Discriminates                                          |
| ---------------------------------------- | ------------------------------------------------------ |
| `active-at-start-is-player`              | player returned after `startCombat`                    |
| `active-after-advance-is-next`           | enemy-a returned after one `endTurn`                   |
| `active-after-wrap-is-player`            | player returned after the wrap                         |
| `active-rejects-out-of-range-index`      | `invalid-combat-state` for `activeIndex: 9`            |
| `active-rejects-missing-combatant`       | `invalid-combat-state` when `turnOrder` names no combatant |

**`fixtures/combat/turn-cycle-determinism.json`** — `#turn-cycle-determinism-and-immutability`

| Case id                                  | Discriminates                                                       |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `start-repeat-identical`                 | two `startCombat` calls with equal input produce equal projections  |
| `end-turn-repeat-identical`              | two `endTurn` calls with equal input produce equal projections      |
| `end-turn-does-not-mutate-input`         | input projection captured before and after the call is identical    |
| `turn-cycle-values-are-integers`         | every AP, MP, round and index value passes `Number.isInteger`       |

**`fixtures/combat/combatant-shape.json`** — `#combat-state-and-combatant-shape`

| Case id                                  | Discriminates                                                     |
| ---------------------------------------- | ----------------------------------------------------------------- |
| `combatant-id-mirrors-character-id`      | combatant `id` equals the character id for player and enemies     |
| `turn-functions-leave-character-mp`      | `character.currentMp` unchanged after `startCombat` and `endTurn` |

Test files in `packages/kernel/test/` mirror the fixture files; one test module per fixture file is the expected split.

One scenario is not expressible as a JSON fixture: `Combat state carries the opaque board as a runtime handle` clones `state.board` and asserts `placeCombatant` returns `unknown-board`. It is a plain unit test in `packages/kernel/test/combat-state.test.ts`, not a fixture case.

## Module layout

```text
packages/kernel/src/combat/
  types.ts              Combatant, CombatState, placement/input/result types, BASE_AP, BASE_MP
  turn-order.ts         internal id comparator and turn-order builder (not exported from the package barrel)
  start-combat.ts       startCombat
  end-turn.ts           endTurn
  get-active-combatant.ts
  index.ts              barrel for the module
```

`packages/kernel/src/index.ts` re-exports the three functions, `BASE_AP`, `BASE_MP` and the public types (`Combatant`, `CombatState`, `CombatantPlacement`, `StartCombatInput`, `StartCombatError`, `StartCombatResult`, `EndTurnError`, `EndTurnResult`, `ActiveCombatantError`, `ActiveCombatantResult`). No ADR is added: the shape is an additive kernel contract whose persistence footprint is explicitly declared in D9.

## Slices

PR-sized units, in dependency order. Each slice ends with fixtures, tests and exports for what it adds.

1. **Types, turn order and `startCombat` happy path** — `types.ts`, `turn-order.ts`, `start-combat.ts` with validation and board build; `start-combat.json` and `turn-order.json`; barrel exports.
2. **`startCombat` rejection order and MP drift guard** — remaining `start-combat.json` cases, including the order-discriminating cases and `start-preserves-character-current-mp`.
3. **`endTurn`** — advance, skip, wrap, round, refresh, closed errors; `end-turn.json`.
4. **`getActiveCombatant`** — selector and `invalid-combat-state`; `get-active-combatant.json`.
5. **Determinism and shape fixtures** — `turn-cycle-determinism.json`, `combatant-shape.json`, repeated-call projections, package `index.ts` re-exports.

Slices 1 and 3 are the only ones with real logic; 2, 4 and 5 are test-heavy and can be reviewed on their own.
