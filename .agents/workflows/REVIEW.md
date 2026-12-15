# Review a candidate

Read task spec, acceptance criteria, relevant approved docs and candidate diff against the stated baseline. Review only the requested scope, but flag material adjacent risks. Load review-implementation, review-architecture and relevant specialist skills. Review is read-only unless fixes are explicitly requested.

Check behavior and invariants, public contracts, module boundaries, tenant authorization/RLS, transaction atomicity, concurrency, event idempotency, migration compatibility, error handling, secrets/PII and test adequacy as applicable. Verify tests actually exercise claimed cases. Run permitted relevant checks and distinguish observed failures from inferred risks.

Use REVIEW-REPORT. Findings first, with severity, file/line, evidence, impact and actionable correction. BLOCKER: security/data integrity or acceptance failure; HIGH: material regression or architecture violation; MEDIUM: meaningful risk; LOW: minor issue. Do not invent findings. If no findings, state scope and residual untested areas. Approval is not integration or completion. Return changes to implementer when blocking findings remain.

## Task Lifecycle Integration

When reviewing a registered implementation task:

1. Verify the task state and registered candidate using the task CLI.
2. Perform the review from the authorized target worktree.
3. Register the review outcome using `task review`, including the candidate reviewed and the relevant findings.
4. If blocking findings exist, leave the task in IN_REVIEW and return the review report to the original implementer.
5. The implementer must execute `task resume` from the assigned worktree before applying corrections.
6. Require a new candidate registration and an independent review after corrections.
7. Never integrate a candidate with unresolved blocking findings.

The reviewer is responsible for registering the review outcome. Do not delegate routine task lifecycle transitions to the user.

Review authorization includes the corresponding task CLI transition, but does not authorize Git commits, merges or pushes.
