# Design

## Context

The kernel currently exports only `floorDivide` from `packages/kernel/src/index.ts`. There is no character domain type, no character creation function, and no character fixture or test suite. See `proposal.md` for motivation.

The kernel has zero DOM, renderer, React, or Node dependencies at compile time (lib: ["ES2022"], types: [] for source typecheck). No `Math.random`, `Date.now`, `new Date`, or timers are allowed in kernel rules. The gate is `pnpm verify` (format:check, lint, typecheck, test, check:boundaries) and must pass twice before review.

## Goals / Non-Goals

**Goals:**
- A single validated playable character produced from a name string.
- All-readonly `Character` domain type with base stats.
- `CharacterResult` union: `{ ok: true, value: Character }` | `{ ok: false, error: string }`, never throws.
- Name validation order: trim → empty → length ≤ 50 → alphanumeric `[A-Za-z0-9]`.
- Deterministic placeholder ID `"char-0001"` (no randomness, no wall clock).
- Base stats: level 1, experience 0, maxHp 10, currentHp 10, attack/defense/speed/vitality 10, availableStatPoints 0, spells [], equipment {}.
- Pure TypeScript kernel exports from `packages/kernel/src/index.ts`.

**Non-Goals:**
- Character slots or multi-character management.
- Progression/XP beyond the placeholder constant `NextLevelXp = 100`.
- Spell learning, spell casting, equipment equipping, combat, save/persistence.
- Any view-layer UI or renderer code.

## Decisions

### Decision 1: Branded `CharacterName` type instead of plain `string`

**Chosen:** `type CharacterName = string & { readonly __brand: unique symbol }`

**Rationale:** A branded type prevents accidentally passing an arbitrary string where a validated character name is expected, while remaining a string at runtime (zero cost).

**Alternatives considered:**
- Plain `string`: simpler but offers no type-level guarantee that the name has been validated.
- Separate `ValidatedName` class: heavier, adds runtime allocation, unnecessary for a transparent wrapper.

### Decision 2: Result union (`ok`/`error`) instead of exceptions

**Chosen:** `CharacterResult = { ok: true; value: Character } | { ok: false; error: string }`

**Rationale:** Matches the `FloorDivisionResult` pattern already in `floorDivide.ts`. Keeps the kernel exception-free, which is required for deterministic, headless-testable rules. Validation failures are data, not control flow.

**Alternatives considered:**
- Throwing on invalid input: violates the "never throws" constraint and the existing `floorDivide` pattern.
- Separate `Ok`/`Err` classes: heavier than a discriminated union, no benefit for a single-return function.

### Decision 3: Validation order trim → empty → length → alphanumeric

**Chosen:** Trim first, then check empty, then length ≤ 50, then alphanumeric `[A-Za-z0-9]`.

**Rationale:** Trimming first means "  Aeliana  " is accepted as "Aeliana" (per spec scenario). Empty check must come before length (an empty string has length 0, which passes length but should fail empty). Length check before alphanumeric so a 51-character name reports the length error, not the character-set error. Error messages: "Name cannot be empty", "Name must be 50 characters or less", "Name can only contain letters and numbers".

**Alternatives considered:**
- Alphanumeric before length: a long invalid name would report character-set instead of length, less useful.
- No trim: "  Aeliana  " would be rejected for containing spaces, contradicting the spec scenario.

### Decision 4: Deterministic placeholder ID `"char-0001"`

**Chosen:** Hard-coded `"char-0001"` for every created character.

**Rationale:** No `Math.random`, `Date.now`, or any wall-clock source is available in the kernel (lint and typecheck block them). A real ID generator lands when the save/persistence system is designed. This placeholder is explicitly temporary and documented as such.

**Alternatives considered:**
- `crypto.randomUUID()`: blocked by kernel boundary rules (no `node:crypto`).
- Auto-incrementing counter: requires mutable module state, breaks determinism and purity.

### Decision 5: All fields readonly; `spells` is `readonly SpellId[]`

**Chosen:** `Character` interface with all fields `readonly`; `spells: readonly SpellId[]` where `SpellId = string`.

**Rationale:** Read-only state matches the kernel's pure, immutable style. Downstream systems replace the whole character rather than mutating it in place, which keeps state transitions deterministic.

**Alternatives considered:**
- Mutable class with setters: breaks immutability and makes replay/undo harder.
- `ReadonlyArray<SpellId>`: equivalent to `readonly SpellId[]`; chose `readonly` array syntax for consistency with the rest of the codebase style.

### Decision 6: New capability path `character-creation`, not modifying `kernel-contract`

**Chosen:** New spec path `openspec/changes/character-creation/specs/character-creation/spec.md`.

**Rationale:** Character creation defines behavior in a new domain (character domain model + creation), not in the existing `kernel-contract` capability (integer-only primitives and boundary rules). No phases, commands, events, or save-envelope changes are introduced, so this change is non-architectural and does not touch the simulation contract.

**Alternatives considered:**
- Adding character requirements to `kernel-contract`: would conflate arithmetic primitives with character domain behavior; wrong capability boundary.

## Risks / Trade-offs

- [Deterministic ID placeholder collides if two characters are created] → Accepted for MVP scope (single character, no slots). Revisit when save/persistence lands.
- [Name validation rejects accented characters like "Éliana"] → Intentional per spec (ASCII alphanumeric only). May need widening when i18n is considered.
- [MaxHp/currentHp both fixed at 10] → Intentional base stats; healing/damage systems will mutate currentHp via state transitions, not through createCharacter.
- [availableStatPoints fixed at 0] → Intentional for level 1; stat allocation lands with progression design.

## Migration Plan

No migration needed — this is additive (new files, new exports, no existing behavior changes).

## Open Questions

None. All decisions are resolved by the specs; no open questions remain that would change the specs, approach, or task breakdown.
