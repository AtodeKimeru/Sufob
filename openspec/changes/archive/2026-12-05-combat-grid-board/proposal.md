# Proposal: Combat grid board (SUF-11)

## Why

SUF-11 requires combat to happen on a discrete grid so that positioning matters. `packages/kernel` today contains only `floorDivide`, `createCharacter` and `awardXp` — there is no grid module, no board, and no way to place combatants on cells. ADR-002 (SUF-21, Accepted) fixes square orthogonal grid geometry, cell storage (`i = y * width + x`), neighbour order (N, E, S, W), at-most-one-combatant-per-cell, and the `MapRules` contract. This change turns that decision into the first kernel grid primitives and an immutable combat board that SUF-6 (movement), SUF-3 (spell targeting), SUF-13 (turn flow) and SUF-14 (encounter start) all depend on.

## What Changes

- `packages/kernel/src/grid/cell.ts` — `Cell`, `GridBounds`, `isInBounds`, `cellIndex`, and bounds validation.
- `packages/kernel/src/map/types.ts` — `MapRules`, `MapClass`, exit and spawn types, exactly as in ADR-002 §2.4 (type only; no Tiled parser).
- `packages/kernel/src/grid/board.ts` — `CombatBoard`, `createCombatBoard`, `placeCombatant`, `combatantAt`, `combatantsOnBoard`. A board holds at most one combatant per cell and resolves cell → combatant deterministically.
- `packages/kernel/src/index.ts` — export the new types and functions.
- `fixtures/grid/board.json` — fixture in the ADR-000 §2.6 envelope, `spec` pointing at the new `kernel-contract` requirement headings.
- `openspec/changes/combat-grid-board/specs/kernel-contract/spec.md` — `kernel-contract` delta with requirements R1–R5, each with Given/When/Then scenarios.
- `openspec/changes/combat-grid-board/tasks.md`, `design.md`, `reports/`.

No change is **BREAKING**: this is additive to `packages/kernel`, and no consumer of the new modules exists yet.

## Capabilities

### New Capabilities

None. `MapRules`, the board, and the grid primitives all belong to the existing `kernel-contract` capability.

### Modified Capabilities

- `kernel-contract`: adds requirements R1 (grid model), R2 (MapRules rule type, type only), R3 (board creation), R4 (validated placement), R5 (occupancy queries and determinism). Each requirement has at least one Given/When/Then scenario in the delta spec at `openspec/changes/combat-grid-board/specs/kernel-contract/spec.md`. No change to the existing floor-division requirement.

## Impact

- `packages/kernel/src/`: new `grid/` and `map/` modules, new exports from `index.ts`. kernel-developer implements this.
- `packages/kernel/test/`: new tests generated from `fixtures/grid/board.json`.
- `fixtures/grid/`: new fixture file `board.json`.
- Gate files (`package.json` scripts, eslint, vitest, tsconfigs) unchanged. No ADR, README or `AGENTS.md` change; ADR-002 already fixes geometry and occupancy.
- No server, database, or network call. Single-player only.

## Acceptance Criteria

Each is checked by a command or a report, without a human playtest:

1. `Cell`, `GridBounds`, `isInBounds`, `cellIndex` behave per ADR-002 D1, covered by `fixtures/grid/board.json` cases.
2. `MapRules` type matches ADR-002 §2.4: `mapId`, `mapClass` (`"combat"` | `"overworld"`), `width`, `height`, `collision` (Uint8Array), `blocksLoS` (Uint8Array), `exits`, `teamASpawns`, `teamBSpawns`; `Cell` values inside exits/spawns are integers; spawn arrays sorted by `(y, x)`.
3. `createCombatBoard(mapRules)` accepts a combat map and rejects non-combat `mapClass`, non-positive/non-safe `width`/`height`, values above 256, and `collision.length !== width * height`.
4. `placeCombatant(board, id, cell)` rejects out-of-bounds cells, `collision === 1` cells, occupied cells, and duplicate ids; never throws; never overwrites.
5. `combatantAt(board, cell)` returns the id on the cell, `undefined` for free and out-of-bounds cells.
6. `combatantsOnBoard(board)` returns `{ id, cell }[]` sorted by `(cell.y, cell.x)`.
7. Fixtures written before code; failing tests recorded; `pnpm verify` passes twice in a row; `pnpm spec:validate` passes; `pnpm check:boundaries` passes (report `N/A: T5 pending` if the script is absent).
8. Adversarial review launched, findings fixed or accepted by the user.

## Out of Scope

| Item | Owner | Reason |
| --- | --- | --- |
| Tiled JSON rule parser and content registry | ADR-002 F4 (new Tarea) | Large on its own; tests build `MapRules` literals directly |
| Neighbour order, A*, reachable set, MP spend | SUF-6 (ADR-002 F2 remainder) | Movement concern; the board does not need it |
| Supercover line of sight | SUF-3 (ADR-002 F3) | Spell targeting concern |
| Turn order, AP/MP refresh | SUF-13 | Combat flow |
| Encounter trigger and Overworld → Combat phase | SUF-14 | Needs the phase state machine |
| Renderer, projection, picking | ADR-002 F5; `packages/view` does not exist | View layer |
| Combatant stats, HP, AP, MP, spell ids | SUF-3 / SUF-6 / SUF-13 | The board stores identity and position only |
| PRD "geometry TBD" edits | ADR-002 F7 | Ownership question still open |

## Open Questions

- Spawn selection: ADR-002 §2.4 assigns selecting among spawn candidates to `world-and-encounters` (F8). This card takes explicit placements and validates them, instead of choosing spawn cells. The acceptance criterion "combatants occupy cells" is verified headlessly with explicit placements; the encounter wiring lands in SUF-14.
- `MapRules` before the parser: the type is defined here while the Tiled parser is ADR-002 F4. If F4 lands first, this card adopts its type instead of defining one.
