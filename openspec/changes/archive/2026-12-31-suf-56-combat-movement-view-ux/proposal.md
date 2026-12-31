# Proposal

## Why

SUF-56 "Combat Movement: View/UX" provides the view-layer user experience for combat movement: range preview highlight, path preview with step markers, MP cost display in the HUD, and keyboard support. All core view/UX features are already implemented and tested (557 tests, 43 files pass). Subtasks SUF-67 through SUF-71 track the individual slices but had no descriptions or acceptance criteria in Jira; `SUF-56-enriched.md` (part of this change) supplies testable acceptance criteria for them. This change formalizes SUF-56 at story level through the OpenSpec lifecycle.

## What Changes

- OpenSpec change `suf-56-combat-movement-view-ux` created to document and archive SUF-56 at story level
- `proposal.md`: this document
- `design.md`: explains why the change is non-architectural (no new rules, no contract changes; all behavior implemented in existing view layer)
- `tasks.md`: verification tasks (confirm tests pass, `pnpm spec:validate` passes)
- No implementation code, no fixture changes, no spec delta — behavior is unchanged and already delivered

## Capabilities

### New Capabilities

None. All behavior is already covered by existing capabilities:
- `combat-view` (openspec/specs/combat-view/spec.md) covers range preview, path preview, MP cost display, screen input → typed commands, game loop applying commands

### Modified Capabilities

None. No spec-level requirement changes; existing `combat-view` spec already covers all SUF-56 behavior.

## Impact

**Code:** None (all code already implemented)

**APIs:** None (all exports already exist)

**Tests:** All existing tests pass (557 tests, 43 files)

**Out of Scope:** Movement animation (SUF-70) — no animation infrastructure exists; keyboard M/Escape/arrows beyond end-turn keys (SUF-71) — not yet bound in mapKey. These are documented as gaps for future work.

**skip_specs:** true — no spec-level behavior changes, so no spec delta is required
