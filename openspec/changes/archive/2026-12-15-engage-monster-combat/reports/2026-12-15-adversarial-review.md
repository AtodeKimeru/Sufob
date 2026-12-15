# Adversarial Review Report: `engage-monster-combat` (feature/SUF-14-engage-monster-combat)

## Status: REVIEW COMPLETE — BLOCKING FINDINGS PRESENT

Reviewed all source files, OpenSpec artifacts, tests, fixtures, and gate config in the worktree.

---

## BLOCKING Findings

### 1. Determinism violation: `localeCompare` instead of UTF-16 code unit ordering

**File:** `packages/kernel/src/overworld-phase/engage-monster.ts`, lines 82–84

```typescript
const sortedEnemies = [...enemiesForCombat].sort((a, b) =>
  a.character.id.localeCompare(b.character.id)
);
```

**Failure scenario:** The spec (design.md §4/§5; overworld-phase/spec.md "Combat map selection is deterministic") requires **UTF-16 code unit ordering** (`<`/`>`) for all string comparisons. `String.prototype.localeCompare` is locale-sensitive and applies ICU collation rules (accented characters, case, punctuation reordering), making enemy spawn assignment **non-deterministic across runtimes/locales**. This directly violates the "Pure TypeScript, deterministic, integer-only math" invariant.

**Contrast:** `map-selection.ts` line 37 correctly uses `<`. `engage-monster.ts` contradicts it.

**Required fix:** Replace with code-unit comparison:
```typescript
a.character.id < b.character.id ? -1 : a.character.id > b.character.id ? 1 : 0
```

---

### 2. Spawn selection ignores collision blocking — contradicts spec scenario

**File:** `packages/kernel/src/overworld-phase/spawn-selection.ts`, lines 26–38 (`selectPlayerSpawn`); `engage-monster.ts`, line 73

**Failure scenario:** The spec scenario "Player placed on first free team A spawn" states:

> GIVEN a combat map with `teamASpawns = [{0,1}, {0,2}]` and collision blocks {0,1}
> THEN player is placed at {0,2}

But `selectPlayerSpawn` only checks `occupied.has(index)` — it **never inspects `collision`**. `engageMonster` calls `selectPlayerSpawn(combatMap.teamASpawns, occupied, width)` and never forwards collision data. So if `{0,1}` is collision-blocked, `selectPlayerSpawn` returns `{0,1}`, `engageMonster` adds it to `occupied`, then `startCombat`'s `placeCombatant` rejects it as `blocked-cell`, mapped to `invalid-combat-map`. The transition **fails when the spec requires it to succeed at `{0,2}`**.

**Proof:** `spawn-selection.ts` line 33: `if (!occupied.has(index))` — no collision check anywhere. `engage-monster.ts` line 73 passes only `(combatMap.teamASpawns, occupied, width)`.

**Required fix:** `selectPlayerSpawn` must skip cells where `collision[index] === 1`, and the caller must forward the collision array.

---

### 3. `engageMonster` throws an Error — violates "never throws" contract

**File:** `packages/kernel/src/overworld-phase/engage-monster.ts`, lines 108–112

```typescript
const enemyData = sortedEnemies.find((e) => e.character.id === es.enemyId);
if (!enemyData) {
  throw new Error(`Enemy not found: ${es.enemyId}`);
}
```

**Failure scenario:** The spec (overworld-phase/spec.md, "Engage monster produces CombatState") states the function is **pure, integer-only, never throws**. This `throw` is an unhandled escape from the tagged-union error envelope. Even if claimed unreachable, defensive throwing violates the published contract and can crash the caller instead of returning `{ ok: false, error: ... }`.

**Required fix:** Return an error envelope (e.g., `{ ok: false, error: 'invalid-combat-map' }`) instead of throwing.

---

### 4. Fixture spec reference uses wrong heading slug — breaks `check:boundaries` gate

**File:** `packages/kernel/test/fixtures/overworld-phase/engage-monster-command.json`, line 4

```json
"spec": "openspec/specs/overworld-phase/spec.md#engage-monster-command-type"
```

**Failure scenario:** `scripts/check-boundaries.mjs` (the fixture probe, part of `pnpm verify`) resolves every fixture's `spec` reference. It matches `openspec/specs/<capability>/spec.md#<headingSlug>`, then searches for a `### Requirement: <name>` heading whose slug matches `headingSlug`. Slugify lowercases, replaces spaces with dashes, strips non-alphanumerics.

- Fixture headingSlug: `engage-monster-command-type`
- Spec.md actual heading (line 16): `### Requirement: EngageMonster command type` → slugifies to `engagemonster-command-type` (no hyphen between "Engage" and "Monster").

