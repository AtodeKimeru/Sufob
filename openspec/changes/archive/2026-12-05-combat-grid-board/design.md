# Design

## Context

`packages/kernel` contains only `floorDivide`, `createCharacter` and `awardXp`. There is no grid module, no board, and no combatant placement. ADR-002 (SUF-21, Accepted) fixes square orthogonal grid geometry: integer `(x, y)`, row-major storage `i = y * width + x`, neighbour order N/E/S/W, at-most-one-combatant-per-cell, bounds `0 <= x < width`, `0 <= y < height`, maximum size 256 × 256, and the `MapRules` type (§2.4) whose board-consumed fields are `mapClass`, `width`, `height` and `collision`. The kernel-contract capability already defines integer floor division (`FloorDivisionResult` tagged union) and `CharacterResult` (`ok`/`error` tagged unions). This change adds the grid model, `MapRules` type, and an immutable combat board on top of those conventions.

## Goals / Non-Goals

**Goals:**
- Integer-only grid model: `Cell`, `GridBounds`, `isInBounds`, `cellIndex` per ADR-002 D1/D7.
- `MapRules` type per ADR-002 §2.4 D4, type only (no Tiled parser, no pixel/float retention).
- `createCombatBoard(mapRules)` returning a board (bounds + map id) or a typed error, validating `mapClass === "combat"`, positive safe width/height ≤ 256, `collision.length === width * height`, never mutating input, never throwing.
- `placeCombatant(board, combatantId, cell)` returning a new immutable board or a tagged-union error; rejects OOB, `collision === 1`, occupied cell, duplicate id; never overwrites; never throws.
- `combatantAt(board, cell)` returns id or `undefined` (OOB → `undefined`).
- `combatantsOnBoard(board)` returns `{ id, cell }[]` sorted by `(cell.y, cell.x)`, deterministic, no iteration-order dependence.
- Tagged unions `{ ok: true, value }` / `{ ok: false, error }` matching `FloorDivisionResult`/`CharacterResult`.
- Determinism: no `Math.random`, `Date.now`, `new Date`, timers; no `Object.keys`/`Set` insertion-order dependence.

**Non-Goals:**
- Neighbour enumeration, A*, reachable set, MP spend (SUF-6 / ADR-002 F2 remainder).
- Supercover LoS (SUF-3 / ADR-002 F3).
- Turn order, AP/MP refresh (SUF-13).
- Encounter trigger, Overworld → Combat phase, spawn selection (SUF-14 / ADR-002 F8).
- Tiled JSON parser and content registry (ADR-002 F4).
- Renderer, projection, picking (ADR-002 F5; `packages/view` does not exist).
- Combatant stats (HP, AP, MP, spell ids) (SUF-3/SUF-6/SUF-13).

## Decisions

**D1: Grid model types and exact arithmetic.** `Cell = { x: number; y: number }` with integer fields; `GridBounds = { width: number; height: number }` with positive safe integers ≤ 256. `isInBounds(bounds, cell)` is an exact integer comparison `0 <= x < width && 0 <= y < height`. `cellIndex(bounds, cell)` returns `y * width + x` for in-bounds cells, `undefined` otherwise. Ordering and tie-breaking: none required here — equality is coordinate equality; `cellIndex` is row-major and single-valued per cell.

**D2: `MapRules` type.** Defined per ADR-002 §2.4 D4: `mapId`, `mapClass: "combat" | "overworld"`, `width`, `height`, `collision` (`Uint8Array`), `blocksLoS` (`Uint8Array`), `exits`, `teamASpawns`, `teamBSpawns`. `exits` is `Exit[]` (`{ trigger: Cell; targetMapId: string; entry: Cell }`). Type only (NB2, option a): no kernel function in this change builds, sorts or validates `MapRules`, so the spec states no runtime spawn-ordering behavior. The rule "spawn arrays sorted by `(y, x)`" stays in ADR-002 §2.4 and is enforced by the Tiled parser card (ADR-002 F4). Option b (a `sortSpawns` kernel function) was rejected: nothing in D1–D7 consumes spawns, so it would be an unused export. The board consumes only `mapClass`, `width`, `height` and `collision`. No pixel field or float retained.

**D3: Board creation returns `{ ok, value } | { ok, error }`.** `createCombatBoard(mapRules)` returns `{ ok: true, value: { bounds, mapId } }` for a valid combat map, else `{ ok: false, error }`. Validation order, fixed and named: (1) `mapClass !== "combat"` → `"invalid-map-class"`; (2) `width`/`height` not positive safe integers or either > 256 → `"invalid-dimensions"`; (3) `collision.length !== width * height` → `"collision-length-mismatch"`. First failing check wins; no throw. Input `mapRules` never mutated. Result type: `CombatBoardResult = { ok: true; value: CombatBoard } | { ok: false; error: BoardCreationError }`.

