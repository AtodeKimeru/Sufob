# SUFOB — MVP Product Requirements

> **Document:** Sections 4–5 of the SUFOB MVP PRD  
> **Related source:** `scope-mvp.md` (Sections 1–3; problem framing, target player, MoSCoW scope)  
> **Status:** Requirements drafted. Read together with `scope-mvp.md` for product framing, target player, goals, and non-goals.

This file contains only Sections 4 and 5. It specifies observable product behavior for the SUFOB MVP: a single-player, zero-paywall, screen-based tactical turn-based RPG inspired by DOFUS, with connected screen/zone maps, visible overworld monsters, AP/MP grid combat, and single-character progression.

---

## Scope Clarifications and Amendments

The following decisions were made during PRD finalization. They refine or supersede corresponding statements in `scope-mvp.md`. To keep the project documentation internally consistent, update that source file to reflect these decisions before treating the combined documents as the final locked baseline.

| Area                   | PRD decision                                                                                                                                              | Effect on the earlier scope text                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Tech stack             | Decided (ADR-001, accepted 2026-12-04; ADR-002, accepted 2026-12-04/05): renderer PixiJS v8 + React HUD overlay; optional desktop wrapper (ADR-003) open. | The earlier scope text did not commit to a renderer, framework, or packaging choice; the renderer decision is now locked via ADR-001. |
| Save / persistence     | Not yet locked. Contract: local, single-player save files; mechanism (localStorage, IndexedDB, or wrapper file API) TBD.                                  | The earlier scope text states the contract only; implementation is open.                                                              |
| Combat grid geometry   | Decided (ADR-002, accepted 2026-12-04/05): MVP square orthogonal; diamond isometric deferred.                                                             | The earlier scope text listed orthogonal, isometric diamond, or hexagonal as candidates; the MVP choice is now locked via ADR-002.    |
| Map transitions        | Connected screen/zone maps with explicit exits/transitions (DOFUS-style). Seamless open-world movement is out of MVP scope.                               | The earlier scope text assumes zone-based transitions; UI details TBD.                                                                |
| Character count        | MVP supports exactly one playable character. No party system.                                                                                             | Reinforces the single-character core loop as a Must Have.                                                                             |
| Monetization           | Zero in-app purchases, premium currency, gated content, battle passes, ads, or billing.                                                                   | Confirms monetization as a Won't Have with rationale in `scope-mvp.md`.                                                               |
| Multiplayer            | Zero real-time or turn-based multiplayer, no accounts, no authentication, no server-authoritative state.                                                  | Confirms multiplayer as a Won't Have; SUFOB is strictly single-player and offline.                                                    |
| Crafting / professions | Zero gathering, crafting recipes, profession levels, or crafting-based gear progression.                                                                  | Confirms crafting/professions as a Won't Have with rationale in `scope-mvp.md`.                                                       |

The MVP remains single-player and offline: no account, no network connection, no automatic synchronization, no live collection mutation, no mobile-only distribution, no crafting economy, and no monetization surface is introduced by these requirements.

---

## 4. Product-Level Functional Requirements (`FR-X`)

The requirements below specify observable product behavior. “Must Have” requirements are release requirements unless explicitly identified as blocked by a technical dependency. A technical dependency is not considered satisfied merely because it is written into the package.

### Epic 1 — Character Creation & Progression

#### FR-1 — Single Playable Character Creation

**Priority:** Must Have

The product must allow the player to create a single playable character with a name and base stats.

- Exactly one character is supported in the MVP. No party, no character slots, no character switching.
- Character creation must complete before the player can enter the overworld map.
- Character state (name, level, XP, stats, known spells, equipped items, position) must persist locally between sessions.

#### FR-2 — Character Leveling via XP

**Priority:** Must Have

The product must award experience points (XP) for defeating monsters in combat and allow the character to level up when XP thresholds are reached.

