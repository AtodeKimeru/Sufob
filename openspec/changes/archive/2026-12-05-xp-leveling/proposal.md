# Proposal

## Why

A created character starts at level 1 with 0 experience and 0 available stat points, and nothing in the kernel can change those values. SUF-4 (PRD FR-2) needs XP to accumulate and cross level thresholds so the character grows. Stat allocation (SUF-9), spell unlocks (SUF-12) and combat rewards (SUF-2) all build on that rule. The rule only needs the merged `character-creation` capability, so it can land before the combat grid decision (SUF-21, ADR-002).

## What Changes

- A pure, deterministic kernel operation that takes a character and an XP amount and returns the updated character, or a rejection result, using the same ok/error tagged-union pattern as character creation. It never throws.
- An XP threshold rule based on the SUF-4 design decision: "XP needed = 100 \* level, max level 10" (SP-05).
- Level-up grants stat points to `availableStatPoints`. The per-level amount comes from the SUF-9 design decision ("5 points per level") unless the progression designer specifies otherwise.
- Behavior at the level cap, for multi-level awards, and for invalid XP amounts (negative, non-integer, unsafe integer) is specified in the `progression` delta. world-progression-designer owns these rules; this proposal does not set them.
- New fixtures under `fixtures/progression/` using the ADR-000 section 2.6 envelope, then failing tests, then the implementation in `packages/kernel/src/`.

## Capabilities

### New Capabilities

- `progression`: Single-character progression rules. This change covers XP accumulation, level thresholds, the level cap and stat points granted on level-up. Later changes extend it with stat allocation (SUF-9) and spell unlocks (SUF-12).

### Modified Capabilities

- None. The `character-creation` initial values (level 1, experience 0, availableStatPoints 0) do not change.

## Out of Scope

- Awarding XP from a won combat and returning to the overworld (SUF-2). That needs `CombatEnded` and the combat state machine. This change provides the operation that SUF-2 will call.
- Spending stat points (SUF-9), unlocking spells by level (SUF-12), and saving progression (SUF-8). Each one has its own card and would make this change bigger than one PR.
- Any view or HUD work, including the level indicator. `packages/view` does not exist for this feature yet. Visibility (FR-2) is satisfied at kernel level by the returned character state and is verified headlessly.
- New kernel commands, events or phases. The operation is a pure function. Wiring it to a command or event is part of the combat-resolution contract (SUF-2), which simulation-architect owns.
- Server, database or network access. None is needed.

## Impact

- `packages/kernel/src/`: new progression module and new exports from `index.ts`. The kernel-developer implements this.
- `packages/kernel/test/`: new tests generated from the progression fixtures.
- `fixtures/progression/`: new fixture file or files, owned by world-progression-designer.
- `openspec/changes/xp-leveling/specs/progression/spec.md`: new delta, owned by world-progression-designer.
- No changes to the gate files, ADRs or the `kernel-contract` capability are expected. If the designer files a contract change request, the change goes to simulation-architect before tasks are written.
