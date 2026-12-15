# Parallel work with Git worktrees

Read lifecycle and plan. Use `git worktree list --porcelain`, `git status --short`, and read-only branch/commit inspection to identify existing work. Worktree listings cannot prove task ownership. Verify assignments via the shared phase 6 mechanism or explicit user coordination. No automatic worktree creation or branch changes without permission.

Choose tasks whose dependencies are completed on the same authorized target baseline. Reject tasks with overlapping write scopes or semantic conflicts, even if the DAG says independent. Treat root package/lockfile, Nx/TS config, shared primitives, public contracts, composition roots, migrations and shared registry as conflict-sensitive. Coordinate an exclusive owner or sequence changes. Unknown scope is not proof of independence.

Each agent works only in its assigned worktree and task. Never edit another worktree, reuse its uncommitted code or treat its branch as integrated. Keep local environment files and test databases/Redis namespaces isolated; never run destructive tests against shared or production services. If isolation is unavailable, coordinate serial execution.

Before handoff record task, baseline, branch/worktree, changed paths, candidate commit if authorized, validation evidence and conflicts. Do not update shared completion from a feature worktree. Integration owner serializes integration, rechecks current target, resolves conflicts with authorization, reruns checks and releases assignment. Stale assignments require explicit recovery; no automatic takeover based on age.

Phase 6 will provide atomic reservation. Until then the user assigns tasks explicitly; two independent Markdown copies are not a lock.

## Active phase 6 protocol (supersedes provisional reservation instructions)
Read `docs/implementation/COORDINATION.md`. Use the task CLI for selection, reservation and transitions. No manual checklist state. Unrefined tasks are ineligible. Git mutations still require explicit authorization.
