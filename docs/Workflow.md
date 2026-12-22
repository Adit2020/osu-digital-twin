# Codex + Obsidian workflow
## One source of truth
Obsidian opens docs/; Codex opens the repository root. Both edit the same Markdown files. Git preserves history. Keep the vault local and exclude its UI state. Never put secrets or personal notes in the repo.

## Session loop
1. Define: product goal, bounded task, explicit non-goals and acceptance criteria.
2. Plan: ask Codex to inspect relevant files and propose work + tests. Review assumptions and dependencies before implementation.
3. Implement: approve only the scoped plan, use a branch, keep the diff small.
4. Verify: run automated checks, inspect actual browser behavior, check data/provenance and error cases.
5. Review: start a fresh Codex review session when useful; give the branch/diff and task, request prioritized defects (not stylistic noise), then verify fixes.
6. Record: revise docs Status, task and ADR when needed; review diff, commit locally, merge/deploy only when approved.

## Start a new chat without a recap wall
Read AGENTS.md, docs/Home.md and docs/Status.md. Inspect current branch and git status. Read the linked active task and applicable ADRs. Report what is verified, unverified, and the next smallest task. Do not change anything until the plan is approved.

## Model-budget strategy
Use higher reasoning for high-risk choices, data contracts, diagnosis and review. Use lower-cost models for routine setup, test additions, formatting and straightforward tasks. Do not run agents endlessly; stop on a failing acceptance criterion, external blocker or scope change. Sign in using ChatGPT Plus; no separate paid API key or usage credits.

## New task template
- ID and title:
- Status:
- User outcome:
- Scope / non-goals:
- Relevant files and decisions:
- Acceptance criteria (observable):
- Tests and commands:
- Risks/rollback:
- Evidence and next action:
