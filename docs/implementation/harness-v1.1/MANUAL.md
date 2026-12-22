# Manual operation · Harness v1.1 preparation

**Inactive release documentation.** Run these commands only in a disposable rehearsal or after separately authorized overlay application. Restaurant Platform still defaults to v1.0. No Orca, Harness Orchestrator, gh or external provider is needed. `bun run task` remains the same entrypoint alias.

## Quick path

1. Inspect `info/status/validate/ready/next`; read the task and approved frozen policy. Do not initialize over legacy input.
2. Human authorizes assignment and any Git worktree/branch/commit actions. Reserve an explicit ID on the reported targetCommit.
3. Construct and validate an immutable spec **before execution**, in a private attempt directory outside **every linked worktree**. Implement within scope and run the actual required commands on final committed snapshot.
4. Publish the result with the existing no-replace publisher; register implemented from the assigned worktree.
5. Start review; independently pin another clean worktree to exact candidate, run review checks and publish approval or findings. Corrections retain assignment/branch/PR; resume, new CORRECTION execution, fresh implementation and independent rereview.
6. Apply exact candidate-bound human gates; withheld approval means wait, not bypass. Human alone merges using two-parent merge-commit, preserving exact candidate.
7. Record integration, independently validate the merged snapshot using the original integration base and all repairs, then register complete. Only now may dependencies become eligible.

In MANUAL mode a PR is optional. In ORCHESTRATED mode the coordinator records transitions and PR metadata is mandatory; the agent only publishes results. Simulated PR facts in tests are not GitHub verification. Never automatically approve, merge, reset or remove worktrees.

## Shell variables and exact mutation binding

Set TASK to the explicit task ID. INPUT is an absolute regular JSON file outside checkouts (or explicitly use `--input -` with JSON stdin). SPEC and BUNDLE are absolute regular sidecar paths outside **all** linked worktrees. Commands below are executable templates, not self-authorizing actions. The tests substitute these variables and execute these exact argument lists against the applied overlay.

Initial reserve input is `{"command":"reserve","requestId":"unique-reservation","taskId":"TASK-ID","owner":"operator-id","mode":"MANUAL","targetCommit":"FULL_REPORTED_TARGET_SHA"}`.
For later mutations use the current `show`: command, taskId, requestId, assignmentId, expectedRevision, actor plus the approved operation-specific fields. Result registration embeds the **entire same parsed ExecutionResult** in `result`, not a pathname or prose. CLI argv/payload command and taskId must agree. Do not reuse a requestId for a new operation.

<!-- harness-command: info -->
```sh
node tools/tasks/cli.mjs info --api-version 1.1 --json
```

<!-- harness-command: status -->
```sh
node tools/tasks/cli.mjs status --api-version 1.1 --json
```

<!-- harness-command: show -->
```sh
node tools/tasks/cli.mjs show "$TASK" --api-version 1.1 --json
```

<!-- harness-command: next -->
```sh
node tools/tasks/cli.mjs next --api-version 1.1 --json
```

<!-- harness-command: ready -->
```sh
node tools/tasks/cli.mjs ready --api-version 1.1 --json
```

<!-- harness-command: history -->
```sh
node tools/tasks/cli.mjs history "$TASK" --api-version 1.1 --json
```

<!-- harness-command: validate -->
```sh
node tools/tasks/cli.mjs validate --api-version 1.1 --json
```

<!-- harness-command: init -->
```sh
node tools/tasks/cli.mjs init --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: reserve -->
```sh
node tools/tasks/cli.mjs reserve "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: migrate -->
```sh
node tools/tasks/cli.mjs migrate --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: migrate-dry-run -->
```sh
node tools/tasks/cli.mjs migrate --dry-run --api-version 1.1 --json
```

<!-- harness-command: implemented -->
```sh
node tools/tasks/cli.mjs implemented "$TASK" --input "$INPUT" --execution-spec "$SPEC" --api-version 1.1 --json
```

<!-- harness-command: start-review -->
```sh
node tools/tasks/cli.mjs start-review "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: request-changes -->
```sh
node tools/tasks/cli.mjs request-changes "$TASK" --input "$INPUT" --execution-spec "$SPEC" --api-version 1.1 --json
```

<!-- harness-command: approve-review -->
```sh
node tools/tasks/cli.mjs approve-review "$TASK" --input "$INPUT" --execution-spec "$SPEC" --api-version 1.1 --json
```

