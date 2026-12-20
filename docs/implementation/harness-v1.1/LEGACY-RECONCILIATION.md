# Legacy completion reconciliation — decision required

**Release blocker. This procedure cannot yet finish with the implemented API.** Do not interpret migration, a generic human decision or old prose as new review/test evidence. The proposed extension below is NOT implemented, advertised or authorized by this report.

## Actual inventory

Read-only inspection at H11-05 preflight found target `refs/heads/dev`, two records (`F01-T01`, `UX-T01`), both legacy COMPLETED, no active assignments in state, no released.jsonl and no legacy lock in the operational directory. Git has two registered real worktrees. This is not a live-worker/PR inventory or authenticated historical evidence. Before cutover repeat inspection with every participant settled and open PRs reviewed by the human; no GitHub/Orca inspection was performed here.

The operational state.json SHA-256 was `e0b5298abb4d01636b3d417ab1515251015369de6d51a31f1bf023066d4c22a5`. Compare again before approving a migration input. Any change invalidates this inventory.

## What the existing API does

| Legacy fact | Import / postmigration behavior |
| --- | --- |
| COMPLETED with valid ancestry/dependencies and explicit PRESERVE_COMPLETED mapping | Keeps completion and validated commit, closes historical assignment; archives raw record and human mapping as LEGACY_ATTESTATION; sets requiresReconciliation:true |
| IN_PROGRESS/IMPLEMENTED with safe explicit PRESERVE_ACTIVE_PHASE | Preserves only verifiable phase, branch/workspace/owner and raw facts; still requiresReconciliation:true; not an accepted v1.1 implementation |
| Ambiguous review/block/ownership | Explicit HOLD_BLOCKED; no inferred approval or completion |
| Released history | Immutable evidence and assignment/revision history retained; no new completion authority |
| Dependent readiness | Requires reconciled COMPLETED dependency whose validatedCommit remains on target; legacy label alone does not admit it |
| Generic block/resume/grant/repair | Cannot clear requiresReconciliation; lifecycle requires an active reconciled assignment, and completed legacy assignments are ended |

Source: `tools/tasks/migration.mjs`, `task-state.mjs`, `lifecycle.mjs`. There is no legacy reconciliation capability. Do not use reserve, init, another migration, direct SQLite, a fabricated ExecutionSpec or an edited source JSON to bypass this.

## Auditable operator procedure

1. Freeze scheduling and settle legacy agents, CLI clients, helpers, linked worktrees and PRs. Unknown cessation means keep frozen. Preserve original source bytes and all unpublished effects.
2. Review exact registry/spec/policy identities on the approved target. Approve all mappings and deterministic bindings before migration; unresolved tasks remain ineligible. Treat previously completed product tasks as historical claims, not new product work authorization.
3. Back up and dry-run per CUTOVER-RUNBOOK. Authorize exactly one mapping for every current legacy record; review released history too. Preserve complete original prose, owner, candidate, review, completion and release facts.
4. Explicitly migrate. Inspect info/status/show/history/ready/validate. Confirm original bytes, backup bytes/digests, archived LEGACY_ATTESTATION, revisions and receipts. Expect historical completion gates to remain set and dependents to remain blocked.
5. For each legacy completion, collect an **independent current-target audit**, with actual current checks/criteria, exact target Git snapshot, approved policy/spec digests, source/archive evidence refs, reviewers/validators and limitations. Do not invent historical runs or authorize out-of-scope repairs. If current behavior fails, stop and request separately authorized corrective work.
6. **STOP until the structured reconciliation extension is approved, implemented, independently reviewed and rehearsed.** The present CLI cannot register step 5 as reconciliation. Do not directly edit projection_json or requiresReconciliation.
7. Once that separately approved implementation exists, reconcile dependencies in topological order. Recheck exact target ancestry, effective scope, all dependencies, audit freshness and external uncertainties for each operation. Verify history and receipt, then show/ready. Human approval alone cannot excuse a failed mandatory check.
8. Resume manual scheduling only after every prerequisite needed for the next task is independently reconciled and the operator explicitly authorizes resume. Keep unrefined/unmapped tasks ineligible.

## Smallest proposed extension (human review, not an API promise)

One new command, narrowly restricted to **already COMPLETED, ended, imported legacy assignments**: `reconcile-legacy-completion ID --input FILE|- --legacy-audit FILE --json --api-version 1.1`. No active legacy takeover, release, repair, general override, reclassification of old prose or historical replacement is included. Actual deployment has no active legacy records; newly discovered active records require a separate reviewed recovery design and remain held.

Proposed mutation fields:

```json
{
  "command": "reconcile-legacy-completion",
  "taskId": "F01-T01",
  "requestId": "unique-request",
  "assignmentId": "exact-imported-assignment",
  "expectedRevision": 1,
  "actor": { "role": "HUMAN", "id": "operator" },
  "validatedCommit": "FULL_CURRENT_TARGET_SNAPSHOT",
  "authorization": {
    "interventionId": "unique-human-intervention",
    "authorizedBy": { "role": "HUMAN", "id": "operator" },
    "authorizedAt": "RFC3339-TIMESTAMP",
    "reason": "Explicit current-target reconciliation, not historical evidence fabrication"
  }
}
```

The separately versioned audit sidecar must bind the entire canonical mutation (reuse canonicalJson/mutationReference), repository common-directory identity, imported evidence ID/digest, original completion/candidate facts, current target snapshot, current approved registry/spec/policy bytes/digests, every mandatory criterion/check and exact artifact identities. It must include independent archive review and independent current-target validation identities, actual commands/cwds/exit statuses and complete reports. Require positive human attestation of independence from original producers; verify known identities do not conflict, without claiming provider authentication. Missing historical facts remain explicitly unknown.

This is a **new evidence type for current-target legacy audit**, not a forged IMPLEMENTATION/REVIEW/INTEGRATION_VALIDATION result naming a nonexistent original integration. Its schema and policy resolution must be approved before implementation. Reusing old execution types would falsely imply prerequisites that legacy data cannot establish.

Atomic handler requirements:

- Require the imported COMPLETED projection, ended matching assignment, LEGACY_ATTESTATION and requiresReconciliation:true; exact revision and unique decision/request identities. No ordinary active-assignment bypass.
- Resolve the approved current policy/spec explicitly for this audit; preserve the immutable original assignment definition even if it had no policy. Archive new authority separately, never overwrite old authority or silently infer mappings.
- Require current target snapshot/ancestry, all reconciled dependencies and applicable human visual approval. Apply D08 scope/history freshness and pre/postcommit Git checks; source/policy changes reject.
- Validate every mandatory current criterion/check with nonempty meaningful suites where required. Negative, missing, stale or merely historical evidence cannot admit completion.
- Append immutable audit evidence, applied authorization, transition and receipt in the same transaction; advance revision, retain status COMPLETED, record original validated commit separately, set the newly audited validatedCommit and clear only this task's reconciliation gate. Preserve raw legacy record, imported evidence, ended assignment and history.
- Exact replay precedes mutable conditions, compares an existing supplied audit canonically, tolerates missing archived source files and does not rerun external effects. A changed request/audit conflicts. Ambiguous postcommit outcomes expose committed/requestId context.

Required acceptance before approval to activate: two historical completions with dependency ordering, missing/failed checks and empty suites, absent/changed policy, closed/active/nonlegacy wrong-assignment rejection, stale audit/visual gate, forged history rejection, concurrent revisions, full rollback, original-byte preservation, exact replay and before/after-commit crash recovery. Capability/schema/error-envelope updates must accompany the implementation. This session implements none of it.
