# Proposal: Playable Combat Fight Test

## Why

The kernel implements the combat turn cycle and spell AP cost, but `castSpell` only deducts AP — it never reduces HP, there is no targeting, no victory/defeat evaluation, and no enemy AI. The view layer is a stub (`CanvasController` is empty, `HudRoot` returns `null`). As a result a user cannot play a fight end to end. This change closes that gap so a player can run a real fight in the browser and see a win or a loss.

## What Changes

- **Kernel — damage on cast (SUF-52):** `castSpell` gains an optional target and applies integer damage to the target's `currentHp`, clamped at 0, on top of the existing AP cost. A combatant at 0 HP is defeated.
- **Kernel — victory/defeat evaluation:** a pure `evaluateCombat(state)` returns `"player-win"`, `"player-loss"`, or `"ongoing"` from combatant HP, deterministic and integer-only.
- **Kernel — enemy AI turn:** a pure `runEnemyTurn(state)` chooses a deterministic action for an active enemy combatant (cast a known spell at a living opponent when AP allows, otherwise end turn) and returns the new state plus the events it emitted. No randomness.
- **View — renderer:** `CanvasController` owns a real PixiJS v8 `Application`, draws the combat grid from `MapRules`/`MapVisuals` through the existing `projection` module, and draws combatant sprites with HP/AP/MP readouts.
- **View — HUD:** `HudRoot` renders coarse snapshots (active combatant AP/MP/HP, round, spell bar, combat log) derived from kernel state, at most once per applied kernel event.
- **View — input + game loop:** pointer clicks map through `screenToGrid` to typed commands (select target, cast spell, end turn); a `GameLoop` applies commands to kernel state, runs the enemy AI turn, re-renders, and reports errors in the log.
- **Content:** one small in-memory combat map for the test fight (no new Tiled file required for the MVP; the board is built from `MapRules`).

Out of scope, with reasons:

- **Full damage formula (attack/defense scaling, resistances, AoE shapes, status effects):** owned by `combat-rules` proper and large; this change uses a single fixed per-spell damage value so the loop is playable and testable. Expanding the formula is a later `combat-rules` change.
- **Movement during combat:** the kernel has `computeMovementRange`/`spendMpToMove`, but wiring MP movement into the fight is not required for a first playable fight; the fight is cast/end-turn only. Movement is a follow-up.
- **Tiled map authoring and visual reader for real art:** the MVP fight uses a generated grid; production maps are a later `world-progression-designer` change.
- **Persistence / save:** out of scope; owned by ADR-003.
- **Desktop packaging:** out of scope; deferred by ADR-003.

## Capabilities

### New Capabilities

- `combat-view`: the browser presentation and interaction layer for a fight — canvas renderer contract, HUD view models, input mapping to commands, and the game-loop controller that drives kernel state. Requirements are headlessly testable (view-model builders, input mapper, projection usage, loop transitions); rendering itself is validated by a build/smoke check.

### Modified Capabilities

- `kernel-contract`: add requirements for damage-on-cast with targeting, victory/defeat evaluation, and a deterministic enemy-AI turn.

## Impact

- **Affected code:** `packages/kernel/src/combat/*` (cast-spell, new evaluate/victory, new enemy-ai), `packages/kernel/src/index.ts` exports; `packages/view/src/canvas/CanvasController.ts`, `packages/view/src/hud/*`, new `packages/view/src/input/*`, new `packages/view/src/game/*`, `packages/view/src/main.tsx`.
- **Affected tests/fixtures:** new `fixtures/combat/damage.json`, `fixtures/combat/victory.json`, `fixtures/combat/enemy-ai.json`; new kernel tests; new view unit tests (headless).
- **APIs:** `castSpell(state, spellId, targetId?)` signature extension (backwards compatible: target optional); new `evaluateCombat`, `runEnemyTurn` exports.
- **Dependencies:** none added; PixiJS v8 and React already pinned in `packages/view/package.json`.
- **Systems:** none (single-player, no server, no database, no network).
