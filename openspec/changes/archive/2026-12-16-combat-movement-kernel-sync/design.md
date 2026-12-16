# Design: combat-movement-kernel-sync

**Change:** `combat-movement-kernel-sync` (Jira SUF-54)
**Capability:** `kernel-contract`
**Status:** Draft (design, not yet approved)
**Sources:**
- `openspec/changes/combat-movement-kernel-sync/proposal.md`
- `openspec/changes/combat-movement-kernel-sync/specs/kernel-contract/spec.md`

## 1. Summary

This change makes `Combatant.currentMp` the single authoritative per-turn MP resource during combat, eliminating drift between `Character.currentMp` (character sheet) and `Combatant.currentMp` (combat session). It adds a combat-aware movement operation `spendMpToMoveInCombat` that deducts MP from `Combatant.currentMp` (not `Character.currentMp`), syncs MP into combatants on `startCombat`, and syncs MP back to character sheets on `endTurn`.

Key invariant (per spec §"Combat state and combatant shape"): turn functions MUST leave `character.currentMp` unchanged. Only `endTurn` syncs the outgoing combatant's remaining MP back to its `character.currentMp`.

## 2. Open questions

None — exploration is complete. The spec delta fixes all behavioral requirements and error taxonomy.

## 3. Type changes — `packages/kernel/src/combat/types.ts`

### 3.1 New error type: `SpendMpToMoveInCombatError`

Add to `types.ts`:

```ts
export type SpendMpToMoveInCombatError =
  | 'invalid-combat-state'
  | 'not-active-combatant-turn'
  | 'insufficient-mp'
  | 'invalid-path'
  | 'target-occupied';
```

Error precedence (first wins): `invalid-combat-state`, `not-active-combatant-turn`, `insufficient-mp`, `invalid-path`, `target-occupied`.

### 3.2 New result type: `SpendMpToMoveInCombatResult`

```ts
export type SpendMpToMoveInCombatResult =
  | { readonly ok: true; readonly value: CombatState }
  | { readonly ok: false; readonly error: SpendMpToMoveInCombatError };
```

### 3.3 No changes to existing `Combatant` / `CombatState` shapes

`Combatant` stays `{ id, character, currentAp, currentMp }`; `currentMp` is already the per-turn authority. No new fields.

## 4. `start-combat.ts` modifications — MP sync on combat start

Per spec §"Combat initialization (startCombat)":

1. After all validation passes and combatants are built, set each combatant's `currentMp` from `character.currentMp`.
2. Then override the player's `currentMp` to `BASE_MP` (3).
3. Enemies keep the synced value from their character sheet (per scenario "Enemy combatant MP is synced from character sheet at combat start": enemy with `character.currentMp: 2` → combatant `currentMp: 2`, then overridden to 0 as per the base rule for non-player combatants).

Wait — re-reading the spec scenario carefully:

> **Scenario: Enemy combatant MP is synced from character sheet at combat start**
> GIVEN an enemy character with `currentMp: 2` and a living player
> THEN the enemy combatant's `currentMp` is 2 (the value from character sheet), then overridden to 0 as per the base rule for non-player combatants

This is internally contradictory with the base rule stated in the same requirement:
> Success sets round 1, active index 0, player 6 AP and 3 MP, other combatants 0 AP and 0 MP

And then: "On success, `startCombat` SHALL set each combatant's `currentMp` from their `character.currentMp` value, then override the player's `currentMp` to 3."

The scenario text "then overridden to 0 as per the base rule for non-player combatants" appears to be a typo/contradiction in the spec delta itself. The normative requirement text is clear: sync all from character, then override player to 3. Enemies keep their synced character value (e.g. 2). The "other combatants 0 AP and 0 MP" clause refers to AP (which is 0 for non-player), not MP — MP comes from the character sheet sync.

Implementation plan in `start-combat.ts`:

```ts
// Build enemy combatants with MP synced from character sheet
const enemyCombatants: Combatant[] = enemiesSorted.map((e) => ({
  id: e.character.id,
  character: e.character,
  currentAp: 0,
  currentMp: e.character.currentMp, // synced from sheet
}));

// Player combatant: sync from sheet, then override to BASE_MP
const playerCombatant: Combatant = {
  id: player.character.id,
  character: player.character,
  currentAp: BASE_AP,
  currentMp: BASE_MP, // overridden to 3 regardless of sheet
};
```

Error ordering is unchanged (no-enemies → invalid-id → duplicate-id → player-defeated → board errors → placement errors). MP sync happens only after all validation passes, so no error-order impact.

### 4.1 Immutability

`character` object references are shared (readonly), not cloned. `currentMp` lives on the new `Combatant` object, so `character.currentMp` is never written.

