# Boundary Probe Report: Tiled Rule Parser and Content Registry (SUF-48)

**Date:** 2026-12-12  
**Task:** 5.1 Run boundary probes via `check:boundaries` (enforced as part of verify gate)  
**Report:** `openspec/changes/suf-48-tiled-parser/reports/2026-12-12-boundary-probes.md`

## Kernel isolation (zero DOM/canvas dependencies)

`packages/kernel/src/map/tiled.ts` imports only:
- `../grid/cell` — types `Cell` and function `cellInBounds` (pure TS, ADR-002 §2.5 F2)
- `./types` — types `Exit`, `MapRules`

No imports of `window`, `document`, `canvas`, `PixiJS`, `react`, or any DOM/canvas API. The module is headless, pure TypeScript. Confirmed by `check:boundaries` as part of `pnpm verify` (exit 0).

## Fixture spec reference resolution

`check:boundaries` verified each fixture's spec reference resolves:

| Fixture | Spec reference | Resolves to |
|---|---|---|
| `fixtures/grid/tiled-contract.json` | `openspec/specs/grid/spec.md#tiled-json-map-rules-parsing-parsetiledmap` | `openspec/changes/suf-48-tiled-parser/specs/grid/spec.md` |
| `fixtures/grid/registry.json` | `openspec/specs/grid/spec.md#map-content-registry-createmapregistry` | `openspec/changes/suf-48-tiled-parser/specs/grid/spec.md` |

Both fixtures reference the change's spec delta (not a frozen main spec), consistent with a non-architectural change being synced during archive.

## Conclusion

Boundary probes pass: kernel isolation holds, fixture spec references resolve. `check:boundaries` exited 0 as part of both `pnpm verify` runs. Task 5.1 complete.
