# ADR-003: Persistence and Desktop Packaging

- **Status:** Accepted
- **Date:** 2026-12-05
- **Owner:** simulation-architect
- **Jira:** SUF-22
- **Supersedes:** none
- **Related:** `docs/prd/scope-mvp.md` §4 items 1-2, `docs/prd/sufob-mvp.md` FR-6 and FR-18, ADR-000, ADR-001, ADR-002

## 1. Context

No save code, save port or save spec exists yet. The only workspace package is `packages/kernel`. Its tsconfig (`lib: ["ES2022"]`, `types: []`) and lint rules make storage APIs and `console` unavailable inside the kernel (ADR-000 §2.5). ADR-002 §2.7 (D7 serialization bullet) leaves the save envelope to this ADR. ADR-001 §2.5 requires the save port to live outside the renderer, and ADR-001 risk R8 (PixiJS WebGL failing inside a wrapper) cannot be checked until a wrapper is chosen. ADR-000 and ADR-001 both list "ADR-003 persistence and desktop packaging (accepted, IndexedDB, browser-only MVP, desktop wrapper deferred)" in their Related lines.

**Goals / Non-Goals.** Goals: fix the MVP storage mechanism (D1), the port contract and where its parts live (D2), the envelope and version policy (D3), the slot and triggers (D4), the error codes and failure behavior (D5), and the wrapper deferral (D6). The kernel stays sync, pure and storage-free. The save path stays independent of the renderer. Non-Goals: this change carries no spec delta and no fixtures; S1 carries both. It adds no v2 payload fields, no catalog reference check, no multi-tab coordination, no save backup and no wrapper adapter.

## 2. Decision

### D1: Persistence mechanism

**Decision:** The MVP save lives in IndexedDB. A database `sufob` (schema version 1) holds one object store `saves`, and the single slot sits under the key `slot-0`. Each save is one `readwrite` transaction that puts the whole encoded envelope string, opened with `durability: "strict"` where the browser supports it. Callers reach storage only through an async `SaveStore` port (`load(): Promise<SaveLoadResult>`, `save(encoded): Promise<SaveWriteResult>`) whose promises never reject (D2). The port type lives in the kernel and its adapters live in `packages/persistence`, because ADR-000 §2.5 makes `indexedDB` a typecheck error in the kernel. The kernel only builds and validates the envelope.

**Rationale:**

- **Size:** The save is a few KB (character state per FR-6/FR-18), so neither quota matters. Size doesn't decide this.
- **Sync vs async:** The IndexedDB API is async, so it never blocks the canvas frame. Writes happen about once per `CombatEndedEvent` or map transition, which makes the ~10x per-write cost irrelevant. The slower open happens once, at boot.
- **Atomicity:** A single transaction either commits the full envelope or leaves the previous one in place. A failed write keeps the old save.
- **Eviction and durability:** IndexedDB and localStorage share the origin's best-effort eviction policy, so neither one is safer by default. IndexedDB is the store that the research brief and `navigator.storage.persist()` are aimed at.
- **Testability:** Kernel envelope tests need no storage at all. Adapter tests run in Node with the `fake-indexeddb` dev dependency. One shared contract test suite runs against both the IndexedDB adapter and an in-memory adapter.
- **Versioning:** The IndexedDB schema version stays at 1 and covers the store layout only. `saveVersion` migrations run on the envelope after `load()`, never in `onupgradeneeded`.

**`navigator.storage.persist()`:** The session controller requests it once through `requestPersistentStorage()` (D5), after the first successful save, and only if `navigator.storage.persisted()` returns false. If the request is refused or the API is missing, the game keeps running on best-effort storage. The function resolves to `granted`, `refused` or `unsupported`, and the HUD shows a one-line notice that the browser may clear the save under storage pressure. Nothing retries the request, and nothing blocks play.

**Rejected alternatives:**

- **localStorage:** A one-key write is effectively atomic, but the API is synchronous, offers no transactions, and has a ~5 MB ceiling. The brief limits it to settings. It also doesn't fit the async port that a future file adapter needs.
- **Wrapper file API (Tauri/Electron fs):** Ruled out by the 2026-12-05 decision to ship browser-only. It comes back later as a second `SaveStore` adapter, and moving to it means a one-time copy of `slot-0` into the file. That gets its own ADR.

