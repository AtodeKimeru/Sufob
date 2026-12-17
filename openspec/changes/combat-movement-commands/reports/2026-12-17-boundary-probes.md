# Boundary Probes Report — SUF-58 combat-movement-commands

**Date:** 2026-12-17
**Command:** `pnpm check:boundaries` (also the last step of `pnpm verify`)

**Result:** PASS (exit 0).

- `DOM probe OK: document is not found (kernel isolation holds).`
- `Lint probe OK: Math.random() triggers no-restricted-syntax (kernel boundary holds).`
- Fixture spec-reference probe: every `fixtures/**/*.json` reference resolves. The 7 fixtures added by this change report `Fixture probe OK`:
  - `fixtures/combat-view/canvas-overlay.json` → change delta `specs/combat-view/spec.md#canvas-rendering-is-a-stateless-function-of-kernel-state`
  - `fixtures/combat-view/command-move.json` → change delta `specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - `fixtures/combat-view/input-click-drag.json` → change delta `specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - `fixtures/combat-view/input-two-click.json` → change delta `specs/combat-view/spec.md#screen-input-maps-to-typed-kernel-commands`
  - `fixtures/combat-view/path-preview.json` → change delta `specs/combat-view/spec.md#hud-view-model-is-derived-solely-from-kernel-state`
  - `fixtures/combat-view/reachable-set.json` → change delta `specs/combat-view/spec.md#hud-view-model-is-derived-solely-from-kernel-state`
  - `fixtures/kernel-contract/spend-mp-binding.json` → change delta `specs/kernel-contract/spec.md#combat-movement-operation-spendmptomoveincombat`

**Note:** the earlier "N/A: T5 pending" deviation in `tasks.md` is resolved; T5 (`check:boundaries`) is present and executes the three probes above.

## Review-round re-run

After the adversarial-review fixes (updated `canvas-overlay.json`, `input-click-drag.json`, `input-two-click.json`, `spend-mp-binding.json`), `pnpm verify` ran `check:boundaries` again: DOM probe OK, lint probe OK, and 57 `Fixture probe OK` lines, including the 7 SUF-58 fixtures with their added cases.
