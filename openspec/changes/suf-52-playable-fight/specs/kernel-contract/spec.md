## ADDED Requirements

### Requirement: Damage on spell cast (castSpell targeting)

The kernel SHALL accept `castSpell(state, spellId, targetId?)` and keep its existing validation and AP deduction unchanged; omitting `targetId` behaves as today. A supplied `targetId` MUST name a living combatant other than the active one, else `invalid-target` with the state unchanged. A valid target loses the spell's fixed integer damage from `character.currentHp`, clamped at 0: spell-strike 4, spell-spark 3, spell-shove 2, spell-burst 6, spell-mend 0. Defeated combatants remain in state.

#### Scenario: Targeted cast applies fixed damage and still deducts AP

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike` (3 AP, damage 4), and `enemy-a` is living at 8 HP
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 3, and `enemy-a`'s `character.currentHp` is 4

#### Scenario: Overkill damage clamps at zero and never goes negative

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-burst` (4 AP, damage 6), and `enemy-a` is living at 2 HP
- **WHEN** `castSpell(state, "spell-burst", "enemy-a")` is called
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 2, and `enemy-a`'s `character.currentHp` is 0, not -4

#### Scenario: Casting without a target is unchanged from the existing contract

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike`, and `enemy-a` is living at 8 HP
- **WHEN** `castSpell(state, "spell-strike")` is called with no `targetId`
- **THEN** it returns `{ ok: true }`, the player's `currentAp` is 3, and every combatant keeps its pre-cast `character.currentHp`

#### Scenario: Each catalog spell deals its fixed damage value

- **GIVEN** a player active with 6 AP who knows `spell-spark`, `spell-shove` and `spell-mend`, and an enemy living at 12 HP
- **WHEN** `castSpell(state, "spell-spark", "enemy-a")`, `castSpell(state, "spell-shove", "enemy-a")` and `castSpell(state, "spell-mend", "enemy-a")` are each called on fresh states
- **THEN** the enemy's `character.currentHp` becomes 9, 10 and 12 respectively, and the player's `currentAp` becomes 3, 4 and 2

#### Scenario: A defeated target is rejected with invalid-target

- **GIVEN** a started combat where the player is active with 6 AP, knows `spell-strike`, and `enemy-a` has `character.currentHp` 0
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }`, the player's `currentAp` is still 6, and `enemy-a`'s `character.currentHp` is still 0

#### Scenario: An unknown target id is rejected with invalid-target

- **GIVEN** a started combat where the player is active with 6 AP and knows `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "ghost")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }` with no throw and the state unchanged

#### Scenario: Targeting the active combatant itself is rejected

- **GIVEN** a started combat where the player is active with 6 AP and knows `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "player")` is called
- **THEN** it returns `{ ok: false, error: "invalid-target" }` with no throw, the player's `currentAp` is 6 and their `character.currentHp` is unchanged

#### Scenario: Existing spell checks run before target validation

- **GIVEN** a started combat where the player is active with 2 AP, knows `spell-strike`, and `enemy-a` has `character.currentHp` 0
- **WHEN** `castSpell(state, "spell-strike", "enemy-a")` is called
- **THEN** it returns `{ ok: false, error: "insufficient-ap" }`, proving the AP check wins over `invalid-target`

#### Scenario: An unknown spell still wins over target validation

- **GIVEN** a started combat where the player is active with 6 AP and does not know `spell-strike`
- **WHEN** `castSpell(state, "spell-strike", "ghost")` is called
- **THEN** it returns `{ ok: false, error: "spell-not-known" }`

#### Scenario: A targeted cast is pure and returns a new combatants array

- **GIVEN** a started combat projected to `activeId`, `round` and every combatant's AP, MP and HP
- **WHEN** a targeted `castSpell` succeeds
- **THEN** the returned `combatants` array is a different reference from the input's, and every projected input field is unchanged

### Requirement: Combat outcome evaluation (evaluateCombat)

The kernel SHALL provide `evaluateCombat(state)` returning `player-win`, `player-loss` or `ongoing`, pure, integer-only and never throwing. A combatant is defeated when `character.currentHp <= 0`. Precedence is fixed: if the combatant with id `playerId` is absent or defeated the result is `player-loss`; otherwise if every non-player combatant is defeated the result is `player-win`; otherwise `ongoing`. It reads no board, uses no randomness and never mutates state.

#### Scenario: All non-player combatants defeated is a player win

- **GIVEN** a started combat where the player is living and every enemy has `character.currentHp` 0
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-win"`

#### Scenario: A defeated player is a player loss

- **GIVEN** a started combat where the player has `character.currentHp` 0 and at least one enemy is living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`

#### Scenario: Both sides defeated resolves to player loss

- **GIVEN** a started combat where the player has `character.currentHp` 0 and every enemy has `character.currentHp` 0
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`, because the player check runs first

#### Scenario: A living player with a living enemy is ongoing

- **GIVEN** a started combat where the player is living, `enemy-a` has `character.currentHp` 0 and `enemy-b` is living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"ongoing"`

#### Scenario: A state with no non-player combatants is a player win

- **GIVEN** a state whose `combatants` contains only the living player combatant
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-win"`, because every non-player combatant is vacuously defeated

#### Scenario: A state without the player combatant is a player loss

- **GIVEN** a state whose `playerId` names no combatant in `combatants` and whose enemies are all living
- **WHEN** `evaluateCombat(state)` is called
- **THEN** the result is `"player-loss"`, with no throw

#### Scenario: Evaluation is pure and deterministic

- **GIVEN** a started combat state
- **WHEN** `evaluateCombat(state)` is called twice
- **THEN** both calls return the same string and the input state is unchanged

### Requirement: Deterministic enemy AI turn (runEnemyTurn)