<!-- harness-command: resume -->
```sh
node tools/tasks/cli.mjs resume "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: invalidate-review -->
```sh
node tools/tasks/cli.mjs invalidate-review "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: integrated -->
```sh
node tools/tasks/cli.mjs integrated "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: complete -->
```sh
node tools/tasks/cli.mjs complete "$TASK" --input "$INPUT" --execution-spec "$SPEC" --api-version 1.1 --json
```

<!-- harness-command: block -->
```sh
node tools/tasks/cli.mjs block "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: extend-scope -->
```sh
node tools/tasks/cli.mjs extend-scope "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: waive-finding -->
```sh
node tools/tasks/cli.mjs waive-finding "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: approve-design -->
```sh
node tools/tasks/cli.mjs approve-design "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: request-human-changes -->
```sh
node tools/tasks/cli.mjs request-human-changes "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: release -->
```sh
node tools/tasks/cli.mjs release "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: record-repair -->
```sh
node tools/tasks/cli.mjs record-repair "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: reconcile-revert -->
```sh
node tools/tasks/cli.mjs reconcile-revert "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: reconcile-legacy-completion -->
```sh
node tools/tasks/cli.mjs reconcile-legacy-completion "$TASK" --input "$INPUT" --legacy-audit "$AUDIT" --api-version 1.1 --json
```

Reconcile only an imported, ended, COMPLETED legacy assignment. `AUDIT` is an absolute versioned `legacy-completion-audit.schema.json` file outside all linked worktrees and contains the **exact mutation**. Its review and validation must independently inspect the current observed target commit, with current approved spec/policy and nonempty command reports; the comparison base is the repository first-parent root, **not** a fabricated historical implementation base. The separate exact-reference visual human approval is mandatory when the current policy requires it. Unknown/failed/empty/stale evidence leaves `requiresReconciliation` set and dependents ineligible. See [LEGACY-RECONCILIATION.md](LEGACY-RECONCILIATION.md); current v1.0 operational CLI remains installed until separately authorized cutover.

<!-- harness-command: resume-correction -->
```sh
node tools/tasks/cli.mjs resume "$TASK" --input "$INPUT" --api-version 1.1 --json
```

<!-- harness-command: block-evidence -->
```sh
node tools/tasks/cli.mjs block "$TASK" --input "$INPUT" --evidence-bundle "$BUNDLE" --api-version 1.1 --json
```

<!-- harness-command: invalidate-review-blocked -->
```sh
node tools/tasks/cli.mjs invalidate-review "$TASK" --input "$INPUT" --api-version 1.1 --json
```

Blocked `invalidate-review` explicitly revokes stale candidate/review evidence while retaining the functional block. It consumes **no** decision bundle; use the current assignment, revision, candidate commit and a reason in the mutation. The distinct human resolution required to resume the block still uses `--evidence-bundle FILE`.

During development, append `--development NAME` to every command, without changing payload shapes. Development migration reads only NAME/legacy; operational migration reads the original common-directory JSON files. For a separately authorized operational migration dry-run, use `--target-ref refs/heads/dev --observation-ref refs/remotes/origin/dev` **after fetching and verifying** that remote observation. `refs/heads/dev` alone is not proof of remote freshness. Include the same approved targetRef and observationRef in the reviewed `init` or `migrate --input` payload as applicable. No query or ordinary mutation initializes a missing operational database.

## Construct the immutable execution spec

Create ATTEMPT outside checkouts with mode 0700. Save current `show TASK --json` as SHOW. Set TYPE to IMPLEMENTATION, CORRECTION, REVIEW or INTEGRATION_VALIDATION; WORKSPACE is the authorized source or independent exact snapshot workspace; SNAPSHOT is the registered candidate or integrated validation SHA (not needed for own implementation launch); SPEC is ATTEMPT/spec.json. This snippet reuses implemented schema/policy/Git helpers and does not write coordination state.

<!-- harness-snippet: make-spec -->
```js
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { gitContext } from './tools/tasks/git-context.mjs';
import { sha256 } from './tools/tasks/execution-evidence.mjs';
import { specCriteria, specRequirements } from './tools/tasks/validation-policy.mjs';
import { executionSpecSchema } from './tools/tasks/execution-contracts.mjs';
const e = process.env, shown = JSON.parse(fs.readFileSync(e.SHOW, 'utf8')).data;
const record = shown.task.record, frozen = shown.assignment;
const own = ['IMPLEMENTATION', 'CORRECTION'].includes(e.TYPE);
const phase = own ? 'implementation' : e.TYPE === 'REVIEW' ? 'review' : 'integrationValidation';
const git = gitContext(process.cwd()), resolved = frozen.definition.policy.resolved;
const spec = {
  schemaVersion: 1, executionId: randomUUID(), attemptId: randomUUID(), type: e.TYPE, mode: record.mode,
  task: { id: shown.task.id, assignmentId: record.assignmentId, expectedRevision: shown.task.revision,
    registryCommit: frozen.baseline, specPath: frozen.definition.task.specIdentity.path,
    specDigest: sha256(git.blob(frozen.baseline, frozen.definition.task.specIdentity.path).content),
    criteria: specCriteria(resolved, phase) },
  repository: { targetRef: frozen.targetRef, baselineCommit: record.baseline, branchRef: record.branch },
  workspace: { path: fs.realpathSync(e.WORKSPACE), expectedHead: own ? (record.predecessorCandidate ?? record.baseline) : e.SNAPSHOT },
  scope: { allowedPaths: record.effectiveScope },
  authorization: { modifyFiles: own, createCommits: own, pushAssignedBranch: own && record.mode === 'ORCHESTRATED',
    createDraftPullRequest: e.TYPE === 'IMPLEMENTATION' && record.mode === 'ORCHESTRATED' && !record.pullRequest,
    updateDraftPullRequest: own && record.mode === 'ORCHESTRATED', mergePullRequest: false,
    extendScope: false, forcePush: false, modifyTarget: false, approvePullRequest: false, markReady: false },
  validation: { policyCommit: frozen.baseline, policyDigest: sha256(git.blob(frozen.baseline, frozen.policyIdentity.path).content),
    requirements: specRequirements(resolved, phase) },
  result: { schemaVersion: 1, path: path.join(fs.realpathSync(e.ATTEMPT), 'result.json') },
  inputs: e.TYPE === 'IMPLEMENTATION' ? {} : e.TYPE === 'CORRECTION'
    ? { candidateCommit: record.predecessorCandidate, reviewEvidenceId: record.reviewEvidenceId, correctionRound: record.correctionRound,
        requiredFindingIds: record.requiredFindingIds, findings: record.findings, pullRequest: record.pullRequest }
    : e.TYPE === 'REVIEW' ? { candidateCommit: record.candidateCommit, implementationEvidenceId: record.implementationEvidenceId,
        previousFindings: record.findings ?? [], waivers: record.waivers ?? [] }
    : { candidateCommit: record.candidateCommit, mergeCommit: record.integration.mergeCommit, validationCommit: e.SNAPSHOT,
        integrationBaseCommit: record.integrationBaseCommit, repairCommits: record.repairCommits ?? [],
        implementationEvidenceId: record.implementationEvidenceId, reviewEvidenceId: record.reviewEvidenceId },
  recovery: null
};
executionSpecSchema.parse(spec);
fs.writeFileSync(e.SPEC, JSON.stringify(spec, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
```

Execute a saved snippet with `node --input-type=module < snippet.mjs` from the repository root, exporting the named variables first. Validate actual HEAD/status/branch and permissions before executing. Spec hash is SHA-256 of **exact spec source bytes**, not canonical JSON. An amended spec requires a new attempt and fresh evidence.

## Publish actual result, then register

Construct DRAFT as a complete ExecutionResult against `tools/tasks/schemas/execution-result.schema.json`. Preserve spec execution/attempt/type/task/assignment/revision, actual producer role/identity, exact final snapshot, checks, criteria, findings and partial effects. Requirements/check commands come from frozen policy via `expectedCommand`; record actual cwd, exit status and artifacts. No automatic PASSED filler is supplied. Execution SUCCEEDED can carry functional CHANGES_REQUESTED or integrated FAILED; inability to check is not approval. Use positive result registration only when all required evidence actually passes.

<!-- harness-snippet: publish-result -->
```js
import fs from 'node:fs';
import { sha256, publishExecutionResult } from './tools/tasks/execution-evidence.mjs';
const spec = JSON.parse(fs.readFileSync(process.env.SPEC, 'utf8'));
const result = JSON.parse(fs.readFileSync(process.env.DRAFT, 'utf8'));
result.specDigest = sha256(fs.readFileSync(process.env.SPEC));
await publishExecutionResult(spec.result.path, result);
```

The publisher claims/fsyncs a temporary file then publishes without replacement. Existing final results and abandoned claims fail closed. Preserve the attempt directory; do not overwrite, delete a claim or assume a provider stopped. Embed the published JSON unchanged in the mutation and pass the corresponding SPEC.

## Human decisions: use the existing bundle schema

BUNDLE has schemaVersion:1, the **complete exact normalized mutation**, nullable decision, executions:[], repairDesignApprovals:[], nullable safety and restoration. Validate with `evidenceBundleSchema.parse`. Human grants require DECIDED human-intervention documents bound to task/assignment/revision/candidate, intervention revision, exact authorization/action/parameters and the canonical mutation reference below. Unused arrays are empty and unused fields null, never inferred.

<!-- harness-snippet: mutation-reference -->
```js
import fs from 'node:fs';
import { inputs, parse } from './tools/tasks/contracts.mjs';
import { mutationReference } from './tools/tasks/human-evidence.mjs';
const raw = JSON.parse(fs.readFileSync(process.env.INPUT, 'utf8'));
console.log(mutationReference(parse(inputs[raw.command], raw)));
```

Put that printed `mutation-sha256:...` in decision.request.references. This reuses the existing canonical JSON implementation; no new payload-generation helper or alternate API is introduced. Artifact refs are exact `git-blob:path:object-id` or `artifact:ref:digest` as applicable, not unverified display labels. A successor intervention explicitly references `resolves-intervention:ORIGINAL-ID`.

- Scope block: block with SCOPE_EXTENSION_REQUIRED and SCOPE_AUTHORIZED condition; extend-scope with exact human paths; fresh blocked resume must match the grant/cause/current revision. Scope overlap remains forbidden even with human consent.
- Waiver-only rereview: only current MEDIUM finding/candidate/review may be waived. Then start-review and independent unchanged-candidate review; do not create a correction round.
- Human changes: request-human-changes carries structured obligations. Coordinator returns existing PR to Draft **before** correction; resume without inventing closure, then correct and rereview independently.
- Negative integrated validation: use block-evidence with result execution entry, typed failure and failed criteria/checks. Retain ownership; record separately reviewed human-authorized repair and applicable distinct visual approval **no later than repair merge**, then fresh resume and validation including every repair.
- Release: safeRelease's four literal true declarations require current positive worker/source/effect/complete PR inventory in safety. Unknown/cancellation intent is insufficient. Observed or ambiguous integration requires explicit block/revert reconciliation, not release.
- Reconcile-revert: actual verified target revert plus full known integration/repair set, semanticRestored/dependenciesSafe and evidence refs. This records human restoration; it does not execute Git revert or remove resources.
- Legacy reconciliation is **not available** through any generic grant/resume/repair; see the proposed extension and stop.

## Human-authorized merge input

After applicable technical/visual gates and explicit human authorization, the human uses merge-commit strategy. `integrated` takes candidateCommit plus integration:{method:"MERGE_COMMIT", mergeCommit, targetRef, pullRequestNumber:null-or-correlated-number, mergedAt, humanAuthorization:{interventionId,authorizedBy:{role:"HUMAN",id},authorizedAt,reason}}. Authorization cannot be after mergedAt. The target merge must have exactly two parents, with the approved candidate as second parent; a later merge cannot legitimize earlier unregistered squash/cherry-pick effects. The CLI never merges.

## Replay and ambiguity

Replay the **same mutation and requestId from the same caller worktree**. Immutable receipts precede mutable eligibility; old receipt is not current readiness. A supplied existing bundle is compared canonically with the archived bundle: formatting may change, semantics may not. Missing spec/result/bundle/artifact source files do not prevent receipt retrieval; referenced mutable files are not reevaluated. Conflicting requests return IDEMPOTENCY_CONFLICT; stale expectedRevision returns REVISION_CONFLICT.

After a lost response, process interruption or committed:true error, preserve all resources and replay first, then inspect show/history/status and actual Git. Do not invent a new requestId or repeat external mutation. Never retry a writer whose outcome/cessation is unknown. CLI/SQLite receipts cannot prove external provider or PR truth.
