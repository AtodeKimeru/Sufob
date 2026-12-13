# Design

## Context

See `proposal.md` for motivation. The current state that shapes this approach:

- `packages/kernel/src/character/character.ts` declares `Character` as a readonly value with `equipment: Record<string, unknown>`. `createCharacter` sets `equipment: {}`; `awardXp` reconstructs the character field by field and copies `equipment` untouched. There is no `inventory` field and no item, catalog or equipment module.
- The kernel returns `CharacterResult = { ok: true; value: Character } | { ok: false; error: string }` with no throw path. Combat operations use closed string-literal error unions and `readonly` result members (`packages/kernel/src/combat/types.ts`), so the repo carries both the free-text and the code-union convention.
- Catalogs are frozen typed TypeScript modules. `packages/kernel/src/spells/catalog.ts` with its `getSpell` lookup is the precedent; no runtime JSON content loader exists (ADR-000, ADR-002).
- The only persisted character format is ADR-003 §D3's `CharacterSaveV1`. It encodes `equipment` as a `{ slot, itemId }[]` sorted by slot and has no `inventory` key. No save codec exists yet; SUF-36 owns it.
- The kernel has no Command or Event union; the canonical `kernel-contract` spec defines no phases, commands or events today.
- Every character literal in tests and fixtures is typed against `Character`: 7 JSON fixtures under `fixtures/progression/` (`starting-spell`, `immutable-fields`, `invalid-xp`, `known-spells`, `spell-unlocks`, `level-cap`, `xp-threshold`), plus `packages/kernel/test/{character-creation,progression,spells,movement}.test.ts` and `packages/kernel/test/combat-harness.ts`. `fixtures/progression/immutable-fields.json` already uses slot-keyed equipment (`{ "weapon": "sword-01" }`), so the intended shape is already in the golden data.
- `fixtures/kernel/character-creation.json` projects neither `equipment` nor `inventory`, so it needs no value change.

## Goals / Non-Goals

**Goals:**

- Give `Character` a closed, typed equipped map and an inventory list, so the value type itself defines a valid equipped state.
- Define one result envelope and one purity/immutability contract shared by `equipItem` and `unequipItem`, testable headlessly and reusable by later character operations.
- Keep base/allocated stats as the only stored stat authority and make effective stats a pure derivation, so no stored derived value can drift.
- Land no save-version bump, no event, no HUD change and no combat change.

**Non-Goals:**

- Equip/replace/unequip rules, error-code membership, inventory insertion position, bonus keys, catalog contents and effective-stats math including the HP/MP clamp. Those are the `progression` delta, owned by world-progression-designer.
- `CharacterSaveV1` implementation, catalog reference validation, `SAVE_UNKNOWN_REFERENCE` and `EquipmentChangedEvent`: SUF-36/SUF-42.
- The HUD readout of equipped items and combat reading effective stats: separate view and combat-math cards.
- Rarity, affixes, durability, item levels, stat requirements, set bonuses, stacking, multiple accessory slots (proposal "Out of scope").

## Decisions

### D1 (enrichment D1): `Character` gains a required `inventory`

**Decision.** `Character` gains `readonly inventory: readonly ItemId[]`. It is required, not optional. `createCharacter` returns `inventory: []`; `awardXp` copies it untouched. Ids are unique, and array order is significant and preserved by every operation.

**Rationale.** The card's acceptance criterion is "GIVEN items in inventory". Without an ownership list, equip has no ownership rule, so `item-not-in-inventory` cannot exist and the GIVEN clause has nothing behind it. A required field keeps every character literal honest: omitting it is a compile error, so a test cannot silently construct an owner-less character.

**Ripple, named.** 7 fixtures under `fixtures/progression/`; `packages/kernel/test/{character-creation,progression,spells,movement}.test.ts`; `packages/kernel/test/combat-harness.ts`. `fixtures/kernel/character-creation.json` keeps its values, and `character-creation.test.ts` adds an `inventory: []` assertion.

**Persistence consequence.** ADR-003 §D3's `CharacterSaveV1` key list has no `inventory`. The save codec does not exist yet, so this change needs no `saveVersion` bump and no data migration. It does force an ADR-003 §D3 payload amendment, and SUF-36 is blocked until that amendment lands: its delta must add `inventory` to the payload and validate item ids and slots, or a load drops both.

**Alternatives rejected.**