**Result:** The fixture's `spec` reference does **not** resolve → `check:boundaries` fixture probe fails → `pnpm verify` fails → **the gate is broken**. Additionally, `openspec/specs/overworld-phase/` does not exist anywhere in the worktree (the change's specs live only under `openspec/changes/engage-monster-combat/specs/overworld-phase/spec.md`), so the reference cannot be satisfied by the canonical path either.

**Required fix:** Change the fixture's `spec` to either `#engagemonster-command-type` (matching the actual heading slug) or point to the change-local delta spec path that the probe's resolution order checks first.

---

### 5. Mandatory OpenSpec tasks unchecked; no report files exist

**File:** `openspec/changes/engage-monster-combat/tasks.md`, lines 23, 27, 32, 36, 40, 45

Unchecked tasks:
- 4.1 Review and update existing tests (report: `reports/2026-12-15-test-review.md`)
- 5.1/5.2 Two consecutive `pnpm verify` runs + `pnpm spec:validate` (report: `reports/2026-12-15-verify.md`)
- 6.1 Boundary probes N/A (report: `reports/2026-12-15-boundary-probes.md`)
- 7.1 Adversarial review (report: `reports/2026-12-15-adversarial-review.md`)
- 8.1 Manual playtest (report: `reports/2026-12-15-manual-playtest.md`)
- 9.1 Update technical documentation

Per `docs/openspec-tasks-mandatory-steps.md` §4, a task may be marked `[x]` only when code/spec/fixtures exist, the gate passed with a report present, review findings fixed or accepted, and documentation done. **No report files exist** under `openspec/changes/engage-monster-combat/reports/` (directory is empty/absent). Presenting the change as complete while these mandatory steps are unexecuted violates the OpenSpec mandatory steps.

**Required fix:** Execute the gate twice, run `pnpm spec:validate`, write all report files, and only then mark tasks complete.

---

## NON-BLOCKING Concerns

| # | File:Lines | Issue |
|---|-----------|-------|
| 6 | `engage-monster.ts:122-126` | All `startCombat` failures (`no-enemies`, `duplicate-combatant-id`, `player-defeated`, `invalid-map-class`, `blocked-cell`, etc.) are collapsed into a single `invalid-combat-map`, losing error specificity and observability. |
| 7 | `engage-monster.test.ts:219-247` | The "places enemies on teamBSpawns in id order" test only checks goblin IDs appear sorted, not which cell each enemy occupies. The spec requires "goblin-1 at {5,5}, goblin-2 at {5,6}" — not asserted. |
| 8 | `engage-monster.ts:32-35` | `monsterGroupToCombatants` assigns all enemies `group.cell` as a placeholder; this is overwritten by spawn selection, so it's harmless but misleading. |
| 9 | `proposal.md:24` | Promises "New main spec under `openspec/specs/overworld-phase/`" but that directory does not exist in the worktree. Archive-time sync concern only. |
| 10 | Commit provenance | Could not verify commit messages carry a `SUF-XXX` key (shell denied). Branch name `feature/SUF-14-engage-monster-combat` follows convention. |

---

## What I Could Not Check

- **Runtime execution:** `pnpm verify`, `pnpm test`, `pnpm typecheck`, `pnpm spec:validate`, `pnpm check:boundaries` — shell permission denied.
- **Commit history:** `git log`/`git show` for SUF-XXX commit keys — shell permission denied.
- **TypeScript compilation:** Whether `engageMonster`'s `throw` or `localeCompare` produce type errors — cannot run `tsc`.
- **Fixture probe actual output:** Whether `check:boundaries` fails on the slug mismatch — cannot run the script.

---

## Refutation Summary

The change **cannot be merged as-is**. Four blocking findings must be fixed:

1. **`localeCompare`** breaks the UTF-16 code-unit determinism guarantee (engage-monster.ts:83).
2. **Spawn selection ignores collision**, causing valid spec scenarios to fail with `invalid-combat-map` (spawn-selection.ts:33; engage-monster.ts:73).
3. **`throw new Error`** violates the "never throws" tagged-union contract (engage-monster.ts:108-112).
4. **Fixture spec slug mismatch** breaks the `check:boundaries` gate, failing `pnpm verify` (fixture line 4 vs spec.md line 16 heading).

Additionally, the mandatory OpenSpec task reports are missing and tasks are prematurely checked (tasks.md), which is a process-level blocker per `docs/openspec-tasks-mandatory-steps.md`.

Until these are resolved and the gate passes twice consecutively with reports present, this change violates AGENTS.md and the OpenSpec mandatory steps and must be rejected.
