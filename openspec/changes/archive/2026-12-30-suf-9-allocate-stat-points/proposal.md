# Proposal

## Why

When a character levels up in SUFOB via `awardXp`, they earn 5 stat points per level accumulated in `character.availableStatPoints`. However, the kernel currently provides no operation to spend or allocate these points. Without stat allocation, characters cannot customize or advance their base attributes (`vitality`, `attack`, `defense`, `speed`), blocking character build definition (SUF-9 / PRD FR-3).

Adding a pure, deterministic `allocateStatPoints` operation enables players to distribute their earned points into base attributes, dynamically updating derived statistics like `maxHp` while strictly preserving immutability and contract invariants.

## What Changes

- Add a pure, deterministic kernel operation `allocateStatPoints(character, stat, points)` returning `CharacterResult` (`{ ok: true, value: Character } | { ok: false, error: string }`).
- Allow allocating available stat points to any of the four base stats: `vitality`, `attack`, `defense`, or `speed`.
- Apply a 1:1 conversion rate (1 stat point = +1 to the chosen attribute) per SUF-9 design decision and SP-05 rules.
- Update derived statistics: allocating to `vitality` increases `vitality` by N and `maxHp` by N. `currentHp` is preserved (stat allocation does not heal the character, but `currentHp` remains clamped within `[0, maxHp]`).
- Decrement `availableStatPoints` by the allocated amount.
- Enforce strict validation:
  - Reject non-integer, non-positive (`<= 0`), `NaN`, or unsafe point values.
  - Reject requests where `points > availableStatPoints`.
  - Reject unknown or invalid stat identifiers (e.g., stats outside `vitality`, `attack`, `defense`, `speed`).
  - Validation order is fixed and returns stable error codes: `invalid-stat-name`, `invalid-stat-points-amount`, `insufficient-stat-points`.
- Guarantee immutability: the input `Character` is never mutated; all other character properties (`id`, `name`, `level`, `experience`, `currentHp`, `maxMp`, `currentMp`, `spells`, `equipment`, `inventory`) are strictly preserved.
- Guarantee that the operation never throws.

### Out of Scope

- UI/HUD allocation controls or interaction dialogs (view layer concern, to be integrated with React HUD overlay).
- Complex stat conversion brackets (e.g., 2:1 or 3:1 tier costs) or additional non-MVP stats (Agility, Chance, Wisdom, Power) — out of scope for MVP scope-mvp.md.
- Restatting / resetting allocated stat points (not part of MVP FR-3).
- Network, persistence, or database calls (kernel remains zero-dependency pure TypeScript).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `progression`: Adds requirements and Given/When/Then scenarios for allocating available stat points to base stats (`vitality`, `attack`, `defense`, `speed`), derived attribute updates (`maxHp`), rejection of invalid allocation requests, and immutability guarantees.

## Impact

- `packages/kernel`:
  - `src/progression/`: new `allocateStatPoints` function and associated types/error unions.
  - `src/index.ts`: export `allocateStatPoints` and its result/error types.
  - `test/`: new unit tests covering all allocation scenarios and boundary conditions driven by fixtures.
- Fixtures:
  - `fixtures/progression/stat-allocation.json`: test cases covering valid allocation for all stats, multi-point allocation, derived `maxHp` updates, and all error conditions.
