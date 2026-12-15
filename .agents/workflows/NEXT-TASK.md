# Select next task

1. Locate the plan and task specs. If absent, report that automatic selection is unavailable and ask for an explicit task. Do not generate a roadmap implicitly.
2. Inspect the authorized target branch and commit, registry and known assignments. Do not assume the current worktree is the integration baseline.
3. Validate unique IDs, existing dependency IDs and acyclic dependencies. Report malformed plans; do not repair them silently.
4. Filter to tasks with all dependencies COMPLETED and present in target code. Exclude blocked, assigned and already completed tasks. Respect explicit phase gates; otherwise phases are grouping, not implicit dependencies.
5. Check declared write scope, shared contracts, migrations and active worktrees. Select by plan priority, then stable task ID as tie-breaker unless the plan specifies another order.
6. Obtain exclusive assignment using the phase 6 mechanism when available; until then request explicit manual assignment confirmation. If reservation fails, re-read and select again; never race by editing a local checklist.
7. Load the selected mini-PRD and invoke IMPLEMENTATION. A request to continue authorizes the selected task only, not a chain of subsequent tasks.

If no task is eligible, report incomplete dependencies, active assignments and blockers. Do not implement a prerequisite or choose a blocked task. Return task ID, baseline, dependency evidence and assignment status.

## Active phase 6 protocol (supersedes provisional reservation instructions)
Read `docs/implementation/COORDINATION.md`. Use the task CLI for selection, reservation and transitions. No manual checklist state. Unrefined tasks are ineligible. Git mutations still require explicit authorization.
