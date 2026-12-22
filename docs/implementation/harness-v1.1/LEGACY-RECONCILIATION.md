# Legacy completion reconciliation · API 1.1 extension

**Implemented locally in H11-05b; inactive operationally until reviewed integration and separately authorized cutover.** The existing `node tools/tasks/cli.mjs` still defaults to v1.0. `reconcile-legacy-completion` can be exercised with `--development NAME` or via the staged, not-installed v1.1 entrypoint in disposable fixtures. This operation is not active-assignment recovery, historical test fabrication, a generic override or an automatic policy approval.

## Scope and authority

Only an **imported, ended, COMPLETED** assignment with `requiresReconciliation:true`, `attestation:LEGACY_ATTESTATION` and mapping `PRESERVE_COMPLETED` is eligible. Original imported raw evidence, original validated commit and ended assignment/history remain immutable. Dependencies must each be **already reconciled**, COMPLETED and ancestrally valid; topological ordering cannot be skipped. Noncompleted, active, released, already reconciled, wrong-assignment and stale-revision requests reject before inserting audit evidence.

The actual operational legacy source inventory at H11-05 preflight was target `refs/heads/dev`, two COMPLETED records `F01-T01` and `UX-T01`, no active state records or released.jsonl. The source SHA-256 was `e0b5298abb4d01636b3d417ab1515251015369de6d51a31f1bf023066d4c22a5`. **This is a historical observation, not live worker/PR inventory; recheck all facts at freeze.** No migration or live reconciliation was performed in H11-05b.

## Command and dedicated sidecar

The accepted mutation fields remain exactly as proposed:

```json
{
  "command": "reconcile-legacy-completion",
  "taskId": "F01-T01",
  "requestId": "new-unique-request",
  "assignmentId": "exact-imported-assignment-id",
  "expectedRevision": 1,
  "actor": { "role": "HUMAN", "id": "actual-operator" },
  "validatedCommit": "FULL-CURRENT-OBSERVED-TARGET-SHA",
  "authorization": {
    "interventionId": "unique-intervention-id",
    "authorizedBy": { "role": "HUMAN", "id": "actual-operator" },
    "authorizedAt": "2026-01-01T00:05:00.000Z",
    "reason": "Explicit current-target audit, not reconstructed historical evidence"
  }
}
```

```sh
node tools/tasks/cli.mjs reconcile-legacy-completion F01-T01 \
  --input /absolute/private/mutation.json \
  --legacy-audit /absolute/private/legacy-audit.json \
  --api-version 1.1 --json
```

The **strict versioned** schema is [`tools/tasks/schemas/legacy-completion-audit.schema.json`](../../../tools/tasks/schemas/legacy-completion-audit.schema.json); `tools/tasks/schemas/cli.schema.json` references its mutation shape. The sidecar is an absolute regular file outside all linked worktrees. It includes schemaVersion:1, exact canonical mutation, repository Git common dir/refs/observed target SHA, imported evidence ID and digest, original validated/candidate commits, **current** registry/spec/policy identities and hashes, independent review and validation, optional exact visual approval, and an explicit human independence attestation. The runtime compiler rejects unsupported schema vocabulary. Unused visual approval is exactly `null`; a required one cannot be omitted.

Each stage identifies a distinct independent producer and **distinct detached, clean linked worktree at exactly the observed target SHA**; neither may be the imported assignment workspace or the historical owner. The review must be APPROVED before a PASSED independent validation, and the same human actor must explicitly authorize registration after both. These are cooperative attestations; Task CLI does not authenticate actual humans, providers or commands. Never supply historical prose as a new check.