**Consequences:**

- New dev dependency: `fake-indexeddb`, used only in adapter tests.
- Safari can delete script-writable storage on sites that haven't been visited for 7 days, and `persist()` may not prevent it. This is an accepted MVP risk. A manual save export would mitigate it but is out of scope.
- The async port means boot waits on `load()` before entering the `Overworld` phase.

### D2: Save port contract

**Error convention:** The port follows the kernel convention. Every promise resolves to a result and never rejects. Adapters catch every exception, including IndexedDB `DOMException`s such as `QuotaExceededError`, and turn it into a `SaveStoreErrorCode`.

```ts
type LoadedSave = { found: false } | { found: true; data: unknown };
type SaveLoadResult = Result<LoadedSave, SaveStoreErrorCode>;
type SaveWriteResult = Result<undefined, SaveStoreErrorCode>;
interface SaveStore {
  load(): Promise<SaveLoadResult>;
  save(encoded: string): Promise<SaveWriteResult>;
}
```

`load()` returns raw `unknown` data. The kernel's sync parser validates that data and runs the `saveVersion` migrations, so adapters never depend on the envelope schema. `Result<T, E extends string>` is exported by the kernel, and `error` is the code itself (D5). `SaveStoreErrorCode` is a string-literal union. That union is defined next to the port type, and D5 fills in its members.

**`clear()` is rejected for the MVP:** No FR asks for deleting a save. A new game overwrites `slot-0` on its first D4 trigger, and each test case gets a fresh store. Deleting a save is also a hard-to-reverse player action that would need its own confirmation UX.

**Package placement:**

- `packages/kernel` owns the pure types (`SaveStore`, `SaveLoadResult`, `SaveWriteResult`, `SaveStoreErrorCode`, `SaveEnvelope`, `Result`) and the sync functions that build and parse the envelope. It contains no DOM types.
- A new package, `packages/persistence`, owns the IndexedDB adapter, the in-memory adapter and the shared contract test suite. Its tsconfig sets `lib: ["ES2022", "DOM"]`, and it depends on kernel types only. `fake-indexeddb` is a dev dependency of this package alone.
- `packages/view` was rejected as the home for the adapters. Persistence would then have to wait for ADR-001, and replacing the renderer would mean moving the save code with it. The cost of the new package is one more workspace package in the ADR-000 §2.8 gate.

**Caller:** The session controller in `packages/view` (the app shell) is the only code that awaits the port. At boot it awaits `load()`, passes `data` to the kernel's sync parser, and enters `Overworld` only after that. After a D4 trigger event, it encodes the envelope with the sync kernel call `encodeSave`, passes the resulting string to `save()`, and awaits it without blocking input. It routes failures to the HUD as D5 specifies. No kernel command handler awaits anything, receives the port, or returns a promise.

**Concurrency:** Each `SaveStore` instance runs its calls one at a time in call order (FIFO), and `load()` joins the same queue. A failed call does not cancel later calls, and each call resolves with its own result. Every encoded envelope is a full snapshot, so once the queue drains the stored value comes from the last successful `save()`. Adapters chain calls explicitly instead of relying on IndexedDB transaction ordering, which keeps the in-memory adapter's behavior identical. Contract fixture: call `save(A)` and `save(B)` without awaiting, then `load()` returns B. Writes from multiple tabs are not coordinated in the MVP, so the last commit wins.

### D3: Save envelope

**Shape and version:** The envelope is a JSON object with exactly two top-level keys, in this order: `saveVersion`, then `payload`. `saveVersion` is a positive safe integer that starts at 1, and the kernel exports the current value as `CURRENT_SAVE_VERSION`. Any change to the stored payload schema increments it by one, in the same PR as the matching migration, and that change's kernel-contract delta records the bump. The top-level shape never changes between versions. Only `payload` changes. The kernel encodes the envelope to a canonical JSON string, and the adapter stores that string as-is. A stored string makes "same state, same bytes" directly testable, and the later file adapter (D6) can write the same bytes.

