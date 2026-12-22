import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { canonicalJson } from './storage.mjs';
import { parse, parseJson, reject } from './contracts.mjs';
import {
    legacyCompletionAuditSchema,
    legacyCompletionAuditCheckReportSchema,
} from './execution-contracts.mjs';
import { readRegular, outsideWorktrees, sha256 } from './execution-evidence.mjs';
import { workspaceGit, clean } from './lifecycle-git.mjs';
import { equalJson, expectedCommand, specCriteria } from './validation-policy.mjs';
import { assertAssignmentRevision, appendTransition, persistProjection } from './task-state.mjs';

const invalid = (message, details = {}) => reject('INVALID_EVIDENCE', message, details);
const textFrom = (source) => Buffer.from(source.bytesBase64, 'base64').toString('utf8');
function capture(file, digest, git) {
    if (!path.isAbsolute(file)) invalid('Audit evidence paths must be absolute');
    const source = readRegular(file);
    outsideWorktrees(source.path, git);
    if (digest && source.digest !== digest) invalid('Audit evidence digest mismatch', { file });
    return source;
}
function unique(entries, key) {
    if (new Set(entries.map((entry) => entry[key])).size !== entries.length)
        invalid('Duplicate audit evidence identity', { key });
}
function compareReport(source, check, phase, stage, snapshot, base) {
    const report = parse(
        legacyCompletionAuditCheckReportSchema,
        parseJson(textFrom(source), 'INVALID_EVIDENCE'),
        'INVALID_EVIDENCE',
    );
    if (
        !equalJson(report, {
            schemaVersion: 1,
            phase,
            checkId: check.id,
            snapshot,
            comparisonBase: base,
            workingDirectory: stage.workspace,
            command: check.command,
            exitCode: check.exitCode,
            outcome: check.outcome,
            summary: check.summary,
        })
    )
        invalid('Audited check report contradicts archived check');
}
export function verifyLegacyAuditReplay(db, receipt, file) {
    if (!file || !fs.existsSync(file)) return;
    const evidenceId = JSON.parse(receipt.response_json).evidenceId;
    const row = db
        .prepare('SELECT payload_json FROM evidence WHERE evidence_id = ?')
        .get(evidenceId ?? null);
    let supplied;
    try {
        supplied = parseJson(textFrom(readRegular(file)), 'INVALID_EVIDENCE');
    } catch {
        reject('IDEMPOTENCY_CONFLICT', 'Replay audit is unreadable or changed');
    }
    if (!row || !equalJson(JSON.parse(row.payload_json).data, supplied))
        reject('IDEMPOTENCY_CONFLICT', 'Request ID reused with a different legacy audit');
}
export function reconcileLegacyCompletion({
    db,
    input,
    auditFile,
    git,
    paths,
    meta,
    targetCommit,
    registry,
    state,
}) {
    const row = assertAssignmentRevision(
            db,
            input.taskId,
            input.assignmentId,
            input.expectedRevision,
        ),
        record = JSON.parse(row.projection_json),
        assignment = db
            .prepare('SELECT * FROM assignments WHERE assignment_id = ?')
            .get(input.assignmentId);
    if (
        !assignment ||
        assignment.task_id !== input.taskId ||
        assignment.ended_at === null ||
        record.status !== 'COMPLETED' ||
        record.requiresReconciliation !== true ||
        record.attestation !== 'LEGACY_ATTESTATION' ||
        record.reconciliation?.decision !== 'PRESERVE_COMPLETED'
    )
        reject(
            'ASSIGNMENT_MISMATCH',
            'Only an ended imported COMPLETED legacy assignment may be reconciled',
        );
    if (
        input.actor.id !== input.authorization.authorizedBy.id ||
        input.authorization.interventionId === null ||
        !input.authorization.interventionId
    )
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Exact human actor/authorization required');
    if (input.validatedCommit !== targetCommit)
        reject('TARGET_CHANGED', 'Legacy audit must validate the exact currently observed target');
    const imported = db
        .prepare(
            'SELECT evidence_id, digest, payload_json FROM evidence WHERE assignment_id = ? ORDER BY rowid',
        )
        .all(input.assignmentId)
        .filter((entry) => JSON.parse(entry.payload_json).kind === 'LEGACY_ATTESTATION');
    const transition = db
        .prepare(
            "SELECT * FROM transitions WHERE task_id = ? AND assignment_id = ? AND operation = 'migrate'",
        )
        .all(input.taskId, input.assignmentId);
    if (
        imported.length !== 1 ||
        transition.length !== 1 ||
        !JSON.parse(imported[0].payload_json).record ||
        !equalJson(JSON.parse(imported[0].payload_json).record, record.legacyRecord)
    )
        reject('STORAGE_ERROR', 'Imported legacy evidence/history is inconsistent', {}, 3);
    const frozen = JSON.parse(assignment.definition_json),
        definition = registry.freezeDefinition(input.taskId);
    if (
        !definition.policy?.resolved ||
        !definition.task.specIdentity ||
        !equalJson(frozen.definition.task, definition.task) ||
        !equalJson(frozen.definition.dependencyGraph, definition.dependencyGraph)
    )
        reject(
            'INVALID_REGISTRY',
            'Legacy task or approved current audit policy is missing or changed',
        );
    for (const dependency of definition.task.dependencies) {
        const previous = state.tasks.get(dependency);
        if (
            previous?.status !== 'COMPLETED' ||
            previous.requiresReconciliation ||
            !previous.validatedCommit ||
            !git.ancestor(previous.validatedCommit, targetCommit)
        )
            reject(
                'DEPENDENCIES_NOT_COMPLETED',
                'All legacy prerequisites must be reconciled first',
                { dependency },
            );
    }
    const comparisonBase = git
        .run('rev-list', '--first-parent', '--max-parents=0', targetCommit)
        .trim();
    if (
        !comparisonBase ||
        comparisonBase.includes('\n') ||
        comparisonBase === targetCommit ||
        !git.ancestor(comparisonBase, targetCommit)
    )
        invalid('Cannot establish a nonvacuous full-repository audit comparison base');
    const spec = git.blob(targetCommit, definition.task.specIdentity.path),
        policy = git.blob(targetCommit, definition.policy.path),
        registryBlob = git.blob(targetCommit, registry.registryIdentity.path);
    if (!auditFile) invalid('--legacy-audit FILE is required');
    const source = capture(auditFile, null, git);
    const audit = parse(
        legacyCompletionAuditSchema,
        parseJson(textFrom(source), 'INVALID_EVIDENCE'),
        'INVALID_EVIDENCE',
    );
    if (!equalJson(audit.mutation, input)) invalid('Audit mutation mismatch');
    const importedPayload = JSON.parse(imported[0].payload_json);
    if (
        !equalJson(audit.repository, {
            commonDirectory: paths.commonDirectory,
            targetRef: meta.targetRef,
            observationRef: meta.observationRef,
            targetCommit,
            comparisonBase,
        }) ||
        !equalJson(audit.imported, {
            evidenceId: imported[0].evidence_id,
            digest: imported[0].digest,
            originalValidatedCommit: record.validatedCommit,
            candidateCommit: record.legacyRecord.candidate ?? null,
        }) ||
        !equalJson(audit.authority, {
            registryPath: registry.registryIdentity.path,
            registryObjectId: registryBlob.objectId,
            specPath: spec.path,
            specDigest: sha256(spec.content),
            policyPath: policy.path,
            policyDigest: sha256(policy.content),
        }) ||
        importedPayload.mapping?.decision !== 'PRESERVE_COMPLETED'
    )
        invalid('Current authority, original legacy evidence, or target audit identities differ');
    if (
        !git.ancestor(record.validatedCommit, targetCommit) ||
        !git.ancestor(record.baseline, targetCommit)
    )
        reject('DEPENDENCIES_NOT_COMPLETED', 'Original legacy ancestry changed');
    const review = audit.review,
        validation = audit.validation;
    if (
        review.decision !== 'APPROVED' ||
        validation.decision !== 'PASSED' ||
        new Set([review.producedBy, validation.producedBy, record.owner, input.actor.id]).size !==
            4 ||
        audit.independence.confirmedBy.id !== input.actor.id ||
        Date.parse(review.finishedAt) > Date.parse(validation.finishedAt) ||
        Date.parse(input.authorization.authorizedAt) < Date.parse(validation.finishedAt)
    )
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'Independent ordered current-target review, validation and human authorization required',
        );
    if (
        db
            .prepare(
                "SELECT evidence_id FROM evidence WHERE json_extract(payload_json, '$.data.mutation.authorization.interventionId') = ? OR json_extract(payload_json, '$.data.visualApproval.interventionId') = ?",
            )
            .get(input.authorization.interventionId, input.authorization.interventionId)
    )
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Intervention identity already used');
    const visual = audit.visualApproval;
    if (definition.policy.mapping.visualApprovalRequired) {
        if (
            !visual ||
            visual.interventionId === input.authorization.interventionId ||
            visual.authorizedBy.id === record.owner ||
            Date.parse(visual.authorizedAt) > Date.parse(validation.finishedAt) ||
            !record.effectiveScope.some(
                (allowed) =>
                    visual.referencePath === allowed ||
                    visual.referencePath.startsWith(`${allowed}/`),
            ) ||
            git.blob(targetCommit, visual.referencePath).objectId !== visual.objectId
        )
            reject(
                'HUMAN_AUTHORIZATION_REQUIRED',
                'Exact current-target human visual reference approval required',
            );
        if (
            db
                .prepare(
                    "SELECT evidence_id FROM evidence WHERE json_extract(payload_json, '$.data.visualApproval.interventionId') = ? OR json_extract(payload_json, '$.data.mutation.authorization.interventionId') = ?",
                )
                .get(visual.interventionId, visual.interventionId)
        )
            reject('HUMAN_AUTHORIZATION_REQUIRED', 'Visual intervention identity already used');
    } else if (visual !== null) invalid('Visual approval is not configured for this task');
    const files = [source],
        snapshots = [];
    for (const [phase, stage] of [
        ['review', review],
        ['integrationValidation', validation],
    ]) {
        const current = workspaceGit(stage.workspace, paths);
        if (
            stage.workspace === assignment.workspace ||
            stage.workspace === (phase === 'review' ? validation.workspace : review.workspace) ||
            current.branch() !== null ||
            current.commit('HEAD') !== targetCommit
        )
            invalid('Independent detached clean current-target snapshot is required', { phase });
        clean(current);
        snapshots.push(current);
        const resolved = definition.policy.resolved,
            requirements = resolved.requirements[phase];
        unique(stage.checks, 'id');
        unique(stage.criteria, 'id');
        if (
            stage.checks.length !== requirements.length ||
            stage.checks.some((check) => !requirements.some((entry) => entry.id === check.id)) ||
            stage.criteria.length !== resolved.criteria.length
        )
            invalid('Audit omitted or added checks/criteria', { phase });
        for (const requirement of requirements) {
            const check = stage.checks.find((entry) => entry.id === requirement.id);
            const command = expectedCommand(requirement.command, comparisonBase, targetCommit);
            if (
                !check ||
                check.command !== command ||
                check.exitCode !== (command === null ? null : 0) ||
                (check.output === null) !== (command === null)
            )
                invalid('Required audit check failed, skipped or mismatched', {
                    phase,
                    checkId: requirement.id,
                });
            const reportFile = capture(check.report.path, check.report.digest, git);
            files.push(reportFile);
            compareReport(reportFile, check, phase, stage, targetCommit, comparisonBase);
            if (command !== null) {
                const output = capture(check.output.path, check.output.digest, git);
                files.push(output);
                if (!Buffer.from(output.bytesBase64, 'base64').length)
                    invalid('Executable check output is empty');
                if (check.id === 'configured-checks') {
                    const summary = parseJson(textFrom(output), 'INVALID_EVIDENCE');
                    if (
                        summary.success !== true ||
                        !Array.isArray(summary.executedTasks) ||
                        !summary.executedTasks.length ||
                        summary.executedTasks.some(
                            (task) => typeof task !== 'string' || !task.trim(),
                        ) ||
                        !Array.isArray(summary.affectedProjects) ||
                        !summary.affectedProjects.length
                    )
                        invalid(
                            'Affected aggregate is empty or lacks an identifiable executed target',
                        );
                }
                if (requirement.id.endsWith('.test')) {
                    const testReport = parseJson(textFrom(output), 'INVALID_EVIDENCE');
                    if (
                        testReport.success !== true ||
                        !Number.isInteger(testReport.numPassedTests) ||
                        testReport.numPassedTests < 1 ||
                        testReport.numFailedTests !== 0 ||
                        testReport.numPendingTests !== 0 ||
                        !Array.isArray(testReport.testResults) ||
                        !testReport.testResults.length ||
                        testReport.testResults.some(
                            (suite) =>
                                suite.status !== 'passed' ||
                                !Array.isArray(suite.assertionResults) ||
                                !suite.assertionResults.length ||
                                suite.assertionResults.some(
                                    (assertion) => assertion.status !== 'passed',
                                ),
                        )
                    )
                        invalid('Mandatory test suite is missing, failed, skipped or empty', {
                            phase,
                            checkId: check.id,
                        });
                }
            }
        }
        for (const criterion of specCriteria(resolved, phase)) {
            const claim = stage.criteria.find((entry) => entry.id === criterion.id);
            if (
                !claim ||
                (claim.status === 'SATISFIED' &&
                    (!claim.checkRefs.length ||
                        claim.checkRefs.some(
                            (id) => !stage.checks.some((check) => check.id === id),
                        ) ||
                        new Set(claim.checkRefs).size !== claim.checkRefs.length)) ||
                (claim.status === 'NOT_VERIFIED' && (criterion.required || claim.checkRefs.length))
            )
                invalid('Criterion status or check references contradict current-target policy', {
                    phase,
                    criterionId: criterion.id,
                });
        }
    }
    // A single file cannot stand in for two independent check executions or stages.
    unique(files, 'path');
    const evidenceId = randomUUID(),
        at = new Date().toISOString(),
        revision = row.revision + 1;
    db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
        evidenceId,
        input.assignmentId,
        canonicalJson({ kind: 'LEGACY_COMPLETION_AUDIT', data: audit, source, files }),
        sha256(canonicalJson({ kind: 'LEGACY_COMPLETION_AUDIT', data: audit, source, files })),
        at,
    );
    persistProjection(db, input.taskId, revision, {
        ...record,
        validatedCommit: targetCommit,
        legacyValidatedCommit: record.validatedCommit,
        requiresReconciliation: false,
        legacyAuditEvidenceId: evidenceId,
    });
    appendTransition(db, {
        taskId: input.taskId,
        assignmentId: input.assignmentId,
        revision,
        operation: input.command,
        payload: {
            originalValidatedCommit: record.validatedCommit,
            validatedCommit: targetCommit,
            importedEvidenceId: imported[0].evidence_id,
            evidenceId,
            authorization: input.authorization,
            visualApproval: visual,
        },
        at,
    });
    const recheck = () => {
        for (const file of files)
            if (readRegular(file.path).digest !== file.digest)
                invalid('Legacy audit evidence changed during registration');
        for (const snapshot of snapshots) {
            if (snapshot.commit('HEAD') !== targetCommit || snapshot.branch() !== null)
                reject('CANDIDATE_MISMATCH', 'Legacy audit snapshot moved');
            clean(snapshot);
        }
    };
    return {
        response: {
            taskId: input.taskId,
            assignmentId: input.assignmentId,
            revision,
            status: 'COMPLETED',
            validatedCommit: targetCommit,
            evidenceId,
        },
        recheck,
    };
}
