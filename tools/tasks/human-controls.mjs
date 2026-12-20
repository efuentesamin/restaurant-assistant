import { randomUUID } from 'node:crypto';
import {
    reject,
    normalizeScopes,
    overlaps,
    assertUnambiguousPaths,
    parse,
    parseJson,
    relativePath,
} from './contracts.mjs';
import { persistProjection, appendTransition } from './task-state.mjs';
import {
    candidateSnapshot,
    workspaceGit,
    changedPaths,
    checkScope,
    lineage,
    verifyIntegration,
    validateD08,
    assertUnintegratedCandidate,
} from './lifecycle-git.mjs';
import { executionSpecSchema } from './execution-contracts.mjs';
import { captureExecution } from './execution-evidence.mjs';
import { equalJson } from './validation-policy.mjs';
import {
    captureBundle,
    authorize,
    storeEvidence,
    bundleResult,
    repairDesignInput,
    namedEvidence,
} from './human-evidence.mjs';

export function repairObligations(record) {
    const obligations = new Map(
        (record.integrationFindings ?? []).map((finding) => [finding.id, finding]),
    );
    for (const finding of record.findings ?? [])
        if (finding.severity === 'MEDIUM' && finding.status === 'ACCEPTED')
            obligations.set(finding.id, { ...finding, status: 'OPEN', waiverId: null });
    return [...obligations.values()];
}
export const humanCommands = [
    'block',
    'extend-scope',
    'waive-finding',
    'approve-design',
    'request-human-changes',
    'release',
    'record-repair',
    'reconcile-revert',
];
const invalid = (message) => reject('INVALID_EVIDENCE', message);
const requireState = (record, states) => {
    if (!states.includes(record.status))
        reject('INVALID_TRANSITION', 'Human control not allowed in this phase');
};
const preintegration = (record) => !record.integration && !record.observedIntegration;
function exactCandidate(record, value) {
    if (!value || value !== record.candidateCommit)
        reject('CANDIDATE_MISMATCH', 'Human action requires the exact current candidate');
}
function safeSource(assignment, record, paths) {
    const source = workspaceGit(assignment.workspace, paths);
    if (source.branch() !== record.branch)
        reject('ASSIGNMENT_MISMATCH', 'Original assigned branch must remain intact');
    const head = source.commit('HEAD'),
        status = source.run('status', '--porcelain=v1', '-z', '--untracked-files=all');
    return {
        source,
        head,
        recheck: () => {
            workspaceGit(assignment.workspace, paths);
            if (
                source.commit('HEAD') !== head ||
                source.branch() !== record.branch ||
                source.run('status', '--porcelain=v1', '-z', '--untracked-files=all') !== status
            )
                reject('CANDIDATE_MISMATCH', 'Source changed during human control');
        },
    };
}
function safeDisposition(bundle, record, source, reverting) {
    const safety = bundle.data.safety;
    if (!safety || safety.sourceHead !== source.head || safety.sourceBranch !== record.branch)
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'Current positive worker/effect/PR safety evidence required',
        );
    if (
        safety.pullRequests.some(
            (pr) => !['CLOSED', ...(reverting ? ['MERGED'] : [])].includes(pr.state),
        )
    )
        reject('INTEGRATION_NOT_VERIFIED', 'Open, unknown or merged PR prevents ordinary release');
    if (
        record.pullRequest &&
        !safety.pullRequests.some((pr) =>
            ['repository', 'number', 'headRef', 'baseRef'].every(
                (key) => pr[key] === record.pullRequest[key],
            ),
        )
    )
        reject('INVALID_EVIDENCE', 'Known PR missing from complete disposition inventory');
}
export function applyHumanControl(context, helpers) {
    const {
        db,
        input,
        record,
        assignment,
        frozen,
        paths,
        git,
        meta,
        targetCommit,
        state,
        evidenceBundleFile,
    } = context;
    if (
        !humanCommands.includes(input.command) &&
        !(['resume', 'invalidate-review'].includes(input.command) && record.status === 'BLOCKED')
    )
        return null;
    if (
        !['COORDINATOR', 'HUMAN'].includes(input.actor.role) ||
        (assignment.mode === 'ORCHESTRATED' && input.actor.role !== 'COORDINATOR')
    )
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'Orchestrated human controls require the coordinator role',
        );
    // Blocking suspends work; it must not require a healthy/clean assigned checkout or claim worker cessation.
    const source =
            input.command === 'block'
                ? {
                      head: git.commit(record.branch),
                      recheck: () => {
                          if (git.commit(record.branch) !== source.head)
                              reject('CANDIDATE_MISMATCH', 'Assigned branch changed during block');
                      },
                  }
                : safeSource(assignment, record, paths),
        checks = [source.recheck];
    const bundle = evidenceBundleFile ? captureBundle(evidenceBundleFile, input, git) : null;
    if (bundle) checks.push(bundle.recheck);
    let appliedDecision = null;
    const additionalDecisions = [];
    if (bundle && input.command !== 'record-repair' && bundle.data.repairDesignApprovals.length)
        invalid('Unexpected repair visual approvals');
    if (
        bundle &&
        !['block', 'record-repair'].includes(input.command) &&
        bundle.data.executions.length
    )
        invalid('This operation does not consume executions');
    if (
        bundle &&
        !['record-repair', 'release', 'reconcile-revert'].includes(input.command) &&
        bundle.data.safety !== null
    )
        invalid('Unexpected disposition evidence');
    if (bundle && input.command !== 'reconcile-revert' && bundle.data.restoration !== null)
        invalid('Unexpected restoration evidence');
    const decision = (type) => {
        if (!bundle)
            reject('HUMAN_AUTHORIZATION_REQUIRED', 'Context-bound decision bundle required');
        appliedDecision = authorize(bundle, input, record, type, db);
        return appliedDecision;
    };
    let next = { ...record },
        evidenceId = null;
    const at = new Date().toISOString(),
        revision = input.expectedRevision + 1;
    const artifactIdentities = (refs, artifactRecord = record) => {
        const row = db
            .prepare(
                'SELECT payload_json FROM evidence WHERE evidence_id = ? AND assignment_id = ?',
            )
            .get(artifactRecord.implementationEvidenceId ?? null, input.assignmentId);
        if (!row || !refs.length) invalid('Candidate-bound implementation artifacts required');
        const implementation = JSON.parse(row.payload_json);
        return refs.map((ref) => {
            parse(relativePath, ref, 'INVALID_EVIDENCE');
            const archived = implementation.artifacts.find((artifact) => artifact.ref === ref);
            if (archived)
                return {
                    ref,
                    digest: archived.digest,
                    evidenceId: artifactRecord.implementationEvidenceId,
                };
            const blob = git.blob(artifactRecord.candidateCommit, ref);
            return { ref, objectId: blob.objectId };
        });
    };
    const requireUnmerged = () => {
        if (!preintegration(record))
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Observed integration requires revert reconciliation',
            );
        const pending = (
            source.source.run('diff', '--no-renames', '--name-only', '-z', '--') +
            source.source.run(
                'diff',
                '--cached',
                '--no-renames',
                '--name-only',
                '-z',
                'HEAD',
                '--',
            ) +
            source.source.run('ls-files', '--others', '--exclude-standard', '-z')
        )
            .split('\0')
            .filter(
                (file) => file && record.effectiveScope.some((allowed) => overlaps(file, allowed)),
            );
        if (pending.length) {
            try {
                validateD08(git, record.baseline, record.baseline, targetCommit, pending);
            } catch (error) {
                if (error.code !== 'VALIDATION_STALE') throw error;
                reject(
                    'INTEGRATION_NOT_VERIFIED',
                    'Target history overlaps unpublished source effects; reconciliation is required',
                    { incorporationKind: 'PENDING_PATH_OVERLAP', ...error.details },
                );
            }
        }
        for (const candidate of new Set(
            [source.head, record.candidateCommit, record.predecessorCandidate].filter(
                (value) => value && value !== record.baseline,
            ),
        ))
            assertUnintegratedCandidate(
                git,
                record.baseline,
                candidate,
                targetCommit,
                record.effectiveScope,
            );
    };
    if (input.command === 'block') {
        requireState(record, [
            'IN_PROGRESS',
            'IMPLEMENTED',
            'IN_REVIEW',
            'CHANGES_REQUESTED',
            'REVIEW_APPROVED',
            'INTEGRATED',
        ]);
        if (
            ![
                'HUMAN_RESOLVED',
                'SCOPE_AUTHORIZED',
                'DEPENDENCIES_VALID',
                'REPAIR_RECORDED',
                'REPOSITORY_RECONCILED',
                'DURABLE_DECISION_RECORDED',
                'DESIGN_APPROVED',
            ].includes(input.block.resumeCondition.type)
        )
            invalid('Unknown functional resume condition');
        if (
            [
                'SCOPE_EXTENSION_REQUIRED',
                'SPECIFICATION_AMBIGUOUS',
                'ARCHITECTURE_DECISION_REQUIRED',
                'DESIGN_APPROVAL_REQUIRED',
            ].includes(input.block.reasonCode) &&
            !input.block.resumeCondition.paths.length
        )
            invalid('This functional condition requires exact paths/artifacts');
        if (
            input.block.reasonCode === 'DESIGN_APPROVAL_REQUIRED' &&
            (record.status !== 'REVIEW_APPROVED' ||
                !frozen.definition.policy.mapping.visualApprovalRequired)
        )
            invalid('Visual blocks require an applicable approved-candidate gate');
        next.status = 'BLOCKED';
        next.previousStatus = record.status;
        next.block = {
            ...input.block,
            requiresHuman:
                input.block.requiresHuman || input.block.reasonCode !== 'DEPENDENCY_INVALIDATED',
            previousStatus: record.status,
            blockedFromStatus: record.status,
            blockedRevision: revision,
            repairCountAtBlock: (record.repairs ?? []).length,
        };
        const cause = bundle?.data.decision?.context;
        if (cause) {
            if (
                cause.taskId !== input.taskId ||
                cause.assignmentId !== input.assignmentId ||
                ![input.expectedRevision, revision].includes(cause.taskRevision) ||
                cause.candidateCommit !==
                    (record.candidateCommit ?? record.predecessorCandidate ?? null)
            )
                invalid('Block context does not describe this assignment/candidate/revision');
            const identity = { executionId: cause.executionId, attemptId: cause.attemptId };
            namedEvidence(db, input.assignmentId, identity, 'INVALID_EVIDENCE');
            if (
                input.block.interventionId &&
                input.block.interventionId !== bundle.data.decision.interventionId
            )
                invalid('Block request identity differs from its intervention');
            next.block.interventionId =
                input.block.interventionId ?? bundle.data.decision.interventionId;
            next.block.executionContext = identity;
        }
        if (input.observedIntegration) {
            const observation = input.observedIntegration;
            git.verifySha(observation.candidateCommit);
            git.verifySha(observation.mergeCommit);
            if (
                !lineage(git, targetCommit).includes(observation.mergeCommit) ||
                !git.ancestor(record.baseline, observation.mergeCommit) ||
                !git.ancestor(observation.candidateCommit, source.head)
            )
                reject(
                    'INTEGRATION_NOT_VERIFIED',
                    'Unexpected integration facts do not match local Git',
                );
            if (
                observation.candidateCommit === record.baseline ||
                !git
                    .run('rev-list', '--first-parent', `${record.baseline}..${source.head}`)
                    .trim()
                    .split('\n')
                    .includes(observation.candidateCommit) ||
                !changedPaths(git, record.baseline, observation.candidateCommit).some((file) =>
                    record.effectiveScope.some((allowed) => overlaps(file, allowed)),
                )
            )
                invalid('Observed candidate must be material assigned-source history');
            const contained = git.ancestor(observation.candidateCommit, observation.mergeCommit);
            if (
                !contained &&
                changedPaths(git, observation.candidateCommit, observation.mergeCommit).some(
                    (file) => record.effectiveScope.some((allowed) => overlaps(file, allowed)),
                )
            )
                invalid('Observed target does not contain the reported candidate effects');
            if (observation.pullRequestNumber !== (record.pullRequest?.number ?? null))
                invalid('Observed PR correlation mismatch');
            next.observedIntegration = {
                ...observation,
                parents: git
                    .run('rev-list', '--parents', '-n', '1', observation.mergeCommit)
                    .trim()
                    .split(' ')
                    .slice(1),
                verification: 'GIT_OBSERVED_NOT_AUTHORIZED',
                candidateCorrelation: contained ? 'ANCESTRY' : 'SCOPE_TREE_EQUIVALENCE',
                restorationBaseCommit: record.baseline,
            };
        }
        if (
            record.status === 'INTEGRATED' &&
            input.block.reasonCode === 'INTEGRATION_VALIDATION_FAILED'
        ) {
            if (!bundle || bundle.data.executions.length !== 1)
                invalid('Failed integrated validation requires exactly one execution');
            const entry = bundle.data.executions[0],
                result = bundleResult(entry);
            if (
                result.type !== 'INTEGRATION_VALIDATION' ||
                result.outcome !== 'SUCCEEDED' ||
                result.output.decision !== 'FAILED'
            )
                invalid('A negative functional validation result is required');
            const execution = captureExecution({
                ...context,
                input: { ...input, result },
                executionSpecFile: entry.specFile,
                phase: 'integrationValidation',
            });
            helpers.validationInputs(record, execution);
            if (
                execution.spec.result.path !== entry.resultFile ||
                (record.repairCommits ?? []).some(
                    (commit) => !git.ancestor(commit, execution.snapshot),
                )
            )
                invalid('Failure evidence omits repairs or uses another result path');
            helpers.assertHistoricalFindingIdentities(
                db,
                input.assignmentId,
                result.output.integrationFindings,
            );
            helpers.reviewFindings(
                [],
                result.output.integrationFindings,
                record.waivers ?? [],
                record,
            );
            if ((record.producers ?? []).includes(result.producedBy.id))
                invalid('Validator must be independent');
            verifyIntegration(git, record, record.integration, meta, targetCommit);
            validateD08(
                git,
                record.integration.mergeCommit,
                execution.snapshot,
                targetCommit,
                record.effectiveScope,
            );
            evidenceId = storeEvidence(db, input.assignmentId, execution.archive, entry.evidenceId);
            checks.push(execution.recheck);
            if (
                cause &&
                (cause.executionId !== result.executionId || cause.attemptId !== result.attemptId)
            )
                invalid('Block request context differs from failed validation execution');
            next.block.executionContext = {
                executionId: result.executionId,
                attemptId: result.attemptId,
            };
            next.integrationFindings = result.output.integrationFindings;
            next.failedValidationEvidenceId = evidenceId;
        } else if (bundle?.data.executions.length)
            invalid('Unexpected execution evidence for block');
    } else if (input.command === 'invalidate-review') {
        if (bundle) invalid('Blocked invalidation consumes no decision bundle');
        requireUnmerged();
        exactCandidate(record, input.candidateCommit);
        if (
            !['IMPLEMENTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'REVIEW_APPROVED'].includes(
                record.previousStatus,
            )
        )
            reject('INVALID_TRANSITION', 'No preintegration approval/evidence to invalidate');
        const findings = (record.findings ?? []).map((finding) =>
            finding.status === 'ACCEPTED'
                ? Object.assign({}, finding, { status: 'OPEN', waiverId: null })
                : finding,
        );
        const open = findings.filter((finding) => finding.status === 'OPEN');
        next = {
            ...next,
            previousStatus: 'IN_PROGRESS',
            block: { ...record.block, previousStatus: 'IN_PROGRESS' },
            predecessorCandidate: record.candidateCommit,
            candidateCommit: null,
            pendingExecutionType: open.length ? 'CORRECTION' : 'IMPLEMENTATION',
            findings,
            requiredFindingIds: open.map((finding) => finding.id),
            reviewApproval: null,
            designApproval: null,
            waivers: [],
            blockedCandidateInvalidated: true,
        };
    } else if (input.command === 'resume') {
        if (record.observedIntegration)
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Unauthorized integration cannot resume normal progression',
            );
        let resolution = null;
        if (record.block.requiresHuman) {
            const type =
                record.previousStatus === 'INTEGRATED'
                    ? 'INTEGRATION_FAILURE'
                    : ({
                          SCOPE_EXTENSION_REQUIRED: 'SCOPE_EXTENSION',
                          ARCHITECTURE_DECISION_REQUIRED: 'ARCHITECTURE_DECISION',
                          SPECIFICATION_AMBIGUOUS: 'PRODUCT_DECISION',
                          CORRECTION_LIMIT_REACHED: 'CORRECTION_LIMIT_REACHED',
                          REVIEW_DISPUTE: 'REVIEW_EXCEPTION',
                          DESIGN_APPROVAL_REQUIRED: 'DESIGN_APPROVAL',
                      }[record.block.reasonCode] ?? 'UNEXPECTED_CHANGE');
            const resolved = decision(type);
            resolution = resolved;
            if (
                record.block.interventionId &&
                resolved.interventionId !== record.block.interventionId &&
                !resolved.request.references.includes(
                    `resolves-intervention:${record.block.interventionId}`,
                )
            )
                reject('HUMAN_AUTHORIZATION_REQUIRED', 'Resolution belongs to another block');
        } else if (input.resolution !== null) decision('UNEXPECTED_CHANGE');
        if (
            state.summaries
                .find((task) => task.id === input.taskId)
                ?.ineligibilityReasons.some(
                    (reason) => reason.code === 'DEPENDENCIES_NOT_COMPLETED',
                )
        )
            reject('DEPENDENCIES_NOT_COMPLETED', 'Dependencies still invalid');
        if (
            record.block.reasonCode === 'SCOPE_EXTENSION_REQUIRED' &&
            record.block.resumeCondition.paths.some(
                (file) =>
                    !record.effectiveScope.some(
                        (allowed) => file === allowed || file.startsWith(allowed + '/'),
                    ),
            )
        )
            reject('SCOPE_VIOLATION', 'Requested scope still unauthorized');
        if (
            ['SPECIFICATION_AMBIGUOUS', 'ARCHITECTURE_DECISION_REQUIRED'].includes(
                record.block.reasonCode,
            )
        ) {
            for (const file of record.block.resumeCondition.paths) {
                const blob = git.blob(targetCommit, file);
                if (
                    !blob.content.trim() ||
                    !resolution?.request.references.includes(`git-blob:${file}:${blob.objectId}`)
                )
                    reject(
                        'HUMAN_AUTHORIZATION_REQUIRED',
                        'A context-bound durable specification/ADR decision is required',
                    );
            }
        }
        if (record.block.reasonCode === 'DESIGN_APPROVAL_REQUIRED') {
            const artifacts = artifactIdentities(record.block.resumeCondition.paths);
            if (
                artifacts.some(
                    (artifact) =>
                        !resolution?.request.references.includes(
                            `artifact:${artifact.ref}:${artifact.objectId ?? artifact.digest}`,
                        ),
                )
            )
                reject('HUMAN_AUTHORIZATION_REQUIRED', 'Exact visual artifacts must be approved');
            next.designApproval = {
                candidateCommit: record.candidateCommit,
                artifacts,
                authorization: input.resolution,
            };
        }
        if (record.previousStatus === 'INTEGRATED') {
            if (
                (record.repairs ?? []).length <= record.block.repairCountAtBlock &&
                record.block.reasonCode === 'INTEGRATION_VALIDATION_FAILED'
            )
                reject('REVIEW_REQUIRED', 'Failure requires an authorized reviewed repair');
            verifyIntegration(git, record, record.integration, meta, targetCommit);
        } else {
            requireUnmerged();
            if (!git.ancestor(record.baseline, source.head))
                reject('CANDIDATE_MISMATCH', 'Source no longer descends from reservation baseline');
            checkScope(changedPaths(git, record.baseline, source.head), record.effectiveScope);
            const pending =
                source.source.run('diff', '--no-renames', '--name-only', '-z', 'HEAD', '--') +
                source.source.run('ls-files', '--others', '--exclude-standard', '-z');
            checkScope(
                pending
                    .split('\0')
                    .filter(Boolean)
                    .map((file) => parse(relativePath, file, 'SCOPE_VIOLATION')),
                record.effectiveScope,
            );
            if (record.candidateCommit && record.previousStatus !== 'IN_PROGRESS')
                candidateSnapshot(assignment, record, paths);
        }
        if (
            ![
                'IN_PROGRESS',
                'IMPLEMENTED',
                'IN_REVIEW',
                'CHANGES_REQUESTED',
                'REVIEW_APPROVED',
                'INTEGRATED',
            ].includes(record.previousStatus)
        )
            reject('INVALID_TRANSITION', 'No safe persisted predecessor');
        next.status = record.previousStatus;
        next.block = null;
    } else if (input.command === 'extend-scope') {
        requireState(record, ['IN_PROGRESS', 'BLOCKED']);
        requireUnmerged();
        decision('SCOPE_EXTENSION');
        input.paths.forEach((file) => parse(relativePath, file, 'INVALID_EVIDENCE'));
        if (
            input.paths.some((file) =>
                record.effectiveScope.some(
                    (allowed) => file === allowed || file.startsWith(allowed + '/'),
                ),
            )
        )
            invalid('Only exact additional scope paths may be authorized');
        const scope = normalizeScopes([...record.effectiveScope, ...input.paths]);
        assertUnambiguousPaths([
            ...scope,
            ...state.summaries.flatMap((task) => [...task.scope, ...task.effectiveScope]),
        ]);
        for (const active of state.active)
            if (active.assignment_id !== input.assignmentId) {
                const other = state.tasks.get(active.task_id);
                assertUnambiguousPaths([...scope, ...other.effectiveScope]);
                if (scope.some((a) => other.effectiveScope.some((b) => overlaps(a, b))))
                    reject('SCOPE_CONFLICT', 'Human authorization cannot override active scope');
            }
        next.effectiveScope = scope;
        next.scopeExtensions = [
            ...(record.scopeExtensions ?? []),
            {
                paths: input.paths,
                authorization: input.authorization,
                reason: input.reason,
                revision,
            },
        ];
        next.reviewApproval = null;
        next.designApproval = null;
        next.waivers = [];
        if (record.status === 'BLOCKED' && record.previousStatus !== 'IN_PROGRESS') {
            next.previousStatus = 'IN_PROGRESS';
            next.block = { ...record.block, previousStatus: 'IN_PROGRESS' };
            next.scopeEvidenceInvalidated = true;
            next.predecessorCandidate = record.candidateCommit;
            next.candidateCommit = null;
            next.pendingExecutionType = (record.requiredFindingIds ?? []).length
                ? 'CORRECTION'
                : 'IMPLEMENTATION';
        }
    } else if (input.command === 'waive-finding') {
        requireState(record, ['CHANGES_REQUESTED']);
        requireUnmerged();
        exactCandidate(record, input.candidateCommit);
        decision('REVIEW_EXCEPTION');
        candidateSnapshot(assignment, record, paths);
        const finding = (record.findings ?? []).find((entry) => entry.id === input.findingId);
        if (
            !finding ||
            finding.severity !== 'MEDIUM' ||
            finding.status !== 'OPEN' ||
            record.reviewEvidenceId !== input.reviewEvidenceId
        )
            reject('REVIEW_REQUIRED', 'Only current open MEDIUM findings may be waived');
        if ((record.waivers ?? []).some((waiver) => waiver.findingId === finding.id))
            invalid('Finding already waived');
        next.waivers = [
            ...(record.waivers ?? []),
            {
                waiverId: randomUUID(),
                candidateCommit: input.candidateCommit,
                findingId: finding.id,
                reviewEvidenceId: input.reviewEvidenceId,
                authorization: input.authorization,
            },
        ];
    } else if (input.command === 'approve-design') {
        requireState(record, ['REVIEW_APPROVED']);
        requireUnmerged();
        exactCandidate(record, input.candidateCommit);
        decision('DESIGN_APPROVAL');
        candidateSnapshot(assignment, record, paths);
        if (!frozen.definition.policy.mapping.visualApprovalRequired)
            reject('INVALID_TRANSITION', 'No applicable pinned visual gate');
        const artifacts = artifactIdentities(input.artifactRefs);
        next.designApproval = {
            candidateCommit: record.candidateCommit,
            artifacts,
            authorization: input.authorization,
        };
    } else if (input.command === 'request-human-changes') {
        requireState(record, ['REVIEW_APPROVED']);
        requireUnmerged();
        exactCandidate(record, input.candidateCommit);
        decision('PRODUCT_DECISION');
        candidateSnapshot(assignment, record, paths);
        if (
            input.findings.some((finding) => finding.status !== 'OPEN' || finding.waiverId !== null)
        )
            invalid('Human corrections must be open structured obligations');
        helpers.assertHistoricalFindingIdentities(db, input.assignmentId, input.findings);
        helpers.reviewFindings([], input.findings);
        const incoming = new Map(input.findings.map((finding) => [finding.id, finding]));
        const findings = (record.findings ?? []).map(
            (finding) =>
                incoming.get(finding.id) ??
                (finding.status === 'ACCEPTED'
                    ? Object.assign({}, finding, { status: 'OPEN', waiverId: null })
                    : finding),
        );
        const existing = new Set(findings.map((finding) => finding.id));
        findings.push(...input.findings.filter((finding) => !existing.has(finding.id)));
        helpers.reviewFindings(record.findings ?? [], findings);
        next = {
            ...next,
            status: 'CHANGES_REQUESTED',
            findings,
            reviewApproval: null,
            designApproval: null,
            waivers: [],
            draftRequiredBeforeCorrection: true,
        };
    } else if (input.command === 'release') {
        requireState(record, [
            'IN_PROGRESS',
            'IMPLEMENTED',
            'IN_REVIEW',
            'CHANGES_REQUESTED',
            'REVIEW_APPROVED',
            'BLOCKED',
        ]);
        requireUnmerged();
        decision('CANCELLATION');
        safeDisposition(bundle, record, source, false);
        next.status = 'RELEASED';
    } else if (input.command === 'record-repair') {
        requireState(record, ['BLOCKED']);
        if (
            !record.integration ||
            record.observedIntegration ||
            record.previousStatus !== 'INTEGRATED'
        )
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Only verified ordinary integration may be repaired',
            );
        decision('INTEGRATION_FAILURE');
        candidateSnapshot(assignment, record, paths);
        // A manual repair must not replace a potentially live original writer.
        safeDisposition(bundle, record, source, true);
        const accepted = [],
            expectedIds = new Set();
        let predecessor =
            (record.repairs ?? []).at(-1)?.integration.mergeCommit ??
            record.integration.mergeCommit;
        for (const repair of input.repairs) {
            if (
                (record.repairs ?? []).some(
                    (old) => old.integration.mergeCommit === repair.integration.mergeCommit,
                ) ||
                accepted.some(
                    (old) => old.integration.mergeCommit === repair.integration.mergeCommit,
                )
            )
                invalid('Duplicate repair');
            const chain = lineage(git, targetCommit);
            const parents = git
                .run(
                    'rev-list',
                    '--parents',
                    '-n',
                    '1',
                    git.verifySha(repair.integration.mergeCommit),
                )
                .trim()
                .split(' ')
                .slice(1);
            if (
                parents.length !== 2 ||
                parents[1] !== repair.candidateCommit ||
                !chain.includes(repair.integration.mergeCommit) ||
                !git.ancestor(predecessor, parents[0]) ||
                repair.integration.targetRef !== meta.targetRef ||
                !repair.integration.pullRequestNumber ||
                Date.parse(repair.integration.humanAuthorization.authorizedAt) >
                    Date.parse(repair.integration.mergedAt)
            )
                reject('INTEGRATION_NOT_VERIFIED', 'Invalid authorized repair merge');
            validateD08(git, predecessor, predecessor, parents[0], record.effectiveScope);
            if (
                repair.integration.pullRequestNumber === record.pullRequest?.number ||
                [...(record.repairs ?? []), ...accepted].some(
                    (old) =>
                        old.integration.pullRequestNumber === repair.integration.pullRequestNumber,
                )
            )
                invalid('Repair must use its own distinct PR');
            const files = changedPaths(git, parents[0], repair.integration.mergeCommit);
            checkScope(files, record.effectiveScope);
            if (!files.length || !equalJson(files, [...repair.changedPaths].toSorted()))
                invalid('Repair changed paths do not match Git');
            const reviewEntry = bundle.data.executions.find(
                (entry) => entry.evidenceId === repair.reviewEvidenceId,
            );
            if (!reviewEntry) invalid('Repair needs independent review evidence');
            const reviewResult = bundleResult(reviewEntry);
            const implementationEntry = bundle.data.executions.find((entry) => {
                const result = bundleResult(entry);
                return (
                    result.type === 'IMPLEMENTATION' &&
                    result.outcome === 'SUCCEEDED' &&
                    result.output.candidateCommit === repair.candidateCommit
                );
            });
            if (!implementationEntry || implementationEntry === reviewEntry)
                invalid('Repair implementation evidence missing');
            const implementationResult = bundleResult(implementationEntry);
            if (
                reviewResult.type !== 'REVIEW' ||
                reviewResult.outcome !== 'SUCCEEDED' ||
                reviewResult.output.decision !== 'APPROVED'
            )
                invalid('A successful repair review is required');
            if (Date.parse(reviewResult.finishedAt) > Date.parse(repair.integration.mergedAt))
                invalid('Repair independent review finished after the attested merge');
            // Read the branch from a schema-validated capture, then independently verify its actual identity.
            const { readRegular } = helpers;
            const specSource = readRegular(implementationEntry.specFile),
                spec = parse(
                    executionSpecSchema,
                    parseJson(
                        Buffer.from(specSource.bytesBase64, 'base64').toString('utf8'),
                        'INVALID_EVIDENCE',
                    ),
                    'INVALID_EVIDENCE',
                );
            const repairWorkspace = workspaceGit(spec.workspace.path, paths);
            if (
                repairWorkspace.branch() !== spec.repository.branchRef ||
                [record.branch, meta.targetRef].includes(spec.repository.branchRef)
            )
                invalid('Repair must use its separate manual branch');
            const repairRecord = {
                ...record,
                baseline: parents[0],
                branch: spec.repository.branchRef,
                predecessorCandidate: null,
                candidateCommit: repair.candidateCommit,
            };
            const repairAssignment = { ...assignment, workspace: spec.workspace.path };
            const execution = captureExecution({
                ...context,
                assignment: repairAssignment,
                record: repairRecord,
                input: { ...input, result: implementationResult },
                executionSpecFile: implementationEntry.specFile,
                phase: 'implementation',
            });
            if (
                execution.spec.result.path !== implementationEntry.resultFile ||
                implementationResult.type !== 'IMPLEMENTATION' ||
                !equalJson(execution.spec.inputs, {}) ||
                !git.ancestor(parents[0], repair.candidateCommit)
            )
                invalid('Invalid repair implementation');
            const candidateFiles = changedPaths(git, parents[0], repair.candidateCommit);
            checkScope(candidateFiles, record.effectiveScope);
            if (
                !candidateFiles.length ||
                !equalJson(candidateFiles, [...implementationResult.output.changedPaths].toSorted())
            )
                invalid('Repair implementation changed paths do not match Git');
            if (
                implementationResult.output.pullRequest?.draft !== true ||
                implementationResult.output.pullRequest?.number !==
                    repair.integration.pullRequestNumber ||
                implementationResult.output.pullRequest?.repository !==
                    frozen.definition.policy.pullRequestRepository ||
                implementationResult.output.pullRequest?.headCommit !== repair.candidateCommit ||
                implementationResult.output.pullRequest?.headRef !==
                    repairRecord.branch.slice(11) ||
                implementationResult.output.pullRequest?.baseRef !== meta.targetRef.slice(11) ||
                !equalJson(
                    implementationResult.output.pullRequest,
                    implementationResult.partialEffects.pullRequest,
                )
            )
                invalid('Repair PR correlation mismatch');
            if (
                !bundle.data.safety.pullRequests.some(
                    (pr) =>
                        pr.state === 'MERGED' &&
                        ['repository', 'number', 'headRef', 'baseRef', 'headCommit'].every(
                            (key) => pr[key] === implementationResult.output.pullRequest[key],
                        ),
                )
            )
                invalid('Repair PR missing from the complete merged disposition inventory');
            storeEvidence(
                db,
                input.assignmentId,
                execution.archive,
                implementationEntry.evidenceId,
            );
            checks.push(execution.recheck, () => {
                if (repairWorkspace.branch() !== repairRecord.branch)
                    reject('ASSIGNMENT_MISMATCH', 'Repair branch changed during registration');
            });
            expectedIds.add(implementationEntry.evidenceId);
            const previousFindings = repairObligations(next);
            const review = captureExecution({
                ...context,
                assignment: repairAssignment,
                record: repairRecord,
                input: { ...input, result: reviewResult },
                executionSpecFile: reviewEntry.specFile,
                phase: 'review',
            });
            if (
                review.spec.result.path !== reviewEntry.resultFile ||
                reviewResult.type !== 'REVIEW' ||
                reviewResult.output.decision !== 'APPROVED' ||
                review.snapshot !== repair.candidateCommit ||
                reviewResult.producedBy.id === implementationResult.producedBy.id ||
                (next.producers ?? []).includes(reviewResult.producedBy.id) ||
                !equalJson(review.spec.inputs, {
                    candidateCommit: repair.candidateCommit,
                    implementationEvidenceId: implementationEntry.evidenceId,
                    previousFindings,
                    waivers: [],
                })
            )
                invalid('Repair independent approval is missing or stale');
            helpers.assertHistoricalFindingIdentities(
                db,
                input.assignmentId,
                reviewResult.output.findings,
            );
            if (
                helpers.reviewFindings(previousFindings, reviewResult.output.findings).mandatory
                    .length
            )
                reject('REVIEW_REQUIRED', 'Repair has unresolved mandatory findings');
            storeEvidence(db, input.assignmentId, review.archive, reviewEntry.evidenceId);
            checks.push(review.recheck);
            expectedIds.add(reviewEntry.evidenceId);
            let designApproval = null;
            if (frozen.definition.policy.mapping.visualApprovalRequired) {
                const approvals = bundle.data.repairDesignApprovals.filter(
                    (approval) => approval.candidateCommit === repair.candidateCommit,
                );
                if (approvals.length !== 1)
                    reject(
                        'HUMAN_AUTHORIZATION_REQUIRED',
                        'A distinct candidate-bound repair visual decision is required',
                    );
                const approval = approvals[0],
                    operation = repairDesignInput(input, approval);
                const visual = authorize(
                    { data: { decision: approval.decision } },
                    operation,
                    repairRecord,
                    'DESIGN_APPROVAL',
                    db,
                );
                if (
                    Date.parse(visual.resolution.authorization.authorizedAt) >
                    Date.parse(repair.integration.mergedAt)
                )
                    invalid('Repair visual approval was authorized after the attested merge');
                if (
                    [appliedDecision, ...additionalDecisions].some(
                        (old) => old.interventionId === visual.interventionId,
                    )
                )
                    invalid('Repair visual decisions need distinct intervention identities');
                const artifacts = artifactIdentities(approval.artifactRefs, {
                    ...repairRecord,
                    implementationEvidenceId: implementationEntry.evidenceId,
                });
                designApproval = {
                    candidateCommit: repair.candidateCommit,
                    artifacts,
                    authorization: operation.authorization,
                };
                additionalDecisions.push(visual);
            }
            accepted.push({ ...repair, designApproval });
            next.producers = [...(next.producers ?? []), implementationResult.producedBy.id];
            next.integrationFindings = reviewResult.output.findings;
            next.findings = (next.findings ?? []).map((finding) =>
                finding.severity === 'MEDIUM' && finding.status === 'ACCEPTED'
                    ? Object.assign({}, finding, { status: 'RESOLVED', waiverId: null })
                    : finding,
            );
            predecessor = repair.integration.mergeCommit;
        }
        validateD08(git, predecessor, predecessor, targetCommit, record.effectiveScope);
        if (bundle.data.executions.some((entry) => !expectedIds.has(entry.evidenceId)))
            invalid('Unused repair evidence');
        if (bundle.data.repairDesignApprovals.length !== additionalDecisions.length)
            invalid('Unused or duplicate repair visual approvals');
        next.waivers = [];
        next.designApproval = null;
        next.repairs = [...(record.repairs ?? []), ...accepted];
        next.repairCommits = next.repairs.map((repair) => repair.integration.mergeCommit);
    } else if (input.command === 'reconcile-revert') {
        requireState(record, ['BLOCKED']);
        if (!record.integration && !record.observedIntegration)
            reject('INTEGRATION_NOT_VERIFIED', 'No observed integration to reconcile');
        decision(record.observedIntegration ? 'UNEXPECTED_CHANGE' : 'INTEGRATION_FAILURE');
        safeDisposition(bundle, record, source, true);
        const merges = [
            ...new Set(
                [
                    record.integration?.mergeCommit,
                    record.observedIntegration?.mergeCommit,
                    ...(record.repairCommits ?? []),
                ].filter(Boolean),
            ),
        ];
        if (
            !bundle.data.restoration ||
            !equalJson(
                [...bundle.data.restoration.revertedCommits].toSorted(),
                [...merges].toSorted(),
            )
        )
            invalid(
                'Explicit restoration and dependency safety evidence must name all integrated commits',
            );
        const chain = lineage(git, targetCommit),
            revert = git.verifySha(input.revertCommit),
            index = chain.indexOf(revert);
        if (index < 0 || merges.some((commit) => chain.indexOf(commit) <= index))
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Revert must follow all observed integrations on target',
            );
        const parents = git
            .run('rev-list', '--parents', '-n', '1', revert)
            .trim()
            .split(' ')
            .slice(1);
        const base = record.observedIntegration ? record.baseline : record.integrationBaseCommit;
        if (
            parents.length !== 1 ||
            !changedPaths(git, parents[0], revert).some((file) =>
                record.effectiveScope.some((allowed) => overlaps(file, allowed)),
            ) ||
            changedPaths(git, base, revert).some((file) =>
                record.effectiveScope.some((allowed) => overlaps(file, allowed)),
            )
        )
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Revert does not restore the reserved scope to its preintegration tree',
            );
        validateD08(git, revert, revert, targetCommit, record.effectiveScope);
        next = {
            ...next,
            status: 'RELEASED',
            revertReconciliation: {
                revertCommit: revert,
                restorationBaseCommit: base,
                restoration: bundle.data.restoration,
                authorization: input.authorization,
            },
        };
    }
    if (bundle)
        evidenceId = storeEvidence(db, input.assignmentId, {
            kind: appliedDecision ? 'APPLIED_HUMAN_EVIDENCE' : 'FUNCTIONAL_BLOCK_EVIDENCE',
            source: bundle.source,
            data: bundle.data,
            verifiedGit: { sourceHead: source.head, targetCommit },
            externalFacts: 'COOPERATIVE_ATTESTATIONS_NOT_PROVIDER_OR_GITHUB_VERIFICATION',
        });
    next.appliedDecisions = [
        ...(record.appliedDecisions ?? []),
        ...additionalDecisions.map((approval) => ({
            interventionId: approval.interventionId,
            interventionRevision: approval.revision,
            operation: 'approve-design',
            candidateCommit: approval.context.candidateCommit,
            evidenceId,
            revision,
        })),
        ...(appliedDecision
            ? [
                  {
                      interventionId: bundle.data.decision.interventionId,
                      interventionRevision: bundle.data.decision.revision,
                      operation: input.command,
                      evidenceId,
                      revision,
                  },
              ]
            : []),
    ];
    persistProjection(db, input.taskId, revision, next);
    if (next.status === 'RELEASED')
        db.prepare('UPDATE assignments SET ended_at = ? WHERE assignment_id = ?').run(
            at,
            input.assignmentId,
        );
    appendTransition(db, {
        taskId: input.taskId,
        assignmentId: input.assignmentId,
        revision,
        operation: input.command,
        payload: {
            actor: input.actor,
            from: record.status,
            status: next.status,
            input,
            evidenceId,
        },
        at,
    });
    return {
        response: {
            taskId: input.taskId,
            assignmentId: input.assignmentId,
            revision,
            status: next.status === 'RELEASED' ? 'PENDING' : next.status,
            evidenceId,
        },
        recheck: () => {
            for (const check of checks) check();
        },
    };
}