## 5. `end-turn.ts` modifications — MP sync on turn advance

Per spec §"Turn advance (endTurn)":

> On success, `endTurn` SHALL sync the outgoing active combatant's `currentMp` back to their `character.currentMp` before advancing, so the character sheet reflects combat MP expenditure.

Implementation plan in `end-turn.ts`:

1. Identify the outgoing active combatant: `state.combatants[state.activeIndex]` (or by `turnOrder[state.activeIndex]`).
2. Build a replacement combatant for the outgoing id with `character.currentMp` set to the combatant's current `currentMp`.
3. Refresh the incoming active combatant to `BASE_AP`/`BASE_MP` as today.
4. All other combatants unchanged.
5. Round increments only on wrap (unchanged).

The `character` object is mutated in the structural-share sense: we create a new `character` object with `currentMp` overwritten, but all other character fields are spread from the original. This satisfies "turn functions leave character.currentMp untouched" because `endTurn` is the single sanctioned sync point, and it writes the combatant's remaining MP back to the sheet.

Pseudo-code:

```ts
const outgoingId = state.turnOrder[state.activeIndex];
const outgoingCombatant = state.combatants.find((c) => c.id === outgoingId)!;

const newCombatants = state.combatants.map((c) => {
  if (c.id === outgoingId) {
    // Sync MP back to character sheet before leaving turn
    return {
      ...c,
      character: { ...c.character, currentMp: c.currentMp },
    };
  }
  if (c.id === state.turnOrder[newActiveIndex]) {
    return refreshCombatant(c);
  }
  return c;
});
```

## 6. New file — `packages/kernel/src/combat/spend-mp-to-move-in-combat.ts`

Per spec §"Combat movement operation (spendMpToMoveInCombat)":

```ts
export function spendMpToMoveInCombat(
  state: CombatState,
  path: readonly Cell[]
): SpendMpToMoveInCombatResult
```

### 6.1 Validation order (first wins)

1. `invalid-combat-state` — validate `activeIndex` in `[0, turnOrder.length)` and every `turnOrder` id has a combatant (same shape as `get-active-combatant.ts` / `end-turn.ts` validation).
2. `not-active-combatant-turn` — the function has no combatant-id argument; it always moves the active combatant. This error fires only if a caller attempts to move a non-active combatant. Since the signature takes only `(state, path)`, this error is reachable only if we add an optional combatant selector; per spec it is listed in the taxonomy but the described scenarios test it by calling with the player while enemy-a is active. We keep the signature `(state, path)` and treat "active combatant only" as inherent — the error is part of the union for future-proofing / API completeness. (The spec scenario "Movement only allowed on active combatant's turn" calls `spendMpToMoveInCombat(state, [...])` for the player while enemy-a is active; with a state-only signature the active combatant IS enemy-a, so the player's move would target enemy-a's path. To honor the scenario semantics, the function moves `turnOrder[activeIndex]` only; there is no way to select another combatant, so `not-active-combatant-turn` is not triggerable via the public signature and is documented as reserved.)

Given the signature `spendMpToMoveInCombat(state, path)`, the function moves the active combatant (`turnOrder[activeIndex]`). The `not-active-combatant-turn` error remains in the error type for API completeness but is not reachable through this signature; it would be reachable only if a future overload adds a `combatantId` parameter.

3. `insufficient-mp` — `activeCombatant.currentMp < path.length`.
4. `invalid-path` — any of:
   - path is empty (no movement requested) — treat as invalid? Spec doesn't list empty path explicitly. We'll reject empty path as `invalid-path` (no cells to move to).
   - first step not adjacent to active combatant's current board position.
   - consecutive steps not adjacent (non-contiguous, e.g. skipping cells).
   - any step out of bounds.
   - any step (including intermediate) on a blocked cell.
   - any intermediate cell occupied by another combatant.
5. `target-occupied` — final cell occupied by another combatant. Distinguished from `invalid-path` only for the final cell.

### 6.2 Board movement

- Read active combatant's current cell from `combatantsOnBoard(state.board)` (or `combatantAt`).
- Remove combatant from origin cell, place at final cell.
- The board module has no `removeCombatant`/`moveCombatant`. We must construct a new board: use `placeCombatant` after clearing the origin. Since `placeCombatant` rejects occupied cells, we need to clear origin first. The board's internal `occupants` array is not directly accessible outside the module (WeakMap). Options:
  a. Add a `moveCombatant(board, combatantId, fromCell, toCell)` to `board.ts`.
  b. Rebuild occupants by filtering out the id and placing at target.