**Payload:** The payload is a separate save DTO, `CharacterSaveV1`, rather than the `Character` object. A frozen DTO per version means a `Character` refactor can't silently change the stored format, and it gives each migration a fixed input type. Version 1 keys, in fixed order: `id`, `name`, `level`, `xp`, `stats`, `statPoints`, `currentHp`, `maxHp`, `currentMp`, `maxMp`, `spells` (known spell ids), `equipment`. The keys map to `Character` fields as follows: `xp` comes from `experience`, `statPoints` from `availableStatPoints`, `stats` from the four flat fields `attack`, `defense`, `speed` and `vitality`, and `equipment` from the `{ slot, itemId }` array defined under encoding. Every other key comes from the field with the same name. The parser applies the inverse mapping and adds no value of its own.

- `id` is stored, not regenerated, so a save round-trips to an identical `Character`.
- `maxHp` and `maxMp` are stored because no kernel function derives them today. `creation.ts` sets them as literals and `awardXp` copies them unchanged. If a later change adds a stat-based derivation rule (expected in character progression, with the owner assigned by spec-driven-dev), that change bumps `saveVersion`, and its migration drops the stored fields.
- `currentHp` and `currentMp` are stored as they are, and saving or loading never refills them. At a `CombatEndedEvent` trigger, the stored value is whatever combat resolution left in the character state. At a map transition, it is the overworld value. Any post-combat or post-defeat refill belongs to the capability that owns combat resolution and is applied before the trigger fires. If that capability leaves HP at 0 after a defeat, the save stores 0.

Version 1 leaves out map position and completed transitions. The `world-and-encounters` capability (world-progression-designer) will define them. That change bumps `saveVersion` to 2 and adds a pure 1→2 migration that fills in the start position and an empty transition list from the world catalog. I rejected reserving the keys now: their shape would be a guess, and a wrong guess needs a migration anyway.

**Deterministic encoding:**

- The kernel encoder declares a key list for each record type and writes keys in that order, never in insertion order. `stats` keys are written in the fixed order `attack`, `defense`, `speed`, `vitality`. The output has no whitespace.
- Set-like arrays (`spells`, and later `completedTransitions`) are sorted ascending by id using code-unit comparison, not `localeCompare`. A duplicate id is an encode error.
- `equipment` (today `Record<string, unknown>`) is encoded as an array of `{ slot, itemId }` sorted by slot. A non-string `itemId` is an encode error.
- Version 1 stores no grids. If a later version stores one, it is written row-major (ADR-002 D7).
- Every number must pass `Number.isSafeInteger`. A fraction, `NaN` or `±Infinity` makes `encodeSave` return an error result. The encoder never rounds a value. Fixture: `encodeSave(parseSave(b))` equals `b` for the canonical v1 bytes.

**Timestamps:** The envelope has no `savedAt` field. No FR shows the save time, and the field would break byte equality. A later version can add it, supplied by the session controller and excluded from determinism comparisons.

**Version policy:** The error code names here are proposals, and D5 fixes the final list and spelling.

- (a) The stored version equals the current one: the parser reads it directly.
- (b) The stored version is older: the parser runs `n → n+1` migrations in order up to the current version, then parses the result. The migrated save is not written back at load time; the next D4 trigger writes the current version. Migrations live in `packages/kernel` under `save/migrations`, one pure sync function per step, each with a fixture. The kernel-contract delta specifies each migration, the capability whose data changed supplies the defaults, and kernel-developer implements it.
- (c) The stored version is newer: reject with `SAVE_VERSION_UNSUPPORTED`. The parser never downgrades a save. D5 decides whether a new game may overwrite that slot.
- (d) The version is missing, not a safe integer, or below 1: reject with `SAVE_VERSION_INVALID`.

**Load check order** (first failure wins). When `load()` returns `found: false`, the session controller starts a new game without calling the parser. When a save is found, the parser checks:

1. `data` is a string and `JSON.parse` succeeds, else `SAVE_CORRUPT`.
2. The top level is a non-array object with exactly the keys `saveVersion` and `payload`, else `SAVE_CORRUPT`.
3. The version passes check (d), then check (c).
4. Each migration step succeeds, else `SAVE_MIGRATION_FAILED`.
5. The payload has the current DTO's exact key set and types, with safe integers only, a non-empty string `id`, and unique non-empty string ids in `spells`, else `SAVE_PAYLOAD_INVALID`.
6. Level, XP, stats and stat points are within rule bounds, `maxHp ≥ 1`, `0 ≤ currentHp ≤ maxHp`, `maxMp ≥ 0` and `0 ≤ currentMp ≤ maxMp`, else `SAVE_PAYLOAD_OUT_OF_RANGE`.

