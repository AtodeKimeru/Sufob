# Proposal

## Why

Two open questions in the PRD block the save feature: how saves are stored and whether the MVP ships inside a desktop wrapper (`docs/prd/scope-mvp.md` §2 "Save / persistence mechanism" and §4 items 1-2; `docs/prd/sufob-mvp.md` FR-6 and FR-18). The accepted ADRs already depend on the answer:

- ADR-002 §2.7 (D7, serialization bullet) says "ADR-003 owns the save envelope."
- ADR-001 §2.5 requires persistence to sit behind a save port outside the renderer, and risk R8 (PixiJS WebGL failing inside the wrapper) cannot be checked until a wrapper is chosen.
- ADR-000 and ADR-001 both list "ADR-003 persistence and desktop packaging (open)" in their Related lines.

No save code, save port or save spec exists yet in `packages/` or `openspec/specs/`. Deciding now costs only documentation. Deciding after a save format ships would require a migration.

## What Changes

- New `docs/adr/ADR-003-persistence-desktop-packaging.md`, status Accepted, owner simulation-architect, Jira SUF-22. Its header uses the same fields as ADR-000 to ADR-002 (Status, Date, Owner, Jira, Supersedes, Related). It decides:
  - the persistence mechanism (localStorage, IndexedDB, or a wrapper file API), with reasons for rejecting the others;
  - the save port: what operations it offers on the single slot, and where it sits relative to the ADR-000 boundaries (the kernel never calls a storage API);
  - the save envelope: version field, payload, serialization order, the policy for a save with an unknown or older version, and deterministic encoding;
  - the single auto-save slot and the events that trigger a save;
  - what happens when storage is full, unavailable, or holds a corrupt save;
  - the desktop wrapper. The user decided on 2026-12-05 that the MVP ships browser-only (`reports/2026-12-05-design-delegation.md`). The ADR records that decision, why Tauri v2 and Electron are deferred, and what ADR-001 R8 means while no wrapper exists;
  - the follow-up implementation slices.
- `docs/adr/ADR-000-tooling-bootstrap.md` (Related line) and `docs/adr/ADR-001-renderer.md` (Related line, the two "ADR-003 is open" sentences, §2.5's "ADR-003 can choose either wrapper or none" and R8's "the desktop wrapper ADR-003 chooses") change to the accepted, browser-only wording in `design.md`.
- One SUF Tarea card per follow-up slice the ADR lists.

## Capabilities

This change is docs-only and changes no system behavior, so `.openspec.yaml` sets `skip_specs: true`. The save-envelope and save-port requirements, with their fixtures, land as a spec delta in the first follow-up implementation change. ADR-002 used the same pattern: it created no spec delta and handed implementation to its follow-up slices.

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

- **Docs:** one new ADR; Related-line and status-sentence edits in ADR-000 and ADR-001.
- **Code, fixtures, gate files, dependencies:** none. `pnpm verify` still runs, and `format:check` covers the new markdown.
- **Jira:** SUF-22, plus the follow-up cards.

## Acceptance

Each item can be checked without a playtest:

- The ADR file exists with the header fields listed above and status Accepted.
- The Decision section names exactly one persistence mechanism, with rejected alternatives, and records the browser-only MVP decision, with the deferred wrapper options.
- The ADR covers the save port, the envelope (version field and unknown-version policy), the slot and its triggers, and the failure cases, and it agrees with ADR-000, ADR-001 §2.5 and ADR-002 §2.7.
- `grep -rn "ADR-003" docs/adr` shows no "(open)", "ADR-003 is open" or "ADR-003 chooses" left.
- One SUF card exists for each follow-up slice, and the ADR names its key.
- adversarial-reviewer reports no open blocking findings.
- `pnpm verify` passes twice in a row; `pnpm spec:validate` passes.

## Out of Scope

- **Implementing the save codec, save port adapter or wrapper.** The fixture-first rule requires a spec delta and fixtures first, so each is its own follow-up card.
- **Any desktop wrapper for the MVP.** The user chose browser-only. Adding Tauri or Electron later also edits `package.json`, a gate file, so it needs its own card.
- **Multiple save slots and save naming.** The PRD defers them (FR-23).
- **Cloud sync, accounts, cross-device transfer.** These need a network, and SUFOB is single-player and offline (FR-18).
- **Mobile and app-store packaging.** The PRD lists them as Won't Have.
- **Editing the PRD's open-question entries.** No agent in the roster owns `docs/prd/**`. This change leaves those files alone and reports the stale entries to the user.
- **The unarchived SUF-6 folder on main** (`openspec/changes/2026-12-05-suF-6-mp-movement/`). It is unrelated and already flagged on SUF-6.