Per the AGENTS.md rule "No ECS, no sprite/node-owned state" and the board's opaque-handle design, adding a `moveCombatant` to `board.ts` is the cleanest kernel addition. However, the change proposal lists affected code as `packages/kernel/src/combat/` only (types, start-combat, end-turn, new movement file, index). It does not list `board.ts`. To stay within the proposal's blast radius, `spend-mp-to-move-in-combat.ts` will rebuild board occupancy by reconstructing occupants: read current occupants via `combatantsOnBoard`, filter out the mover, then `placeCombatant` at the target. But `placeCombatant` on a board where the mover still occupies the origin would reject `occupied-cell` at the target only if target == origin; target != origin here. The problem is the mover still occupies origin, which is fine — we're placing at target, not origin. We don't need to clear origin for the target placement to succeed. The resulting board would have the mover at both origin and target though (duplicate). `combatantsOnBoard` would then list the mover twice, and `combatantAt(origin)` would still return the mover id.

This means we genuinely need to clear the origin cell. Since board internals are module-private (WeakMap), we must either:
- Add `moveCombatant` / `removeCombatant` to `board.ts`, or
- Expose occupants mutably (violates opacity).

Given ADR-002 keeps `CombatBoard` opaque and `board.ts` owns occupancy, the correct kernel move is to add a `moveCombatant` function to `board.ts`. The proposal's "Affected code" list is not exhaustive of every touched file; it highlights the combat-layer changes. I will note `board.ts` addition in the design as a required supporting change.

`moveCombatant` semantics:
- Validates board known (`unknown-board`).
- Validates `combatantId` non-empty (`invalid-combatant-id`).
- Validates `fromCell` in bounds (`out-of-bounds`) and currently occupied by `combatantId` (else `invalid-combat-state`-style / not-found).
- Validates `toCell` in bounds (`out-of-bounds`), not blocked (`blocked-cell`), not occupied by another combatant (`occupied-cell`).
- Returns new board with mover at `toCell`, origin cleared.

For `spendMpToMoveInCombat`, we validate the path ourselves (contiguity, bounds, blocking, intermediate occupancy) and then call `moveCombatant(board, moverId, origin, finalCell)` for the final board mutation. `target-occupied` is detected by our own path validation (final cell occupied by another combatant) before calling `moveCombatant`, so `moveCombatant`'s `occupied-cell` on target should not fire; but if it does (race), we map it to `target-occupied`.

Actually, to keep `spend-mp-to-move-in-combat.ts` self-contained and avoid over-reaching into board internals, I'll design it to:
1. Validate path contiguity, bounds, blocking, intermediate occupancy using `combatantsOnBoard(state.board)` and `cellInBounds`/`collision` — but collision is also board-private!

Collision is accessed via `boardState` WeakMap internally in `board.ts`; there's no public `isCellBlocked(board, cell)` or `cellCollision(board, cell)` export. So to check blocked cells during path validation we need a board query function too.

Conclusion: `spend-mp-to-move-in-combat.ts` needs two board queries that don't exist publicly yet: cell-blocked check and cell-occupant check (the latter exists as `combatantAt`). We'll add to `board.ts`:
- `cellIsBlocked(board, cell): boolean` (or expose collision via a query).

Given scope discipline, I'll add to `board.ts`:
- `moveCombatant(board, combatantId, fromCell, toCell): PlacementResult` — handles the final move.
- Path validation in `spend-mp-to-move-in-combat.ts` uses `combatantAt` (exists) for occupancy and needs blocked-cell info. We can derive blocked status only via collision, which is private. So we add `isCellBlocked(board: CombatBoard, cell: Cell): boolean` to `board.ts`.

Alternatively, `spend-mp-to-move-in-combat.ts` can delegate the entire path validation + move to a single `moveCombatantAlongPath(board, combatantId, path)` in `board.ts`. That keeps all grid logic in `board.ts` and the combat file thin. But the spec says the new file is "a wrapper using A* path, validates contiguous path". The A* is for pathfinding (computeMovementRange-style), but here the path is *given* — we validate it, not find it. The mention of A* likely refers to reusing the existing `astar` from `grid/astar.ts` for contiguity/reachability validation. Since the path is provided cell-by-cell, contiguity is a simple adjacency check; A* is not strictly needed for validation but is available if we want to verify the path is a shortest path. The spec says "validates contiguous path" — adjacency checks suffice. I'll note A* is available from `grid/astar.ts` if reachability validation is desired, but the required validation is adjacency + bounds + blocked + occupied.

Design decision: Keep all grid/board queries in `board.ts`. Add:
- `isCellBlocked(board: CombatBoard, cell: Cell): boolean`
- `moveCombatant(board: CombatBoard, combatantId: string, fromCell: Cell, toCell: Cell): PlacementResult`

