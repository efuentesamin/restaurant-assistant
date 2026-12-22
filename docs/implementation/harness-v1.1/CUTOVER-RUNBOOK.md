# Coordinated cutover runbook — future human operation only

**Do not execute operational steps in this session.** H11-05 stages/rehearses a release; it does not authorize activation, policy installation, migration or scheduling. H11-05b locally implements the narrow reconciliation contract; independent review/integration, approved real policy bindings and human cutover authorization remain blocked.

## Artifacts and application boundary

| Artifact | Purpose / destination |
| --- | --- |
| `prepared-overlay/` | Full replacement files, with repository-root-relative suffixes as destinations |
| `overlay-manifest.json` | Every source/destination plus exact current preimage and proposed content digests; null previousDigest means new file |
| `cutover.patch` | Git-applicable patch for the same manifest destinations; tested with git apply --check and actual application in disposable repositories |
| `validation-policy.proposal.json` | Pending review envelope; NOT accepted at runtime. Only its policy object can be installed at `docs/implementation/harness-v1.1/validation-policy.json` after explicit approval |
| `MANUAL.md` | Executable commands/spec/publisher/canonical-reference examples used by the CLI E2E tests |
| `LEGACY-RECONCILIATION.md` | Versioned locally implemented contract and operator hold; integrate this contract alongside H11-05b code before overlay installation (not duplicated in overlay) |

The patch replaces the stable `tools/tasks/cli.mjs` only at application time. Current real entrypoint remains unchanged and defaults to legacy v1.0. Its staged replacement dispatches explicit --development to isolated storage and otherwise selects operational v1.1. Shared preparation code alone does not activate it. `bun run task` already points to the stable path; no new alias or alternate mutation API is needed.

## 1 — Freeze scheduling

Human declares a freeze across the whole Git common directory, records the affected repository/ref/worktree inventory and tells every manual/orchestrated participant. Stop launching implementations, corrections, reviewers and CLI mutations. A pause or canceled provider is not positive cessation. Do not create a replacement writer while outcome is unknown.

## 2 — Settle all legacy participants

Inventory agents, provider runs, subprocesses/helpers, terminals and every old CLI copy. Reconcile partial Git/PR effects, abandoned requests and unpublished work. Obtain positive evidence each possible writer cannot interfere. Absence of the legacy lock is not proof. If unknown, remain frozen. Do not delete worktrees/branches or trust a stale transcript as cessation proof.

## 3 — Inspect worktrees, assignments and PRs

Read `git worktree list --porcelain`, branch/HEAD/status in each registered checkout, legacy state.json and released.jsonl, existing lock, candidate/completion ancestry and source bytes. Human inspects all relevant PRs/remote branches; this session has no real GitHub access. Historical missing worktree paths are not permission to reuse an assignment. Repeat inventory if any facts change.

## 4 — Confirm target and observation refs

Confirm `refs/heads/dev` is still authorized as the logical target and `refs/remotes/origin/dev` is the freshly fetched, approved observation ref; distinguish logical target from actually observed/fetched ref. Do not infer remote freshness from local existence. Inspect registry/spec/policy on the exact observation commit and verify completion ancestry/dependencies. Record exact refs and commit in the approval. A target rewrite or changed policy/spec invalidates preparation.

## 5 — Approve real validation authority

Review the complete proposal envelope, exact source anchors/digests, future target names and mandatory behavioral tests, applicability and visual gates, and trusted PR repository `efuentesamin/restaurant-assistant`. These are proposals, not activated authority. Missing/unrefined/unresolved mappings stay ineligible. Approve exact artifact digest and extraction/install operation, then integrate the approved policy file on target under separate Git authorization. No empty suite, successful no-op aggregate, old prose or unavailable service can satisfy a mandatory criterion. Future targets may be creation deliverables only with approved deterministic bindings; before positive candidate registration they must exist and execute actual meaningful checks.

## 6 — Human review and integration of upgrade

Obtain independent release review, human acceptance and explicit authorization for any commits/PR/merge. Integrate the preparation code and reviewed artifacts before application. Passing tests is not merge authority. H11-05's local worktree is not integrated completion. H11-05b closes the narrow local API gap, but has not been independently reviewed or integrated; do not mark release-ready based only on disposable rehearsal.

