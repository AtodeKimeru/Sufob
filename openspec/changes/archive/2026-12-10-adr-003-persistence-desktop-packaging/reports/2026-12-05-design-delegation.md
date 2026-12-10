# Design delegation report (adr-003-persistence-desktop-packaging, SUF-22)

## simulation-architect runs

| Session | Prompt | Result |
| --- | --- | --- |
| `ses_db8156bfeffe1LBeAxgdmlq07u` run 1 | Full brief; read the PRDs and ADR-000 to ADR-002 in full | Ended with no reply; no file written |
| `ses_db8156bfeffe1LBeAxgdmlq07u` run 2 | Retry; write the file first | Ended with no reply; no file written |
| `ses_db80e9bebffe0xEyLLwaY7T02E` | Fresh session; skeleton first, line-range reads only | Wrote a 25-line skeleton (`Draft in progress.` under each heading), then ended with no reply |
| `ses_db806e056ffewLvcwbWFPh0joD` | Text-only reply, no tools; every source quoted in the prompt; full design requested (150 to 250 lines) | Ended with no reply |
| `ses_db8044bc5ffeQjymoYtFBtzSZe` | Probe: reply with one line, no tools | Replied `PROBE OK simulation-architect` |
| `ses_db8044bbfffe40PIGA9v2vXUsH` (adversarial-reviewer, control) | Same probe | Replied `PROBE OK adversarial-reviewer` |

The skeleton write shows the `openspec/changes/*/design.md` edit grant works in this worktree. The failure happens after the file write, during drafting. The text-only run also failed, so neither file writes nor reading load explain it. Both probes replied, so the agent and the subagent mechanism work. The remaining suspect is the length of the requested reply. The cause is still unconfirmed: spec-driven-dev cannot read a child session's transcript.

**Mitigation:** the design is requested one decision per call (D1 storage mechanism first), each reply capped at about 40 lines, in the probe session `ses_db8044bc5ffeQjymoYtFBtzSZe`. spec-driven-dev assembles the sections into `design.md` without changing their content.

## User decisions (2026-12-05)

- **Delivery of design.md:** simulation-architect returns the design as text in its reply. spec-driven-dev writes that text into `design.md` unchanged, apart from Prettier formatting. This is a deviation from the normal flow, where the design owner writes the file. Reason: three runs ended silently.
- **Desktop wrapper:** the MVP ships browser-only. A desktop wrapper (Tauri v2 or Electron) is deferred to a later card. This is a product decision by the user, passed to simulation-architect as an input; the ADR records it.

## Sections received

| Section | Session | Lines | Assembled into `design.md` |
| --- | --- | --- | --- |
| D1 persistence mechanism (IndexedDB, `SaveStore` port, `slot-0`) | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 32 | Yes, verbatim under `## Decisions`; `BLOCKING: none` |
| D2 save port contract (result-returning promises, `packages/persistence`, FIFO queue, no `clear()`) | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 38 | Yes, verbatim. Its `D1 AMENDMENT` replaced D1's port sentences with the text simulation-architect supplied; `BLOCKING: none` |
| D3 save envelope (`saveVersion` + `payload`, `CharacterSaveV1`, canonical string, load check order) | `ses_db8044bc5ffeQjymoYtFBtzSZe` | about 45, cut off; patch 30 | Yes. The first reply plus the patch's `D3 REPLACE PAYLOAD`, `D3 REPLACE CHECK 7: none` and `D3 OTHER` (checks 5 and 6, the catalog paragraph). The first reply's `D1 AMENDMENT` and the patch's `D2 AMENDMENT` (three replacements) were applied; `BLOCKING: none` |
| D4 slot and triggers (`slot-0`, four trigger events, one save per command, no save mid-combat), plus D3 FIX 1 to 3 | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 27 | Yes, verbatim. D3 FIX 1 (field mapping), FIX 2 (stat key order) and FIX 3 (check 7 now bumps `saveVersion` and migrates) applied; `BLOCKING: none` |
| D5 failure cases and error codes (kernel `Result<T, E extends string>`, three code unions, boot screen, confirmed overwrite), plus D4 FIX 1 and 2 | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 30 | Yes, verbatim. D4 FIX 1 (`EquipmentChangedEvent` added) and FIX 2 (owners), the D1 AMENDMENT (three replacements) and the D2 AMENDMENT (convention sentence, `SaveStoreError` to `SaveStoreErrorCode`, `Result` added to the package list) applied; `BLOCKING: none` |
| D6 desktop wrapper deferred and ADR-001 R8 (browser-only, Tauri default if reopened, reopen criteria, R8 not applicable until a wrapper ADR), plus D5 FIX 1 and 2 and D3 FIX 4 | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 30 | Yes, verbatim. D5 FIX 1 (session controller logs encode errors), FIX 2 (`SAVE_SKIPPED_PHASE` is a log label) and D3 FIX 4 (catalogs owned by `progression`) applied; `BLOCKING: none` |
| Follow-up slices S1 to S11 and the six ADR-000/ADR-001 replacement strings | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 29 | Yes, under `## Migration Plan`. The slice lines and the strings were reformatted as tables; the wording is unchanged. `BLOCKING`: owners for `packages/persistence` and `character-creation` |
| Context, Goals / Non-Goals, Risks / Trade-offs, Migration Plan intro, Open Questions | `ses_db8044bc5ffeQjymoYtFBtzSZe` | 33 | Yes, verbatim; `BLOCKING: none`. spec-driven-dev then merged the user's owner decisions (below) into the slice table, one Risks bullet and two Open Questions bullets |