- No inventory; equip an id that exists in the catalog. Rejected: ownership becomes unrepresentable, the card's GIVEN clause is untestable, and a "you can equip any catalog item" game contradicts the proposal's inventory list.
- Optional `inventory?`. Rejected: every consumer would branch on undefined and new literals could omit it, so the type would not enforce the contract.
- A quantity map or a `Set`. Rejected: quantities and stacking are out of scope, and relying on `Set` iteration order is already forbidden by the kernel's determinism rules.

### D2 (enrichment D2): Closed `EquipmentSlot` union with a partial map

**Decision.** `EquipmentSlot = "weapon" | "armor" | "accessory"` and `ItemId = string`, both declared next to `Character` (matching `SpellId`, already declared there). `equipment` is a readonly partial map from `EquipmentSlot` to `ItemId`: an absent key means the slot is empty, and at most one item occupies a slot. A key outside the union MUST NOT appear in a valid `Character`; it is a compile error in a literal and is never produced by the kernel.

**Rationale.** `Partial` is required because `createCharacter` returns `{}` and every existing literal omits slots. A full `Record<EquipmentSlot, ItemId | null>` would force nulls into every literal and into the future save payload. A closed union makes widening the slot set a type error and lets SUF-36 enumerate valid keys.

**Runtime boundary.** Type closure cannot stop a cast, a hand-built JSON fixture, or a future loaded value from carrying an unknown key. Rejecting such a key on read is a progression behavior rule (enrichment D2), and rejecting it on load is SUF-36's `SAVE_UNKNOWN_REFERENCE`. This design states neither; it only fixes the type boundary.

**Alternatives rejected.**

- `Record<string, string>`. Rejected: no compile-time slot set, and the save parser would have to hardcode the list anyway.
- An `enum` or runtime const object. Rejected: extra runtime surface and a second definition for three string literals; a union serializes directly and matches the `MapClass` precedent.
- Three optional fields (`weapon?`, `armor?`, `accessory?`). Rejected: "iterate every slot" and the save encoding become special cases, and adding a slot becomes a schema change instead of a type change.

### D3 (enrichment D3): Base stats stay base; effective stats are a pure derivation

**Decision.** `attack`, `defense`, `speed`, `vitality`, `maxHp`, `maxMp`, `currentHp` and `currentMp` remain the stored base/allocated values. `equipItem` and `unequipItem` MUST NOT rewrite them; they change only `equipment` and `inventory`. Effective stats are a pure query over the character plus the catalog. Summation order is fixed: slot order `weapon`, then `armor`, then `accessory`; for each occupied slot, that slot's catalog bonuses are added once. Every operand is an integer (base stat and flat bonus), so the sum is ordinary integer addition with no rounding and no floor-division step, and the result is an integer. There is at most one item per slot, so no tie exists to break. The query never caches and never writes back.

**Rationale.** A stored effective value drifts from `equipment`: it double-counts on replacement, goes stale after unequip, and is wrong after load. Deriving on demand is at most three catalog lookups and is deterministic. Leaving base fields intact also keeps `awardXp`'s "unchanged fields" rule simple: a level-up copies base stats regardless of equipment.

**Ownership boundary.** The bonus key set and the exclusion of `vitality`/AP/MP (enrichment D4), the clamp of `currentHp`/`currentMp` after a maximum-lowering unequip (enrichment D5), and the effective-stats requirement text are the `progression` delta, owned by world-progression-designer. This design fixes only the summation order, the integer arithmetic and the no-write-back rule.

**Alternatives rejected.**

- Rewrite base stats on equip and reverse on unequip. Rejected: replacement double-counts or needs the pre-equipment value stored, the operation is not reversible once a save is loaded, and `awardXp` would carry mutated "base" stats.
- Store an effective-stats snapshot on `Character`. Rejected: derived state in the value and in `CharacterSaveV1`, with no consumer that cannot call the query.
- Compute one aggregate number. Rejected: five independent stats are queried by the future HUD and combat, and an aggregate loses the per-stat breakdown the spec requires.

### D4 (enrichment D7): No commands and no events in this change

**Decision.** `equipItem` and `unequipItem` take a `Character` and return a result. Nothing emits or consumes a command or an event, and no GameState phase changes. `EquipmentChangedEvent` is not defined, emitted or named as a callable here; it belongs to the save-contract work (SUF-36/SUF-42), and its trigger wiring is ADR-003 §D4.

**Rationale.** The kernel has no Command/Event union today; inventing one from a two-function slice would pre-empt the command/event-boundary story. Autosave after an equip needs the event, and the event needs the ADR-003 amendment this change forces, so separating the two keeps each PR's gate small.

**Alternatives rejected.**