## 7 — Retire old CLI/workflow copies, then apply approved overlay

Freeze remains active. An upgrade merge does **not** update existing worktree files, stop old agents, retire cached prompts or disable old entrypoints. Human must settle and update every linked worktree/copy and instruction consumer, including external launchers. Preserve dirty/unpublished work; do not force checkout/reset. An old participant discovered later reopens the freeze.

In the clean authorized target checkout, verify the manifest's preimage and prepared hashes. Null previousDigest requires the destination to be absent; all other files must exactly match. Resolve changed destinations explicitly, regenerate/review the patch, and rerun rehearsals rather than overwrite newer guardrails.

Only with explicit **overlay application/cutover authorization**, the human runs:

```sh
git apply --check docs/implementation/harness-v1.1/cutover.patch
git apply docs/implementation/harness-v1.1/cutover.patch
node tools/tasks/cli.mjs info --api-version 1.1 --json
```

The last command must report API 1.1 and no implicit initialization. Installation/commit of active files is a separate authorized Git operation, not performed by an agent here. Review the exact diff and recheck every worktree's active copy. **Before step 8 or any operational migration, integrate the reviewed overlay AND the exact approved policy as tracked files on the authorized target, observe/freeze the new target SHA, and verify `git show <observed-target>:tools/tasks/cli.mjs` and `git show <observed-target>:docs/implementation/harness-v1.1/validation-policy.json` match installed bytes.** Never migrate with an unversioned overlay/policy on the operator's local checkout; if the policy target SHA changes, redo review/approval and dry-run. Keep clients frozen through integration. No dependency/toolchain/security rule is replaced: AGENTS/guardrails retain their original content with v1.1 additions. The overlay also replaces obsolete lifecycle/review/next-task/parallel coordination text and adds correction/validation protocols. Existing 30 skills, provider settings, hooks and CI retain their existing authority; inspect native discovery separately.

## 8 — Back up and read-only dry-run

Keep all participants offline. Preserve the full original operational directory and original-byte state.json/released.jsonl, lock facts, Git ref/worktree inventory, policy/registry/spec identities and human approvals in a private immutable archive outside tracked source. Do not overwrite originals or copy a live SQLite file without its WAL. Before first migration, ensure no existing initialized/populated v1.1 database is being adopted or overwritten.

```sh
node tools/tasks/cli.mjs migrate --dry-run --target-ref refs/heads/dev --observation-ref refs/remotes/origin/dev --api-version 1.1 --json
```

Dry-run reads original legacy inputs without creating a database. Review sourceDigest, targetCommit, diagnostics, all current records, released history and worktrees. Open PR state remains NOT_VERIFIED_REQUIRES_HUMAN_RECONCILIATION until the human settles it. A lock/malformed source/ambiguous active phase/scope conflict/incompatible definition is not repaired automatically. Dry-run is not migration approval.

## 9 — Explicitly authorize and perform migration

Human reviews exact input JSON: command:migrate, unique requestId, targetRef, observationRef, dry-run sourceDigest, HUMAN authorization and exactly one mapping per current legacy record. Use PRESERVE_COMPLETED only with verified ancestry/dependencies; safe verifiable IN_PROGRESS/IMPLEMENTED may use PRESERVE_ACTIVE_PHASE, otherwise HOLD_BLOCKED. All still require reconciliation. Do not edit legacy bytes to make mapping succeed.

Only after explicit **actual migration authorization**:

```sh
node tools/tasks/cli.mjs migrate --input /absolute/private/reviewed-migration.json --api-version 1.1 --json
```

Archive the original receipt, input, sourceDigest and returned backupDirectory. The CLI refuses initialized/populated overwrite, rechecks source/ref/lock before commit, atomically imports projections/history/evidence/receipt and preserves exact source bytes. Backup directory presence alone is not success; a precommit crash may leave an orphan partial backup. Do not delete it or treat it as the committed backup.

## 10 — Verify and reconcile legacy evidence

