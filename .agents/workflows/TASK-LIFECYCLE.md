# Task lifecycle (phase 6 contract proposal)

The planned registry is `docs/implementation/IMPLEMENTATION-PLAN.md`; task specs live under `docs/implementation/tasks/`. These paths and states are a proposed interface, not an existing registry. Do not create a competing plan now.

| State | Meaning |
| --- | --- |
| PENDING | Not yet eligible or not evaluated |
| READY | All dependencies completed on target, no known blockers |
| IN_PROGRESS | Exclusively assigned, implementation underway |
| IMPLEMENTED | Local acceptance checks passed; not integrated |
| IN_REVIEW | Candidate under review |
| COMPLETED | Integrated into target and required checks passed there |
| BLOCKED | Explicit impediment, with reason and resume condition |

READY is derived from dependencies and availability, not a promise of reservation. A task is eligible only if every dependency is COMPLETED and its required code is present in the target baseline. A branch or worktree alone is not evidence. Record target branch and commit, task ID, owner, worktree, candidate commit if authorized, blockers and evidence. Never store secrets.

Allowed normal transitions: PENDING → READY → IN_PROGRESS → IMPLEMENTED → IN_REVIEW → COMPLETED. Review failure returns to IN_PROGRESS. An impediment can move noncompleted work to BLOCKED; resume only after rechecking dependencies and assignment. Release an abandoned assignment explicitly, preserving evidence; reevaluate eligibility. Completed work is not silently reopened: report regression and request a corrective task or explicit reopening, reevaluating dependents.

A local implementation with missing mandatory checks remains IN_PROGRESS or BLOCKED, not IMPLEMENTED. Optional checks may be skipped only with documented justification consistent with the task. Integration failure must not unlock dependents. Only an authorized integration owner updates shared completion state after target validation.

Phase 6 will define registry syntax, atomic reservation, state update commands and conflict handling. Until then, coordinate assignment manually with the user; do not simulate locking with a local Markdown edit. If no plan exists, explicit implementation requests can proceed after inspecting prerequisites, but 'next task' cannot be resolved reliably.

## Active phase 6 protocol (supersedes provisional reservation instructions)
Read `docs/implementation/COORDINATION.md`. Use the task CLI for selection, reservation and transitions. No manual checklist state. Unrefined tasks are ineligible. Git mutations still require explicit authorization.



## Authorized Scope Extensions

The effective task scope consists of its declared scope and explicitly authorized scope extensions.

When additional changes are necessary:

1. Identify the exact paths outside the effective scope.
2. Explain why the additional changes are required.
3. Obtain explicit user approval.
4. Request the integration coordinator to execute `task extend-scope` from the clean target worktree.
5. Resume the task if it is blocked.
6. Execute the required validations before registering the candidate.

Scope extensions must be as narrow as possible.

Never modify the task registry to bypass scope validation, directly edit coordination state, or extend scope without explicit user approval.

Scope extensions participate in conflict detection and remain associated with the current assignment.


