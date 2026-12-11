# Proposal: Combat turn cycle (SUF-33)

## Why

Combat has a validated grid board (SUF-11) and MP movement (SUF-6), but no turn cycle. Nothing starts combat, identifies whose turn it is, refreshes AP/MP at turn start, or advances control to the next living combatant. Without that state machine, the board and movement cannot be composed into a playable combat loop, and every later combat slice (spells, enemy AI, combat end) would have to invent its own turn bookkeeping.

SUF-33 adds the smallest deterministic turn-cycle kernel: a combat state, `startCombat`, `endTurn` and `getActiveCombatant`. SUF-13 ("Turn order and combat flow") describes the same behavior at a lower level of detail; this change supersedes it as the implementation card.

## What Changes

- New `kernel-contract` requirements (ADDED): deterministic turn cycle with player-first order, enemies sorted by id, round tracking, AP/MP refresh, defeated-combatant skipping, and immutable state transitions.
- New `packages/kernel/src/combat/` module exporting `startCombat`, `endTurn` and `getActiveCombatant`, plus their result and state types.
- `startCombat` reuses the SUF-11 `CombatBoard` contract for placement, bounds, collision and one-combatant-per-cell validation instead of reimplementing occupancy.
- Base AP is 6 and base MP is 3; a combatant's turn always starts at 6/3 and unspent points do not carry over. Non-active combatants hold 0/0 until their turn, so the refresh rule is observable.
- `startCombat` rejects a player whose `character.currentHp <= 0` (`player-defeated`) so every state it produces has a living active combatant.
- All functions are pure, never throw, never mutate inputs, and use integer-only state. No change to `Character`.
- Six fixture files under `fixtures/combat/`, one per added requirement, and fixture-driven tests in `packages/kernel/test/`.
- Export the new functions and types from `packages/kernel/src/index.ts`.

No breaking change: the change is additive to the kernel and no consumer of the new module exists yet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `kernel-contract`: adds the combat turn-cycle requirements (combat initialization, turn order, round progression, AP/MP refresh, defeated-combatant skipping, active-combatant selection, and the tagged-union error contract). The existing board and grid requirements are consumed unchanged.

## Impact

- `packages/kernel/src/combat/`: new module with the combat state types and the three pure functions.
- `packages/kernel/src/index.ts`: new exports.
- `packages/kernel/test/`: new fixture-driven test modules, one per fixture file.
- `fixtures/combat/`: six fixture files (start combat, turn order, end turn, active combatant, determinism, combatant shape).
- `openspec/changes/suf-33-combat-turn-cycle/`: proposal, `specs/kernel-contract/spec.md` delta, design and tasks.
- No change to `packages/kernel/src/character/character.ts`, `packages/view/**`, ADRs, `README`, `AGENTS.md`, or root tooling config. No server, database, or network call.

## Acceptance Criteria

Each is verified headlessly by a fixture case and a vitest test; no human playtest is needed.

1. `startCombat` rejects an empty enemy list with a closed error code.
2. `startCombat` rejects duplicate combatant ids, invalid ids, a defeated player, out-of-bounds cells, blocked cells, occupied cells, and invalid map rules with the corresponding closed error code, first failure winning in the documented order.
3. A successful `startCombat` returns an immutable state whose active combatant is the player, whose round is 1, and whose player has 6 AP and 3 MP while every other combatant is 0/0.
4. Turn order is the player first, then every enemy id in ascending UTF-16 code-unit order, independent of the input array order; defeated combatants stay in the order and are skipped only when a turn advances.
5. `endTurn` advances to the next living combatant, refreshes that combatant to 6 AP and 3 MP, and leaves unspent points from the previous turn unapplied.
6. `endTurn` wraps to the player after the last enemy and increments the round.
7. `endTurn` skips defeated combatants (`currentHp <= 0`).
8. `endTurn` returns the closed `no-living-combatant` error and no state when no other combatant is living; a malformed state returns `invalid-combat-state`.
9. `getActiveCombatant` returns the combatant for the current turn, or `invalid-combat-state` for an out-of-range index or an unresolvable id.
10. Every transition returns a new state and never mutates its input.
11. The same input always produces the same output; no clock, randomness, DOM, Node or timer dependency.
12. `pnpm verify` passes twice in a row, `pnpm spec:validate` passes, and `pnpm check:boundaries` passes, with reports under `reports/`.

## Out of Scope

| Item | Owner | Reason |
| --- | --- | --- |
| Enemy decisions and Utility AI | Future combat AI story | This change only advances turns; it does not act for a combatant |
| Spending AP on spells or attacks | Spell/combat stories | Needs the spell schema and damage pipeline |
| Damage, HP loss and defeat application | Combat math stories | This change reads `currentHp` to skip defeated combatants; it does not apply damage |
| Ending combat, victory/defeat, XP and loot | Combat resolution story | Turn cycle must exist first; resolution is separate |
| Starting combat from the overworld | SUF-14 | Needs the encounter/phase state machine |
| Initiative from stats, Tackle/Lock, line of sight | Later combat stories | Turn order is fixed player-first in the MVP; these are not needed for the cycle |
| Save/load of combat state | Persistence story | `CombatState` is a runtime value; the SUF-11 board is opaque and must be rebuilt from placements |
| View, HUD, animations, input mapping | View layer | Kernel-only story; the view consumes state and events later |

## Questions Settled in Design

These were delegated to `simulation-architect` (state/command contract) and are resolved in `design.md` D1–D10 before `tasks.md`:

- Exact `CombatState` and `Combatant` shape, including whether a combatant embeds a `Character` or a lighter snapshot → D1: a combatant embeds a `Character`.
- Whether `startCombat` accepts placements plus `MapRules` and builds the board, or accepts a pre-populated `CombatBoard` → D2: placements plus `MapRules`.
- The source of truth for per-turn MP, given that SUF-6's `spendMpToMove` spends `Character.currentMp`, and the follow-up integration needed to avoid drift → D6: `Combatant.currentMp`, with a movement-in-combat follow-up story.
- Whether `getActiveCombatant` returns a tagged-union result or a direct `Combatant` → D8: tagged union.
- Player-defeated behavior and the exact `endTurn` behavior when no living combatant exists → D3 and D7: `player-defeated` at start, `no-living-combatant` at advance.
- The exact requirement headings and scenario split in the `kernel-contract` delta → six ADDED requirements, listed in the delta.