Run info, status, validate, show/history for every imported task and ready. Verify counts, active scope/workspace reservations, monotonic revisions, released evidence, original/backup byte identity, unchanged Git resources and exactly one receipt/transition per replayed mutation. Expect LEGACY_ATTESTATION/requiresReconciliation for historical completions and **no dependent admission** merely because status says COMPLETED.

Follow LEGACY-RECONCILIATION. The H11-05b narrow command can clear only an eligible completed legacy assignment's gate after approved real policy, independent current-target review/validation and explicit human authorization (including a separate exact-reference visual approval when required). **Stop if any prerequisite is unknown, failed or stale.** Execute individually in dependency order; generic human grants or SQL edits cannot clear the gate. Retain original historical unknowns and archive audit evidence.

## 11 — Explicitly resume manual execution

Only after successful postmigration verification and all needed legacy reconciliation, human authorizes scheduling resume. Follow MANUAL; reserve one eligible task at a time, keep independent snapshots and human gates. Orca/orchestrator is not needed or implemented. No automatic approval, integration or cleanup.

## Ambiguous outcomes and recovery

- Lost response / killed process / committed:true: preserve exact input/requestId/caller-worktree and sidecars; replay the exact operation first. A committed receipt returns unchanged even after revisions advance; it is not current readiness. Inspect status/show/history and Git before further action.
- Precommit crash: SQLite rolls back projected writes/receipts; explicit same-request retry may complete after source/ref/lock revalidation. An empty supported bootstrap DB is not initialized state. Never infer completion from a backup directory.
- Changed source, active old client, unknown worker, SQLite/Git operational failure or incompatible target: keep frozen and reconcile. The rehearsal executes a real old v1 CLI to prove its JSON write causes migrationRequired; v1.1 cannot magically stop an old client.

### Consistent SQLite backup

Only for an existing verified database, use the existing storage backup API, not direct SQL or copying a live main DB. From the reviewed code with participants settled:

```js
import path from 'node:path';
import { openTaskStore } from './tools/tasks/storage.mjs';
const store = openTaskStore({ cwd: process.cwd(), storageMode: 'operational', readOnly: true });
try { await store.backupTo(path.join(store.paths.directory, 'UNIQUE-reviewed-backup.sqlite')); }
finally { store.close(); }
```

Backup is exclusive/no-overwrite and uses Node's SQLite consistent backup API. Record its digest and matching source/ref inventory. This API creates an archive file, not task mutations or alternate evidence registration.

### Deliberate offline restore / rollback

Freeze and positively stop every DB/CLI writer/reader first. Inventory and reconcile **all** postbackup Git/PR/worktree/state effects; obtain explicit restore/rollback approval. Archive the current DB **family** (main/WAL/SHM), new audit history, receipts and original JSON before restoring anything. Restore a verified consistent snapshot to the original repository/common-directory identity, with no stale WAL/SHM beside it; verify info/history/sourceDigest/refs and the known audited state. Never simply replace a live main DB.

Returning to v1 additionally requires explicit reconciliation of all v1.1 work and preserving its immutable audit separately, restoration of the reviewed old CLI/workflow copies across every participant, and a human-approved legacy state that reflects every retained effect. Restoring stale precutover JSON over progressed v1.1 work is unsafe. No automatic rollback is supplied. The fixture rehearsal restores a consistent snapshot offline while retaining the progressed DB as a quarantined audit branch; it does not claim arbitrary progressed product rollback is solved.

## Rehearsal evidence and limits

`tools/tasks/preparation.spec.mjs` applies this exact patch in disposable repositories, uses actual CLI argv from MANUAL, real linked worktrees/fixture remotes and isolated operational-layout SQLite. It covers dry-run, explicit mapping, source/backup bytes, refusal, SIGKILL before commit, SIGKILL after commit before receipt, replay, preserved legacy gates, active/released history, stale old clients and consistent backup/offline restore. The H11-05b disposable reconciliation suite adds current-target source-pinned reports, dependency ordering, visual approval, concurrent requests and pre/postcommit crash replay. Prior H11-01–04 suites retain their deeper constraint/concurrency/race coverage. No real migration, live scheduling freeze, GitHub/Orca, power-loss/filesystem crash or native provider discovery is claimed.
