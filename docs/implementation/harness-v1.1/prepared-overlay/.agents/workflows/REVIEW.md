# Review a candidate · Harness v1.1

Follow EXECUTION-PROTOCOL.md. Review independently, from separate worktree pinned at exact registered candidate. Read task spec, criteria and approved docs before inspecting full baseline-to-candidate diff. Load review-implementation, review-architecture and relevant specialist skills. Inspect implementation evidence, previous findings and current waivers. Review is read-only for source: no fixes, commits, push, target changes or GitHub approval. Flag adjacent risks without extending implementation scope.

Check behavior and invariants, public contracts, module boundaries, tenancy authorization/RLS, transaction atomicity, concurrency, event idempotency, migration compatibility, error handling, secrets/PII and test adequacy as relevant. Verify tests exercise claimed cases. Run required review checks, differentiate observed failures from inferred risks. Verify exact snapshot and clean source at end.

Findings first: stable assignment-wide ID, severity, category, path/line where applicable, evidence, impact, actionable correction and verification. BLOCKER: security/data integrity or acceptance failure; HIGH: material regression or architecture violation; MEDIUM: meaningful risk; LOW: minor issue. Do not invent findings. Prior mandatory findings remain open unless independently resolved or validly waived (MEDIUM only); supersession preserves obligations. If no findings state reviewed scope and residual untested areas.

APPROVED requires mandatory review/criteria checks and no unclosed mandatory finding. CHANGES_REQUESTED if required correction; execution outcome still SUCCEEDED. If unable to assess, report FAILED or BLOCKED, not approval. Technical approval is not GitHub approval or merge.

Publish structured result for exact candidate. ORCHESTRATED: coordinator records review decision. MANUAL: authorized coordinator starts review and reviewer records request-changes/approve-review using structured evidence. Corrections require new candidate registration and independent review; no integration with unresolved blockers.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
