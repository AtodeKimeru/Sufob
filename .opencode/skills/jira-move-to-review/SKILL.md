---
name: jira-move-to-review
description: Use when a PR is open and ready for review and its Jira card needs to move to review status with a comment linking the PR. Triggers on phrases like "move the ticket to review", "PR is open, update Jira".
---

# Jira: move ticket to review

Moves a Jira card to its review status and records the PR link on it, via the Atlassian MCP tools (`tools.atlassian.*` in Code Mode).

The exact tool names and argument shapes below (`transitionJiraIssue({ cloudId, issueIdOrKey, transitionId })`, `addOrEditJiraIssueComment({ cloudId, issueIdOrKey, commentBody })`) were called and succeeded against this project's live Atlassian MCP server on 2026-12-04, moving SUF-16 and SUF-19 through transitions and posting comments (commentId 10011, 10013). If a future MCP server version renames these, this skill needs updating — re-verify with `discover` before trusting it blindly on a different site or server version.

## Steps

1. **Resolve the cloudId** once per session (reuse it if already known from context or AGENTS.md's Jira Space Convention section).
2. **List transitions** for the issue with `searchJiraIssuesUsingJql` (to confirm status) or attempt `transitionJiraIssue` with a guessed name first — on a "not found" error it returns the available transitions and their IDs. Use that list; do not assume a transition name matches the target status name (e.g. the transition may be named "Review" while the resulting status is "Revisar"/"En revisión").
3. **Transition** with `transitionJiraIssue({ cloudId, issueIdOrKey, transitionId })`.
4. **Comment** with `addOrEditJiraIssueComment({ cloudId, issueIdOrKey, commentBody })` (the input is `commentBody`, not `body`). Include: the PR URL, the branch name, the commit list with their task/slice labels, a short summary of what shipped, and the verification results (e.g. gate commands that passed). Reference the Jira key per AGENTS.md §8.
5. Report the new status name and the comment ID back to the user.

## Common mistakes

- Using `transitionName` with the target status name instead of the actual transition name — they can differ (status "Revisar" via transition "Review" id 2 is one observed case).
- Calling `addJiraIssueComment` (does not exist) instead of `addOrEditJiraIssueComment`, or using `body` instead of `commentBody`.
- Moving the card without a comment, leaving the PR link only in Jira's dev-info panel (which may not auto-populate without a connected GitHub integration).
