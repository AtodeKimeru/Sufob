# Enrichment: SUF-7 — Equip and unequip items

Source: Jira SUF-7 (Historia, Medium, labels: `character`), enriched 2026-12-12. The card's description now carries this content under `## Original` / `## Enhanced`.

## Original

As a player, I want to equip and unequip items so that I can boost my stats.

**Acceptance Criteria:**

- GIVEN items in inventory
- WHEN I equip them in Weapon, Armor, or Accessory slots
- THEN stat bonuses are applied.

**Design Decision:** 3 slots, flat bonuses, no rarity/affixes (SP-05).

## Enhanced

### Summary

Three fixed slots (`weapon`, `armor`, `accessory`) plus two pure kernel operations, `equipItem` and `unequipItem`, that move an owned item between inventory and a slot. Equipped items contribute flat integer bonuses. The flat stat fields stay base/allocated; a pure query derives effective stats. Every rejection is an error code — no throw, no mutation.

### Current state in the repository (verified 2026-12-12)

| Fact | Where |
| --- | --- |
| `Character.equipment` is an untyped `Record<string, unknown>` | `packages/kernel/src/character/character.ts` |
| `createCharacter` starts with `equipment: {}` | `packages/kernel/src/character/creation.ts` |
| `awardXp` passes `equipment` through untouched | `packages/kernel/src/progression/progression.ts` |
| No item, inventory or equipment module exists | `packages/kernel/src/**` |
| `Character` has no `inventory` field, so "GIVEN items in inventory" has nothing behind it | `character.ts` |
| ADR-003 §D3 fixes the `CharacterSaveV1` key list with no `inventory`; `equipment` encodes as `{ slot, itemId }[]` sorted by slot | `docs/adr/ADR-003-persistence-desktop-packaging.md` |
| ADR-003 assigns `EquipmentChangedEvent` to the `progression` capability through the save-contract change | ADR-003 §D3 → SUF-36, SUF-42 |
| Convention: pure functions returning `{ ok, value }` or `{ ok: false, error }`; newer features use error-code unions | `packages/kernel/src/combat/types.ts`, `progression/progression.ts` |
| Frozen catalog precedent: `spellCatalog` + `getSpell`, fixtures under `fixtures/progression/` | `packages/kernel/src/spells/catalog.ts` |

Two gaps the original text hides:

1. **Inventory does not exist.** Either this change introduces it (recommended, D1) or the acceptance criteria must be rewritten to "items that exist in the static catalog".
2. **ADR-003's v1 payload has no `inventory` key.** SUF-36 is linked as blocked by this card and is not implemented yet, so if D1 accepts inventory, ADR-003 (its change is still open) must be amended before SUF-36 lands.

### Scope

In scope: the three-slot equipped representation on `Character`; a static item catalog; equip/unequip operations with error codes; an effective-stats query; determinism and immutability guarantees; fixtures and tests for every rule.

Out of scope, each with its reason: rarity tiers, affixes, durability, item levels, stat requirements, set bonuses (PRD FR-20 deferred; flat bonuses only per this card); crafting, shops, merchants, drop tables (PRD FR-25 excluded; loot is FR-17); inventory UI and item management beyond equip/unequip; save encoding and `EquipmentChangedEvent` emission (ADR-003 §D3, SUF-36/SUF-42); combat consuming effective stats (a combat-math change); stacking or quantities; multi-accessory slots; HUD readout of equipped items (D8).

### Open decisions (settle in `design.md` before code)

