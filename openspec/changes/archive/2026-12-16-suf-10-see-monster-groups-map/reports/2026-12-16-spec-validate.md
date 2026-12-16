# Spec validation — 2026-12-16

## Scoped validation of this change (authoritative for SUF-10)

Command: `openspec validate suf-10-see-monster-groups-map --type change`

Result: `Change 'suf-10-see-monster-groups-map' is valid` (exit 0). Only advisories remain
("Requirement text is very long (>500 characters)"), which are non-blocking warnings.

## `pnpm spec:validate` (`openspec validate --all`)

Result: exit 1. The **only** failing item is an unrelated, pre-existing orphan change
directory `openspec/changes/render-spell-icons-hud/`, which contains a single committed
report file (`reports/2026-12-15-gate.md`) and no `specs/` deltas:

```
✗ [ERROR] file: Change must have at least one delta. No deltas found. ...
✓ change/suf-10-see-monster-groups-map
```

This is not a regression from SUF-10: the orphan exists at baseline and touches no file this
change owns. SUF-10 itself validates cleanly (see scoped result above). Per the ownership
rules, this change does not modify unrelated change artifacts, so `render-spell-icons-hud` was
left untouched.

Full `openspec validate --all` output is captured below.

---

```
$ pnpm spec:validate
```
$ openspec validate --all
✓ change/2026-12-05-suF-6-mp-movement
  ℹ [INFO] movement/spec.md: Archive would refuse this delta: movement: target spec does not exist; only ADDED requirements are allowed for new specs. MODIFIED and RENAMED operations require an existing spec.
✓ change/adr-003-persistence-desktop-packaging
  ℹ [INFO] file: skip_specs is set in .openspec.yaml: change declares no spec-level behavior changes, zero deltas accepted
✓ spec/character-creation
✓ spec/combat-view
✓ change/engage-monster-combat
  ⚠ [WARNING] kernel-contract/spec.md: ADDED "startCombat called by overworld phase with encounter-derived data": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
✓ spec/grid
  ⚠ [WARNING] requirements[0]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
✓ spec/kernel-contract
  ⚠ [WARNING] requirements[1]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] requirements[3]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] requirements[20]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
✓ spec/overworld-phase
✓ spec/progression
  ⚠ [WARNING] requirements[3]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
✗ change/render-spell-icons-hud
  ✗ [ERROR] file: Change must have at least one delta. No deltas found. Ensure your change has a specs/ directory with capability folders (e.g. specs/http-server/spec.md) containing .md files that use delta headers (## ADDED/MODIFIED/REMOVED/RENAMED Requirements) and that each requirement includes at least one "#### Scenario:" block. If this change intentionally modifies no specs (pure refactor, tooling, docs), set "skip_specs: true" in the change's .openspec.yaml instead. Tip: run "openspec change show <change-id> --json --deltas-only" to inspect parsed deltas.
✓ change/suf-10-see-monster-groups-map
  ⚠ [WARNING] monster-templates/spec.md: ADDED "Monster template catalog defines base stats and spells": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] monster-templates/spec.md: ADDED "Create monster character from template with deterministic instance id": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] world-and-encounters/spec.md: ADDED "Create overworld state constructs MonsterGroup with enemies from templates": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] world-and-encounters/spec.md: MODIFIED "Mob group respawn behavior": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] world-and-encounters/spec.md: MODIFIED "Query mob groups command": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] world-and-encounters/spec.md: MODIFIED "Engage mob group command - success and errors": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] world-and-encounters/spec.md: MODIFIED "Overworld state advancement": Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
✓ spec/world-and-encounters
  ⚠ [WARNING] requirements[2]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
  ⚠ [WARNING] requirements[5]: Requirement text is very long (>500 characters). Move examples and edge cases into scenarios, or split it into separate requirements that each state one behavior.
Totals: 11 passed, 1 failed (12 items)
Details: openspec validate render-spell-icons-hud --type change
[ELIFECYCLE] Command failed with exit code 1.