- Level-up must grant at least one stat point to allocate.
- Level-up must be visible to the player (e.g., level indicator updates, stat-point allocation becomes available).
- XP thresholds per level are design parameters to be validated via headless simulation tests; no specific curve is asserted in this PRD.

#### FR-3 — Stat Point Allocation on Level-Up

**Priority:** Must Have

The product must allow the player to allocate stat points gained on level-up to the character's statistics.

- Stat allocation must be explicit: the player chooses which stat receives each point.
- Allocated stats must persist and influence derived values (e.g., maximum AP/MP, spell costs, equipment requirements) as defined by combat math.
- No respec or stat-reset mechanism is required in MVP.

#### FR-4 — Spell Learning and Unlocking

**Priority:** Must Have

The product must allow the character to learn/unlock spells as part of progression.

- Spell unlocks are tied to character level (specific levels are design parameters, TBD).
- Each known spell must have an AP cost and an effect defined in combat math.
- The player must be able to view known spells and their AP costs outside of combat.

#### FR-5 — Item Equipping and Unequipping

**Priority:** Must Have

The product must allow the character to equip and unequip items in defined equipment slots (at minimum: weapon, armor, accessory).

- Equipped items must apply stat bonuses or modifiers to the character as defined by combat math.
- The player must be able to view equipped items and their effects outside of combat.
- Item data (name, slot, stat bonuses) is static for MVP; no procedural generation, rarity tiers, or affixes.

#### FR-6 — Local Character Persistence

**Priority:** Must Have

The product must save and load the character's complete state locally between sessions.

- Saved state includes: name, level, XP, stats, stat points available, known spells, equipped items, map position, and completed transitions.
- Load must restore the character to the saved map position and state.
- The MVP uses a single save slot; multiple save slots are out of scope.

---

### Epic 2 — Overworld Exploration

#### FR-7 — Connected Screen/Zone Maps

**Priority:** Must Have

The product must present the overworld as connected discrete screens or zones (DOFUS-style), navigable on foot.

- Each zone is a self-contained screen with exits/transitions to adjacent zones.
- The player character moves within a zone via user input.
- No seamless open-world movement; zone changes occur only through explicit exits.

#### FR-8 — Visible Overworld Monsters

**Priority:** Must Have

Monsters/creatures must be placed visibly on the map within zones.

- Monsters are represented as visible entities the player can see before engaging.
- Monster placement is static per zone for MVP; dynamic spawning/respawning is deferred.

#### FR-9 — Encounter Trigger from Monster Contact

**Priority:** Must Have

Contact or proximity between the player character and a visible monster must initiate a turn-based encounter.

- Triggering an encounter transitions the game from exploration mode to combat mode on the same zone.
- The monster that triggered the encounter becomes an enemy in the combat grid.
- After combat resolves (win or flee), the game returns to exploration mode on the map.

#### FR-10 — Zone Transitions / Exits

**Priority:** Must Have

The product must allow the player to move between connected zones via exits.

- Crossing an exit loads the destination zone and places the player character at the corresponding entry point.
- Zone transitions must preserve character state (level, stats, spells, equipment, XP).
- No loading UI or seamless streaming is required in MVP; instantaneous zone switch is acceptable.

---

### Epic 3 — Turn-Based Grid Combat

#### FR-11 — Grid-Based Combat Board

**Priority:** Must Have

Combat must occur on a discrete grid.

- The combat grid is separate from the overworld map geometry.
- Grid geometry (orthogonal square, isometric diamond, or hexagonal) was decided during technical discovery (ADR-002, accepted): the MVP uses the orthogonal square grid; diamond isometric is deferred.
- Each combatant occupies one grid cell.

#### FR-12 — Action Points (AP / PA) per Turn

**Priority:** Must Have

Each combatant must have Action Points (AP / PA) available at the start of their turn.

- AP is spent to cast spells or perform attacks.
- AP is replenished at the start of each combatant's turn.
- The player must see the current AP value and the AP cost of each available action before committing.

#### FR-13 — Movement Points (MP / PM) per Turn

**Priority:** Must Have