| # | Question | Recommendation | Owner |
| --- | --- | --- | --- |
| D1 | Does `Character` gain `inventory`? | Yes: `readonly inventory: readonly ItemId[]`, unique ids, insertion order preserved. Cost: one required field ripples through 7 fixtures under `fixtures/progression/` and 5 test files, plus the ADR-003 amendment. | simulation-architect (contract), world-progression-designer (how items arrive) |
| D2 | How are slots typed? | Closed union `'weapon' \| 'armor' \| 'accessory'`; an unknown slot key is rejected on read, never silently kept | world-progression-designer |
| D3 | Base vs effective stats | Flat fields stay base/allocated; an effective-stats query sums catalog bonuses in slot order `weapon, armor, accessory`; base stats are never rewritten in place | simulation-architect (contract), world-progression-designer (behavior) |
| D4 | Which keys can an item bonus? | `attack`, `defense`, `speed`, `maxHp`, `maxMp`. Exclude `vitality`: no vitality-to-`maxHp` mapping exists, so the bonus would be inert. AP/MP bonuses stay out until combat consumes effective stats. | world-progression-designer |
| D5 | Unequip that lowers `maxHp`/`maxMp` below `currentHp`/`currentMp` | Clamp current to the new max in one integer `min` step after the total is computed; the alternative is rejecting the unequip | world-progression-designer |
| D6 | Equip into an occupied slot | Replace, and return the displaced item to the inventory (DOFUS-like); no `slot-occupied` error | world-progression-designer |
| D7 | Are events emitted here? | No. `EquipmentChangedEvent` is defined and emitted by the save-contract change (SUF-36/SUF-42); this change returns the new `Character` only | simulation-architect |
| D8 | HUD readout of equipped items and their effects (PRD FR-5, third bullet) | Separate card: `view-planner` then `view-developer`; keeps this change to one package and one gate | spec-driven-dev |
| D9 | Catalog contents | 3-5 frozen entries, one per slot, catalog order `slot` then `id`; values live in a fixture, not in prose | world-progression-designer |

## Functional requirements (carried into the specs)

| ID | Requirement |
| --- | --- |
| FR-E1 | One static frozen catalog; entries carry `id`, `name`, `slot`, `bonuses`; lookup returns the entry or `undefined`; order `slot` then `id` |
| FR-E2 | Equip returns a new `Character` with the id in its catalog slot and removed from `inventory`; input untouched |
| FR-E3 | Replacing returns the displaced item to `inventory` |
| FR-E4 | Unequip clears the slot and returns the item to `inventory` |
| FR-E5 | Stable rejection codes, never throws: `unknown-item`, `item-not-in-inventory`, `slot-empty`, `invalid-slot`, `catalog-slot-mismatch` |
| FR-E6 | Effective stats are integers over `attack`, `defense`, `speed`, `maxHp`, `maxMp`, `currentHp`, `currentMp`, computed from base fields plus bonuses with the D5 clamp applied last |
| FR-E7 | Equip/unequip never change `id`, `name`, `level`, `experience`, `availableStatPoints`, `spells`, or base stats |
| FR-E8 | `awardXp` preserves `equipment` and `inventory`; `createCharacter` returns `equipment: {}` and `inventory: []` |

N/A: no HTTP endpoints or URLs — the kernel functions are the whole interface (single-player, no server).

## Non-functional

Integer-only determinism with fixed summation order; frozen catalog; error codes for every input including non-strings; at most three slot lookups per call; no network, storage or DOM (kernel tsconfig plus `check:boundaries`); no kernel logging.

## Handoff

- SUF-1 is Listo: this card is unblocked.
- If D1 accepts inventory, **SUF-36's `CharacterSaveV1` delta must add `inventory`** and its catalog check must validate item ids and slots, or a load drops equipment.
- `SP-05` is not a document in the repo. Cite `docs/prd/scope-mvp.md` §3 and PRD FR-5 instead.
- Combat uses `BASE_AP = 6` / `BASE_MP = 3` and `Combatant.character`; switching it to effective stats is a separate card.

---

## Process notes

- **Planning tier deviation:** AGENTS.md §5 requires `enrich-us` on the provider's high-reasoning tier. This session ran `enrich-us` on `deepseek-v4.1-flash-free` by explicit user decision on 2026-12-12 (the toolset cannot switch the session model). Every decision above therefore needs its owner's sign-off in `design.md` or the capability delta before code.
- **Status move:** not applied. Project SUF has no "To refine" or "Pending refinement validation" status (workflow: Por hacer → En curso → Revisar → Listo); SUF-7 stays "Por hacer" and moves when implementation starts.
