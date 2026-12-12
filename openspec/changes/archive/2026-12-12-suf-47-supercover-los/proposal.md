# Proposal

## Why

The kernel has no line-of-sight primitive, yet ADR-002 F3 (Supercover LoS) is a hard prerequisite for spell targeting (SUF-3) and AI sightlines. Tactical combat cannot determine whether a cell is visible without it. This change implements the pure integer Supercover raycaster per ADR-002 §2.6 D6, so combat and AI can query visibility deterministically and headlessly.

## What Changes

- Create `packages/kernel/src/grid/los.ts` with two pure functions:
  - `hasLineOfSight(from, to, rules, cornerPolicy): LoSResult` — visibility yes/no using the `blocksLoS` layer.
  - `hasLoSTrace(from, to, rules, cornerPolicy): Cell[]` — returns an ordered integer visited-cell trace along the ray up to any obstruction (or empty array if endpoints are out of bounds).
- Export `hasLineOfSight`, `hasLoSTrace`, `LoSResult`, `CornerPolicy` from `packages/kernel/src/grid/index.ts` and re-export from `packages/kernel/src/index.ts`.
- Add a "Supercover LoS" requirement plus scenarios to the `grid` capability spec delta at `specs/grid/spec.md` (strict/lenient corner policy, symmetry, `(2, 1)` iteration case, out-of-bounds endpoints, same-cell origin, blocking target visible, blocking cell before target blocks, origin exempt, integer-only, determinism).
- Add unit tests `packages/kernel/test/grid-los.test.ts` (Vitest, following `grid.test.ts` / `grid-fixtures.ts` conventions) asserting both corner policies and all scenarios above.
- Request fixture `fixtures/combat/supercover-corner.json` from combat-rules-designer (both corner policies, `(2, 1)` case, wall endpoints, symmetry).
- No changes to `packages/view`, `content/`, `eslint.config.js`, `vitest.config.ts`, tsconfigs, or `scripts/**` (gate files owned by simulation-architect).
- No new dependencies (pure TypeScript, Vitest only).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `grid`: Add a "Supercover LoS" requirement defining `hasLineOfSight` and `hasLoSTrace`, the `CornerPolicy` (`strict` | `lenient`, MVP default `strict`), the integer-only Supercover traversal algorithm, symmetry under endpoint swap, the `blocksLoS` sight layer (not `collision`), out-of-bounds handling, same-cell visibility, blocking-target visibility, origin exemption, and determinism. Delta spec at `specs/grid/spec.md`.

## Impact

**Code:**
- `packages/kernel/src/grid/los.ts` — new module (Supercover LoS implementation)
- `packages/kernel/src/grid/index.ts` — barrel-export LoS primitives
- `packages/kernel/src/index.ts` — re-export LoS primitives at package root

**APIs:**
- Kernel exports: `hasLineOfSight`, `hasLoSTrace`, `LoSResult`, `CornerPolicy`

**Tests:**
- `packages/kernel/test/grid-los.test.ts` — unit + scenario tests for LoS

**Out of Scope:**
- View layer projection or rendering (ADR-001 / ADR-002 view concerns)
- Combat rule values beyond what ADR-002 fixes (corner policy MVP `strict` is given; combat-rules owns any later policy switch)
- Spell casting itself (SUF-3 consumes this primitive)
- Save envelope, commands, events, or simulation phases (LoS is a pure read-only query; no simulation-contract change)