Each combatant must have Movement Points (MP / PM) available at the start of their turn.

- MP is spent to move the combatant across the combat grid.
- Movement is constrained by MP and by grid geometry / obstacles.
- MP is replenished at the start of each combatant's turn.
- The player must see the current MP value and movement range before committing to a move.

#### FR-14 — Spell Casting with AP Cost

**Priority:** Must Have

The player must be able to cast known spells during their combat turn, spending AP.

- Each spell has a defined AP cost; casting is blocked if insufficient AP.
- Spell effects are defined by combat math (damage, healing, buffs, debuffs, etc.); exact effects are design parameters, TBD.
- Spell target selection occurs on the combat grid (cell or combatant target).

#### FR-15 — Movement with MP Cost

**Priority:** Must Have

The player must be able to move the character on the combat grid, spending MP.

- Each cell entered costs MP; movement is blocked if insufficient MP or if the path is obstructed.
- Movement range is highlighted or otherwise made visible to the player before committing.

#### FR-16 — Turn Order and Combat Flow

**Priority:** Must Have

Combat must proceed in turns, alternating between the player character and enemies.

- The player acts on their turn (spend AP/MP), then ends their turn.
- Enemies act on their turns via simple Utility AI (single-turn decision, no multi-turn min-max pruning).
- Combat continues until all enemies are defeated or the player flees/wins.

#### FR-17 — Combat Resolution and Rewards

**Priority:** Must Have

When all enemies are defeated, combat ends and rewards are granted.

- The player character gains XP from defeated enemies.
- The game returns to exploration mode on the overworld map at the encounter location.
- If the player flees or is defeated, the game returns to the map with an appropriate penalty state (TBD; no permanent death required in MVP).

---

### Epic 4 — Save & Persistence (Local)

#### FR-18 — Single-Slot Save and Load

**Priority:** Must Have

The product must provide save and load for the single character state.

- Save writes the complete character state to local storage.
- Load restores the character state and resumes the game at the saved map position.
- No cloud sync, no accounts, no cross-device save transfer.

---

### Epic 5 — Deferred / Out-of-Scope Requirements

These items are explicitly not part of the MVP. Each is challenged against scope creep.

#### FR-19 — Multiple Playable Characters / Party System

**Priority:** Could Have — deferred

_Pushback:_ Adds party AI, formation, shared XP, multi-character equipment, and turn management for multiple combatants. Deviates from the single-character MVP focus. Deferred unless it can be layered on the single-character state machine with zero risk to the Must Have loop.

#### FR-20 — Equipment Rarity Tiers and Affixes

**Priority:** Could Have — deferred

_Pushback:_ Introduces loot tables, affix generation, and balance tuning beyond the MVP's stat-allocation loop. Basic equippable items (weapon, armor, accessory) with flat stat bonuses are in scope; rarity/affix complexity is deferred.

#### FR-21 — Spell Visual Effects and Animations

**Priority:** Could Have — deferred

_Pushback:_ Animation state machines and visual asset pipelines add renderer coupling before combat math is validated headlessly. Spells function as AP-costed effects with text/log feedback first; polish is post-MVP.

#### FR-22 — Multiple Zones Beyond a Starter Area

**Priority:** Could Have — deferred

_Pushback:_ Each zone requires map art, monster placement, exit connections, and encounter balancing. MVP ships with one connected zone chain sufficient to demonstrate the exploration→combat→progression loop; additional zones are content expansion, not scope.

#### FR-23 — Multiple Save Slots

**Priority:** Could Have — deferred

_Pushback:_ A single auto-save / single save slot satisfies the MVP persistence contract. Multiple slots add UI, conflict resolution, and migration risk. Deferred unless truly zero-cost.

#### FR-24 — Multiplayer / Networking / Accounts

**Priority:** Won't Have — explicitly out of scope