Every resolved criterion must appear exactly once in each stage; missing, duplicate and unknown IDs reject. Requiredness is derived only from the **current target-pinned APPROVED policy** for that stage (`review` or `integrationValidation`), never from the audit claim. Mandatory criteria must be `SATISFIED` with nonempty references to actual checks in that stage; `NOT_VERIFIED` is allowed only for non-required criteria and must have empty `checkRefs`. A `SATISFIED` claim, even for a non-required criterion, must have nonempty, distinct references to actual stage checks. For example, UX-T01.AC-VISUAL may be `NOT_VERIFIED` with `checkRefs:[]` at review, but must be `SATISFIED` with check references at integration validation; neither claim replaces the separate candidate-bound human visual approval. Every phase-required check from the policy is validated by ID. Each check has an exact deterministic command, exit code, outcome, digest-pinned structured check report and, for executable checks, a separate nonempty archived output file. Assessment checks require their own report and criterion references. An executable `.test` check additionally needs a positive machine-readable report with nonempty passed test results, no failed/pending tests and passing suite/assertion identities. `configured-checks` additionally requires identifiable nonempty affected projects and executed tasks: a successful zero-affected Nx run is not proof. Absent, failed, stale, empty, changed, reused file paths across checks/stages, inconsistent or out-of-worktree evidence rejects atomically; claims are **not independently re-executed** by the CLI. Source/report/output bytes and hashes are archived; race rechecks precede and follow commit.

### Deterministic comparison base

For this *current-target audit only*, `comparisonBase = git rev-list --first-parent --max-parents=0 <current-target-commit>`. This is the repository first-parent root, **not** the original candidate's implementation baseline or a claim about past test execution. It must be a strict ancestor of the audited commit; a single-commit or root-equal target is refused. `{baseline}` in policy command templates resolves to this root and `{commit}` to **the exact current observed target**. Audit report, authority and executed command must agree on both. Task-specific required checks remain separate from any affected aggregate; a vacuous aggregate cannot admit a dependent.

### Human visual gate

If current approved policy requires visual approval, the audit must contain a distinct human intervention with exact `referencePath` **equal to or below a declared effective scope path** (a path that is an ancestor of the scope is outside it) and `objectId` equal to that file's real blob at the **audited target SHA**. Authorization must precede independent validation completion. The separate human visual approval cannot be replaced by technical review, a passed test, the registration authorization or an old visual artifact. If policy does not require it, `visualApproval` must be null.

## Atomicity, replay and history

The handler compares the imported immutable LEGACY_ATTESTATION evidence and migration transition, preserves original `validatedCommit` as `legacyValidatedCommit`, records `legacyAuditEvidenceId`, retains `attestation` and raw legacy record, updates the current `validatedCommit` to the audited SHA, increments revision, appends an authorization/visual-aware transition and clears **only this completion's** reconciliation gate in one SQLite request transaction. The assignment stays ended and COMPLETED; no new assignment/worker or invented old review/merge is created. Complete history remains queryable through `show`/`history`.

Exact replay uses the original request ID/payload/caller worktree and returns the immutable receipt before rechecking target/policy/eligibility. Existing supplied audit files are compared canonically to archived data; changed semantics conflict. A missing audit/report/output file on replay does not invalidate a committed receipt. Precommit failures roll back; postcommit target/evidence races report a committed outcome requiring receipt/Git reconciliation. A receipt never authorizes repeated external work.

## Operator procedure and remaining release gate

1. Freeze scheduling and settle **every** v1 CLI/client/agent/helper; inspect worktrees, active assignments and open PRs. Unknown writers keep freeze. Save original source bytes and inventory. A locked/unfetched/rewritten target is not an approval.
2. Human approves exact revised real policy and future project/check bindings, including independent current-target suite coverage and UX visual gate. Install it only through separately authorized reviewed Git integration; unknown/unrefined mappings remain ineligible.
3. Follow [CUTOVER-RUNBOOK.md](CUTOVER-RUNBOOK.md) to install the staged CLI/workflow overlay **and approved policy in a reviewed versioned target before operational migration**. Then back up originals, dry-run and obtain explicit migration authorization. Imported completion labels still require reconciliation and cannot admit dependents by status alone.
4. For each legacy completion in dependency order, run actual meaningful current-target checks in independent snapshots, collect sidecars and exact blob-based human visual approval where needed. Obtain independent review/validator and human authorization. Submit one request; inspect immutable receipt/show/history. If audit fails, retain the gate and investigate—never edit SQLite or backfill fictional tests.
5. Recheck status/ready and source bytes after each success. Resume manual scheduling only after all prerequisites for the selected task are reconciled and the human authorizes resume.

**Release readiness is still conditional:** policy mappings/PR identity need explicit human approval, H11-05b needs independent review and integration, all legacy participants must be positively settled, and the actual cutover/migration requires separate authorization. H11-05b makes the previously missing narrow contract executable; it does not itself perform or approve an operational migration.
