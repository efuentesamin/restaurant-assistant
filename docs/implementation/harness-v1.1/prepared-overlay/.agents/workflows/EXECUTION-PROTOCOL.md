# Common execution protocol · Harness v1.1
Read root AGENTS.md, guardrails, workflow router and matching skills; load only relevant project docs. Read the assigned immutable ExecutionSpec and [contract](../../docs/implementation/harness-v1.1/EXECUTION-CONTRACT.md). If no orchestration spec, confirm manual authorization, assignment and exact snapshot; produce equivalent structured evidence for direct authorized Task CLI operation.

Before editing or running checks:
1. Verify schema version, type, execution/attempt IDs, task ID, assignment and revision with Task CLI, pinned task spec/registry/policy and applicable criteria.
2. Verify common repository, workspace path, branch, exact HEAD, clean status (or precisely described verified recovery effects). Stop on unexpected changes; never repair by reset/deletion.
3. Verify task dependencies, effective scope, project guardrails, tools and authorizations. No new dependencies, contracts or material decisions without explicit approval.
4. Follow named role workflow. Do not select another task or mutate state in ORCHESTRATED mode. No subdelegation without authorization.
5. Execute and honestly record required and additional checks on final snapshot. Mandatory missing/failed/skipped checks prevent positive conclusion; NOT_APPLICABLE needs policy and proof. No fabrication, secrets or unapproved changes.
6. Publish immutable result atomically outside checkout, including partial effects and actionable blocker when applicable; derive human report from same evidence. Follow provider completion instructions if supplied, then stop. No further source mutations.

Malformed/stale spec, unavailable tool or wrong HEAD → FAILED (do not blindly retry). Unexpected dirty worktree, material ambiguity, scope expansion, unresolved permission/credential → BLOCKED where decision/action needed. Preserve existing work. Technical execution failure differs from negative review or integrated validation. Manual agent may register authorized result directly; never invent a registry record or mark task completed from implementation.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