No real-time or turn-based multiplayer, no user accounts, no authentication, no server-authoritative state, no netcode, no PvP or co-op. _Rationale:_ Multiplayer demands server infrastructure, synchronization, latency handling, security, and data-loss guards that dwarf a solo MVP. Single-player offline play eliminates an entire category of architectural risk and keeps the simulation kernel local and headless-testable.

#### FR-25 — Crafting / Professions (Métiers)

**Priority:** Won't Have — explicitly out of scope

No gathering, crafting recipes, profession levels, material nodes, or crafting-based gear progression. _Rationale:_ Crafting is an economy and grind layer that contradicts the "tactical depth without chores" design goal. Character power flows exclusively from leveling, stats, spells, and equipment. Removing crafting removes recipe databases, crafting UI, and material-economy balancing from MVP scope.

#### FR-26 — Monetization, Paywalls, or Pay-to-Win Mechanics

**Priority:** Won't Have — explicitly out of scope

No in-app purchases, premium currency, gated content, battle passes, ads, or billing. _Rationale:_ Monetization introduces payment providers, entitlement servers, purchase restoration, and refund handling—operational complexity with no bearing on proving the single-player tactical loop. Zero friction is a core product value; any payment surface violates it.

#### FR-27 — Mobile-Only or Native Mobile Distribution

**Priority:** Won't Have — explicitly out of scope

No dedicated mobile app, touch-first UI, or app-store packaging. _Rationale:_ Mobile adds separate platform UX, input handling, and distribution overhead. MVP targets a web-native build (optional desktop wrapper) where keyboard/mouse and browser DevTools serve a full-stack developer best.

---

## 5. Success Metrics & Validation

### 5.1 Purpose and Terminology

This section defines binary, verifiable MVP success measures. The identifiers use `SM-X` (`SM` = **Success Measure**). An SM is a pass/fail validation outcome, not a business KPI such as conversion rate, retention, or user satisfaction.

The MVP is successful only when the complete gameplay loop is demonstrated: character creation → overworld exploration → visible monster encounter → turn-based grid combat (AP/MP) → combat resolution with XP rewards → character leveling/stat/spell/equipment progression → local save/load.

A successful isolated feature (e.g., combat alone) does not prove that the MVP works.

### 5.2 Validation Environment

Validation is performed headless where possible (combat math, state transitions) and via the actual client build for map/combat integration. No specific operating system, renderer, or desktop wrapper is mandated; the validation environment matches the stack chosen during technical discovery.

Use an isolated test profile/save containing:

- a created character at level 1 with base stats and no equipped items;
- a connected zone chain with at least one zone containing a visible monster;
- pre-combat character state recorded (level, XP, stats, known spells, equipped items, position);
- post-combat and post-level-up state for comparison.

Do not infer correctness solely from the fact that the game runs or renders; compare recorded state before and after each action.

### 5.3 Success Measures