- Emit `EquipmentChangedEvent` from `equipItem`. Rejected: there is no session controller consumer and no save trigger yet, and it introduces an event boundary earlier than the codec that defines it.
- Defer the operations until the event exists. Rejected: it puts FR-5 behind SUF-36, and the mutation is testable headlessly now.

### D5: Module boundary and package exports

**Decision.**

- `packages/kernel/src/character/character.ts` owns the value contract: `ItemId`, `EquipmentSlot`, `Character.equipment` and `Character.inventory`.
- `packages/kernel/src/items/` owns the catalog: `types.ts` (`ItemCatalogEntry` with `id`, `name`, `slot`, `bonuses`) and `catalog.ts` (the frozen `itemCatalog` and `getItem`, matching `spells/catalog.ts`). Catalog content and its order (`slot` then `id`) are world-progression-designer's D9; the module shape is fixed here.
- `packages/kernel/src/equipment/` owns the operations and their types: `types.ts` (`EquipmentResult`, `EquipmentError`), `equip.ts`, `unequip.ts`, `effective-stats.ts` and a module barrel. `items/` imports `EquipmentSlot`/`ItemId` from `character/character.ts`, and `equipment/` reads `items/`, so the dependency direction is `character ← items ← equipment` with no cycle.
- `packages/kernel/src/index.ts` re-exports `itemCatalog`, `getItem`, `equipItem`, `unequipItem`, `getEffectiveStats`, plus the types `ItemId`, `EquipmentSlot`, `ItemCatalogEntry`, `EquipmentResult`, `EquipmentError` and the effective-stats result type named by the progression delta. Existing exports and signatures are unchanged.

**Rationale.** The repo groups by concern (`spells/`, `movement/`, `combat/`). A single `equipment/` folder that also held the catalog would mix immutable content with transforms, and the catalog is read by later features (loot), not only by equip. Two folders also keep the catalog free of a dependency on the operations, so the catalog can land first.

**Alternatives rejected.**

- One `equipment/` folder containing catalog, types and operations. Rejected: the transform module becomes the only entry point to static content, and later readers would import an operation module for data.
- Put the catalog in `character/`. Rejected: the value module would depend on content, inviting a cycle and coupling the save-relevant type to content.
- Export nothing from the barrel until the view needs it. Rejected: tests import source paths today, but the proposal's impact list promises a public kernel export, and a hidden export is not a contract.

### D6: One shared result type with closed error codes

**Decision.** Both operations return `EquipmentResult = readonly { ok: true; value: Character } | readonly { ok: false; error: EquipmentError }`, where `EquipmentError` is a closed string-literal union declared in `equipment/types.ts`. Its members are the stable codes the `progression` equip/unequip requirements define (enrichment FR-E5 lists `unknown-item`, `item-not-in-inventory`, `slot-empty`, `invalid-slot`, `catalog-slot-mismatch`). This design fixes the union's name and shape, not its membership.

**Rationale.** One shape, because both operations return the same thing and a second alias would only invite divergence between identical branches. Codes rather than prose, because a closed union is enumerable (the HUD maps each code to text), exhaustively switchable, exact in fixtures, and immune to typo drift; combat's `StartCombatError`/`EndTurnError` are the immediate precedent. The shape is assignment-compatible with ADR-003 D5's future `Result<T, E extends string>`, so adopting that generic later is mechanical.

**Alternatives rejected.**

- Two result types (`EquipResult`, `UnequipResult`). Rejected: identical branches with no discriminating value, and callers would import two names for one concept.
- Free-text `error: string`, as `awardXp` does. Rejected: the XP messages are user-visible validation text, but equip rejections are branch targets for the HUD and the save guard; prose cannot be exhaustively switched and a fixture would pin wording. `CharacterResult` is not retrofitted in this change.

## Risks / Trade-offs

