# Development workflow routing

Root AGENTS.md is authoritative. Read only the selected workflow, relevant task specification and matching skills from [SKILLS.md](SKILLS.md). Existing code and approved documentation determine implementation; report material conflicts instead of inventing decisions.

| Request | Workflow |
| --- | --- |
| Continue / next task | [NEXT-TASK](workflows/NEXT-TASK.md) |
| Implement feature or assigned task | [IMPLEMENTATION](workflows/IMPLEMENTATION.md) |
| Fix defect | [BUGFIX](workflows/BUGFIX.md) |
| Refactor | [REFACTORING](workflows/REFACTORING.md) |
| UI design / wireframe | [UI-DESIGN](workflows/UI-DESIGN.md) |
| Review | [REVIEW](workflows/REVIEW.md) |
| Parallel work | [PARALLEL-WORK](workflows/PARALLEL-WORK.md) |
| Integrate / complete | [INTEGRATION](workflows/INTEGRATION.md) |

Read [TASK-LIFECYCLE](workflows/TASK-LIFECYCLE.md) for task-driven work. Use templates only when needed; do not create a report file for every task unless requested. Plans and reports may be returned in chat.

## Decision authority
- Autonomous: local implementation details, focused tests and compatible private refactoring.
- Record: minor unspecified choices with rationale and consequences.
- Ask: stack/dependencies, public contracts, security, business invariants, architectural changes, scope expansion or destructive operations.
- A request to implement does not authorize commits, branches, pushes, merges or worktree creation. Respect root Git rules.
- Missing prerequisites are blockers, not implicit permission to implement them.
- Do not modify acceptance criteria or weaken checks to declare success.

## Validation
Inspect configured Nx targets and actual package scripts. Run relevant focused checks and affected lint/typecheck/test/build where configured. Use Vitest, not bun test. Record exact commands, exit status, skipped checks and reasons; use uncached checks when proving new guardrails or investigating cache-sensitive failures. Never claim a missing target passed. No external service provisioning; missing services may block required acceptance checks.

## Harness v1.1 execution routing

All task-driven roles first read `workflows/EXECUTION-PROTOCOL.md`. Implementation → independent REVIEW → optional CORRECTION → human INTEGRATION → independent INTEGRATION-VALIDATION. TASK-LIFECYCLE defines functional state; manual/orchestrated differ in who registers evidence, not in gates. Actual transports and executable examples: `docs/implementation/harness-v1.1/MANUAL.md`. Do not use superseded prose-only coordination commands.
