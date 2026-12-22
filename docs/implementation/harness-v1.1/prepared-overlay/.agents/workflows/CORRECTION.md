# Correct a reviewed candidate · Harness v1.1

Follow EXECUTION-PROTOCOL.md and IMPLEMENTATION.md. Coordinator must have authorized resume from CHANGES_REQUESTED. Use same assignment, implementation worktree, branch and existing draft PR; new execution, previous agent cannot interfere.

Read original spec, exact predecessor candidate, review evidence and outstanding findings. Analyze causes and apply minimal in-scope fixes preserving already correct behavior. Add regression tests. For each finding report ADDRESSED, DISPUTED or NOT_ADDRESSED with evidence. A dispute must cite approved requirements or demonstrate a regression; never close a finding yourself. If material decision required, report BLOCKED. If safe to address other findings, preserve that work.

Re-run mandatory checks and self-review on final candidate. Commit/push only if authorized; update existing draft PR, do not create a replacement. Return new candidate and evidence, or accurately report partial effects/failure. Coordinator registers implemented then starts independent review. Manual mode follows same transitions. Do not choose further tasks or continue after result.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
