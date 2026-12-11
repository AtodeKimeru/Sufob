# Design

## Context

See `proposal.md` for motivation. The current state that shapes this design:

- `Character` already carries `readonly spells: readonly SpellId[]`, but nothing writes it: `createCharacter` seeds `[]`, and `awardXp` only changes `level`, `experience`, and `availableStatPoints`. There is no spell module or catalog.
- `Character` is an immutable value. Every operation returns a new instance; the existing `awardXp` reconstructs the object field by field.
- The kernel is pure TypeScript with no DOM, I/O, or content loader. Catalogs today are typed modules or fixtures; there is no runtime JSON content pipeline yet.
- `fixtures/progression/*.json` and `fixtures/kernel/character-creation.json` are the golden data; `pnpm check:boundaries` resolves every fixture's `spec` reference before archiving.
- `kernel-contract` covers phases, commands, events, determinism, and the save envelope. This change adds no phase, command, event, or save field.

## Goals / Non-Goals

**Goals:**

- One immutable five-entry catalog with a single lookup shared by creation, progression, and later combat code.
- Deterministic unlock semantics for `awardXp` that preserve every existing XP, level-cap, and stat-point rule.
- A pure projection from the persisted `Character.spells` record to the display-ready `{ id, name, apCost }` list.
- No save-envelope change: `Character.spells` remains the only persisted spell state.

**Non-Goals:**

- Spell effects, AP spending, ranges, targeting, LoS, AoE, cooldowns, ranks, and critical hits. Those belong to `combat-rules` and SUF-3/SUF-47.
- HUD rendering. The view follow-up consumes `listKnownSpells` once the playback/HUD-snapshot slice exists.
- A generic content loader or JSON-backed catalog. The catalog is five static entries; a loader is premature.

## Decisions

### D1. Catalog as a frozen typed module

`packages/kernel/src/spells/catalog.ts` exports a readonly catalog of exactly five `SpellCatalogEntry` values (`id`, `name`, `apCost`, `unlockLevel`) and a `getSpell(spellId)` lookup returning the entry or `undefined`. The array and each entry are frozen at module load.

Catalog order is normative: ascending `unlockLevel`, then ascending `id`. With the current five entries, `unlockLevel` is unique, so the `id` tie-break is defined for future entries but has no present fixture case. Every consumer that needs order uses the catalog array, never a sort or a map iteration.

- **Alternative rejected:** a JSON file under `content/`. The kernel has no content loader, adding one for five immutable entries would introduce parse/validation and async-loading questions, and the values still need types. Revisit when a real content pipeline lands.
- **Alternative rejected:** deriving the catalog from fixtures. Fixtures are test data; the kernel cannot import them at runtime.

### D2. `Character.spells` stays the persisted source of truth

The catalog answers "what does this spell do"; `Character.spells` answers "what has this character learned". `createCharacter` is the only creation-time writer; `awardXp` is the only post-creation writer; `listKnownSpells` is read-only. No new `Character` field is added, so `CharacterSaveV1` and every existing fixture keep their shape.

- **Alternative rejected:** deriving known spells from `level` alone. That would make the persisted `spells` field dead, make the save envelope misleading, and prevent future sources of learning (items, quests) without another design change. It also contradicts the SUF-12 requirement that unlocks are integrated into `awardXp`.
- **Alternative rejected:** storing display data (`name`, `apCost`) in `Character.spells`. The catalog is the single definition; duplicating it in saves invites drift.

### D3. Unlock rule: crossed range, catalog order, append-if-absent

For an award that raises the level from `preLevel` to `postLevel`, `awardXp` appends the id of every catalog entry satisfying `preLevel < unlockLevel <= postLevel`, iterating the catalog in catalog order and skipping ids already present. Existing entries keep their positions; new entries are appended after them. An award that does not raise the level, including every award at level 10, appends nothing.

The rule is event-driven, not state-recomputed: a level-3 character with `spells: []` that reaches level 4 gains nothing, because no `unlockLevel` is crossed. This preserves the canonical "Unchanged character fields" scenario (level 1→2 with `spells: ["spell-01"]` leaves `spells` untouched) and makes any future spell-granting source safe. `spell-strike` is seeded by `createCharacter`, never backfilled by `awardXp`.

- **Alternative rejected:** "all `unlockLevel <= newLevel`". It backfills `spell-strike` on every first level-up, breaks the canonical immutability scenario, and turns a save with a custom spell list into a partially rewritten save.
- **Alternative rejected:** inserting in sorted position. Appending is deterministic, keeps the historical learn order, and the query re-sorts for display anyway.

### D4. Query shape and ordering

`listKnownSpells(character)` returns a new array of `KnownSpell` (`id`, `name`, `apCost`, exactly those keys). It iterates the catalog in catalog order, emits one entry per catalog id present in `character.spells`, and therefore dedupes naturally and ignores unknown ids. It never consults `level`, never mutates the input, and never throws. A `Set` of stored ids gives O(n) membership without changing order.

- **Alternative rejected:** mapping `character.spells` and looking each id up. It preserves stored order (wrong for display), needs an explicit dedupe pass, and must decide what to do with unknown ids at every call site.

### D5. API surface and exports

`packages/kernel/src/index.ts` re-exports `spellCatalog`, `getSpell`, `listKnownSpells`, and the types `SpellCatalogEntry`, `KnownSpell`. Existing exports and signatures are unchanged. `awardXp` keeps its `CharacterResult` contract and every error string.

### D6. No events, commands, or `kernel-contract` delta

This change adds pure data and pure functions only. There is no new phase, command, event, RNG call, timer, or save field, so the `kernel-contract` capability does not change. It is therefore a non-architectural change: `design.md` is written here, not delegated to `simulation-architect`.

## Risks / Trade-offs

- **Provisional balance values** (AP costs and unlock levels) may change after combat balance work → the values are spec data, so a retune is an OpenSpec change, not a code-branch change; no behavior needs to move.
- **Duplicate starting-spell statement** in `progression` and `character-creation` deltas → both derive from SUF-12, are worded identically, and are covered by the same creation test; a future divergence is a spec bug the reviewer must flag.
- **Legacy saved characters with unknown spell ids** → the query ignores them and `awardXp` preserves them; no migration, no throw, no data loss.
- **No backfill** means a character saved at level 5 with an empty `spells` list never gains the spells it "should" have had → accepted: creation is the seed, saves are authoritative, and silently rewriting a save is worse than a missing spell in a hand-crafted fixture.
- **Frozen catalog** is enforced by `Object.freeze` and a unit test, not by the type system alone → a future cast can still mutate it; the test and review are the control.

## Migration Plan

None. The `Character` shape and `CharacterSaveV1` envelope are unchanged. Existing characters with `spells: []` remain valid and keep their behavior until the player creates a new character or a future change migrates saves.