- [Breaking change: every `Character` literal must add `inventory`, and equipment values become typed item ids] → one PR migrates the type, the 7 progression fixtures, the 4 test files and `combat-harness.ts`; the compiler enumerates every site, and no stored data exists because there is no save codec.
- [ADR-003 §D3's `CharacterSaveV1` has no `inventory`, so SUF-36 could encode a save that drops it] → the Migration Plan records the required §D3 amendment before SUF-36 starts, and SUF-36's delta must carry `inventory` plus the item/slot reference check.
- [An unknown slot key can still enter through a cast or a JSON fixture despite the closed union] → the type boundary stops literals; the progression read rule rejects it and SUF-36's `SAVE_UNKNOWN_REFERENCE` rejects it on load; fixtures must stay type-valid.
- [Two capabilities describe the same operations] → kernel-contract owns only the envelope and purity; progression owns rules, codes, replacement and stat math. Reconciled during this change: the progression equip and unequip requirements now point at *Equip and unequip result envelope* and *Equip and unequip purity* instead of restating them, and the rejection requirement defers the envelope while keeping the code membership and validation order it owns.
- [Inventory order is significant but the insertion position for equip and replacement is a progression rule] → this design requires order to be preserved and requires every inserting rule to state its position; the progression delta settles it as append at the end for equip, replacement and unequip. If that changes, the ordering must be restated there, because an unstated position would be a spec defect.
- [`EquipmentError` membership belongs to another capability while its name is fixed here] → the name is a boundary identifier; world-progression-designer must use it, or spec-driven-dev renames one side before review.
- [Effective stats are recomputed on every query] → at most three catalog lookups per call, with no cache and therefore no invalidation bug; performance is irrelevant at this scale.
- [The shape requirement is type-level, so it cannot carry a JSON fixture] → its evidence is a TypeScript compile-test module (the `@ts-expect-error` and readonly cases); the runtime purity cases go to `fixtures/kernel/*.json` in the implementation slices below, and the migrated progression fixtures are the shape evidence.

## Migration Plan

The `Character` change is breaking at the type level. No data migration is needed, because no save codec exists: ADR-003's payload is a design note and no stored character exists outside tests and fixtures. No `saveVersion` bump happens in this change.

Order:

1. Kernel PR: `ItemId`/`EquipmentSlot` and the narrowed `equipment` plus required `inventory` in `character.ts`; `createCharacter` returns `equipment: {}` and `inventory: []`; `awardXp` copies both; `index.ts` exports. The compiler lists every literal that must change.
2. Same PR: update the 7 fixtures under `fixtures/progression/` (add `inventory`; `immutable-fields.json` also moves its equipped id from the placeholder `sword-01` to the catalog id `item-sword`, matching the MODIFIED *Unchanged character fields* scenario), `packages/kernel/test/{character-creation,progression,spells,movement}.test.ts` and `packages/kernel/test/combat-harness.ts`. `fixtures/kernel/character-creation.json` is unchanged, and its test gains an `inventory: []` assertion.
3. Before SUF-36 starts: amend ADR-003 §D3 so `CharacterSaveV1` gains `inventory` (simulation-architect owns the ADR and spec-driven-dev schedules the edit; this task's file grant excludes it). The existing `equipment` encoding as `{ slot, itemId }[]` sorted by slot already matches the narrowed map, so only the new key and its validation are needed.

Rollback: revert the single kernel PR. There is no stored data to reconcile, and no event or save field was written.

## Slices

PR-sized units for spec-driven-dev. The contract delta is this file; the source and fixtures below are the implementation slices.

1. **`Character` shape and migration** — type change, `createCharacter`, `awardXp`, barrel exports; migrate the 7 progression fixtures, the 4 test files and `combat-harness.ts`; add a compile-test module for the type-level scenarios in *Character equipment and inventory shape* (`@ts-expect-error` for the `"helmet"` key and the numeric value, a readonly-inventory check).
2. **Equipment result and purity fixtures** — `fixtures/kernel/equipment-result.json` citing `#equip-and-unequip-result-envelope` and `fixtures/kernel/equipment-purity.json` citing `#equip-and-unequip-purity`. These land with the operations from the progression slices, not before, because a fixture cannot call a function that does not exist. Cases: success has `value` and no `error`, rejection has `error` and no `value`, the input projection is unchanged, repeated calls are deep-equal, a non-string id returns without throwing.

Slices 1 and 2 are the only units owned by this capability. The catalog, `equipItem`, `unequipItem` and `getEffectiveStats` behavior and their fixtures belong to the `progression` delta, owned by world-progression-designer; kernel-developer implements them against this contract.

## Open Questions

None for the kernel contract. The following are owned elsewhere and must be settled in the named artifact before code:

- Error-code membership, replacement and inventory insertion position, bonus keys, catalog entries and order, effective-stats math and the HP/MP clamp: `progression` delta (world-progression-designer).
- `CharacterSaveV1`'s `inventory` key, its validation and `SAVE_UNKNOWN_REFERENCE`: SUF-36 delta (owner assigned by spec-driven-dev), gated by the ADR-003 §D3 amendment.
- HUD wording for each `EquipmentError` code and the equipped-items readout: the separate view card named in the proposal.
