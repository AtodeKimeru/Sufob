# Design

## Context

The kernel currently has `createCharacter` and `floorDivide` primitives. Character creation returns a level-1 character with `experience: 0` and `availableStatPoints: 0`. There is no progression operation. 

SUF-4 requires a pure kernel function that accepts a character and an XP amount, applies the threshold rule "100 × level", and returns an updated character or a rejection. The operation must be deterministic, never throw, and preserve all fields except `level`, `experience`, and `availableStatPoints`.

See `proposal.md` for motivation and scope.

## Goals / Non-Goals

**Goals:**
- A pure kernel operation: `awardXp(character: Character, xp: number): CharacterResult`
- XP thresholds: 100 × current level to advance. Example: level 1→2 at 100 XP, level 2→3 at 200 total.
- Experience is per-level (resets on level-up). Overflow carries to the next level.
- Stat points per level-up: 5 points (from SUF-9 design decision). Added to existing `availableStatPoints`.
- Level cap at 10. XP at level 10 accumulates but does not grant levels or stat points.
- Input validation: reject zero, negative, non-integer, non-finite, unsafe-integer, and overflow XP with specific error strings.
- Result follows the ok/error pattern: `{ ok: true, value: Character }` | `{ ok: false, error: string }`. Never throws.
- All character fields except `level`, `experience`, `availableStatPoints` remain unchanged.

**Non-Goals:**
- Combat wiring, stat allocation, spell unlocks, saving, or view layer.
- Mutations of the input character (pure function returns a new character).
- Configuration or balance tuning tables (all values are hard-coded per spec).
- Multi-character roster or account systems.

## Decisions

### Decision 1: Per-level experience with overflow, not cumulative

**Chosen:** `experience` stores progress into the current level (0 to `threshold - 1`). Reaching the threshold triggers a level-up, and overflow carries to the next level's progress.

**Rationale:** Simpler mental model for the player: "I need 100 XP to level up" means 100 into the current level, not a running total. Carry-over naturally handles multi-level awards without complex arithmetic. Aligns with DOFUS and similar tactical RPGs.

**Alternatives:**
- Cumulative XP: total XP ever earned. Would require tracking and comparing against cumulative thresholds (100, 300, 600, ...). More complex, same information content.

### Decision 2: Threshold comparison is `>=` (reaching exactly triggers level-up)

**Chosen:** `experience >= 100 * currentLevel` advances the character.

**Rationale:** The spec scenario "XP reaching exact threshold triggers level-up" uses the word "exceeds" in the ticket, but reaching an exact threshold is the standard RPG behavior. Exact equality is cleaner than `>` and avoids off-by-one edge cases.

**Alternatives:**
- Strictly greater `>`: would require 101 XP to level up, which is awkward and non-standard.

### Decision 3: Multi-level awards loop until experience < threshold

**Chosen:** Award XP, then loop: while `experience >= threshold`, subtract threshold and increment level. Add 5 stat points per level crossed. Stop if level 10 is reached.

**Rationale:** Handles arbitrary XP amounts deterministically. 400 XP at level 1 crosses thresholds at 100 (→ level 2) and 200 (→ level 3), leaves 100 for level 3. Loop terminates; no recursion.

**Alternatives:**
- Single threshold per award: would require multiple API calls for large XP awards; not player-friendly.

### Decision 4: Level 10 overflow is accumulated but inert

**Chosen:** At level 10, `experience` can grow without bound (until safe-integer limit). No new levels or stat points are granted.

**Rationale:** Preserves the notion that the player earned XP (queryable state), but respects the hard cap. If stat-respec or prestige systems arrive later, the accumulated XP can be repurposed.

**Alternatives:**
- Discard overflow at level 10: loses information and feels punitive.
- Scale stat points beyond level 10: violates the cap.

### Decision 5: Stat points per level-up is 5 (from SUF-9)

**Chosen:** Each level crossed grants exactly 5 stat points, added to existing `availableStatPoints`.

**Rationale:** Per SUF-9 design decision ("5 points per level"). No branching on level, difficulty, or other state.

**Alternatives:**
- Scale by level (more at high levels): overcomplicates progression curve; SUF-9 says flat.
- Variable by stat (strength vs intelligence): stat allocation (SUF-9) handles that choice; this operation is uniform.

### Decision 6: Error strings are specific and normative

**Chosen:** 
- Zero/negative: "XP amount must be positive"
- Non-finite: "XP amount must be a finite integer"
- Non-integer: "XP amount must be an integer"
- Unsafe integer: "XP amount must be a safe integer"
- Overflow: "Experience would exceed safe integer limit"

**Rationale:** Each error is distinct, testable, and helps the caller (combat system) validate input. All errors are deterministic and never-throw compliant.

**Alternatives:**
- Generic "Invalid XP": less useful for debugging; hides the specific problem.

### Decision 7: Result rounding and arithmetic

**Chosen:** All inputs and outputs are integers. The operation uses only integer addition, comparison, and division (with floor rounding toward negative infinity). The input XP and experience fields are validated to be safe integers before use.

**Rationale:** Matches the kernel's integer-only constraint. `floorDivide` is reused for validation if needed. No floating-point state or rounding ambiguity.

## Risks / Trade-offs

- [Level 10 XP accumulates without bound] → Acceptable for MVP. At 2^53−1, the kernel rejects further awards. Future prestige/respec will decide what to do with that pool.
- [No respec/unallocate stat points] → Intentional. SUF-9 is stat allocation only, not reversal. Addressed in future progression features.
- [Hard-coded threshold and grant amount] → Acceptable for MVP scope. Balance tuning (100 vs 150 per level, 5 vs 3 points) is a content change, not a code change, and can be parameterized later.

## Migration Plan

No migration needed — this is additive (new operation, no existing behavior changes).

## Open Questions

None. All decisions are resolved. The spec is testable headlessly without a human playtest.
