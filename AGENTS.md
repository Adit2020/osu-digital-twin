# OSU Digital Twin: agent instructions
## Start here
- Read docs/Home.md, docs/Architecture.md, and the requested task file before changes.
- Read linked decisions/research only as relevant. Treat proposed ADRs as proposals, not accepted decisions.
- Do not assume the existing events site's schema, endpoints, deployment or credentials. Inspect its code read-only or ask the owner.
- Work one bounded milestone at a time. Identify the outcome, scope and checks, then proceed within the user's authorization. Use a separate review for consequential decisions. Escalate material scope, cost, rights or production changes and blockers to correctness. See [Workflow](docs/Workflow.md).

## Constraints
- Additional budget: $0. Do not purchase credits, enable billed APIs, add paid services, or create required API-key dependencies.
- Use public, appropriately licensed exterior geodata. No restricted OSU GIS layers, private floorplans, or unofficial access workarounds. Record source, license, release/date, transformations and attribution.
- Existing production events website and database are read-only unless the owner approves a specific migration or deploy.
- Never commit secrets, real service-role keys, or raw private data. Use local fixtures for tests.
- Do not fabricate event locations, height measurements, freshness, coverage or passing tests; represent unknowns explicitly.
- Prefer TypeScript strict types, small pure functions for matching, deterministic imports, and accessible fallback HTML.
- Keep renderer, normalized building data, and event adapters separate.

## Verification and handoff
- After scripts are defined, run the repository's actual lint, typecheck, unit tests and production build; for UI changes run a browser smoke test and capture the actual result.
- Fix regressions; if a check cannot run, report why. Do not claim tests passed without evidence.
- Review diffs and avoid unrelated changes. Do not delete or overwrite unrelated files.
- Keep task evidence and docs/Status.md concise. Record changed files, actual checks, outstanding defects and the next useful action. Link to evidence and decisions where they already live.
- Keep commits small. Do not push, merge, deploy, or modify production without explicit approval.
