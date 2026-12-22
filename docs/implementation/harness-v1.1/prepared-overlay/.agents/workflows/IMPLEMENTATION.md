# Implement a task · Harness v1.1

Follow EXECUTION-PROTOCOL.md. Read task mini-PRD, criteria, lifecycle and relevant docs. Load implement-vertical-slice and specialist skills via SKILLS.md. Inspect configured targets and existing code. Explicit unplanned manual tasks require actual prerequisites but must not invent registry state.

Create a concise plan mapping criteria to changes/tests. No approval gate for routine implementation. Implement smallest complete vertical slice including composition/contracts where specified. Test invariants, failure paths, authorization, isolation and concurrency as relevant. No future scaffolds, blind POC copying, unapproved dependencies or business/architecture changes. Keep external effects outside business transactions. Record minor decisions. Stop affected work on material scope/decision impediment; present structured request.

Run focused tests and affected checks from the resolved policy, apply review-implementation and review-architecture skills, fix in-scope issues and rerun affected checks. Trace each criterion to implementation/test/check evidence. Validate final exact candidate and in-scope diff against baseline (include rename/delete). No mandatory unverified criterion or check may be claimed satisfied.

When explicitly authorized, commit using project conventions, verify clean HEAD, push only assigned branch (no force), create or reuse matching Draft PR on configured target; use taskId and assignmentId HTML marker, human-readable changes/checks/limitations. Inspect existing remote/PR before create or retry; incompatible or ambiguous result stops progression. Never approve, ready or merge PR. For visual-gated tasks, include screenshots, viewport/state/reproduction evidence with artifact refs. Manual mode without commit authorization hand off and leave IN_PROGRESS. Manual PR optional.

Publish structured result, partial effects and human-readable handoff from same evidence. In ORCHESTRATED mode do not register implemented; coordinator verifies it. In MANUAL mode only register implemented after authorized commit, clean candidate and all required evidence. Never mark completed. Stop after this task.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