Version 1 has no reference check, because no spell or item catalog exists yet. The change that introduces the spell and item catalogs (`progression`, world-progression-designer, which already owns spell ranks and item/drop tables) bumps `saveVersion` and adds check 7: every spell id and item id exists in its catalog and every item sits in a valid slot, else `SAVE_UNKNOWN_REFERENCE`. Its migration drops any spell id or equipment entry that the catalog doesn't contain. Catalogs are static modules, so the migration stays pure and sync. Any later change that removes or renames a catalog id also bumps `saveVersion`, with a migration that maps or drops that id.

### D4: Slot and triggers

**Slot:** The MVP has one slot, `slot-0`. Starting a new game overwrites it on the first trigger, which is character creation. The MVP has no manual save. FR-18 asks the game to "provide save and load", and autosave on the triggers below plus auto-load at boot covers that. A manual save would add no state that autosave misses, because every state change outside combat ends in a trigger.

**Triggers:**

- `CombatEndedEvent` (kernel-contract, simulation-architect) is included. It is the one atomic point where combat changes XP, level, HP and inventory.
- `MapTransitionedEvent` (world-and-encounters, world-progression-designer) is included. It records map position and completed transitions. It has no effect until that capability defines the event and save version 2.
- `CharacterCreatedEvent` (`character-creation`, built under SUF-3, owner to be assigned by spec-driven-dev) is included. Without it, a new character is lost if the tab closes before the first fight.
- `StatPointsAllocatedEvent` (`progression`, world-progression-designer) is included. Allocating stat points changes saved state outside combat, and nothing else would save it. Levelling up itself happens inside `CombatEndedEvent`, so it is already covered.
- `EquipmentChangedEvent` (`progression`, world-progression-designer) is included. FR-5 lets the player equip and unequip outside combat, and `equipment` is in the v1 payload. No other event would save that change. One event covers both equip and unequip.

**Ordering:** The session controller writes at most one save per command. It writes after the command's whole event batch has been applied, and only if the batch contains at least one trigger event. It encodes the state as it stands after the batch. Trigger events are never emitted in `CombatPrep` or `CombatActive`. The controller also skips the save unless the phase after the batch is `Overworld` or `CombatResolution`, and D5 defines how a skipped save is reported. As a result, closing the tab mid-combat reloads the last save from before that combat, and the combat is lost.

### D5: Failure cases and error codes

**Convention:** The kernel exports `Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E }`. In this type, `error` is the code itself, written as a string-literal union. This keeps the shape of `CharacterResult` (`error: string`), so `CharacterResult` can adopt `Result` later without any change in shape. Moving it now is out of scope. Error results carry no message field, and the view maps each code to its HUD text.

**Codes:**

- `SaveStoreErrorCode` (adapter): `STORE_QUOTA_EXCEEDED` covers `QuotaExceededError`. `STORE_UNAVAILABLE` covers a missing `indexedDB`, a blocked or failed open, and a `SecurityError` in private mode. `STORE_IO_FAILED` covers everything else, including transaction aborts.
- `SaveParseErrorCode` (kernel parser): `SAVE_CORRUPT`, `SAVE_VERSION_INVALID`, `SAVE_VERSION_UNSUPPORTED`, `SAVE_MIGRATION_FAILED`, `SAVE_PAYLOAD_INVALID` and `SAVE_PAYLOAD_OUT_OF_RANGE`. The catalog change adds `SAVE_UNKNOWN_REFERENCE`.
- `SaveEncodeErrorCode` (`encodeSave`): `SAVE_ENCODE_NON_INTEGER`, `SAVE_ENCODE_DUPLICATE_ID` and `SAVE_ENCODE_INVALID_ITEM`. Any of these means a kernel bug, because valid state always encodes.

**Load failure:** The session controller shows a boot screen and writes nothing until the player chooses an option.

