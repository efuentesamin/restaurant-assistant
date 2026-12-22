# Task CLI contract · API 1.1
Entry point: `node tools/tasks/cli.mjs`. Keep current path; implementation plan specifies phased replacement, not a second CLI.

## Invocation and envelope
All commands support `--json`; stdout exactly one JSON document, stderr diagnostics. Human mode formats the same data/errors. Exit codes: 0 success, 1 precondition/domain rejection, 2 malformed input/unknown command, 3 operational/storage/Git failure. Unexpected crash/transport loss is an ambiguous outcome, not a rejection.

Success: `{"apiVersion":"1.1","ok":true,"command":"show","data":{...}}`.
Error: `{"apiVersion":"1.1","ok":false,"command":"reserve","error":{"code":"SCOPE_CONFLICT","message":"...","retryable":false,"details":{...}}}`.
No parsing human message text. Explicitly fail unknown versions/features. IDs opaque nonempty strings; use UUIDs for new locally generated IDs. Git SHAs canonical full hash (40 or 64 lowercase hex according to repo). UTC ISO timestamps.

Queries: `info` (CLI version, API, state schema version, initialized, migrationRequired, capabilities, targetRef, observationRef); `status` (target snapshot, ordered task summaries and active records); `show ID` (full task or PENDING view); `next` (first globally eligible task or null); `ready` (all globally eligible ordered tasks, targetCommit); `history ID` (ordered transitions, evidence/decision refs); `validate` (registry/state diagnostics; inconsistent state rejects). Query snapshots are consistent under read transaction. Include all ineligibility reasons; no local worktree-busy filtering in global readiness.

Mutations: canonical `<command> [ID] --input FILE|- --json`. Read stdin only for explicit `-`. The implementation accepts only its documented flags; no convenience mutation flags. Do not maintain an alternative validation path for legacy text evidence. `init --input` includes targetRef, observationRef and requestId; `migrate --dry-run --json` reads without writing; `migrate --input` applies explicit reviewed migration. Programmatic reserve includes explicit ID, requestId, owner, mode (MANUAL/ORCHESTRATED), targetCommit; no assignmentId yet. The implemented CLI requires an explicit task ID in both modes; next is a query, not an atomic reserve-next. Other task writes require requestId, assignmentId, expectedRevision, actor plus operation-specific fields. See repository-root `tools/tasks/schemas/cli.schema.json` for shape. CLI returns original result on identical replay; clients must re-read current state before acting on an old receipt.

## Operations
Lifecycle transitions are defined in .agents/workflows/TASK-LIFECYCLE.md. All mutations validate current state, repository, assignment, actor role (cooperative), revision and target consistency. External facts require documented sources/attestations; Task CLI does not call Orca or GitHub.

| Command | Additional input / checks | Caller context |
|---|---|---|
| init | explicit targetRef + observationRef; registry valid, refuse overwrite/legacy state | same Git common dir |
| reserve ID | owner, mode, observed targetCommit; HEAD exactly target snapshot; correct registry and clean worktree, non-target branch, new assignment; retain pinned registry/spec/policy identities | assigned worktree |
| implemented ID | successful IMPLEMENTATION/CORRECTION result; verify exact candidate HEAD, clean, nonempty diff, base ancestry, scope, same PR on correction, checks | assigned worktree |
| start-review ID | candidateCommit; exact current candidate; if CHANGES_REQUESTED, only remaining obligations covered by current MEDIUM waivers | coordinator |
| request-changes / approve-review ID | successful REVIEW result bound to candidate; verify decision, findings, required check/criterion evidence; preserve old finding IDs; validate waiver scope | independent review workspace in manual mode or coordinator with verified snapshot in orchestrated mode |
| resume ID | reason, optional human resolution; verify previous status/block and dependencies, scope, safe predecessor; do not resume integrated failure without resolution | coordinator |
| invalidate-review ID | candidateCommit (last registered), reason; clear applicable approvals/waivers, retain previous evidence, require fresh candidate registration | coordinator |
| integrated ID | candidateCommit + integration object; require human merge attestation, applicable gates, exact PR correlation; merge must have exactly two parents; second parent = approved candidate; first parent lies on target first-parent lineage; merge must be on target first-parent lineage | coordinator |
| complete ID | successful INTEGRATION_VALIDATION result with PASSED decision; validatedCommit contains merge and authorized repairs, ancestor of target; no subsequent touches in effective scope; valid dependencies and checks | validation snapshot (manual) or coordinator |
| block ID | typed block; previous status is derived from persisted state, not client; optional observedIntegration for an unexpected merge | authorized actor/coordinator |
| extend-scope ID | paths, human authorization, reason; IN_PROGRESS or BLOCKED preintegration; preserve scope reservation, reject overlaps | coordinator |
| waive-finding ID | human authorization, candidateCommit, findingId, reviewEvidenceId, reason; MEDIUM only, current candidate/review | coordinator |
| approve-design ID | human authorization, candidateCommit, artifactRefs; REVIEW_APPROVED and gate is applicable | coordinator |
| request-human-changes ID | human authorization, candidateCommit, reason, structured findings; REVIEW_APPROVED and unmerged; invalidate review/design, create correction obligations | coordinator |
| record-repair ID | human authorization, repair merge commits and PR refs; only BLOCKED after verified ordinary integration; verify exact commits on target, in-scope change (outside original effective scope requires separately designed human reconciliation; hold in MVP); do not permit unreviewed repair | coordinator |
| reconcile-revert ID | human authorization, revertCommit, reason, safe release attestation; verify revert is on target, resolve PRs and partial effects, human confirms semantic restoration and dependency safety; fail if unknown | coordinator |
| reconcile-legacy-completion ID | imported ended COMPLETED only; exact current-target independent audit sidecar, policy/spec identity, root comparison base, nonempty mandatory checks, human authorization and applicable exact-reference visual approval; dependency-safe atomic gate clearing | coordinator in same Git common dir |
| release ID | reason, human authorization, safe release attestation; no merge (including unrecorded merge) and no unresolved open PR/worker | coordinator |