Points carried to later sections (not edited in D1):

- D1's `save(envelope): Promise<void>` can reject, while the kernel convention is result objects with no exceptions. D2 (port contract) settles which convention the port uses and, if needed, gives D1's replacement signature.
- D1 names a new dev dependency (`fake-indexeddb`). It edits `package.json`, a gate file, so it lands in the follow-up implementation slice, not in this change.
- Factual claims to check during adversarial review: `durability: "strict"` browser support, and Safari's 7-day eviction of script-writable storage.

Points carried from D2 (not edited in D2):

- Closed: D1's rejecting `save()` is replaced by D2's never-rejecting, result-returning port.
- **Ownership gap:** D2 creates `packages/persistence`. No agent in `.opencode/agents/**` owns that path today (kernel-developer owns `packages/kernel`, view-developer owns `packages/view`). The roster is spec-driven-dev's to edit, with user review. This blocks the persistence implementation slice, not this docs change. Raise it with the user before that slice's card is created.
- **Gate impact:** a new workspace package touches `pnpm-workspace.yaml`, tsconfigs and possibly `eslint.config.js` (ADR-000 §2.8). Those are simulation-architect's files, so the scaffold slice needs simulation-architect plus review.
- **Convention check for review:** kernel results today use `error: string` (`CharacterResult`). D2's `SaveStoreError` carries a `code` field and assumes a generic `Result<T, E>` that the kernel does not export yet. D5 should state whether the kernel adopts the generic type.
- **Risks section input:** multi-tab writes are uncoordinated (last commit wins).

D3 (save envelope) came back cut off: the reply stops at a stray `**` after its D1 amendment, with no `BLOCKING:` line and no D2 amendment. It is held out of `design.md` until the gaps below are closed. spec-driven-dev checked its payload claims against `packages/kernel/src` at 76757ec:

- **`id` is dropped.** `Character.id` exists (`creation.ts` sets `'char-0001'`) but is not in the v1 key list.
- **`currentHp` and `currentMp` are dropped.** Loading a save would restore full HP and MP. That is a rule, and no spec states it.
- **"Derived values such as max HP are recomputed" has no source.** `creation.ts` sets `maxHp: 10` and `maxMp: 3` as literals, and `awardXp` copies them unchanged. No kernel function derives them.
- **Check 7 needs catalogs that don't exist.** No spell or item catalog exists in `packages/kernel/src` or `openspec/specs`.
- **D2 still has `save(envelope: SaveEnvelope)`.** D3 changes the stored value to an encoded string, so D2 needs a matching amendment.

The D3 patch closed all five gaps: `id`, `currentHp`, `maxHp`, `currentMp` and `maxMp` are stored; check 7 is deferred until catalogs exist; D2 now takes the encoded string.

Points carried from D3, raised with simulation-architect in the D4 request:

- **"Copied from the `Character` field with the same name" is inaccurate.** `xp` maps to `experience`, `statPoints` to `availableStatPoints`, and `stats` to the four flat fields `attack`, `defense`, `speed` and `vitality`. `equipment` is re-encoded as an array.
- **"The stat order declared by the kernel's stat type" has no source.** The kernel has no stat type: the stats are four flat `Character` fields.
- **Compatibility of check 7.** Adding check 7 later without a `saveVersion` bump can make a save that loaded before fail with `SAVE_UNKNOWN_REFERENCE`. D5 or a D3 amendment must state whether that is intended.

The D3 fixes closed the three carried points: the field mapping is explicit, the stat key order is fixed, and adding check 7 now bumps `saveVersion`.

Points carried from D4, raised with simulation-architect in the D5 request:

- **Equip and unequip have no trigger.** D4 says every state change outside combat ends in a trigger. FR-5 lets the player equip and unequip items outside combat, and `equipment` is in the v1 payload, but no trigger covers it. Closing the tab after equipping an item loses that change.
- **Owners for two triggers.** `.opencode/agents/world-progression-designer.md` owns the `progression` capability (`openspec/changes/*/specs/progression/**`), so `StatPointsAllocatedEvent` belongs to world-progression-designer. No agent file names `character-creation`; it was built under SUF-3 and its owner is to be confirmed. The mid-combat loss (closing the tab during combat loses that combat) goes to the Risks section.

The D4 fixes closed both carried points: `EquipmentChangedEvent` covers equip and unequip, and the trigger owners are named.

Points carried from D5, raised with simulation-architect in the D6 request:

- **Who logs an encode error.** "An encode error also logs the code with `console.error`" does not name the caller. The kernel cannot log: `lib: ["ES2022"]` with `types: []` gives it no `console` type. It has to be the session controller.
- **`SAVE_SKIPPED_PHASE` belongs to no union.** It is a dev log string, not a result code. Its status should be stated so nobody adds it to `SaveStoreErrorCode` by mistake.
- **Risks section input:** a parser failure leaves no backup copy of the unreadable save, and the player can only overwrite it.

The D5 and D3 fixes closed all three carried points. D1 to D6 are complete. Still to request: the follow-up slices, the ADR-000 and ADR-001 replacement strings, and the Context, Goals / Non-Goals, Risks / Trade-offs, Migration Plan and Open Questions sections.

Points for the next request:

- **Two factual claims for review:** "Safari's 7-day eviction" (D1, D6) and `durability: "strict"` support (D1). adversarial-reviewer checks both against current browser documentation.
- **D6's "ADR-001 needs no other change"** covers design content only. The status wording in ADR-001 lines 8, 12 and 109 still changes, as the proposal requires.

Points from the slices and strings:

- **The S10 owner can't write a spec delta.** `.opencode/agents/view-planner.md` grants edits only to `openspec/changes/*/design-view.md`. No agent can write a delta for a new `save-session` capability today: simulation-architect's spec grant covers `specs/kernel-contract/**` only. S10 needs an owner decision.
- **Two more ADR-001 lines.** ADR-001 lines 76 (§2.5) and 89 (R8) refer to the wrapper "ADR-003 chooses". `proposal.md` now lists them and adds "ADR-003 chooses" to the grep acceptance check.
- **Roster gaps, raised with the user:** `packages/persistence` (S3 to S5), `character-creation` (S8, S9) and `save-session` (S10, S11). They block those slices' implementation, not this docs change.

## User decisions on owners (2026-12-05)

| Question | Decision | Merged into `design.md` |
| --- | --- | --- |
| Owner of `packages/persistence` (S3 to S5) | kernel-developer | S3, S4 and S5 owner cells. The grant to `.opencode/agents/kernel-developer.md` lands in S3's card, not SUF-22 |
| Owner of the `character-creation` spec delta (S8) | world-progression-designer | S8 owner cell, plus a note that the grant comes first in S8's card. S9 stays with kernel-developer, which already owns `packages/kernel` |
| S10 save-session spec | Fold into `kernel-contract`, owned by simulation-architect. No new capability, no roster edit | S10 owner and capability cells; S11 capability cell. Boot-screen and HUD wording go in view-planner's `design-view.md` |

spec-driven-dev's edits to merge these decisions:

- The slice table cells listed above.
- The last Risks bullet, rewritten to state the decisions. The superseded text asked the user.
- Two Open Questions bullets. The `save-session` naming question was removed, because the user's decision settles it. The HUD wording bullet now names view-planner's `design-view.md`.

No decision content by simulation-architect was changed.

Note for the S8 grant card: the existing character-creation fixture is `fixtures/kernel/character-creation.json`. It sits under simulation-architect's `fixtures/**` grant, not under world-progression-designer's `fixtures/world/**` or `fixtures/progression/**`. The grant must cover that fixture path or move the fixture.