**D4: Placement returns `{ ok, value: board } | { ok, error }` and is immutable.** `placeCombatant(board, combatantId, cell)` validates in this fixed order: (1) board unknown to the kernel → `"unknown-board"`; (2) `combatantId === ""` → `"invalid-combatant-id"`; (3) cell OOB → `"out-of-bounds"`; (4) `collision[cellIndex] === 1` → `"blocked-cell"`; (5) cell already occupied → `"occupied-cell"`; (6) `combatantId` already on board → `"duplicate-combatant-id"`. On success, returns a new board with the combatant recorded; the original board is unchanged. Never overwrites; never throws. Result type: `PlacementResult = { ok: true; value: CombatBoard } | { ok: false; error: PlacementError }`. This splits the current single `CombatBoardResult` into two results so each function's error set is closed and exhaustive-switchable.

**D4a: Unknown and cloned boards (N1).** Board state lives in a module-private `WeakMap` keyed by board identity. A spread copy, `structuredClone`, or JSON round-trip of a board is unknown: `placeCombatant` returns `"unknown-board"`, `combatantAt` returns `undefined`, `combatantsOnBoard` returns `[]`. Boards are therefore not save-safe. The save codec (future change) must persist `mapId` plus `combatantsOnBoard(board)` and rebuild the board by `createCombatBoard(mapRules)` followed by `placeCombatant` for each entry in list order. Rejected alternative: storing occupancy on the public object; it would expose mutable state and break the opaque-type guarantee.

**D4b: Combatant id validation (N2).** The empty string `""` is rejected with `"invalid-combatant-id"`. No other format rule applies in this change (ids are opaque non-empty strings); stricter id formats belong to the combatant/content capability. The check runs before cell checks because it is a property of the argument alone.

**D5: Occupancy lookup.** `combatantAt(board, cell)` returns the id on the cell, `undefined` for a free cell and for any OOB cell. `combatantsOnBoard(board)` returns `{ id, cell }[]` sorted by `(cell.y, cell.x)` ascending. Since at most one combatant occupies a cell, ties on coordinates are impossible. Ordering is total and deterministic: sort key `(y, x)` only, never insertion order, object identity, or `Object.keys`/`Set` iteration order.

**D6: Error taxonomy reuses the kernel-contract tagged-union pattern.** Errors match `{ ok: false, error }` as in `FloorDivisionResult`/`CharacterResult`; no new exception types, no throws. Error values are closed string-literal unions, not free strings, so tests pin the validation order by exact code:
- `BoardCreationError = "invalid-map-class" | "invalid-dimensions" | "collision-length-mismatch"`
- `PlacementError = "unknown-board" | "invalid-combatant-id" | "out-of-bounds" | "blocked-cell" | "occupied-cell" | "duplicate-combatant-id"`

Human-readable messages, if needed, are mapped from the code in the view layer.

**D7: Exported surface (B1).** `packages/kernel/src/index.ts` exports `Cell`, `GridBounds`, `isInBounds`, `cellIndex`, `MapRules`, `MapClass`, `Exit` (NN3: field type of the exported `MapRules`, needed to build `MapRules` literals), `CombatBoard`, `createCombatBoard`, `placeCombatant`, `combatantAt`, `combatantsOnBoard`, and the types `CombatantOnBoard` (`{ id: string; cell: Cell }`, element type of `combatantsOnBoard` and of the save placement list), `CombatBoardResult`, `PlacementResult`, `BoardCreationError`, `PlacementError`. Each is a parameter or return type of an exported function, so callers need them by name. `CombatBoard` is an opaque type exposing `bounds` and `mapId` only.

## Risks / Trade-offs

[Determinism: `combatantsOnBoard` order must depend on position only] → Mitigation: occupancy is stored row-major (`i = y * width + x`) and enumerated in ascending index order, which equals `(y, x)` ascending order, so no comparator or sort call is used. Ties are impossible by the one-combatant-per-cell invariant. The spec scenario "combatantsOnBoard is sorted by (y, x) regardless of placement order" pins this.

[Validation ordering is observable] → Mitigation: the fixed order is named in D3 and D4 and pinned by multi-failure scenarios that assert exact error codes, so callers and tests can rely on which of two simultaneous invalid inputs reports first.

[Renaming error values breaks callers] → Mitigation: codes are part of the kernel-contract; changing one is a spec change. Today's free-string messages are replaced, which is safe because no consumer exists outside `packages/kernel` tests.

[Immutability cost on a dense board] → Mitigation: accepted for MVP map sizes (≤ 256 × 256); `placeCombatant` returns a new board rather than mutating in place, matching the command/event boundary contract (no implementation code here).

[Fixture `spec` citation must survive archiving] → Mitigation: fixtures cite `openspec/specs/kernel-contract/spec.md#<slug>`, never the change-local delta path.

## Open Questions

None.
