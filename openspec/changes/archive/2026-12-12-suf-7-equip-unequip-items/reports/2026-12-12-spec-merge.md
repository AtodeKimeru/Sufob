# Spec and design merge report — 2026-12-12

Change: `2026-12-12-suf-7-equip-unequip-items`. Covers the reconciliation performed after the two designer reports.

## Artifacts received

| Artifact | Author | Result |
| --- | --- | --- |
| `design.md` | simulation-architect | written |
| `specs/kernel-contract/spec.md` | simulation-architect | written (3 ADDED) |
| `specs/progression/spec.md` | world-progression-designer | written (7 ADDED, 1 MODIFIED) |
| `specs/character-creation/spec.md` | world-progression-designer, blocked | written by spec-driven-dev verbatim from the designer's report |

## Blocked writer and how it was resolved

`world-progression-designer`'s edit grant covers `openspec/changes/*/specs/progression/**`, `fixtures/progression/**`, `fixtures/world/**` and `content/**` only; both attempts to write `specs/character-creation/spec.md` returned `Permission denied: edit`, and the agent did not bypass it through the shell. The designer supplied the full delta text in its report; `spec-driven-dev` owns `openspec/changes/**` and landed it unchanged. No rule was authored by the orchestrator.

Before landing, the copied MODIFIED block was diffed against the canonical `### Requirement: Character creation succeeds for a valid name` in `openspec/specs/character-creation/spec.md`: the requirement text and all three existing scenarios are present verbatim, with `inventory` added and one new scenario. Nothing was lost for the archive-time sync.

## Reconciliation 1 — duplicated envelope and purity clauses

`simulation-architect` flagged that the progression delta restated the result envelope, the no-throw rule and the no-mutation rule that `kernel-contract` now owns, and asked for one normative owner. `design.md` settles the split: kernel-contract owns envelope and purity, progression owns rules, codes, replacement, ordering and stat math.

Applied to `specs/progression/spec.md` (three requirement texts only; all scenarios kept as evidence):

| Requirement | Change |
| --- | --- |
| `Equipping an item fills an empty slot` | dropped the input-immutability sentence, added `Envelope and purity follow kernel-contract.` |
| `Unequipping an item empties its slot` | same |
| `Equip and unequip rejections return stable error codes` | dropped `{ ok: false, error }`, the no-throw clause and `a rejected call returns no character`; kept code membership and the fixed validation order; now defers to *Equip and unequip result envelope* |

The first draft of the reference sentence pushed both requirements past the 500-character limit and `pnpm spec:validate` warned. Trimmed to `Envelope and purity follow kernel-contract.`; the warnings went away. The risk bullet in `design.md` was updated from "should reference" to record that the reconciliation is done.

## Reconciliation 2 — the `sword-01` id

The MODIFIED `Unchanged character fields` scenario changed the canonical example's equipped id from `sword-01` to `item-sword`. `sword-01` is not a catalog id, and SUF-36 will validate item references, so an example outside the catalog is a dangling reference in the source of truth. Decision: keep the designer's `item-sword` (catalog ids are normative) and correct the contradiction it created in `design.md` Migration Plan step 2, which said the fixtures keep their existing equipped id. `fixtures/progression/immutable-fields.json` carries `sword-01` in 4 places and is renamed with the same edit that adds `inventory`; the fixture step in `tasks.md` says so explicitly.

The designer did not report this edit. Recorded here because it is a silent change to a canonical scenario beyond the announced `inventory` addition.

## Reconciliation 3 — an impossible `inventory` in two replacement scenarios

Found by `world-progression-designer` while writing the fixtures, and missed by my first review. In `Equipping into an occupied slot replaces the equipped item`, the scenarios *Replacement never reports a slot-occupied error* and *Replacement does not duplicate an id* both equip into an **empty** slot, so nothing is displaced, yet their `THEN` inventories listed the id that stays equipped (`["item-vest"]` and `["item-sword"]`). That state — one id equipped and owned at the same time — contradicts the requirement's own text ("removes the new id from `inventory`, and appends the displaced id") and is exactly what a wrong implementation that dumps equipped ids into the inventory would produce.

Both `THEN`s now read `[]`. GIVEN and WHEN are untouched, so the scenarios still pin what their names claim: an occupied *other* slot must not trigger a slot-occupied rejection, and the moved id must not be duplicated. The designer's fixture had already encoded the corrected value; its two `description` strings said they were correcting the spec, so they were reworded once the spec agreed.

## Reconciliation 4 — unequip ordering had prose but no scenarios

Task 1.6 required fixture cases for the unequip validation order (`invalid-slot` before `slot-empty`), while the requirement only stated that order in prose. Two scenarios were added so the rule is testable and the existing case ids map to real scenarios: *Validation order prefers an invalid slot over an empty slot*, and the same for a non-string slot.

## Reconciliation 5 — slot-shape scenario used non-catalog ids

`Character equipment and inventory shape` illustrated the three slots with `item-plate` and `item-charm`, which are not catalog ids. Harmless under `ItemId = string`, but a source of truth should not show a fourth vocabulary; the GIVEN now uses `item-vest` and `item-ring`.

## Reconciliation 6 — a non-discriminating ordering scenario

The designer reported that *Equip keeps the order of the remaining inventory ids* used `["item-ring", "item-vest", "item-sword"]` and equipped `item-vest`, leaving `["item-ring", "item-sword"]` — which is also the sorted order, so the case passes for an implementation that sorts the inventory. Mandatory step 1 says such a case is a defect. The GIVEN is now `["item-sword", "item-ring", "item-vest"]`, leaving `["item-sword", "item-ring"]`, which a sorting implementation cannot produce. The fixture case with the same id must follow; it was dispatched to its owner.

## Deliberately not reconciled

- `specs/kernel-contract/spec.md` uses ADDED, not MODIFIED. Verified: the canonical capability has 12 requirements and none describes `Character`'s value shape, so there was no block to copy. `### Requirement: Combat state and combatant shape` is the existing precedent for type-level requirements.
- `EquipmentError` and `EquipmentResult` are named by `design.md` and used by `specs/kernel-contract`, but the progression delta spells the codes as bare literals instead of referencing the type. Names are a boundary identifier, not a rule; `tasks.md` requires the kernel to declare the union with exactly those five members, so the two cannot drift.
- The MODIFIED `Unchanged character fields` body stays over 500 characters. A MODIFIED block must copy the canonical text in full, and the canonical requirement already warns today (`spec/progression` `requirements[3]`). Accepted with this reason.

## Gate after the merge

`pnpm spec:validate` → `7 passed, 0 failed`. Remaining warnings are pre-existing canonical ones plus the inherited one above. `openspec validate <change> --strict` exits 1 on that inherited warning only; the project gate is the non-strict `pnpm spec:validate`.
