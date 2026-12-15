# Integrate and complete a task

Integration is separate from implementation. Confirm user authorization for Git mutations and identify target branch, integration owner, task and candidate. Read handoff, review report and acceptance criteria. Verify dependencies are still completed and present in current target, candidate scope and mandatory local checks. Check working tree and preserve unrelated changes.

If integration is authorized, use the repository's approved merge strategy; no assumed squash/rebase policy. Do not force push, reset or discard work. Stop on conflicts requiring semantic decisions, especially migrations, public contracts or security. Resolve only authorized conflicts and repeat review of changed behavior.

Validate the actual integrated candidate against current target: focused acceptance tests, configured affected checks with correct base/head, architecture rules, migration and isolation checks as relevant. Record exact commit and commands. If required checks fail, do not mark completed or unlock dependents; report failure and coordinate a safe correction. Do not silently roll back shared history.

Only after required checks pass on the authorized target may the integration owner mark COMPLETED and release assignment using the shared registry mechanism. If no registry exists, report integrated status without inventing a record. Do not push or remove worktrees unless explicitly authorized. Return evidence and newly eligible task IDs if known; do not start them automatically.

## Active phase 6 protocol (supersedes provisional reservation instructions)
Read `docs/implementation/COORDINATION.md`. Use the task CLI for selection, reservation and transitions. No manual checklist state. Unrefined tasks are ineligible. Git mutations still require explicit authorization.
