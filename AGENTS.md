---
description: This document contains all development rules and guidelines for this project, applicable to all AI agents (Claude, Cursor, Codex, Gemini, opencode, etc.).
alwaysApply: true
---

## 1. Core Principles

- **Small tasks, one at a time**: Always work in baby steps, one at a time. Never go forward more than one step.
- **Test-Driven Development**: Start with failing tests for any new functionality (TDD), according to the task details.
- **Type Safety**: All code must be fully typed.
- **Clear Naming**: Use clear, descriptive names for all variables and functions.
- **Incremental Changes**: Prefer incremental, focused changes over large, complex modifications.
- **Question Assumptions**: Always question assumptions and inferences.
- **Pattern Detection**: Detect and highlight repeated code patterns.

## 2. Language Standards

- **English Only**: All technical artifacts must always use English, including:
  - Code (variables, functions, classes, comments, error messages, log messages)
  - Documentation (README, guides, API docs)
  - Jira tickets (titles, descriptions, comments)
  - Data schemas and database names
  - Configuration files and scripts
  - Git commit messages
  - Test names and descriptions

## 3. Specific standards

For detailed standards and guidelines specific to different areas of the project, refer to:

- [Backend Standards](./docs/backend-standards.md) - API development, database patterns, testing, security and backend best practices
- [Frontend Standards](./docs/frontend-standards.md) - View layer standards from ADR-001 (renderer, PixiJS v8 + React HUD) and ADR-002 (grid projection, orthogonal square grid).
- [Documentation Standards](./docs/documentation-standards.md) - Technical documentation structure, formatting, and maintenance guidelines, including AI standards like this document
- [OpenSpec Tasks Mandatory Steps](./docs/openspec-tasks-mandatory-steps.md) - Required checklist and execution rules when creating or updating OpenSpec `tasks.md` files

## 4. Project Skills

- Skills live in `.opencode/skills`.
- When a request matches a skill, load and follow the corresponding `SKILL.md` automatically before continuing.
- Also load any referenced files in the skill folder (for example, `references/*.md`) when the skill requires them.
- Feature work starts in the `spec-driven-dev` agent, which owns the OpenSpec lifecycle and is the only agent that launches subagents during feature work. Agents are defined in `.opencode/agents`. `build` remains the default agent for ad-hoc work.

## 5. Planning Model Requirement

Planning workflows must run on the high-reasoning tier of whichever provider the session uses. Model ids are never hardcoded in instructions or agent files.

This requirement applies to:

- `enrich-us`
- `openspec-propose`
- `openspec-update-change`

Before starting one of these workflows, verify the session is on a model configured as high-reasoning for the active provider. If it is not, switch the session model and continue. An agent whose toolset cannot select a model (for example `spec-driven-dev`) must stop and ask the user to switch before starting. Never hardcode a model id in an artifact or an instruction. Use the provider's standard tier for non-planning work.

## 6. Symlink Integrity and Multi-Agent Portability

- **Canonical Source**: Keep reusable artifacts in `ai-specs` as the canonical source. Agent-specific paths (such as `.claude` and `.cursor`) should reference them through symlinks when possible.
- **Update Safety**: Whenever a file is renamed, moved, or its suffix changes, verify and update all symlinks that target it before considering the change complete.
- **New Artifact Linking**: Whenever creating a new artifact that requires multi-agent exposure (for example new agents or skills in `ai-specs`), create the corresponding symlinks from the expected agent-specific reference paths.
- **External Customization Review**: Whenever customization is introduced outside `ai-specs`, evaluate whether it should be moved into `ai-specs` and replaced with symlinks from the original locations.
- **Completion Gate**: A change is incomplete if it leaves broken symlinks, stale targets, or duplicated canonical artifacts across agent-specific folders.

## 7. Mandatory OpenSpec Artifact Updates for Post-Apply Changes

When a new fix/change request appears after `openspec-apply-change` (or `/apply`) and before `openspec-archive-change` (or `/archive`), agents must treat it as a spec update first, not as an informal "fix this quickly". It's the core principle of openspec, documentation is the source of truth.

Required order:

1. Update the current OpenSpec change artifacts that are affected (for example: scenarios, requirements/specs, and `tasks.md`). Don't add tasks as "bugfixes" but as part of the initial design, thus in the proper section
2. If artifact regeneration is needed, run the corresponding OpenSpec skill (`openspec-update-change`, or `openspec-propose` to rebuild the artifact set) before coding.
3. Implement code only after artifacts reflect the new request.
4. Re-run verification against the updated artifacts before archiving.

Do not apply direct code-only fixes in this window without updating OpenSpec artifacts.

## 8. Jira Space Convention (SUF)

- **Project**: SUF — sufob
- **Site**: https://atodekimeru.atlassian.net
- **Cloud ID**: 83c9d4d3-62eb-4877-a0e3-58ef16a25e7f
- **Project board**: https://atodekimeru.atlassian.net/projects/SUF
- **Default issue type**: Tarea (Task)

Agents must use SUF as the Jira space for tracking work in this repo:

1. Create one task card (issue type "Tarea") per unit of work (feature / fix / chore).
2. Move cards through board statuses (To Do / In Progress / Done) as work progresses.
3. Link commits and branches from the sufob repo to SUF card keys (e.g., SUF-123) so Jira surfaces development info on the card.
4. Reference SUF card keys in pull requests and commit messages to trace repo changes back to Jira work.
5. Close/resolve the card in Jira when the repo change is merged and verified.

### SUF Issue Types

| Name (Use in Tool) | Jira ID | Description                                   |
| ------------------ | ------- | --------------------------------------------- |
| Epic               | 10017   | Large feature groupings                       |
| Historia           | 10018   | User stories (Story) with acceptance criteria |
| Error              | 10019   | Bugs and defects (Bug)                        |
| Tarea              | 10020   | Tasks (Task)                                  |
| Subtask            | 10016   | Sub-tasks                                     |

### SUF Project Status

- Project SUF (sufob) is a team-managed software project (ID: 10003)
- Current backlog contains 14 Historias (core MVP loop) and 1 Scope Guard Tarea.
- All issue keys follow pattern: SUF-XXX