- Adapter codes: the screen offers "Retry" and "Play without saving". In play-without-saving mode, every save is skipped, and a persistent HUD notice says that progress is not saved.
- Parser codes: the screen says the save can't be read, shows the code, and offers "Start new game". The player must confirm a dialog that warns the old save will be overwritten. For `SAVE_VERSION_UNSUPPORTED`, the warning also says a newer version of the game wrote the save. If the player cancels, the screen stays and nothing is written. Overwriting happens only at `CharacterCreatedEvent`. A backup copy of the unreadable save is not part of the MVP, because it would need a second key and a new port method. It is listed under Risks.

**Save failure (any adapter or encode code):** The game doesn't retry automatically. The next trigger writes a full snapshot, which repairs the gap. The HUD shows a non-blocking "Progress not saved" notice, and `STORE_QUOTA_EXCEEDED` gets storage-full text. The notice stays until a save succeeds. Play is never blocked. On an encode error, the session controller also logs the code with `console.error` in dev builds. The kernel only returns the code.

**Skipped saves:** A save skipped by the D4 phase rule means a kernel contract violation. The controller logs the string `SAVE_SKIPPED_PHASE` with `console.error` in dev builds and shows no HUD notice. That string is a dev log label, not a result code. It belongs to no code union, and no `Result` ever carries it. A contract test asserts that the skip never happens. Skips in play-without-saving mode are covered by that mode's persistent notice and are not reported one by one.

**`persist()` refusal:** This is a separate signal, not an error code. `packages/persistence` exports `requestPersistentStorage(): Promise<'granted' | 'refused' | 'unsupported'>` outside the `SaveStore` port, because the in-memory adapter has nothing equivalent. The two non-granted values show the one-line D1 notice.

### D6: Desktop wrapper (deferred) and ADR-001 R8

**Decision:** The MVP ships browser-only (user decision, 2026-12-05). Tauri v2 and Electron are both deferred, not rejected. The D2 port means a wrapper adds one adapter and changes nothing in the kernel, so waiting costs nothing now.

- **Tauri v2:** 3–10 MB installers and 20–80 MB idle RAM. It needs a thin Rust layer for disk saves. If the decision is reopened, Tauri is the default candidate on size and memory.
- **Electron:** 85–200 MB installers and 80–400 MB idle RAM. It stays an option only if a Tauri webview blocks the renderer.

**Reopen criteria:** Any one of these reopens the decision:

- the user asks for an installer or desktop distribution;
- players report saves lost to Safari's 7-day eviction or to storage pressure;
- a storage need appears that IndexedDB can't meet.

**What a later wrapper needs:**

- A second `SaveStore` adapter that writes the exact `encodeSave` string (D3) to one file. It writes a temp file and then renames it, so a failed write keeps the old save. It must pass the shared contract suite.
- A one-time copy of `slot-0` from IndexedDB at the first wrapper boot. The session controller runs it only if the save file is absent, and it leaves the IndexedDB copy in place so the copy can be undone.
- Least-privilege file access limited to the app data directory. For Tauri, that means a scoped fs capability. For Electron, it means no `nodeIntegration`, `contextIsolation` on, and a preload script that exposes only save read and write.
- Its own ADR, which replaces D1's mechanism for desktop builds only.

**ADR-001 R8:** R8 doesn't apply until a wrapper is chosen. That wrapper's ADR evaluates R8 against the chosen webview and records the result. ADR-001 needs no other change from D1–D6, because the save path lives in the session controller and `packages/persistence` and never touches the renderer.

## 3. Alternatives Considered

| Alternative                          | Rejected because                                                                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| localStorage                         | Synchronous API, no transactions, ~5 MB ceiling. The brief limits it to settings, and it doesn't fit the async port a future file adapter needs. |
| Wrapper file API (Tauri/Electron fs) | Ruled out by the 2026-12-05 browser-only MVP decision. Deferred, not rejected; returns as a second `SaveStore` adapter with its own ADR.         |

No other persistence mechanism was considered; D1 names IndexedDB as the single store. The wrapper question (Tauri v2 vs Electron vs none) is deferred under D6, not resolved here.

## 4. Consequences

**Positive**

