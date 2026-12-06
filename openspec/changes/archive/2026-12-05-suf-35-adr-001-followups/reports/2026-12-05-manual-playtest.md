# Manual Playtest Report — SUF-35 ADR-001 Follow-ups — 2026-12-05

## Status: N/A (no gameplay introduced)

## Scope

Change: `suf-35-adr-001-followups` (OpenSpec)
Issue: SUF-35 (ADR-001 follow-up tasks F2–F8)

## Finding

**This change is not playable**, and no manual playtest applies to it.

## Rationale

- F3 implemented the `packages/view` scaffold with an **empty shell only**:
  - `src/canvas/CanvasController.ts` owns the PixiJS `Application` and exposes
    mount/destroy, but no rendering, input handling, playback or debug overlay.
  - `src/hud/HudRoot.tsx` is an empty React component consuming coarse HUD view
    models, with no behaviour.
  - `src/main.tsx` mounts canvas + HUD into the Vite entry.
- The pure `projection` module (`src/projection.ts`) was added headless-testable,
  but it is not wired to any real map, entity, input or kernel event stream yet.
- F8 added the kernel-contract "Debug data exposure" requirement (spec delta), but
  the debug-data producers (LoS trace, heatmap, AI scores) land with later slices
  (ADR-002 F3 and the future AI design); no gameplay surface exists yet.

Because the deliverable of this change is tooling + scaffold + docs + spec contract
(F2–F8 minus gameplay work), there is nothing to play. The change intentionally does
not add gameplay rendering, animation, HUD features, input-to-command behaviour, or
ordered playback.

## Playtest Result

- **Headless gate (what was actually run):** `pnpm verify` twice (green, reports
  saved), `pnpm build` (green), `pnpm dev` serves the Vite entry (HTTP 200),
  `pnpm check:boundaries` (green), `pnpm spec:validate` (green).
- **Manual playtest:** N/A — no gameplay exists to play.

## Next Playtest

The first real manual playtest should be run once a gameplay slice lands
(e.g. an initial overworld/combat slice consuming ordered kernel events and the
projection module), against the dev server started via `pnpm dev` on a desktop
browser with a WebGL-capable GPU.

---

## References

- Task list: `openspec/changes/suf-35-adr-001-followups/tasks.md` (Step 7, task 7.1)
- OpenSpec change: `openspec/changes/suf-35-adr-001-followups/proposal.md`
- Frontend standards: `docs/frontend-standards.md`
- Reports: `openspec/changes/suf-35-adr-001-followups/reports/`
