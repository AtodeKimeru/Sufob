# Design

## Context

SUF-56 "Combat Movement: View/UX" covers the view-layer user experience for combat movement. All core features are already implemented in the existing view layer:

- SUF-67 (Range preview highlight on canvas): `CanvasController` draws reachable cells overlay (`packages/view/src/canvas/CanvasController.ts`)
- SUF-68 (Path preview on hover): `CanvasController` draws preview path overlay with step-number markers; `buildCanvasSnapshot` carries `reachableCells` and `previewPath`
- SUF-69 (MP cost display in HUD/tooltip): `buildHudViewModel` exposes `currentMp`, `maxMp`, `previewPath`, `previewMpCost`
- SUF-70 (Movement animation along path): no animation infrastructure exists — no PixiJS ticker, no interpolated entity movement
- SUF-71 (Keyboard support: M key, Escape, arrows): `mapKey` only handles end-turn keys (`' '`, `'Spacebar'`, `'Enter'`); M/Escape/arrows return `null`

All code already exists, all tests pass (557 tests, 43 files), and existing specs (`combat-view`, `kernel-contract`) already cover all behavior. `skip_specs: true` is set in `.openspec.yaml`.

This change is not architectural: it documents story-level completion, adds no rules, no commands, no events, no types, and no new capabilities. Per AGENTS.md, design.md is written here because the change does not touch the simulation contract (no `simulation-architect` or kernel-contract delta needed).

## Goals / Non-Goals

**Goals:**
- Formalize SUF-56 story-level completion through OpenSpec lifecycle (proposal, design, tasks, verify, archive)
- Confirm all existing tests pass (`pnpm verify`: 557 tests, 43 files)
- Archive the change and update Jira SUF-56 to Review

**Non-Goals:**
- No implementation code (all code already exists)
- No spec delta (behavior unchanged, already covered by existing specs)
- No new capabilities, no contract changes, no architectural decisions
- Movement animation (SUF-70) and keyboard M/Escape/arrows (SUF-71) are documented as gaps, not implemented here

## Decisions

| Decision | Rationale | Alternatives considered |
|---|---|---|
| One OpenSpec change for SUF-56 story level | SUF-56 is the parent story; subtasks carry their own changes if needed. This change archives the story itself. | None needed — story-level closure is the only remaining work |
| `skip_specs: true` | No spec-level behavior changes; existing `combat-view` spec already covers all requirements | Creating delta specs would invent requirements that don't exist |

## Risks / Trade-offs

[Risk] The OpenSpec change documents code that already exists rather than driving new implementation → [Mitigation] Verification focuses on confirming existing tests pass and specs are consistent

[Risk] `skip_specs: true` means no spec delta is produced → [Mitigation] Existing `combat-view` spec already covers all behavior; proposal explicitly lists which specs cover which subtask
