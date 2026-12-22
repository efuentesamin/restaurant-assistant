# Human intervention
Authority: human decides product, architecture, scope and final approval; coordinator executes authorized operational actions; agent provides evidence. No autonomous escalation of authority.

## Model
Operational inbox in orchestrator owns requests, resolutions, version and notification deduplication; Task CLI records applied authorization and functional block/historical facts. Manual operator can supply equivalent structured resolutions without orchestrator. A request contains interventionId, type, revision, status, taskId, assignmentId, taskRevision, execution/attempt IDs if applicable, candidate SHA where relevant, summary, description, impact, alternatives, requested parameters, createdAt. A resolution contains decision, reason, exact authorized parameters, authorizedBy, authorizedAt, interventionId/revision and matching task context. Retain immutable history; no credentials or secrets.

States OPEN → DECIDED → APPLIED → CLOSED. OPEN/DECIDED may become SUPERSEDED if context invalid; old decisions must not apply to new assignment/candidate/revision. Recheck current revision and context before applying. Scope conflict may defer application without losing approval if approval's semantic context remains unchanged; any changed material context requires fresh confirmation. Associate operation requestId for atomic CLI application/reconciliation. Functional block recorded separately with previousStatus, reasonCode, description, requiresHuman, resumeCondition, interventionId if available. Resume requires matching resolution and all actual conditions, not a text assertion.

| Intervention | Functional effect |
|---|---|
| PRODUCT_DECISION, ARCHITECTURE_DECISION | BLOCKED; durable decision reflected in authorized spec/ADR or explicit refinement before continuing |
| SCOPE_EXTENSION | BLOCKED; human specifies exact new paths, CLI checks conflicts under transaction, new spec after revision change |
| REVIEW_EXCEPTION | Only MEDIUM; waiver tied to candidate/finding/review evidence; new independent review on unchanged candidate, no correction round |
| DESIGN_APPROVAL | Gate on REVIEW_APPROVED before ready; candidate-bound visual artifact evidence; rejection records human findings and invalidates approvals |
| ENVIRONMENT_ACTION | Operational; human resolves trust/permissions/credentials in live session if spec stays valid; never auto-accept |
| EXECUTION_RECOVERY, RETRY_LIMIT_REACHED | Operational hold; preserve ownership; safe retry only on positive evidence |
| CORRECTION_LIMIT_REACHED | BLOCKED; human decides whether to continue |
| INTEGRATION_FAILURE | BLOCKED, retain scope and dependencies locked |
| UNEXPECTED_CHANGE | Hold affected task; BLOCKED if functional Git/registry discrepancy; record observed merge even if invalid |
| CANCELLATION | Explicit human request; operational hold until stop reconciled |

Normal human PR approval/merge is a gate, not failure or BLOCKED. An orchestrator cannot approve or merge even if user gives general autonomy. GitHub review comments do not automatically authorize corrections; use explicit human request. Configure branch rules and credential model to prevent agent merges/target updates as far as supported. Verify human identity/role conventions at repo setup; GitHub draft/ready alone is not security. If unexpected merge, stop normal progression; no auto-revert.

## Cancellation / release / cleanup
Separate operations: cancel execution, release assignment, cleanup workspace. Persist cancellation intent and prevent applying late results before provider stop call. Confirm exact process and helpers stopped or no write interference; provider abandon/fence alone is insufficient. On unknown stop retain assignment and resources; no replacement. Reconcile Git and PR effects; cancel only on confirmed cessation. Human authorizes release of an incomplete preintegration assignment; settle all workers, close/resolve PR explicitly, preserve uncommitted work and commits; no branch deletion or force cleanup by default. Never release when integration (including unexpected merge) observed. After completed task, optional safe cleanup only when all owned work published, worker exit proven and workspace clean; temporary review/validation worktrees can be removed safely with same verification.

## Postintegration defects
No automatic revert/repair. Record observed integration and failed validation. Keep original assignment and scope. Human may authorize a separately reviewed repair branch and draft PR on current target (manual workflow); record exact repair merge and PR on original assignment after human merge and verify target ancestry, in-scope diff (or authorized extension), review and approval evidence. No second competing assignment. Resume INTEGRATED, validate original + repair snapshot from original integration base with required checks and criteria. For authorized revert, verify revert commit on target, check dependency/semantic restoration with human evidence, settle resources and explicitly reconcile. Only then may task become PENDING. Unexpected merge of an unapproved candidate requires human-approved revert reconciliation in MVP or remain blocked pending separately designed recovery. Do not turn it into normal INTEGRATED solely from ancestry. Do not silently reopen COMPLETED; plan a corrective task or explicitly reconcile dependencies with human.

## Operational control and limits
Global/project/task pause is no-new-work, non-destructive. Continue observing, accepting already valid results and recording external facts, but do not launch next stage or mark a new PR ready while paused. Cancellation is a separate command. Functional blocks retain scope and affect dependents/conflicting tasks, not unrelated work; project-wide inconsistency suspends affected repo.

Default max two additional technical attempts, max three automatic correction rounds. Stop earlier if same mandatory finding remains OPEN after two consecutive correction rounds; candidate has no material tree difference (canonical Git tree/diff), tree equals a previously rejected candidate (SHA alone insufficient), or a material dispute requires human decision. Record reason; no semantic LLM arbitration. Waiver-only rereview does not consume correction round. Prevent loops of repeated identical decisions.

CLI conceptual surface: harness inbox; intervention show/resolve ID; execution show/cancel/retry ID; task request-changes/release/pause/resume ID; project pause/resume; global pause/resume. Resolutions include expected intervention revision. Dedup by intervention ID and relevant state change. INFO (ready/completed), ACTION_REQUIRED (decision), CRITICAL (uncontrolled worker, integration failure, inconsistent authority). Durable inbox and logs only in MVP. External notifications/dashboard deferred.

## Implemented transports and release preparation

The normative implementation-specific transport, examples and replay behavior are in [MANUAL.md](MANUAL.md). Result mutations require `--execution-spec FILE`; human controls use `--evidence-bundle FILE` as specified there. Imported, ended COMPLETED legacy assignments have a separate narrow current-target audit command with explicit human authorization and exact-reference visual approval where required; see [LEGACY-RECONCILIATION.md](LEGACY-RECONCILIATION.md). This is not active legacy recovery or a generic human override. No inbox, worker controller, GitHub adapter, scheduler or check re-executor is provided. This overlay is inactive until separately authorized application.
