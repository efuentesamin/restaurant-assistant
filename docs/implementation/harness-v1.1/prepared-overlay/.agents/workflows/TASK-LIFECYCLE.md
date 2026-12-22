# Task lifecycle · Harness v1.1
Normative after v1.1 cutover. See [CLI contract](../../docs/implementation/harness-v1.1/TASK-CLI.md).

## State and authority
The registry is `docs/implementation/tasks.json` at the observed target commit. Task specs are relative to `docs/implementation/`. State is shared in the Git common directory, never in Markdown checkboxes. The Task CLI is the only state writer. The coordinator may be a human or Harness Orchestrator. In orchestrated mode, agents publish results; only the coordinator records their transitions. No agent approves/merges PRs.

| State | Meaning |
|---|---|
| PENDING | No active assignment; retained history may exist. |
| IN_PROGRESS | Assigned; implementation/correction pending or under way. |
| IMPLEMENTED | Exact candidate and required implementation evidence registered. |
| IN_REVIEW | Independent review of exact registered candidate pending or under way. |
| CHANGES_REQUESTED | Review/human corrections required. |
| REVIEW_APPROVED | Technical approval for exact candidate; may await visual gate or human merge. |
| INTEGRATED | Candidate integrated by verified merge commit; validation pending. |
| COMPLETED | Valid integrated snapshot passed all mandatory checks. |
| BLOCKED | Active assignment requires functional resolution; retains previous phase. |

PENDING derives eligibility: UNREFINED, WAITING_DEPENDENCIES, SCOPE_CONFLICT, READY (all reasons can be exposed; deterministic ordering by priority, then ID). A READY list is not a reservation or proof that all listed tasks are mutually compatible. Worktree availability is a separate reservation precondition. A completed dependency is valid only if its recorded validated commit remains an ancestor of observed target. History rewrites or incompatible registry changes suspend affected operations; do not silently reset or reopen.

## Transition table
| From | Command | To | Required evidence / precondition |
|---|---|---|---|
| PENDING | reserve | IN_PROGRESS | refined, dependencies valid, scopes exclusive, clean assigned workspace on current observed target baseline |
| IN_PROGRESS | implemented | IMPLEMENTED | clean committed exact candidate, in-scope diff, mandatory acceptance/check evidence; PR required in orchestrated mode |
| IMPLEMENTED | start-review | IN_REVIEW | candidate current, accepted implementation evidence |
| IN_REVIEW | request-changes | CHANGES_REQUESTED | independent review result for exact candidate, at least one unsatisfied obligation |
| IN_REVIEW | approve-review | REVIEW_APPROVED | valid independent approval, mandatory checks and findings policy satisfied |
| CHANGES_REQUESTED | resume | IN_PROGRESS | correction authorized by policy; same assignment/branch/PR; safe predecessor |
| CHANGES_REQUESTED | start-review | IN_REVIEW | same candidate, only remaining mandatory findings have newly recorded valid MEDIUM waivers; no code change |
| IMPLEMENTED / IN_REVIEW / CHANGES_REQUESTED / REVIEW_APPROVED | invalidate-review | IN_PROGRESS | preintegration only; candidate/approval invalidated with reason; retain history; fresh evidence required |
| REVIEW_APPROVED | request-human-changes | CHANGES_REQUESTED | explicit human request bound to candidate; coordinator demotes PR to draft before scheduling further work |
| REVIEW_APPROVED | integrated | INTEGRATED | valid technical approval + applicable visual gate, human merge evidence, exact merge verified |
| INTEGRATED | complete | COMPLETED | passed independent validation on valid integrated snapshot (D08) |
| any active state except BLOCKED | block | BLOCKED | typed reason, prior state, resume condition; attach unexpected merge facts if any |
| BLOCKED | resume | prior phase | resolution explicitly matches current block and all preconditions rechecked |
| active preintegration (including BLOCKED with preintegration previous state) | release | PENDING | human authorized, no observed integration, workers cannot interfere, open PR resolved |
| BLOCKED after integration | record-repair | BLOCKED | exact human-authorized repair merge recorded after normal integration; keep scope |
| BLOCKED after integration | reconcile-revert | PENDING | explicit human decision with verified revert and drift reconciliation; release only after safe resource/PR disposition |

Administrative mutations `extend-scope`, `waive-finding`, `approve-design` preserve state and increment revision. `record-repair` does not complete or release; resume to INTEGRATED then independently validate original + repairs. Unexpected merges are factual records, not normal approvals: hold BLOCKED; hold for explicit human-approved revert reconciliation in the MVP if the originally merged candidate lacked approval; no automatic acceptance of an unapproved merge. No generic override of technical/visual approval or completion. A new candidate invalidates applicable review, design approval and waivers. A changed scope changes revision and invalidates outstanding specs; if material to prior evidence, return to IN_PROGRESS via explicit invalidation before further review/integration.

## Invariants
- One active assignment per task and per implementation worktree. Each reserve creates a fresh assignment ID; task revision increases monotonically across releases/reassignments. Active scopes overlap neither by equal path nor parent/child path.
- Effective scope = frozen declared scope + explicit approved extensions. Keep scope reserved through review, merge wait, integration validation and functional blocks. End active ownership only on COMPLETED or safe authorized release/revert reconciliation.
- Revisions, candidate SHAs and request IDs bind mutations to current context; stale results cannot advance state. Preserve immutable history of assignments, candidates, checks, findings, decisions and integrations.
- Git actual object IDs, clean workspace, canonical paths and ancestry must be checked; no force push, reset, automatic merge, automatic revert, or unilateral scope extension. Use independent snapshots for reviewer and validator.
- Only human decisions release blockers requiring authorization. No release or new writer if prior process may still affect branch/worktree. Task CLI relies on cooperative coordinator attestations of external liveness/authorization; it cannot enforce process isolation.
- Technical failure/recovery, pause, provider states and ordinary wait for merge are operational, not task states. No task completion solely from agent status.
- Manual operation follows identical functional transitions and evidence checks. See COORDINATION.md.

## Actual repository transport

Use `docs/implementation/harness-v1.1/MANUAL.md` and its tested CLI examples. All mutations require `--input FILE|-`; result mutations additionally require `--execution-spec FILE`. Human grants and blocked resume use `--evidence-bundle FILE`. `block` may attach a bundle for negative validation/observations; ordinary correction resume uses the approved payload without fabricating a human grant. Mutations are bound to current assignment/revision and exact input. Never copy a fixture's PASSED evidence into a product execution. Scheduling, agent stop, PR state and Draft timing remain explicit external responsibilities; no real Orca/GitHub automation is installed.
