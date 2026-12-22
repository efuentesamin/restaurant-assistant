import { randomUUID } from 'node:crypto';
import { canonicalJson } from './storage.mjs';
import { reject, parse, relativePath } from './contracts.mjs';
import { assertAssignmentRevision, persistProjection, appendTransition } from './task-state.mjs';
import { captureExecution, sha256 } from './execution-evidence.mjs';
import {
    candidateSnapshot,
    changedPaths,
    checkScope,
    verifyIntegration,
    validateD08,
    workspaceGit,
    assertUnintegratedCandidate,
} from './lifecycle-git.mjs';
import { equalJson } from './validation-policy.mjs';
import { applyHumanControl } from './human-controls.mjs';
import { readRegular } from './execution-evidence.mjs';

const requireState = (record, states) => {
    if (!states.includes(record.status))
        reject('INVALID_TRANSITION', 'Command not allowed in current phase', {
            status: record.status,
            expected: states,
        });
};
const invalid = (message) => reject('INVALID_EVIDENCE', message);
const noRecheck = () => {};
function coordinator(input) {
    if (!['COORDINATOR', 'HUMAN'].includes(input.actor.role))
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Coordinator/human role required');
}
function registeredCandidate(record, value) {
    if (!value || value !== record.candidateCommit)
        reject('CANDIDATE_MISMATCH', 'Exact registered candidate required');
}
function pullRequest(record, candidate, result, meta, mandatory, expectedRepository) {
    const pr = result.output.pullRequest;
    if (mandatory && !pr) invalid('Orchestrated implementation requires correlated draft PR');
    if (
        pr &&
        (pr.repository !== expectedRepository ||
            pr.headCommit !== candidate ||
            pr.headRef !== record.branch.slice('refs/heads/'.length) ||
            pr.baseRef !== meta.targetRef.slice('refs/heads/'.length) ||
            !pr.draft)
    )
        invalid('PR head/base/commit/draft mismatch');
    if (!equalJson(result.partialEffects.pullRequest, pr))
        invalid('Partial PR effects disagree with implementation output');
    if (record.pullRequest !== undefined) {
        const before = record.pullRequest;
        if (
            before === null
                ? pr !== null
                : !pr ||
                  ['repository', 'number', 'headRef', 'baseRef'].some(
                      (key) => before[key] !== pr[key],
                  )
        )
            invalid('Correction/invalidation must retain PR identity');
    }
    return pr;
}
function assertFindingObligation(old, current) {
    for (const key of ['severity', 'category', 'description', 'impact', 'requiredAction'])
        if (old[key] !== current[key]) invalid('Existing finding obligation was rewritten');
}
function assertHistoricalFindingIdentities(db, assignmentId, incoming) {
    if (!incoming.length) return;
    const byId = new Map(incoming.map((finding) => [finding.id, finding]));
    for (const row of db
        .prepare('SELECT payload_json FROM evidence WHERE assignment_id = ?')
        .all(assignmentId)) {
        const archived = JSON.parse(row.payload_json),
            output = archived.result?.output;
        for (const old of [
            ...(output?.findings ?? []),
            ...(output?.integrationFindings ?? []),
            ...(archived.kind === 'APPLIED_HUMAN_EVIDENCE'
                ? (archived.data.mutation.findings ?? [])
                : []),
        ]) {
            const current = byId.get(old.id);
            if (current) assertFindingObligation(old, current);
        }
    }
}
function validationInputs(record, execution) {
    if (
        execution.result.output.candidateCommit !== record.candidateCommit ||
        execution.result.output.mergeCommit !== record.integration.mergeCommit ||
        !equalJson(execution.spec.inputs, {
            candidateCommit: record.candidateCommit,
            mergeCommit: record.integration.mergeCommit,
            validationCommit: execution.snapshot,
            integrationBaseCommit: record.integrationBaseCommit,
            repairCommits: record.repairCommits ?? [],
            implementationEvidenceId: record.implementationEvidenceId,
            reviewEvidenceId: record.reviewEvidenceId,
        })
    )
        invalid('Validation integration/repair/evidence inputs differ from recorded facts');
}
function reviewFindings(previous, incoming, waivers = [], record = null) {
    if (new Set(incoming.map((finding) => finding.id)).size !== incoming.length)
        invalid('Duplicated finding identity');
    const byId = new Map(incoming.map((finding) => [finding.id, finding]));
    for (const old of previous) {
        const current = byId.get(old.id);
        if (!current) invalid('Previous finding was omitted');
        assertFindingObligation(old, current);
    }
    const ranks = { LOW: 0, MEDIUM: 1, HIGH: 2, BLOCKER: 3 };
    function resolved(finding, seen = new Set()) {
        if (seen.has(finding.id)) invalid('Cyclic finding supersession');
        if (finding.status !== 'SUPERSEDED' && finding.supersededBy !== null)
            invalid('Unexpected replacement finding');
        if (
            finding.status === 'ACCEPTED' &&
            finding.severity === 'LOW' &&
            finding.waiverId === null
        )
            return true;
        if (finding.status === 'ACCEPTED' && ['HIGH', 'BLOCKER'].includes(finding.severity))
            reject('REVIEW_REQUIRED', 'BLOCKER/HIGH findings cannot be waived');
        if (
            finding.status === 'ACCEPTED' &&
            finding.severity === 'MEDIUM' &&
            record &&
            waivers.some(
                (waiver) =>
                    waiver.waiverId === finding.waiverId &&
                    waiver.findingId === finding.id &&
                    waiver.candidateCommit === record.candidateCommit,
            )
        )
            return true;
        if (finding.status === 'ACCEPTED' || finding.waiverId !== null)
            reject(
                'HUMAN_AUTHORIZATION_REQUIRED',
                'MEDIUM acceptance requires a current applied human waiver; no client-supplied acceptance',
            );
        if (finding.status === 'SUPERSEDED') {
            const replacement = byId.get(finding.supersededBy);
            if (
                !replacement ||
                replacement.category !== finding.category ||
                replacement.requiredAction !== finding.requiredAction ||
                ranks[replacement.severity] < ranks[finding.severity]
            )
                invalid('Supersession must retain an equivalent obligation');
            return resolved(replacement, new Set([...seen, finding.id]));
        }
        return finding.status === 'RESOLVED';
    }
    for (const finding of incoming)
        if (finding.location) parse(relativePath, finding.location.path, 'INVALID_EVIDENCE');
    const open = incoming.filter((finding) => !resolved(finding));
    return { open, mandatory: open.filter((finding) => finding.severity !== 'LOW') };
}
export function applyLifecycle({
    db,
    input,
    executionSpecFile,
    evidenceBundleFile,
    paths,
    git,
    meta,
    targetCommit,
    state,
}) {
    const row = assertAssignmentRevision(
        db,
        input.taskId,
        input.assignmentId,
        input.expectedRevision,
    );
    const record = JSON.parse(row.projection_json);
    const assignment = db
        .prepare('SELECT * FROM assignments WHERE assignment_id = ?')
        .get(input.assignmentId);
    if (!assignment || assignment.ended_at !== null || record.requiresReconciliation)
        reject('ASSIGNMENT_MISMATCH', 'Active reconciled assignment required');
    const frozen = JSON.parse(assignment.definition_json);
    const definition = frozen.definition;
    const human = applyHumanControl(
        {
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
        },
        { reviewFindings, assertHistoricalFindingIdentities, validationInputs, readRegular },
    );
    if (human) return human;
    if (evidenceBundleFile)
        reject('INVALID_ARGUMENT', 'This mutation does not accept an evidence bundle', {}, 2);
    if (
        state.summaries
            .find((task) => task.id === input.taskId)
            ?.ineligibilityReasons.some((reason) => reason.code === 'DEPENDENCIES_NOT_COMPLETED')
    )
        reject('DEPENDENCIES_NOT_COMPLETED', 'Transitive dependency no longer valid');
    if (
        definition.task.dependencies.some((id) => {
            const task = state.tasks.get(id);
            return (
                task?.status !== 'COMPLETED' ||
                task.requiresReconciliation ||
                !task.validatedCommit ||
                !git.ancestor(task.validatedCommit, targetCommit)
            );
        })
    )
        reject('DEPENDENCIES_NOT_COMPLETED', 'Dependencies no longer valid');
    if (record.mode !== assignment.mode) invalid('Projection/assignment mode mismatch');
    const priorCandidate = record.candidateCommit ?? record.predecessorCandidate;
    if (!['integrated', 'complete'].includes(input.command) && priorCandidate)
        assertUnintegratedCandidate(
            git,
            record.baseline,
            priorCandidate,
            targetCommit,
            record.effectiveScope,
        );
    if (assignment.mode === 'ORCHESTRATED' && input.actor.role !== 'COORDINATOR')
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Only coordinator records orchestrated transitions');
    let next = { ...record },
        execution,
        recheck = noRecheck,
        evidenceId = null;
    const at = new Date().toISOString(),
        revision = row.revision + 1;
    if (input.command === 'implemented') {
        requireState(record, ['IN_PROGRESS']);
        const expectedType = record.pendingExecutionType ?? 'IMPLEMENTATION';
        if (input.result.type !== expectedType) invalid('Wrong implementation/correction stage');
        const candidate = git.verifySha(input.result.output.candidateCommit);
        if (git.ancestor(candidate, targetCommit))
            reject(
                'INTEGRATION_NOT_VERIFIED',
                'Candidate already integrated before evidence registration',
            );
        if (paths.workspace !== assignment.workspace)
            reject('ASSIGNMENT_MISMATCH', 'Register implementation from assigned worktree');
        candidateSnapshot(assignment, record, paths, candidate);
        if (!git.ancestor(record.baseline, candidate))
            reject('INVALID_BASELINE', 'Candidate does not contain frozen baseline');
        assertUnintegratedCandidate(
            git,
            record.baseline,
            candidate,
            targetCommit,
            record.effectiveScope,
        );
        const files = changedPaths(git, record.baseline, candidate);
        if (
            !files.length ||
            candidate === record.predecessorCandidate ||
            (record.predecessorCandidate &&
                !changedPaths(git, record.predecessorCandidate, candidate).length)
        )
            invalid('Candidate must contain nonempty new changes');
        if (record.predecessorCandidate && !git.ancestor(record.predecessorCandidate, candidate))
            reject('CANDIDATE_MISMATCH', 'Correction cannot rewrite previous candidate history');
        checkScope(files, record.effectiveScope);
        if (!equalJson([...input.result.output.changedPaths].toSorted(), files))
            invalid('Reported changed paths differ from Git (both rename paths required)');
        const pr = pullRequest(
            record,
            candidate,
            input.result,
            meta,
            assignment.mode === 'ORCHESTRATED',
            definition.policy.pullRequestRepository,
        );
        execution = captureExecution({
            db,
            input,
            executionSpecFile,
            assignment,
            record,
            frozen,
            paths,
            git,
            phase: 'implementation',
        });
        if (
            !equalJson(
                execution.spec.inputs,
                expectedType === 'CORRECTION'
                    ? {
                          candidateCommit: record.predecessorCandidate,
                          reviewEvidenceId: record.reviewEvidenceId,
                          correctionRound: record.correctionRound,
                          requiredFindingIds: record.requiredFindingIds,
                          findings: record.findings,
                          pullRequest: record.pullRequest,
                      }
                    : {},
            )
        )
            invalid('Correction obligations/predecessor/PR differ from registered review');
        if (record.pullRequest && execution.spec.authorization.createDraftPullRequest)
            invalid('Existing PR must not be recreated');
        const dispositions = input.result.output.resolvedFindings;
        if (
            new Set(dispositions.map((entry) => entry.findingId)).size !== dispositions.length ||
            dispositions.some(
                (entry) => !(record.requiredFindingIds ?? []).includes(entry.findingId),
            ) ||
            (record.requiredFindingIds ?? []).some(
                (id) => !dispositions.some((entry) => entry.findingId === id),
            )
        )
            invalid('Missing/duplicate/unknown finding disposition');
        next = {
            ...next,
            status: 'IMPLEMENTED',
            candidateCommit: candidate,
            pullRequest: pr,
            implementationEvidenceId: null,
            reviewApproval: null,
            designApproval: null,
            waivers: [],
            producers: [...(record.producers ?? []), input.result.producedBy.id],
        };
        recheck = () => {
            execution.recheck();
            candidateSnapshot(assignment, next, paths);
        };
    } else if (input.command === 'start-review') {
        coordinator(input);
        requireState(record, ['IMPLEMENTED', 'CHANGES_REQUESTED']);
        if (record.status === 'CHANGES_REQUESTED') {
            let currentGrant = false;
            const hypothetical = (record.findings ?? []).map((finding) => {
                const waiver = (record.waivers ?? []).find(
                    (entry) =>
                        entry.findingId === finding.id &&
                        entry.candidateCommit === record.candidateCommit &&
                        entry.reviewEvidenceId === record.reviewEvidenceId,
                );
                if (finding.status !== 'OPEN' || finding.severity !== 'MEDIUM' || !waiver)
                    return finding;
                currentGrant = true;
                return Object.assign({}, finding, {
                    status: 'ACCEPTED',
                    waiverId: waiver.waiverId,
                });
            });
            // This only establishes eligibility for an independent rereview; no finding is closed here.
            if (
                !currentGrant ||
                reviewFindings([], hypothetical, record.waivers ?? [], record).mandatory.length
            )
                reject(
                    'HUMAN_AUTHORIZATION_REQUIRED',
                    'Only current MEDIUM waivers permit waiver-only rereview',
                );
        }
        registeredCandidate(record, input.candidateCommit);
        candidateSnapshot(assignment, record, paths);
        next = { ...next, status: 'IN_REVIEW' };
        recheck = () => candidateSnapshot(assignment, record, paths);
    } else if (['request-changes', 'approve-review'].includes(input.command)) {
        requireState(record, ['IN_REVIEW']);
        registeredCandidate(record, input.result.output.candidateCommit);
        candidateSnapshot(assignment, record, paths);
        execution = captureExecution({
            db,
            input,
            executionSpecFile,
            assignment,
            record,
            frozen,
            paths,
            git,
            phase: 'review',
        });
        if ((record.producers ?? []).includes(input.result.producedBy.id))
            invalid('Independent reviewer must not be an implementer/corrector');
        if (
            !equalJson(execution.spec.inputs, {
                candidateCommit: record.candidateCommit,
                implementationEvidenceId: record.implementationEvidenceId,
                previousFindings: record.findings ?? [],
                waivers: record.waivers ?? [],
            })
        )
            invalid(
                'Review must include all registered prior findings and implementation evidence',
            );
        const findings = input.result.output.findings,
            obligations = reviewFindings(
                record.findings ?? [],
                findings,
                record.waivers ?? [],
                record,
            );
        if (
            input.command === 'approve-review'
                ? obligations.mandatory.length > 0
                : obligations.open.length === 0
        )
            reject('REVIEW_REQUIRED', 'Review decision is inconsistent with finding obligations');
        next = {
            ...next,
            status: input.command === 'approve-review' ? 'REVIEW_APPROVED' : 'CHANGES_REQUESTED',
            findings,
            reviewEvidenceId: null,
            reviewApproval: null,
            designApproval: null,
            waivers: record.waivers ?? [],
        };
        recheck = () => {
            execution.recheck();
            candidateSnapshot(assignment, record, paths);
        };
    } else if (input.command === 'resume') {
        coordinator(input);
        requireState(record, ['CHANGES_REQUESTED']);
        // Only ordinary pre-merge correction. Functional block recovery belongs to H11-04.
        if (input.resolution !== null)
            reject(
                'HUMAN_AUTHORIZATION_REQUIRED',
                'Ordinary correction resume accepts no block resolution',
            );
        candidateSnapshot(assignment, record, paths);
        const findings = (record.findings ?? []).map((finding) =>
            finding.status === 'ACCEPTED'
                ? Object.assign({}, finding, { status: 'OPEN', waiverId: null })
                : finding,
        );
        const obligations = reviewFindings([], findings);
        if (!obligations.open.length) reject('INVALID_TRANSITION', 'No correction obligations');
        next = {
            ...next,
            status: 'IN_PROGRESS',
            predecessorCandidate: record.candidateCommit,
            pendingExecutionType: 'CORRECTION',
            findings,
            requiredFindingIds: obligations.open.map((finding) => finding.id).toSorted(),
            correctionRound: (record.correctionRound ?? 0) + 1,
            reviewApproval: null,
            designApproval: null,
            waivers: [],
        };
        recheck = () => candidateSnapshot(assignment, record, paths);
    } else if (input.command === 'invalidate-review') {
        coordinator(input);
        requireState(record, ['IMPLEMENTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'REVIEW_APPROVED']);
        registeredCandidate(record, input.candidateCommit);
        const source = workspaceGit(assignment.workspace, paths);
        if (source.branch() !== record.branch)
            reject(
                'ASSIGNMENT_MISMATCH',
                'Branch changed; reconcile instead of replacing assignment',
            );
        const findings = (record.findings ?? []).map((finding) =>
            finding.status === 'ACCEPTED'
                ? Object.assign({}, finding, { status: 'OPEN', waiverId: null })
                : finding,
        );
        const open = findings.filter((finding) => finding.status === 'OPEN');
        next = {
            ...next,
            findings,
            status: 'IN_PROGRESS',
            predecessorCandidate: record.candidateCommit,
            candidateCommit: null,
            pendingExecutionType: open.length ? 'CORRECTION' : 'IMPLEMENTATION',
            requiredFindingIds: open.map((finding) => finding.id).toSorted(),
            correctionRound: (record.correctionRound ?? 0) + (open.length ? 1 : 0),
            reviewApproval: null,
            designApproval: null,
            waivers: [],
        };
        recheck = () => {
            if (source.branch() !== record.branch)
                reject('ASSIGNMENT_MISMATCH', 'Branch changed during invalidation');
        };
    } else if (input.command === 'integrated') {
        coordinator(input);
        requireState(record, ['REVIEW_APPROVED']);
        registeredCandidate(record, input.candidateCommit);
        candidateSnapshot(assignment, record, paths);
        if (
            !record.reviewApproval ||
            record.reviewApproval.candidateCommit !== record.candidateCommit
        )
            reject('REVIEW_REQUIRED', 'Current independent technical approval required');
        if (
            definition.policy.mapping.visualApprovalRequired &&
            record.designApproval?.candidateCommit !== record.candidateCommit
        )
            reject(
                'HUMAN_AUTHORIZATION_REQUIRED',
                'Current candidate-bound visual approval required; merge attestation cannot bypass it',
            );
        if (
            input.integration.pullRequestNumber !== (record.pullRequest?.number ?? null) ||
            (assignment.mode === 'ORCHESTRATED' && !record.pullRequest)
        )
            reject('INTEGRATION_NOT_VERIFIED', 'Merge PR correlation mismatch');
        if (
            Date.parse(input.integration.humanAuthorization.authorizedAt) >
            Date.parse(input.integration.mergedAt)
        )
            reject('HUMAN_AUTHORIZATION_REQUIRED', 'Merge authorization postdates merge');
        const integrationBaseCommit = verifyIntegration(
            git,
            record,
            input.integration,
            meta,
            targetCommit,
        );
        next = {
            ...next,
            status: 'INTEGRATED',
            integration: input.integration,
            integrationBaseCommit,
            repairCommits: [],
        };
        recheck = () => {
            candidateSnapshot(assignment, record, paths);
            verifyIntegration(git, record, input.integration, meta, targetCommit);
        };
    } else if (input.command === 'complete') {
        requireState(record, ['INTEGRATED']);
        registeredCandidate(record, input.result.output.candidateCommit);
        if (input.result.output.mergeCommit !== record.integration.mergeCommit)
            reject('INTEGRATION_NOT_VERIFIED', 'Validation of wrong integration');
        candidateSnapshot(assignment, record, paths);
        verifyIntegration(git, record, record.integration, meta, targetCommit);
        execution = captureExecution({
            db,
            input,
            executionSpecFile,
            assignment,
            record,
            frozen,
            paths,
            git,
            phase: 'integrationValidation',
        });
        if ((record.producers ?? []).includes(input.result.producedBy.id))
            invalid('Integrated validation must be independent of implementation');
        validationInputs(record, execution);
        if (
            (record.repairCommits ?? []).some((commit) => !git.ancestor(commit, execution.snapshot))
        )
            invalid('Validation omits an authorized repair');
        const obligations = reviewFindings(
            [],
            input.result.output.integrationFindings,
            record.waivers ?? [],
            record,
        );
        if (obligations.mandatory.length)
            reject('REVIEW_REQUIRED', 'Unresolved mandatory integrated finding');
        validateD08(
            git,
            record.integration.mergeCommit,
            execution.snapshot,
            targetCommit,
            record.effectiveScope,
        );
        next = { ...next, status: 'COMPLETED', validatedCommit: execution.snapshot };
        recheck = () => {
            execution.recheck();
            candidateSnapshot(assignment, record, paths);
            verifyIntegration(git, record, record.integration, meta, targetCommit);
            validateD08(
                git,
                record.integration.mergeCommit,
                execution.snapshot,
                targetCommit,
                record.effectiveScope,
            );
        };
    }
    if (execution) {
        if (
            assignment.mode === 'MANUAL' &&
            (!['HUMAN', execution.result.producedBy.role].includes(input.actor.role) ||
                input.actor.id !== execution.result.producedBy.id ||
                paths.workspace !== execution.producerWorkspace)
        )
            reject(
                'HUMAN_AUTHORIZATION_REQUIRED',
                'Manual evidence requires its producer role/identity and exact snapshot caller',
            );
        assertHistoricalFindingIdentities(
            db,
            input.assignmentId,
            execution.result.output.findings ?? execution.result.output.integrationFindings ?? [],
        );
        evidenceId = randomUUID();
        db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
            evidenceId,
            input.assignmentId,
            canonicalJson(execution.archive),
            sha256(canonicalJson(execution.archive)),
            at,
        );
        if (input.command === 'implemented') next.implementationEvidenceId = evidenceId;
        if (['request-changes', 'approve-review'].includes(input.command)) {
            next.reviewEvidenceId = evidenceId;
            if (input.command === 'approve-review')
                next.reviewApproval = {
                    candidateCommit: record.candidateCommit,
                    evidenceId,
                    reviewerId: execution.result.producedBy.id,
                };
        }
        if (input.command === 'complete') next.validationEvidenceId = evidenceId;
    }
    persistProjection(db, input.taskId, revision, next);
    if (next.status === 'COMPLETED')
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
            evidenceId,
            input,
            candidateCommit: next.candidateCommit ?? null,
        },
        at,
    });
    return {
        response: {
            taskId: input.taskId,
            assignmentId: input.assignmentId,
            revision,
            status: next.status,
            candidateCommit: next.candidateCommit ?? null,
            evidenceId,
        },
        recheck,
    };
}