| ID        | Area                    | Pass Condition                                                                                                                        | Validation Method                                                                                           |
| --------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **SM-01** | Character creation      | The player can create exactly one character with name and base stats; character creation completes and allows entry to the overworld. | Create a character and confirm transition to exploration mode.                                              |
| **SM-02** | Character persistence   | Character state (level, XP, stats, spells, equipment, position) persists and restores across save/load.                               | Save, restart, load; compare all recorded state fields.                                                     |
| **SM-03** | Leveling via XP         | Defeating a monster awards XP; reaching the threshold levels up the character and grants stat points.                                 | Record pre-combat XP, defeat a monster, confirm XP gain; repeat until level-up, confirm stat-point grant.   |
| **SM-04** | Stat allocation         | The player can allocate gained stat points to chosen statistics; allocated points persist and influence derived values.               | Allocate points, confirm stats update; reload, confirm persistence.                                         |
| **SM-05** | Spell learning          | Spells unlock at defined levels; the player can view known spells and AP costs outside combat.                                        | Level up to a spell-unlock threshold, confirm spell appears in known list with AP cost.                     |
| **SM-06** | Item equipping          | The player can equip/unequip items in weapon, armor, and accessory slots; equipped items apply stat modifiers.                        | Equip an item, confirm stat change; unequip, confirm stat reverts.                                          |
| **SM-07** | Overworld navigation    | The player character moves within a zone and crosses exits to connected zones; state persists across transitions.                     | Move character, cross an exit, confirm destination zone loads with character state intact.                  |
| **SM-08** | Visible monster         | Monsters are visible entities on the map before engagement.                                                                           | Enter a zone with a monster; confirm the monster is visible on screen prior to combat.                      |
| **SM-09** | Encounter trigger       | Contact/proximity with a visible monster transitions exploration → combat with that monster as an enemy.                              | Approach a monster, confirm combat begins on a grid with the monster present.                               |
| **SM-10** | Grid combat board       | Combat occurs on a discrete grid; each combatant occupies one cell.                                                                   | Enter combat, confirm a grid is present and combatants occupy cells.                                        |
| **SM-11** | AP spending             | Each combatant has AP per turn; spells/attacks consume AP; insufficient AP blocks casting.                                            | Cast a spell, confirm AP decreases; attempt a spell with insufficient AP, confirm it is blocked.            |
| **SM-12** | MP spending             | Each combatant has MP per turn; movement consumes MP; movement range is visible before committing.                                    | Move the character on the grid, confirm MP decreases and movement range is shown.                           |
| **SM-13** | Combat resolution       | Defeating all enemies ends combat, awards XP, and returns to the map at the encounter location.                                       | Defeat all enemies, confirm combat ends, XP is awarded, and the player is back on the map.                  |
| **SM-14** | Single save slot        | Save and load work with exactly one save slot; no multi-slot UI is present.                                                           | Save, load, confirm no option to create additional slots exists in MVP.                                     |
| **SM-15** | No multiplayer surface  | No accounts, authentication, network connection, multiplayer UI, or server-authoritative state exists.                                | Inspect the client build and running game for any multiplayer/networking affordances; none must be present. |
| **SM-16** | No crafting surface     | No gathering, crafting recipes, profession levels, material nodes, or crafting UI exists.                                             | Inspect the client build and running game for any crafting affordances; none must be present.               |
| **SM-17** | No monetization surface | No in-app purchases, premium currency, gated content, battle passes, ads, or billing exists.                                          | Inspect the client build and running game for any monetization affordances; none must be present.           |

### 5.4 Overall MVP Acceptance Gate

The MVP passes technical validation only when **all Must Have requirements (FR-1 through FR-18) and all applicable Success Measures pass**, including SM-01 through SM-14 and SM-15 through SM-17 (negative confirmations).

Any decision to add multiplayer, crafting, monetization, mobile distribution, party system, rarity/affix gear, spell VFX, multiple zones, or multiple save slots is a scope change. It must be approved and reflected in `scope-mvp.md` before implementation proceeds on that alternative.

### 5.5 What This Section Does Not Claim

The MVP acceptance gate does not establish:

- a specific tech stack, renderer, or desktop wrapper;
- a specific save mechanism (localStorage vs IndexedDB vs file API);
- a specific combat grid geometry (square vs isometric vs hexagonal);
- specific XP curves, stat values, spell effects, or equipment bonuses;
- compatibility with any particular OS, browser, or device;
- generation-time, latency, frame-rate, or bundle-size targets;
- adoption, retention, or player-satisfaction targets.

No benchmark values or user-research results are invented in this PRD.

---

## Technical References

These references support the architectural constraints recorded above. They do not replace the required playable validation.

1. `docs/prd/_sufob.md` — SUFOB Pre-MVP Technical Architecture and Design Brief: deterministic pure-TypeScript simulation kernel behind a command-and-event boundary; Supercover line-of-sight; pathfinding; Utility AI; Phaser 4 / PixiJS v8 + React HUD; optional Tauri v2 wrapper.
2. DOFUS combat and overworld rules (AP/MP grid combat, visible monster encounters, screen-based zones) — used as design inspiration only; no game assets, code, or proprietary data from DOFUS are used or implied.
