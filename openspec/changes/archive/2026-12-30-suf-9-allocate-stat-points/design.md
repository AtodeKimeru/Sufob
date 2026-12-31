# Design

This change is not architectural: it adds a single pure kernel operation `allocateStatPoints` under `packages/kernel/src/progression/` using existing state types and error-handling patterns (`Character`, `CharacterResult`). It introduces no new packages, no storage layer, no view concerns, and no modifications to existing data schemas or serialization envelopes.

## Context

A character created via `createCharacter` starts at level 1 with base attributes (`vitality: 10`, `attack: 10`, `defense: 5`, `speed: 3`, `maxHp: 10`, `currentHp: 10`, `maxMp: 3`, `currentMp: 3`) and `availableStatPoints: 0`.

When leveling up through `awardXp` (implemented in SUF-4), the character earns 5 stat points per level gained, accumulated into `character.availableStatPoints`.

Currently, `packages/kernel/src/progression/` provides only `awardXp`. There is no mechanism to spend or allocate `availableStatPoints`.

See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**
- Provide a pure, deterministic kernel function `allocateStatPoints` to distribute `availableStatPoints` into base stats: `vitality`, `attack`, `defense`, and `speed`.
- Apply a 1:1 ratio: 1 point allocated = +1 attribute value.
- Update derived attribute `maxHp` when allocating to `vitality`: +1 `maxHp` per +1 `vitality`.
- Preserve `currentHp`: allocating to `vitality` increases capacity (`maxHp`) but does not heal. Clamping ensures `0 <= currentHp <= maxHp`.
- Return a tagged result `{ ok: true, value: Character } | { ok: false, error: StatAllocationError }` that never throws.
- Enforce strict validation order with stable string error codes.
- Guarantee immutability of character objects.

**Non-Goals:**
- UI rendering or HUD interactions (owned by view layer).
- Tiered cost brackets (e.g., 2:1 or 3:1 point costs) or non-MVP stats (Wisdom, Chance, Agility) — deferred beyond MVP.
- Resetting / reallocating stats ("restat").
- Modifying equipment bonus calculation (`getEffectiveStats` already sums base stats and item bonuses correctly).

## Decisions

### Decision 1: Pure Function in Progression Capability
- **Choice:** Implement `allocateStatPoints(character: Character, stat: AllocatableStat, points: number): CharacterResult` in `packages/kernel/src/progression/allocate-stats.ts`.
- **Rationale:** Mirrors the existing `awardXp` pattern in `packages/kernel/src/progression/progression.ts`. The operation is side-effect-free, deterministic, and returns a new immutable `Character` instance.
- **Alternatives considered:**
  - Method on a Character class: Rejected because the kernel uses immutable data interfaces with pure functions (ADR-000 §2.3).
  - Combat command: Rejected because stat allocation occurs outside combat in character progression.

### Decision 2: Allocatable Stats and Conversion Rate
- **Choice:** Exactly four allocatable base stats: `'vitality'`, `'attack'`, `'defense'`, `'speed'`. Conversion is strictly 1:1 integer addition.
- **Rationale:** Aligns with PRD FR-3, SUF-9 acceptance criteria, and SP-05 specifications.
- **Alternatives considered:**
  - Permitting allocation to `maxHp` directly: Rejected; `maxHp` is a derived value of `vitality`.
  - Permitting allocation to `currentMp` / `maxMp`: Rejected; MP is fixed in MVP (3 MP base).

### Decision 3: Derived Stat Calculation for Vitality
- **Choice:** When allocating $N$ points to `vitality`:
  $$\text{vitality}_{\text{new}} = \text{vitality}_{\text{old}} + N$$
  $$\text{maxHp}_{\text{new}} = \text{maxHp}_{\text{old}} + N$$
  $$\text{currentHp}_{\text{new}} = \min(\text{currentHp}_{\text{old}}, \text{maxHp}_{\text{new}})$$
- **Rationale:** Base level-1 characters start with `vitality: 10` and `maxHp: 10`. Adding 1 point of vitality increases both the attribute and the maximum hit points by 1. Preserving `currentHp` ensures stat allocation cannot be abused as a mid-exploration free heal, while `min` defends against hypothetical overflow.
- **Alternatives considered:**
  - Automatically healing `currentHp` by $N$: Rejected; healing is handled by items/spells/rest, not stat allocation.

### Decision 4: Validation Order and Error Codes
- **Choice:** Strict, deterministic validation order:
  1. `stat`: Must be one of `'vitality' | 'attack' | 'defense' | 'speed'`. If not, return error `'invalid-stat-name'`.
  2. `points`: Must be a safe integer > 0 (using `Number.isSafeInteger(points)` and `points > 0`). If not, return error `'invalid-stat-points-amount'`.
  3. `availableStatPoints`: Must have `points <= character.availableStatPoints`. If not, return error `'insufficient-stat-points'`.
- **Rationale:** Deterministic check order prevents ambiguous error returns across boundary conditions and ensures test reproducibility.
- **Alternatives considered:**
  - Checking point balance before stat validity: Rejected; verifying parameter validity takes precedence over state checks.

### Decision 5: Immutability and State Field Preservation
- **Choice:** The returned character copies all fields untouched: `id`, `name`, `level`, `experience`, `maxMp`, `currentMp`, `spells`, `equipment`, `inventory`. Only the selected stat, `maxHp` (if vitality), `currentHp` (if vitality), and `availableStatPoints` ($= \text{availableStatPoints} - N$) change.
- **Rationale:** Adheres to kernel contract immutability requirements.

## Risks / Trade-offs

- **[Risk]** Floating point or invalid point amounts corrupting character stats.
  $\rightarrow$ **Mitigation:** Strict `Number.isSafeInteger(points) && points > 0` validation rejecting floats, negative numbers, zero, `NaN`, and `Infinity`.
- **[Risk]** Discrepancy between base stats and effective stats with equipment.
  $\rightarrow$ **Mitigation:** `getEffectiveStats(character)` reads `character.attack`, `character.defense`, `character.speed`, and `character.maxHp` as base values and sums equipped bonuses on demand. Increasing base stats cleanly flows into effective stats without changes to `getEffectiveStats`.
