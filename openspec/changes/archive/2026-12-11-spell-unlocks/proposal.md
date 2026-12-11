# Proposal

## Why

The progression capability levels a character up but never teaches it anything: `Character.spells` is always empty, so the player has no tactical options and combat (SUF-3) has no spell list to spend AP on. SUF-12 requires a deterministic spell catalog whose entries unlock through the existing `awardXp` progression path, and a pure query that tells the player (and later the HUD) which spells are known and what they cost.

## What Changes

- Add a static, immutable spell catalog of five spells (`spell-strike`, `spell-spark`, `spell-mend`, `spell-shove`, `spell-burst`), each with `id`, `name`, `apCost`, and `unlockLevel`. Values are data, not logic: strike 3 AP / level 1, spark 3 AP / level 3, mend 4 AP / level 5, shove 2 AP / level 7, burst 4 AP / level 9. The values are provisional balance parameters and are separated from the unlock rules so they can be retuned without touching code branches.
- Seed a new character with `spell-strike`, so a level-1 character has one known spell.
- Extend `awardXp` so a level-up adds the `id` of each spell whose `unlockLevel` is crossed by that award (`preLevel < unlockLevel <= postLevel`), in catalog order (ascending `unlockLevel`, then ascending `id`), without duplicates, and without affecting the existing XP, level-cap, or stat-point behavior. There is no backfill: an award that crosses no `unlockLevel` leaves `spells` unchanged.
- Add the pure query `listKnownSpells(character)` returning each known spell's `id`, `name`, and `apCost`, in catalog order. It never mutates the character and never throws.
- Add a catalog lookup that returns a spell definition by id, or nothing when the id is absent, so `awardXp`, the query, and later combat code share one lookup.
- Keep `Character.spells` (`readonly SpellId[]`) as the persisted record of learned spells; the query joins that record with the catalog. No new fields are added to `Character`, so the `CharacterSaveV1` envelope (SUF-36) and existing fixtures remain valid in shape.

Out of scope, and why:

- **Spell effect resolution (damage, healing, AP costs paid in combat)** belongs to SUF-3 and `combat-rules`. This change only publishes the catalog and who knows what.
- **Targeting, range, and LoS** belong to SUF-3 and SUF-47. No combat state or grid behavior changes here.
- **HUD rendering of the spell list** is deferred to a follow-up SUF task that depends on the view playback/HUD-snapshot slice. `packages/view` still has no kernel event bus or HUD view-model contract, so building a "reactive" spell bar now would invent that contract in the view. The kernel query in this change is the input the follow-up needs.
- **Ranked spells, cooldowns, and Spell Points** are not part of the MVP spell scope (SUF-12 names one effect per spell, no ranks).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progression`: the capability gains a spell catalog, level-based unlock rules applied by `awardXp`, and the pure `listKnownSpells` query. Existing XP and level-cap requirements are unchanged.
- `character-creation`: a newly created level-1 character now starts with `spell-strike` in `spells` instead of an empty list.

## Impact

- `packages/kernel/src/spells/`: new catalog and query modules.
- `packages/kernel/src/progression/progression.ts`: `awardXp` appends newly unlocked spell ids; XP, level, and stat-point math unchanged.
- `packages/kernel/src/character/creation.ts`: initial `spells` value.
- `packages/kernel/src/index.ts`: export the catalog types, catalog access, and `listKnownSpells`.
- `fixtures/progression/`: new spell-catalog, spell-unlock, known-spells, and starting-spell fixtures; two expected values in `xp-threshold.json` change because those awards cross level 3. The existing `fixtures/kernel/character-creation.json` does not assert `spells`, so the starting-spell proof lives in the new progression fixture.
- `packages/kernel/test/`: progression and character-creation tests, plus new spell tests.
- No new dependencies, no DOM, no I/O, no network, no persistence-format change.
