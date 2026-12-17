# Design

## Context

The kernel currently exposes `startCombat`, `endTurn`, `evaluateCombat`, `castSpell`, `runEnemyTurn`, and `spendMpToMoveInCombat`. None of these terminate a completed combat or apply XP rewards. `evaluateCombat` returns a terminal `CombatOutcome` (`player-win` | `player-loss` | `ongoing`), and `CombatEvent` already defines `{ type: 'combat-end'; outcome }` where `outcome` excludes `ongoing`. `awardXp` in `packages/kernel/src/progression/progression.ts` is the sole XP application path and must be reused without modification.

`CombatState` carries `playerId` and `combatants: readonly Combatant[]`. The player character is located by `state.combatants.find((c) => c.id === state.playerId)`. Each `Combatant` holds `character` (immutable `Character`, including `currentMp`) plus `currentMp` on the combatant itself. MP authority during combat lives on the combatant; at combat end it must sync back into `character.currentMp`.

`CombatState` is `readonly` throughout: `combatants` is `readonly Combatant[]` and every `Combatant.character` is `readonly Character`. Any update must produce fresh copies; the input state must never be mutated.

## Goals / Non-Goals

**Goals:**
- Provide a pure, deterministic `endCombat({ state, outcome, xp })` command.
- Validate input state first (`invalid-combat-state`) then outcome terminality (`invalid-outcome` for `ongoing`).
- On `player-win`: sync every combatant's `currentMp` into `character.currentMp`, award XP to the player character via `awardXp`, return terminal outcome + updated player character + updated combatants + `CombatEnded` event.
- On `player-loss`: sync every combatant's `currentMp` into `character.currentMp`, no XP awarded, same return shape with `outcome: 'player-loss'`.
- Never mutate input, never throw, deterministic.
- Propagate `awardXp` rejection as the result error without throwing.

**Non-Goals:**
- Any view-layer change (return-to-map rendering).
- Any overworld state mutation.
- Encounter respawn logic (SP-04).
- Any change to `awardXp` itself.
- Adding types to `CombatEvent` (already covers `{ type: 'combat-end'; outcome }`).

## Decisions

**Types added to `packages/kernel/src/combat/types.ts`:**
- `EndCombatInput = { readonly state: CombatState; readonly outcome: CombatOutcome; readonly xp: number }` — outcome accepts full `CombatOutcome`; validation rejects `'ongoing'` at runtime for defense-in-depth.
- `EndCombatError = 'invalid-combat-state' | 'invalid-outcome' | string` — the `string` member carries `awardXp` validation messages (e.g. `'XP amount must be positive'`).
- `EndCombatResult = { readonly ok: true; readonly value: { readonly outcome: Exclude<CombatOutcome,'ongoing'>; readonly playerCharacter: Character; readonly combatants: readonly Combatant[]; readonly event: { readonly type: 'combat-end'; readonly outcome: Exclude<CombatOutcome,'ongoing'> } } } | { readonly ok: false; readonly error: EndCombatError }`.

**Validation order:** state first, then outcome. A malformed state returns `invalid-combat-state` even if `outcome` is `ongoing`. A valid state with `ongoing` returns `invalid-outcome`.

**MP sync:** iterate every combatant in `state.combatants` order; for each, produce a new `Character` with `currentMp` set from the combatant's `currentMp`, and a new `Combatant` carrying that character. Sync happens on both `player-win` and `player-loss`.

**XP award (win only):** locate the player combatant via `playerId`, call `awardXp(playerCharacter, xp)`. On `ok`, use the returned character as `playerCharacter`. On `error`, return `{ ok: false, error }` — the sync already applied to combatants is discarded (fresh result either way; nothing mutated).

**Result envelope:** fresh objects and arrays throughout. `result.combatants` is a new array; each combatant is a new object; `playerCharacter` is a new object (whether from `awardXp` or from MP sync only). Never `===` to any input reference.

**Ordering:** MP sync preserves `state.combatants` array order. XP is applied after sync on win. No randomness, no board reads, integer-only.

## Risks / Trade-offs

- `EndCombatError` includes a `string` member to carry `awardXp` messages. This widens the error union beyond literal strings; callers must treat unknown strings as opaque messages. Alternative (dedicated literal union for XP errors) was rejected because `awardXp` produces free-form messages and the spec requires propagating them verbatim.
- On `player-win` with invalid XP, combatants are synced internally but the returned error discards them. This is correct: a rejected `endCombat` returns no value, so no partial state leaks to the caller. Nothing was mutated.
- `character.currentMp` is overwritten by the combatant's `currentMp` on every `endCombat`, including `player-loss`. This is intentional per the spec: MP authority returns to the character sheet at combat end regardless of outcome.