For manual integrated work without PR, the human records merge facts and authorization, and Git verification is identical. In orchestration mode the coordinator independently checks GitHub repository, PR number, head SHA, base, state, merge commit and human gate evidence. A candidate merely being an ancestor is insufficient if it is not the approved PR head merged into target. Do not mutate target ref to get a clean coordinator directory. Snapshot operations verify specified Git objects in same common dir; only reserve/implemented require assigned worktree, reviewer/validator check own snapshots. Never change the source checkout for inspection.

## Target observation and scope
For approved operational MANUAL and ORCHESTRATED runs, configure logical targetRef `refs/heads/dev` and fetched observationRef `refs/remotes/origin/dev`. Use `refs/heads/dev` as the observation only in explicitly isolated local fixtures, not as evidence of remote freshness. Orchestrator fetches configured remote target without changing checked-out branch before scheduling/merge/complete; failed fetch or non-fast-forward target change suspends advancement. CLI resolves the observed ref once, validates it under transaction and rechecks before commit; external Git changes cannot be fully serialized with SQLite. Reconcile if ref changes, including after commit. Persist last accepted target commit and reject incompatible history. For registry/spec/policy use pinned target identities. Active task spec, dependency graph entries and declared scope cannot mutate materially; block/report incompatible changes. Revalidate registry IDs, DAG, priority, spec existence and canonical paths. Normalize duplicate scopes.

Use repo-relative POSIX path segments; reject absolute, traversal, empty or dot segments, backslashes, controls and .git (case-insensitive). Normalize comparison consistently with filesystem case behavior or explicitly reject ambiguous collisions. Git diff with NUL separation and --no-renames from baseline to candidate verifies both sides of rename/delete; require nonempty tree changes, verify ancestor and expected branch. Dirty includes tracked/untracked nonignored files; do not whitelist arbitrary paths. Verify no later source changes after checks. For D08, inspect all changes along target first-parent history between validatedCommit and current target (not just net diff, which can hide reverted changes); if validatedCommit not on that lineage, or any touch overlaps effective scope, return VALIDATION_STALE. Ancestry/dependency mismatch blocks; D08 is a path-based policy, not proof of semantic compatibility.

## Persistence and concurrency
SQLite at <git-common-dir>/restaurant-tasks/state.sqlite (project-specific legacy directory retained). No ORM or shared access from orchestrator. Minimal tables: metadata (versions, observed target), tasks (current projection/revision), assignments (immutable identity + frozen definition and mode), evidence (immutable payloads/digests), transitions (append-only ordered audit), requests (requestId unique, operation + normalized payload and context digest, original response). Store simple structured values as JSON where useful, rather than normalizing every nested field. Current projection authoritative; not event sourcing.

