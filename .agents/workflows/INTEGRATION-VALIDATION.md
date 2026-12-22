# Validate integrated candidate · Harness v1.1

Follow EXECUTION-PROTOCOL.md. Coordinator must have registered INTEGRATED and supplied exact validation snapshot, approved candidate, merge commit, original premerge target parent and authorized repairs where applicable. Verify ancestry and dependencies. Use independent temporary workspace pinned to snapshot; no source edits, commits, push, merge, revert or target mutations.

Prepare environment, inspect actual integrated diff and interactions with other changes. Run focused acceptance/regression tests, mandatory integration checks, architecture boundaries, migration/tenancy/isolation tests as relevant. Use correct base/head for affected computations; include any repair commits. Record actual commands, commit, checks, findings, criteria evidence and remaining risks. Finish with unchanged source.

Return SUCCEEDED/PASSED only if all required evidence passes; SUCCEEDED/FAILED when actual defect/check failure observed; FAILED if environment prevents conclusion; BLOCKED for necessary external decision. Never perform repairs. In orchestrated mode coordinator verifies and records complete or block; in manual mode authorized validator registers complete with exact snapshot only if target ancestry and D08 scope/history remain valid. Staleness requires fresh validation. Negative integrated validation retains assignment/scope and leaves dependents ineligible. Do not start another task.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
