# Select one task · Harness v1.1

1. Read AGENTS.md, execution protocol and `docs/implementation/COORDINATION.md`.
2. Run `info`, `status`, `validate`, `ready` and `next` through API 1.1. Stop for uninitialized/migration-required state, incompatible history or unresolved legacy prerequisites. A global ready list is not local worktree availability.
3. Inspect exact target/observation refs, refined specification, frozen approved policy, dependencies, effective scope and existing linked worktrees. Unrefined/unmapped tasks are ineligible.
4. With explicit assignment and Git authority, reserve an explicit ID using current `targetCommit`, new requestId, owner and MANUAL/ORCHESTRATED mode. Reservation is atomic; a preview is not ownership. On conflict reread, never edit coordination JSON/SQLite.
5. Read the returned assignment and revision, then invoke IMPLEMENTATION and matching skills. Do not implement prerequisites or automatically select another task. No branch/worktree/commit/push/merge authority is implied by task selection.

Executable queries/reservation: `docs/implementation/harness-v1.1/MANUAL.md`.
