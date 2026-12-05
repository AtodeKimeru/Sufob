# Boundary probes (SUF-11, combat-grid-board)

`pnpm check:boundaries` (inside both `pnpm verify` runs): EXIT=0.

- DOM probe OK: `document` is not found in kernel compilation.
- Lint probe OK: `Math.random()` triggers `no-restricted-syntax`.
- Fixture probe OK for all 10 fixtures, including `fixtures/grid/board.json`, `board-creation.json`, `placement.json` and `occupancy.json`. These resolve against the change delta `openspec/changes/combat-grid-board/specs/kernel-contract/spec.md` until archive.

The gate script was fixed in this change (see `2026-12-05-gate-fix.md`).