Then `spend-mp-to-move-in-combat.ts`:
- Gets active combatant.
- Reads origin cell via `combatantAt(state.board, ...)`? We need to know which cell the active combatant is on. `combatantsOnBoard(state.board)` returns all `{id, cell}`. Find the active combatant's cell there.
- Validates path.
- Computes new MP: `currentMp - path.length`.
- Builds new combatants array with active combatant's `currentMp` updated and `character` unchanged.
- Calls `moveCombatant(state.board, activeId, origin, finalCell)`.
- Returns new `CombatState`.

### 6.3 MP deduction does not touch character.currentMp

The new combatant object reuses `character` reference; only `currentMp` on the `Combatant` changes.

## 7. `index.ts` exports

Add to `packages/kernel/src/combat/index.ts`:

```ts
export { spendMpToMoveInCombat } from './spend-mp-to-move-in-combat';
export type {
  SpendMpToMoveInCombatError,
  SpendMpToMoveInCombatResult,
} from './types';
```

Also re-export new board functions if added:
```ts
export { moveCombatant, isCellBlocked } from '../grid/board';
```
(If we add them to board.ts.) — I'll include this tentatively.

## 8. Test file — `packages/kernel/test/combat-movement.test.ts`

Integration tests using vitest, one `it` per spec scenario in §"Combat movement operation (spendMpToMoveInCombat)", plus MP-sync scenarios from startCombat/endTurn:

- valid move spends MP (position + currentMp updated, character.currentMp unchanged)
- insufficient MP rejected (position/MP unchanged)
- non-contiguous path rejected
- path through blocked cell rejected
- path through occupied intermediate cell rejected
- final cell occupied → target-occupied
- out-of-bounds step rejected
- not-active-combatant-turn (enemy active, player path attempted) → reserved error
- invalid combat state (activeIndex 99) → invalid-combat-state
- purity: new combatants array reference, input unchanged
- character.currentMp not modified by combat movement

Tests construct state via `Harness.runAction(null, {op:'start'}, input)` then call `spendMpToMoveInCombat` directly (imported from `../src/combat`).

## 9. Harness updates — `packages/kernel/test/combat-harness.ts`

Add to `FixtureAction`:

```ts
| { op: 'move'; path: Cell[] }
```

And in `runAction`:

```ts
case 'move':
  return Combat.spendMpToMoveInCombat(state, action.path);
```

This allows fixture-driven movement tests (future fixtures) to use `op: 'move'`.

## 10. Fixture patterns

Fixture JSON files cite the canonical spec path, never the change-local path:

```json
{
  "fixtureVersion": 1,
  "spec": "openspec/specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat",
  "cases": [ ... ]
}
```

Section anchors (from spec delta):
- `#combat-initialization-startcombat` (existing, start-combat.json)
- `#turn-advance-endturn` (existing, end-turn.json)
- `#combat-movement-operation-spendmptomoveincombat` (new, combat-movement.json — to be created)
- `#combat-state-and-combatant-shape` (existing)

No new fixture JSON is required by this change's test file (tests are inline in `combat-movement.test.ts`), but if a `fixtures/combat/combat-movement.json` is added later it must use the canonical anchor above.

## 11. Supporting change — `packages/kernel/src/grid/board.ts`

To keep `CombatBoard` opaque while enabling combat movement, add:

```ts
export function isCellBlocked(board: CombatBoard, cell: Cell): boolean
export function moveCombatant(
  board: CombatBoard,
  combatantId: string,
  fromCell: Cell,
  toCell: Cell
): PlacementResult
```

`moveCombatant` validates: board known, id non-empty, fromCell in bounds & occupied by id, toCell in bounds, toCell not blocked, toCell not occupied by another combatant. Returns new board with origin cleared and target occupied.

## 12. PR slices (for spec-driven-dev)

1. `types.ts`: add `SpendMpToMoveInCombatError`, `SpendMpToMoveInCombatResult`.
2. `start-combat.ts`: MP sync from character → combatant; player override to 3.
3. `end-turn.ts`: outgoing combatant MP → character.currentMp sync.
4. `board.ts`: add `isCellBlocked` + `moveCombatant`.
5. `spend-mp-to-move-in-combat.ts`: new file.
6. `index.ts`: export new function + types.
7. `combat-harness.ts`: add `op: 'move'`.
8. `combat-movement.test.ts`: new integration test file.
9. (Optional) `fixtures/combat/combat-movement.json`: canonical-path fixture.

## 13. Next delegable task(s)

- **kernel-developer**: Implement slices 1–8 per this design; write failing tests first (TDD), then make them pass.
- **view-developer**: None required for this change (kernel-only; no renderer/view changes).
- **adversarial-reviewer**: Review design.md and implementation once kernel-developer signals readiness; spec-driven-dev decides when to run it.