Use foreign keys, unique active assignment constraints for task and canonical workspace, transactional writers (BEGIN IMMEDIATE), bounded busy timeout and explicit rollback. All read/validate/write/idempotency steps for a mutation use one transaction. Check exact request replay first, before expectedRevision and mutable preconditions; same requestId with different canonical normalized operation/payload/repository/caller worktree identity rejects. Record successful mutation + response + history atomically. A rejected request with no commit need not be stored; retry only after observing appropriate preconditions. Idempotency receipts persist across assignments and restarts. Do not expire them in MVP. Compute monotonic revision per task across release/re-reserve. Scope and dependency checks inside the writer transaction. A Git failure other than definitive nonancestry must not be swallowed.

Use full durability settings appropriate for local SQLite, no network filesystem; test crash-before/after-commit, lock contention and backup/restore with real SQLite. Do not read/copy live WAL database as a single file; use consistent backup API or offline backup. A single coordinator per project, plus SQLite request/assignment safeguards. The CLI is not authenticated and does not prevent a malicious local process from editing Git/DB; GitHub protections and human credential control are still required.

## Error codes
| Code | Meaning |
|---|---|
| NOT_INITIALIZED / MIGRATION_REQUIRED / ALREADY_INITIALIZED | storage not ready or already exists |
| INVALID_ARGUMENT / INVALID_EVIDENCE / UNSUPPORTED_VERSION | malformed request/result/version |
| TASK_NOT_FOUND / TASK_NOT_REFINED / INVALID_REGISTRY | missing/invalid definition |
| DEPENDENCIES_NOT_COMPLETED / SCOPE_CONFLICT / SCOPE_VIOLATION | task eligibility or scope |
| ALREADY_ASSIGNED / WORKTREE_BUSY / WORKTREE_DIRTY / INVALID_BASELINE | reservation/workspace |
| ASSIGNMENT_MISMATCH / REVISION_CONFLICT / INVALID_TRANSITION / CANDIDATE_MISMATCH | obsolete or invalid change |
| REVIEW_REQUIRED / HUMAN_AUTHORIZATION_REQUIRED / VALIDATION_STALE | an acceptance gate is not satisfied |
| INTEGRATION_NOT_VERIFIED / TARGET_HISTORY_CHANGED / TARGET_CHANGED | target or integration inconsistency |
| IDEMPOTENCY_CONFLICT | reused request with different semantics |
| STORAGE_BUSY / STORAGE_ERROR / GIT_ERROR | operational problem |

Only clearly transient conditions (e.g. STORAGE_BUSY) are retryable by default. Unknown errors fail closed. Reconcile on any ambiguous response. SCOPE_CONFLICT is normal scheduling feedback, not a functional block.

## Migration
Offline controlled cutover, never implicit on startup. Dry-run reads state.json and released.jsonl, target/registry and records; report malformed data, stale locks, target ancestry, active assignments, missing evidence and policy mappings. Require no active v1 CLI/agents; inspect all linked worktrees and any open PRs before applying. v1 old copies can still write JSON, so migrate only when all participants stop and have upgraded/retired old CLI versions. Back up original JSON/history unchanged. No auto-delete stale lock; human confirms no running old CLI.

COMPLETED keeps legacy validated commit only if ancestry/dependencies hold, attestation marked LEGACY_ATTESTATION (do not invent review or test outcomes). If legacy evidence is insufficient for new policy, report explicitly for human reconciliation before admitting dependent automation; do not silently destroy completion. IN_PROGRESS/IMPLEMENTED/IN_REVIEW/BLOCKED preserve raw record and history; ambiguous approval, prior phase, owner, candidate, scope or PR require human mapping; never infer APPROVED or COMPLETED from text. Migrate only with explicit reconciled mapping for each active task (default hold BLOCKED), unique assignment IDs and initial monotonic revision. Legacy released history retained. Import in a SQLite transaction, validate before marking initialized; dry-run and repeated migration cannot overwrite live DB. Reject legacy CLI use by cutover procedure and v1.1 startup when migrationRequired. Record source digest and report. Rollback to v1 requires deliberate offline reconciliation of all new effects; never restore stale JSON over progressed v1.1 state.

## Implemented transports and release preparation

The normative implementation-specific transport, examples and replay behavior are in [MANUAL.md](MANUAL.md). Result mutations require `--execution-spec FILE`; human controls use `--evidence-bundle FILE` as specified there. Imported, ended COMPLETED legacy assignments may use the separately versioned `reconcile-legacy-completion ID --input FILE|- --legacy-audit FILE` command only after reviewed current-target audit, independent review/validation and applicable human visual approval; see [LEGACY-RECONCILIATION.md](LEGACY-RECONCILIATION.md). No active legacy assignment recovery or generic override is implemented. No inbox, worker controller, GitHub adapter, scheduler or check re-executor is provided. This overlay is inactive until separately authorized application.