The kernel SHALL provide `runEnemyTurn(state)` returning `{ ok: true, value: { state, events } }` or a closed error. Errors, first wins: `invalid-combat-state`, `not-enemy-turn`, then `no-living-combatant` from `endTurn`. An active enemy chooses one action, no randomness: among known catalog spells with integer `apCost > 0` and `apCost <= currentAp`, cast the highest fixed-damage one (tie: lowest spell id, UTF-16 code unit) at the living opponent with the lowest id; else end the turn.

#### Scenario: An enemy with an affordable known spell casts it at the player

- **GIVEN** a started combat where `enemy-a` is the active combatant with 6 AP, knows `spell-strike` (3 AP, damage 4), and the player is living at 20 HP
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: true }` whose `value.state` leaves `enemy-a` active with 3 AP and reduces the player's `character.currentHp` to 16

#### Scenario: The highest-damage affordable spell is chosen deterministically

- **GIVEN** an active enemy with 6 AP that knows `spell-shove`, `spell-strike` and `spell-burst`
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy casts `spell-burst` (6 damage, 4 AP): its AP becomes 2 and the player loses 6 HP

#### Scenario: Unaffordable spells are ignored

- **GIVEN** an active enemy with 3 AP that knows `spell-mend` (4 AP) and `spell-shove` (2 AP)
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy casts `spell-shove` (2 damage): its AP becomes 1 and the player loses 2 HP

#### Scenario: An enemy that cannot afford any known spell ends its turn

- **GIVEN** an active `enemy-a` with 2 AP that knows only `spell-burst` (4 AP), with the player living
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: true }` with the player active again, the round incremented to 2, and no HP change

#### Scenario: An enemy with no known catalog spell ends its turn

- **GIVEN** an active enemy with 6 AP whose known spells are empty, or contain only an id absent from the catalog
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the enemy ends its turn and no HP changes

#### Scenario: An enemy never targets another enemy

- **GIVEN** two living enemies `enemy-a` (8 HP) and `enemy-b` (active, knows `spell-strike`), with the player living
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** the player loses 4 HP and both enemy combatants keep their HP

#### Scenario: With no living opponent the enemy ends its turn

- **GIVEN** an active enemy knowing `spell-strike` and a player whose `character.currentHp` is 0
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "no-living-combatant" }`, propagated from `endTurn`, with no HP change

#### Scenario: A player active turn is rejected

- **GIVEN** a started combat where the player is the active combatant
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "not-enemy-turn" }` with no throw

#### Scenario: A malformed state is rejected before the turn check

- **GIVEN** a state whose `activeIndex` is 99 while `turnOrder` holds two ids
- **WHEN** `runEnemyTurn(state)` is called
- **THEN** it returns `{ ok: false, error: "invalid-combat-state" }` with no throw

#### Scenario: Enemy turn outcome is independent of enemy input order

- **GIVEN** two started combats with the same player and the same enemies `enemy-a` and `enemy-b` supplied in opposite orders, both advanced to `enemy-a`
- **WHEN** `runEnemyTurn` is called on each
- **THEN** the two results have identical `activeId`, `round`, combatant AP/HP projections and `events`

#### Scenario: The input state is not mutated

- **GIVEN** a started combat with a recorded projection of `activeIndex`, `round` and combatant AP/HP
- **WHEN** `runEnemyTurn` returns `{ ok: true }`
- **THEN** every recorded field of the input state is unchanged

### Requirement: Enemy AI action events

`runEnemyTurn` SHALL return the ordered `events` its action emitted: `{ type: "spell-cast", combatantId, spellId, targetId, apCost }`, `{ type: "damage", combatantId, amount, hpAfter }`, `{ type: "turn-end", fromId, toId, round }`, `{ type: "combat-end", outcome }`. A cast emits `spell-cast`, then `damage` only when `amount > 0` (`amount` is HP actually removed), then `combat-end` unless the outcome is `ongoing`. An end turn emits `turn-end`, then `combat-end` unless `ongoing`.

#### Scenario: A damaging cast emits spell-cast then damage

- **GIVEN** an active enemy with 6 AP that knows `spell-strike` casting at a living player at 20 HP
- **WHEN** `runEnemyTurn` succeeds
- **THEN** `events` is `[{ type: "spell-cast", combatantId: "enemy-a", spellId: "spell-strike", targetId: "player", apCost: 3 }, { type: "damage", combatantId: "player", amount: 4, hpAfter: 16 }]`

#### Scenario: A zero-damage cast emits no damage event

- **GIVEN** an active enemy with 6 AP that knows `spell-mend` (4 AP, damage 0) casting at a living player
- **WHEN** `runEnemyTurn` succeeds
- **THEN** `events` contains exactly one entry, `{ type: "spell-cast", combatantId: "enemy-a", spellId: "spell-mend", targetId: "player", apCost: 4 }`

#### Scenario: Clamped damage reports the HP actually removed

- **GIVEN** an active enemy with 6 AP that knows `spell-strike` casting at a player with 3 HP
- **WHEN** `runEnemyTurn` succeeds
- **THEN** the `damage` event has `amount` 3 and `hpAfter` 0, and the last event is `{ type: "combat-end", outcome: "player-loss" }`

#### Scenario: Ending a turn emits turn-end with the new active id and round

- **GIVEN** an active enemy with 2 AP that knows only `spell-burst`, with the player living
- **WHEN** `runEnemyTurn` succeeds by ending the turn
- **THEN** `events` is `[{ type: "turn-end", fromId: "enemy-a", toId: "player", round: 2 }]`

#### Scenario: Event order is stable for repeated calls

- **GIVEN** two deeply equal states whose active combatant is an enemy
- **WHEN** `runEnemyTurn` is called on each
- **THEN** the two `events` arrays are deeply equal, element by element