- The kernel stays sync, pure and storage-free; ADR-000 §2.5 boundary rules are never violated by the save path.
- The save path is independent of the renderer; replacing the renderer (ADR-001) does not move save code.
- One full-snapshot transaction per write keeps every stored value a valid save; a failed write keeps the old save.
- Adapter tests run in Node with `fake-indexeddb`; one shared contract suite covers both the IndexedDB and in-memory adapters.
- Browser-only MVP ships now with zero wrapper cost; Tauri v2 and Electron remain viable deferred options with clear reopen criteria.

**Negative / known gaps**

- Writes from multiple tabs are not coordinated, so the last commit wins (accepted for a single-player MVP).
- Closing the tab mid-combat loses that combat; reload returns the last save from before the combat.
- An unreadable save has no backup and can only be overwritten after player confirmation (left to a later change).
- Safari can evict storage for sites not visited for 7 days, and `persist()` may not prevent it (accepted MVP risk; meets a D6 reopen criterion if players report it).
- Browser support for `durability: "strict"` varies; S5 passes the option only where supported and otherwise uses the default.
- `packages/persistence` adds a workspace package to the ADR-000 §2.8 gate; S3 adds it in the same PR.
- No agent file grants `packages/persistence/**` (S3–S5) or `character-creation` (S8); those grants land in their own slice's cards, never in SUF-22.

## 5. Follow-up Tasks

ADR-003 creates these implementation slices, in dependency order. Each slice is one PR, and its spec delta and fixtures come first in its own change.

| Slice | Title                                                                                                                                                                                                  | Depends on                                 | SUF key |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ | ------- |
| S1    | Save contract delta and fixtures (`Result`, code unions, `CharacterSaveV1`, canonical v1 bytes, version and check-order cases)                                                                         | ADR-003 accepted                           | SUF-36  |
| S2    | Kernel save codec (`Result`, `CURRENT_SAVE_VERSION`, `encodeSave`, `parseSave`, empty migration registry)                                                                                              | S1                                         | SUF-37  |
| S3    | Scaffold `packages/persistence`. simulation-architect edits the gate files (`pnpm-workspace.yaml`, root tsconfig references, ADR-000 §2.8 gate scripts), and spec-driven-dev adds the agent-file grant | S2                                         | SUF-38  |
| S4    | Shared `SaveStore` contract suite and in-memory adapter (never-reject and FIFO cases)                                                                                                                  | S3                                         | SUF-39  |
| S5    | IndexedDB adapter, `STORE_*` code mapping, `requestPersistentStorage`, `fake-indexeddb`                                                                                                                | S4                                         | SUF-40  |
| S6    | `StatPointsAllocatedEvent` and `EquipmentChangedEvent` delta and fixtures                                                                                                                              | S1                                         | SUF-41  |
| S7    | Kernel emits `StatPointsAllocatedEvent` and `EquipmentChangedEvent`                                                                                                                                    | S6                                         | SUF-42  |
| S8    | `CharacterCreatedEvent` delta and fixtures. spec-driven-dev first adds the `character-creation` grant to world-progression-designer's agent file                                                       | S1                                         | SUF-43  |
| S9    | Kernel emits `CharacterCreatedEvent`                                                                                                                                                                   | S8                                         | SUF-44  |
| S10   | Session save behavior delta (boot load, one save per command, phase rule, boot screen, HUD notices)                                                                                                    | S1, S6, S8                                 | SUF-45  |
| S11   | Session controller save wiring, boot screen and HUD notices. The `CombatEndedEvent` trigger is wired once the combat-resolution change defines that event                                              | S2, S5, S7, S9, S10, ADR-001 view scaffold | SUF-46  |

Later, not carded now: the desktop wrapper ADR (D6), the `world-and-encounters` v2 migration (D3), the catalog check 7 version bump (D3) and `CombatEndedEvent` itself (combat-resolution change).

## 6. Verification

- This change is docs-only. `pnpm format:check` must pass on this file. `pnpm spec:validate` must pass.
- `grep -rn "ADR-003" docs/adr` shows no "(open)", "ADR-003 is open" or "ADR-003 chooses" left in ADR-000 and ADR-001 (those string updates are spec-driven-dev's task 3.1).
- One SUF Tarea card exists for each follow-up slice S1–S11, named with its SUF key above.
- adversarial-reviewer reports no open blocking findings before the change is archived.
