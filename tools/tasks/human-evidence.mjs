import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalJson } from './storage.mjs';
import { parse, parseJson, reject } from './contracts.mjs';
import { evidenceBundleSchema, executionResultSchema } from './execution-contracts.mjs';
import { readRegular, outsideWorktrees, sha256 } from './execution-evidence.mjs';
import { equalJson } from './validation-policy.mjs';

export const bundleSchema = evidenceBundleSchema;
export function captureBundle(file, input, git) {
    if (!file) reject('INVALID_EVIDENCE', '--evidence-bundle FILE is required');
    const source = readRegular(file);
    outsideWorktrees(source.path, git);
    const data = parse(
        bundleSchema,
        parseJson(Buffer.from(source.bytesBase64, 'base64').toString('utf8'), 'INVALID_EVIDENCE'),
        'INVALID_EVIDENCE',
    );
    if (
        data.executions.some(
            (entry) => !path.isAbsolute(entry.specFile) || !path.isAbsolute(entry.resultFile),
        )
    )
        reject('INVALID_EVIDENCE', 'Bundle execution paths must be absolute');
    if (!equalJson(data.mutation, input))
        reject('INVALID_EVIDENCE', 'Bundle must bind the exact mutation');
    if (new Set(data.executions.map((entry) => entry.evidenceId)).size !== data.executions.length)
        reject('INVALID_EVIDENCE', 'Duplicate bundle evidence IDs');
    const recheck = () => {
        if (readRegular(source.path).digest !== source.digest)
            reject('INVALID_EVIDENCE', 'Evidence bundle changed');
    };
    return { data, source, recheck };
}
export function verifyBundleReplay(db, receipt, file) {
    // Missing external files must not prevent recovery of an already committed receipt.
    if (!file || !fs.existsSync(file)) return;
    const evidenceId = JSON.parse(receipt.response_json).evidenceId;
    const row = db
        .prepare('SELECT payload_json FROM evidence WHERE evidence_id = ?')
        .get(evidenceId ?? null);
    const original = row ? JSON.parse(row.payload_json).data : undefined;
    let supplied;
    try {
        supplied = parseJson(
            Buffer.from(readRegular(file).bytesBase64, 'base64').toString('utf8'),
            'INVALID_EVIDENCE',
        );
    } catch {
        reject('IDEMPOTENCY_CONFLICT', 'Replay sidecar is not the original canonical payload');
    }
    if (!original || !equalJson(original, supplied))
        reject('IDEMPOTENCY_CONFLICT', 'Request ID reused with a different evidence bundle');
}
export const mutationReference = (input) => 'mutation-sha256:' + sha256(canonicalJson(input));
export function repairDesignInput(parent, approval) {
    const authorization = approval.decision.resolution?.authorization;
    return {
        command: 'approve-design',
        taskId: parent.taskId,
        requestId: parent.requestId,
        assignmentId: parent.assignmentId,
        expectedRevision: parent.expectedRevision,
        actor: parent.actor,
        authorization,
        reason: authorization?.reason,
        candidateCommit: approval.candidateCommit,
        artifactRefs: approval.artifactRefs,
    };
}
export function namedEvidence(db, assignmentId, named, code = 'HUMAN_AUTHORIZATION_REQUIRED') {
    const known = db
        .prepare(
            "SELECT assignment_id, payload_json FROM evidence WHERE json_extract(payload_json, '$.result.executionId') = ? OR json_extract(payload_json, '$.result.attemptId') = ?",
        )
        .all(named.executionId, named.attemptId);
    if (
        known.some((row) => {
            const result = JSON.parse(row.payload_json).result;
            return (
                row.assignment_id !== assignmentId ||
                (named.executionId !== null && result.executionId !== named.executionId) ||
                (named.attemptId !== null && result.attemptId !== named.attemptId)
            );
        })
    )
        reject(code, 'Execution/attempt context belongs to other evidence or assignment');
    return known;
}
export function authorize(bundle, input, record, type, db) {
    const decision = bundle.data.decision,
        authorization = input.authorization ?? input.resolution;
    if (!decision || decision.status !== 'DECIDED' || !decision.resolution || !authorization)
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'A decided, context-bound human authorization is required',
        );
    if (
        !decision.request.references.includes(mutationReference(input)) ||
        (record.appliedDecisions ?? []).some(
            (applied) =>
                applied.interventionId === decision.interventionId &&
                applied.interventionRevision >= decision.revision,
        )
    )
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'Decision does not authorize these exact parameters or is already superseded/applied',
        );
    const named = {
        executionId: decision.context.executionId,
        attemptId: decision.context.attemptId,
    };
    const cause = record.block?.executionContext;
    const known = namedEvidence(db, input.assignmentId, named);
    if (
        cause
            ? !equalJson(named, cause)
            : (named.executionId !== null || named.attemptId !== null) &&
              !known.some(
                  (row) =>
                      JSON.parse(row.payload_json).result.output.candidateCommit ===
                      (record.candidateCommit ?? record.predecessorCandidate ?? null),
              )
    )
        reject(
            'HUMAN_AUTHORIZATION_REQUIRED',
            'Unknown, stale or mismatched execution/attempt cause context',
        );
    const context = {
        taskId: input.taskId,
        assignmentId: input.assignmentId,
        taskRevision: input.expectedRevision,
        executionId: decision.context.executionId,
        attemptId: decision.context.attemptId,
        candidateCommit: record.candidateCommit ?? record.predecessorCandidate ?? null,
    };
    if (
        !equalJson(context, decision.context) ||
        !equalJson(context, decision.resolution.context) ||
        decision.request.type !== type ||
        decision.interventionId !== authorization.interventionId ||
        !equalJson(authorization, decision.resolution.authorization) ||
        decision.resolution.decision !== input.command ||
        decision.resolution.expectedInterventionRevision !== decision.revision ||
        Date.parse(authorization.authorizedAt) < Date.parse(decision.createdAt)
    )
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Stale or mismatched human decision');
    if (
        input.paths &&
        !equalJson([...input.paths].toSorted(), [...decision.resolution.authorizedPaths].toSorted())
    )
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Exact paths were not authorized');
    if (input.findingId && !equalJson(decision.resolution.authorizedFindingIds, [input.findingId]))
        reject('HUMAN_AUTHORIZATION_REQUIRED', 'Exact finding was not authorized');
    return decision;
}
export function storeEvidence(db, assignmentId, payload, evidenceId = randomUUID()) {
    if (db.prepare('SELECT evidence_id FROM evidence WHERE evidence_id = ?').get(evidenceId))
        reject('INVALID_EVIDENCE', 'Evidence identity already exists');
    db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
        evidenceId,
        assignmentId,
        canonicalJson(payload),
        sha256(canonicalJson(payload)),
        new Date().toISOString(),
    );
    return evidenceId;
}
export function bundleResult(entry) {
    const source = readRegular(entry.resultFile);
    return parse(
        executionResultSchema,
        parseJson(Buffer.from(source.bytesBase64, 'base64').toString('utf8'), 'INVALID_EVIDENCE'),
        'INVALID_EVIDENCE',
    );
}
