# Spec reconciliation — 2026-12-16

## monster-templates delta vs. kernel `Character`

The `monster-templates` delta (§ "Create monster character from template with deterministic
instance id") described a `Character` with fields that do not exist on the kernel's established
`Character` interface:

- `baseStats copied from template.stats` — no such field; `Character` stores flat stat fields.
- `knownSpells` — the field is `spells`.
- `xp: 0` — the field is `experience`.

The delta was corrected to transcribe the actual `createMonsterCharacter` mapping
(`packages/kernel/src/monsters/templates.ts`): `experience = 0`, `attack = stats.strength`,
`defense = stats.agility`, `speed = stats.agility`, `vitality = stats.vitality`,
`maxHp = stats.hp`, `currentHp = stats.hp`, `maxMp = stats.mpMax`, `currentMp = stats.mp`,
`currentAp = stats.ap`, `currentWp = stats.wp`, `spells` from `template.spells`. The
`BaseStats` requirement (36 integer fields) already matches the `BaseStats` type and needed no
change.

Rationale: the `Character` interface predates this change and is consumed across the kernel;
renaming its fields to match an aspirational spec would be a breaking, out-of-scope refactor.
The spec is reconciled to the established contract.

## engage requirement applied

The `world-and-encounters` delta's "Engage mob group command - success and errors" requirement
and its `combat-map-not-found` scenario were updated to the first-`mapClass === 'combat'`
resolution rule (authored by `simulation-architect` in `design.md`, applied to the delta by the
orchestrator because the subagent lacked write access to `specs/**`).
