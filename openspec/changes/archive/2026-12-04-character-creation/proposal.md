# Proposal

## Why

SUFOB needs a single playable character as the entry point for all simulation state. Until a character exists there is no unit of state for combat, progression, or overworld systems to act on. This change creates the character domain type and a deterministic creation function so every downstream system has a stable, testable character to operate on.

## What Changes

- New `packages/kernel/src/character/` package directory
- New types: `CharacterName` (branded string), `Character` (all-readonly interface), `CharacterResult` (ok/value or ok/error union, no exceptions)
- New function `createCharacter(name: string): CharacterResult` with name validation (trim → empty → length ≤ 50 → alphanumeric `[A-Za-z0-9]`)
- Base stats: level 1, experience 0, attack/defense/speed/vitality 10, maxHp 10, currentHp = maxHp, availableStatPoints 0, spells [], equipment {}
- Deterministic placeholder ID `"char-0001"` (no Math.random, no Date.now)
- Pure TypeScript kernel: zero DOM, renderer, React, or Node imports
- New fixture `fixtures/kernel/character-creation.json` citing the character spec
- New tests under `packages/kernel/test/` matching all acceptance criteria

## Capabilities

### New Capabilities

- `character-creation`: Creates a single validated playable character from a name string, returning a Result type. Defines the Character domain model (all-readonly), creation validation, base stats, and deterministic ID.

### Modified Capabilities

- None. This change introduces behavior in a new capability path; it does not alter any existing spec.

## Impact

- `packages/kernel/src/index.ts`: exports `Character`, `CharacterResult`, `createCharacter` (and `CharacterName`)
- `packages/kernel/src/character/character.ts`: new file — domain types
- `packages/kernel/src/character/creation.ts`: new file — `createCharacter` implementation
- `packages/kernel/test/character-creation.test.ts`: new file — TDD tests matching acceptance criteria
- `fixtures/kernel/character-creation.json`: new fixture citing `openspec/changes/character-creation/specs/kernel-contract/spec.md#character-creation`
- Out of scope: character slots/multi-character management, progression/XP beyond the placeholder `NextLevelXp = 100`, spell learning, equipment equipping, persistence/save, any view-layer UI
