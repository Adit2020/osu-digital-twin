# Codex + Obsidian workflow

## Deliver in bounded milestones

1. Identify the demonstrable outcome, scope, key invariants and checks. For routine work, use a brief plan and proceed in the same session. An approved milestone covers ordinary implementation decisions and fix-and-verify iterations within its scope.
2. Implement on a scoped Git branch. Reuse the existing product where practical, keep changes focused, and preserve working-tree edits and baseline evidence.
3. Run focused automated checks and exercise the actual user flow for UI changes. Diagnose and fix in-scope failures. Capture reproducible commands, observed results and remaining defects. Keep commits small and purposeful. Push, merge, deployment and production changes still require explicit authorization.
4. Demonstrate the outcome and leave a concise handoff. A separate implementation or review conversation is optional when it improves focus or provides useful independent scrutiny.

Reserve substantial architectural review for decisions with significant complexity, risk or lasting consequences, such as changing durable identity contracts, crossing production boundaries or making hard-to-reverse changes. Escalate material changes to cost or agreed scope, missing evidence that blocks a correctness requirement, and access, rights or production decisions. Continue independent in-scope work when blocked on one part.

For OSU Club Events, ask the owner to identify the exact source and authorize read-only inspection before looking for it or treating any checkout as authoritative. Use provisional fixtures for independent resolver work until then.

## Keep one concise project record

Obsidian opens `docs/` as the persistent knowledge base. Git is the source of truth for the same files. Keep the outcome and acceptance checks in the task, durable decisions in the applicable ADR, sources and licensing in the closest existing note, and actual implementation evidence with the task. Update `Status.md` with a short summary and the next useful action. Link to evidence and decisions where they already live.

To resume, read AGENTS.md, Home, Status and the active task and ADR. Inspect the branch, working tree and current evidence, then continue the authorized milestone. Keep vault UI state and secrets out of Git.

The primary architecture conversation reviews both local checkouts for work that crosses the project boundary. In this workspace, `/Users/adityabhosale/Desktop/osu_event` is the authorized read-only source for the integrated app, and the Digital Twin checkout holds the registry pipeline and Obsidian notes. Check the relevant branch, revision and working tree before making cross-project recommendations. Separate conversations can share files on disk, but their private chat progress and any inaccessible worktrees or services need an explicit handoff. State any visibility gap as soon as it affects a status claim or decision. Use the branch or worktree path, revision and test evidence to verify the handoff directly where possible.

Every Club Events implementation prompt names the existing app docs to update. For campus map work, use the relevant section of `web/README.md` for behavior, run and replay instructions, and data provenance. Use `WEEKLY_REFRESH.md` when the refresh procedure changes. Bring back the repo or worktree path, branch and commit, summary of changes and doc links, actual verification results with evidence paths, and remaining issues or decisions. The primary architecture conversation uses that handoff to review the work and update the relevant Obsidian notes. Link to app procedures in place.

## Develop engineering judgment

Discuss consequential trade-offs, challenge assumptions with repository or data evidence, and review a meaningful failure case alongside the happy path. In a review, distinguish independently verified results, reported results and pending checks.

When the primary architecture conversation reviews a plan or report, conclude with the verdict and required changes, the next engineering task, an appropriate Codex model and reasoning effort, where to run the prompt, and a ready-to-paste prompt for the next task. Give an explicit conversation recommendation with every handoff prompt. Continue in the existing implementation conversation for follow-through on the same milestone. Recommend a new conversation when starting a distinct milestone from an architecture handoff or when an independent review would help. For local work, open the new conversation in the same repository so it can find the current files and data.

A prompt should state the outcome, boundaries, observable checks, and the expected concise handoff. Reports should include branch or revision, changed files, actual results and remaining issues.

## Model and reasoning budget

Default to GPT-6.2 Sol with Medium reasoning for bounded implementation and review. Use a fast model with Low reasoning for straightforward documentation and mechanical edits. Move to Sol High when the evidence calls for deeper diagnosis. Reserve GPT-6.3 Astra with High reasoning for consequential architectural decisions or difficult blockers that warrant the extra usage. Give a specific reason when recommending it. Work within ChatGPT Plus and $0 additional spending.
