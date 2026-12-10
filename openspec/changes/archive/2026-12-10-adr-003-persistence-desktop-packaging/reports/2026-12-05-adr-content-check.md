# ADR-003 content check against proposal acceptance list

Change: `adr-003-persistence-desktop-packaging` (SUF-22). Date: 2026-12-05.

Each item below is checked against `docs/adr/ADR-003-persistence-desktop-packaging.md` and `openspec/changes/adr-003-persistence-desktop-packaging/proposal.md` §Acceptance.

## 1. The ADR file exists with the header fields listed above and status Accepted.

**PASS.** `docs/adr/ADR-003-persistence-desktop-packaging.md` exists. Header:
- Status: Accepted ✅
- Date: 2026-12-05 ✅
- Owner: simulation-architect ✅
- Jira: SUF-22 ✅
- Supersedes: none ✅
- Related: `docs/prd/scope-mvp.md` §2 and §4 items 1-2, `docs/prd/sufob-mvp.md` FR-6 and FR-18, ADR-000, ADR-001, ADR-002 ✅

## 2. The Decision section names exactly one persistence mechanism, with rejected alternatives, and records the browser-only MVP decision, with the deferred wrapper options.

**PASS.** D1 names exactly one mechanism: IndexedDB (database `sufob`, schema version 1, object store `saves`, key `slot-0`, `durability: "strict"` where supported). Rejected alternatives: localStorage and wrapper file API (Tauri/Electron). D6 records the browser-only MVP decision, with Tauri v2 and Electron deferred (not rejected), and the reopen criteria (installer request, Safari eviction/storage-pressure reports, storage need IndexedDB can't meet).

## 3. The ADR covers the save port, the envelope (version field and unknown-version policy), the slot and its triggers, and the failure cases, and it agrees with ADR-000, ADR-001 §2.5 and ADR-002 §2.7.

**PASS.**
- Save port (D2): `SaveStore` with `load()` and `save(encoded)`, promises never reject, errors become result codes; port type in kernel, adapters in `packages/persistence`; kernel never calls storage APIs; caller is the session controller in `packages/view`; FIFO concurrency.
- Envelope (D3): `saveVersion` then `payload`; `CURRENT_SAVE_VERSION`; `CharacterSaveV1` payload keys; deterministic encoding; version checks (a)–(d) including unknown/older/newer version policy; load check order 1–6.
- Slot and triggers (D4): single slot `slot-0`; triggers CombatEndedEvent, MapTransitionedEvent, CharacterCreatedEvent, StatPointsAllocatedEvent, EquipmentChangedEvent; one save per command after event batch; phase rule (Overworld or CombatResolution).
- Failure cases (D5): `SaveStoreErrorCode` (STORE_QUOTA_EXCEEDED, STORE_UNAVAILABLE, STORE_IO_FAILED), `SaveParseErrorCode`, `SaveEncodeErrorCode`; boot screen behavior; `persist()` refusal as separate signal; `SAVE_SKIPPED_PHASE` dev label.
- Consistency: ADR-000 §2.5 (kernel boundaries — port outside kernel, adapters in `packages/persistence`), ADR-001 §2.5 (save port outside renderer), ADR-002 §2.7 D7 (ADR-003 owns the save envelope). All consistent.

## 4. `grep -rn "ADR-003" docs/adr` shows no "(open)", "ADR-003 is open" or "ADR-003 chooses" left.

**PENDING.** This check can only pass after task 3.1 replaces the six wording spots in ADR-000 and ADR-001. Currently ADR-000 line 8 and ADR-001 line 8 still say "(open)", and ADR-001 line 12 says "ADR-003 (persistence) is open." Re-check after task 3.1.

## 5. One SUF card exists for each follow-up slice, and the ADR names its key.

**PASS.** All 11 slice cards created (reports/2026-12-05-follow-up-cards.md):
- S1 → SUF-36, S2 → SUF-37, S3 → SUF-38, S4 → SUF-39, S5 → SUF-40, S6 → SUF-41, S7 → SUF-42, S8 → SUF-43, S9 → SUF-44, S10 → SUF-45, S11 → SUF-46.
The ADR's Follow-up tasks table names each key next to its slice.

## 6. adversarial-reviewer reports no open blocking findings.

**PENDING.** Task 5 (launch adversarial-reviewer with commit range and change name). Two factual claims to verify: Safari's 7-day storage eviction, and `durability: "strict"` support. Also check ADR-000 §2.5/§2.8, ADR-001 §2.5/R8, ADR-002 D7.

## 7. `pnpm verify` passes twice in a row; `pnpm spec:validate` passes.

**PENDING.** Task 4 (gate runs). Outputs go to `reports/2026-12-05-verify.md` and `reports/2026-12-05-boundary-probes.md`.

## Summary

Items 1–3 and 5 pass. Items 4, 6 and 7 are pending tasks 3.1, 5 and 4 respectively. No blocking findings so far.
