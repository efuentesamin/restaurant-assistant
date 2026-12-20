import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture, finding } from './test-support/lifecycle.mjs';
import { git, cli, namespace, task } from './test-support/repository.mjs';
import {
    block,
    resume,
    humanAction,
    humanInput,
    authorization,
    writeBundle,
    durableState,
    safety,
    safeRelease,
} from './test-support/human.mjs';
import { failedValidation, repairAction } from './test-support/recovery.mjs';
import { mutationReference, repairDesignInput } from './human-evidence.mjs';
const fixtures = [];
function fixture(options) {
    const f = lifecycleFixture(options);
    fixtures.push(f);
    return f;
}
afterEach(() => {
    for (const f of fixtures.splice(0)) f.cleanup();
});
function unchanged(f, action, code) {
    const before = durableState(f);
    expect(action).toThrow(expect.objectContaining({ code }));
    expect(durableState(f)).toEqual(before);
}
function approveDesign(f) {
    return humanAction(
        f,
        'approve-design',
        {
            candidateCommit: f.view().task.record.candidateCommit,
            artifactRefs: ['src/a/implementation.txt'],
        },
        { type: 'DESIGN_APPROVAL' },
    );
}
function integrated(f) {
    f.implement();
    f.review();
    if (f.view().assignment.definition.policy.mapping.visualApprovalRequired)
        approveDesign(f).apply();
    f.merge();
    failedValidation(f).apply();
}
function addRepairVisualDecision(bundle) {
    const candidateCommit = bundle.mutation.repairs[0].candidateCommit,
        decision = structuredClone(bundle.decision);
    decision.interventionId = randomUUID();
    decision.resolution.authorization.interventionId = decision.interventionId;
    decision.createdAt = '2026-01-01T00:57:00.000Z';
    decision.resolution.authorization.authorizedAt = '2026-01-01T00:58:00.000Z';
    decision.request.type = 'DESIGN_APPROVAL';
    decision.context.candidateCommit = candidateCommit;
    decision.resolution.context.candidateCommit = candidateCommit;
    decision.resolution.decision = 'approve-design';
    const approval = { candidateCommit, artifactRefs: ['src/a/implementation.txt'], decision };
    decision.request.references = [mutationReference(repairDesignInput(bundle.mutation, approval))];
    bundle.repairDesignApprovals.push(approval);
}

test('scope extension cannot introduce ambiguous casing against an inactive task definition', () => {
    const f = fixture();
    unchanged(
        f,
        humanAction(f, 'extend-scope', { paths: ['src/B/new'] }, { type: 'SCOPE_EXTENSION' }).apply,
        'INVALID_REGISTRY',
    );
});

test('a fresh successor resolution explicitly links a consumed scope intervention instead of reapplying stale consent', () => {
    const f = fixture(),
        grant = authorization();
    block(f, 'SCOPE_EXTENSION_REQUIRED', {
        block: {
            reasonCode: 'SCOPE_EXTENSION_REQUIRED',
            description: 'Exact scope grant needed',
            requiresHuman: true,
            resumeCondition: {
                type: 'SCOPE_AUTHORIZED',
                description: 'Scope registered and fresh resolution',
                paths: ['src/new'],
            },
            interventionId: grant.interventionId,
        },
    });
    humanAction(
        f,
        'extend-scope',
        { paths: ['src/new'], authorization: grant },
        { type: 'SCOPE_EXTENSION' },
    ).apply();
    unchanged(
        f,
        () => resume(f, { type: 'SCOPE_EXTENSION' }).apply(),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
    expect(
        resume(f, {
            type: 'SCOPE_EXTENSION',
            mutate(bundle) {
                bundle.decision.request.references.push(
                    `resolves-intervention:${grant.interventionId}`,
                );
            },
        }).apply().status,
    ).toBe('IN_PROGRESS');
});

test('a failed-validation resolution cannot substitute another execution or physical attempt', () => {
    const f = fixture();
    integrated(f);
    unchanged(
        f,
        () =>
            resume(f, {
                type: 'INTEGRATION_FAILURE',
                mutate(bundle) {
                    bundle.decision.context.attemptId = 'not-the-failed-attempt';
                    bundle.decision.resolution.context.attemptId = 'not-the-failed-attempt';
                },
            }).apply(),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
});

test.each([true, false])(
    'non-block human decisions validate named accepted execution/attempt pairing (valid=%s)',
    (valid) => {
        const f = fixture();
        f.commit();
        const implementation = f.prepare('IMPLEMENTATION');
        f.accept(implementation);
        f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit });
        const review = f.prepare('REVIEW');
        f.accept(review);
        const action = humanAction(
            f,
            'request-human-changes',
            { candidateCommit: f.view().task.record.candidateCommit, findings: [finding('NAMED')] },
            {
                type: 'PRODUCT_DECISION',
                mutate(bundle) {
                    bundle.decision.context.executionId = valid
                        ? review.result.executionId
                        : implementation.result.executionId;
                    bundle.decision.context.attemptId = review.result.attemptId;
                    bundle.decision.resolution.context = structuredClone(bundle.decision.context);
                },
            },
        );
        if (valid) expect(action.apply().status).toBe('CHANGES_REQUESTED');
        else unchanged(f, action.apply, 'HUMAN_AUTHORIZATION_REQUIRED');
    },
);

test('a scope revision makes an outstanding implementation result stale', () => {
    const f = fixture();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    humanAction(f, 'extend-scope', { paths: ['src/new'] }, { type: 'SCOPE_EXTENSION' }).apply();
    unchanged(f, () => f.accept(attempt), 'REVISION_CONFLICT');
});

test('dependency-only resume needs no human, but still checks source scope and baseline', () => {
    const f = fixture();
    const input = humanInput(f, 'block', {
        block: {
            reasonCode: 'DEPENDENCY_INVALIDATED',
            description: 'Fixture dependency reconciliation',
            requiresHuman: false,
            resumeCondition: {
                type: 'DEPENDENCIES_VALID',
                description: 'Dependencies valid again',
                paths: [],
            },
            interventionId: null,
        },
        observedIntegration: null,
    });
    f.service().execute('block', { input });
    fs.writeFileSync(path.join(f.one, 'unapproved.txt'), 'preserve');
    unchanged(
        f,
        () => f.mutate('resume', { reason: 'No authority for this file', resolution: null }),
        'SCOPE_VIOLATION',
    );
    fs.renameSync(
        path.join(f.one, 'unapproved.txt'),
        path.join(f.temporary, 'preserved-unapproved.txt'),
    );
    expect(
        f.mutate('resume', { reason: 'All actual conditions met', resolution: null }).status,
    ).toBe('IN_PROGRESS');
});

test.each(['ARCHITECTURE_DECISION_REQUIRED', 'SPECIFICATION_AMBIGUOUS'])(
    '%s requires an actual durable Git decision, not just a resolution reason',
    (reasonCode) => {
        const f = fixture();
        const file = 'docs/architecture/fixture-decision.md';
        fs.mkdirSync(path.dirname(path.join(f.repository, file)), { recursive: true });
        fs.writeFileSync(path.join(f.repository, file), 'Explicit synthetic authorized decision');
        git(f.repository, 'add', '.');
        git(f.repository, 'commit', '-m', 'test: durable human decision');
        block(f, reasonCode, {
            block: {
                reasonCode,
                description: 'A durable decision is required',
                requiresHuman: true,
                resumeCondition: {
                    type: 'DURABLE_DECISION_RECORDED',
                    description: 'Decision must exist',
                    paths: [file],
                },
                interventionId: null,
            },
        });
        const type =
            reasonCode === 'ARCHITECTURE_DECISION_REQUIRED'
                ? 'ARCHITECTURE_DECISION'
                : 'PRODUCT_DECISION';
        unchanged(f, () => resume(f, { type }).apply(), 'HUMAN_AUTHORIZATION_REQUIRED');
        const objectId = git(f.repository, 'rev-parse', `HEAD:${file}`);
        const action = resume(f, {
            type,
            mutate(bundle) {
                bundle.decision.request.references.push(`git-blob:${file}:${objectId}`);
            },
        });
        expect(action.apply().status).toBe('IN_PROGRESS');
    },
);

test('visual functional block resumes only after a distinct exact-artifact human design decision', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.implement();
    f.review();
    const candidate = f.view().task.record.candidateCommit,
        file = 'src/a/implementation.txt';
    block(f, 'DESIGN_APPROVAL_REQUIRED', {
        block: {
            reasonCode: 'DESIGN_APPROVAL_REQUIRED',
            description: 'Explicit exceptional visual block',
            requiresHuman: true,
            resumeCondition: {
                type: 'DESIGN_APPROVED',
                description: 'Exact candidate artifact approved',
                paths: [file],
            },
            interventionId: null,
        },
    });
    unchanged(
        f,
        () => resume(f, { type: 'DESIGN_APPROVAL' }).apply(),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
    const blob = git(f.one, 'rev-parse', `HEAD:${file}`);
    expect(
        resume(f, {
            type: 'DESIGN_APPROVAL',
            mutate(bundle) {
                bundle.decision.request.references.push(`artifact:${file}:${blob}`);
            },
        }).apply().status,
    ).toBe('REVIEW_APPROVED');
    expect(f.view().task.record.designApproval.candidateCommit).toBe(candidate);
    f.merge();
});

test('a blocked changed candidate requires explicit invalidation and fresh evidence rather than promoting stale approval', () => {
    const f = fixture();
    f.implement();
    f.review();
    const old = f.view().task.record;
    f.commit();
    block(f, 'UNEXPECTED_REPOSITORY_CHANGE');
    unchanged(f, () => resume(f).apply(), 'CANDIDATE_MISMATCH');
    f.mutate('invalidate-review', {
        candidateCommit: old.candidateCommit,
        reason: 'Explicitly revoke the stale evidence while retaining the functional block',
    });
    const blocked = f.view().task.record;
    expect(blocked.status).toBe('BLOCKED');
    expect(blocked.block.previousStatus).toBe('IN_PROGRESS');
    expect(blocked.block.blockedFromStatus).toBe('REVIEW_APPROVED');
    expect(blocked.reviewApproval).toBeNull();
    resume(f).apply();
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    expect(f.view().task.record.candidateCommit).not.toBe(old.candidateCommit);
});

test.each(['approve-design', 'waive-finding', 'request-human-changes', 'resume', 'record-repair'])(
    '%s has an immutable exact receipt even without retained sidecar/evidence files',
    (command) => {
        const f = fixture({
            policy: (p) => {
                if (command === 'approve-design') p.tasks.A.visualApprovalRequired = true;
                return p;
            },
        });
        let action;
        if (command === 'resume') {
            block(f);
            action = resume(f);
        } else if (command === 'record-repair') {
            integrated(f);
            action = repairAction(f);
        } else {
            f.implement();
            f.review(
                command === 'waive-finding'
                    ? { decision: 'CHANGES_REQUESTED', findings: [finding('M', 'MEDIUM')] }
                    : undefined,
            );
            const record = f.view().task.record;
            action =
                command === 'approve-design'
                    ? approveDesign(f)
                    : command === 'waive-finding'
                      ? humanAction(
                            f,
                            command,
                            {
                                candidateCommit: record.candidateCommit,
                                findingId: 'M',
                                reviewEvidenceId: record.reviewEvidenceId,
                            },
                            { type: 'REVIEW_EXCEPTION' },
                        )
                      : humanAction(
                            f,
                            command,
                            {
                                candidateCommit: record.candidateCommit,
                                findings: [finding('HUMAN')],
                            },
                            { type: 'PRODUCT_DECISION' },
                        );
        }
        const result = action.apply(),
            before = durableState(f);
        fs.rmSync(action.file);
        if (action.implementation) {
            fs.rmSync(action.implementation.directory, { recursive: true });
            fs.rmSync(action.review.directory, { recursive: true });
        }
        expect(action.apply()).toEqual(result);
        expect(durableState(f)).toEqual(before);
    },
);

test('visual repair cannot reuse the original design gate or merge authorization; a separate repair-candidate decision is required', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    integrated(f);
    const repair = repairAction(f);
    unchanged(f, repair.apply, 'HUMAN_AUTHORIZATION_REQUIRED');
    addRepairVisualDecision(repair.bundle);
    fs.writeFileSync(repair.file, JSON.stringify(repair.bundle));
    repair.apply();
    const record = f.view().task.record;
    expect(record.repairs[0].designApproval.candidateCommit).toBe(repair.repair.candidateCommit);
    expect(record.designApproval).toBeNull();
    resume(f, { type: 'INTEGRATION_FAILURE' }).apply();
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
});

test('accepted MEDIUM obligations remain bound through integration and expire on material repair', () => {
    const f = fixture();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('M', 'MEDIUM')] });
    let record = f.view().task.record;
    humanAction(
        f,
        'waive-finding',
        {
            candidateCommit: record.candidateCommit,
            findingId: 'M',
            reviewEvidenceId: record.reviewEvidenceId,
        },
        { type: 'REVIEW_EXCEPTION' },
    ).apply();
    const waiver = f.view().task.record.waivers[0];
    f.mutate('start-review', { candidateCommit: record.candidateCommit });
    f.accept(
        f.prepare('REVIEW', {
            findings: [{ ...finding('M', 'MEDIUM', 'ACCEPTED'), waiverId: waiver.waiverId }],
        }),
    );
    f.merge();
    failedValidation(f).apply();
    const action = repairAction(f);
    expect(
        action.review.spec.inputs.previousFindings.find((entry) => entry.id === 'M').status,
    ).toBe('OPEN');
    action.apply();
    record = f.view().task.record;
    expect(record.waivers).toEqual([]);
    expect(record.findings.find((entry) => entry.id === 'M').status).toBe('RESOLVED');
});

test('repair evidence changes before commit roll back every projection/evidence/decision/receipt', () => {
    const f = fixture();
    integrated(f);
    const action = repairAction(f);
    const before = durableState(f);
    expect(() =>
        action.apply({
            hooks: { beforeCommit: () => fs.appendFileSync(action.review.spec.result.path, ' ') },
        }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_EVIDENCE' }));
    expect(durableState(f)).toEqual(before);
    fs.writeFileSync(action.review.spec.result.path, JSON.stringify(action.review.result));
    expect(action.apply().status).toBe('BLOCKED');
});

test('a same-SHA repair branch switch after commit reports committed receipt reconciliation, never re-applies evidence', () => {
    const f = fixture();
    integrated(f);
    const action = repairAction(f);
    expect(() =>
        action.apply({
            hooks: {
                afterCommit: () =>
                    git(action.workspace, 'switch', '-c', 'unexpected-repair-branch'),
            },
        }),
    ).toThrow(expect.objectContaining({ details: expect.objectContaining({ committed: true }) }));
    const before = durableState(f);
    fs.rmSync(action.file);
    expect(action.apply().status).toBe('BLOCKED');
    expect(durableState(f)).toEqual(before);
});

function child(f, input, file) {
    return new Promise((resolve, reject) => {
        const childProcess = spawn(
            process.execPath,
            [
                cli,
                input.command,
                'A',
                '--development',
                namespace,
                '--json',
                '--input',
                '-',
                ...(file ? ['--evidence-bundle', file] : []),
            ],
            { cwd: f.repository, stdio: ['pipe', 'pipe', 'pipe'] },
        );
        let stdout = '',
            stderr = '';
        const timer = setTimeout(() => childProcess.kill('SIGKILL'), 10_000);
        childProcess.stdout.on('data', (data) => {
            stdout += data;
        });
        childProcess.stderr.on('data', (data) => {
            stderr += data;
        });
        childProcess.on('error', reject);
        childProcess.on('close', (code) => {
            clearTimeout(timer);
            try {
                resolve({ code, envelope: JSON.parse(stdout) });
            } catch {
                reject(new Error(`CLI failed: ${code}: ${stderr}: ${stdout}`));
            }
        });
        childProcess.stdin.end(JSON.stringify(input));
    });
}

test('independent CLI processes race on one revision: exactly one human mutation commits', async () => {
    const f = fixture();
    const extend = humanAction(
        f,
        'extend-scope',
        { paths: ['src/new'] },
        { type: 'SCOPE_EXTENSION' },
    );
    const blockInput = humanInput(f, 'block', {
        block: {
            reasonCode: 'MANUAL_INTERVENTION_REQUIRED',
            description: 'Independent contender',
            requiresHuman: true,
            resumeCondition: { type: 'HUMAN_RESOLVED', description: 'Human resolves', paths: [] },
            interventionId: null,
        },
        observedIntegration: null,
    });
    const results = await Promise.all([child(f, extend.input, extend.file), child(f, blockInput)]);
    expect(results.map((result) => result.code).toSorted()).toEqual([0, 1]);
    expect(results.find((result) => result.code === 1).envelope.error.code).toBe(
        'REVISION_CONFLICT',
    );
    expect(f.view().task.revision).toBe(extend.input.expectedRevision + 1);
});

test('MEDIUM waiver-only rereview follows a valid supersession chain without waiving the old superseded ID', () => {
    const f = fixture();
    f.implement();
    const old = { ...finding('M1', 'MEDIUM', 'SUPERSEDED'), supersededBy: 'M2' };
    f.review({ decision: 'CHANGES_REQUESTED', findings: [old, finding('M2', 'MEDIUM')] });
    const record = f.view().task.record;
    humanAction(
        f,
        'waive-finding',
        {
            candidateCommit: record.candidateCommit,
            findingId: 'M2',
            reviewEvidenceId: record.reviewEvidenceId,
        },
        { type: 'REVIEW_EXCEPTION' },
    ).apply();
    const waiver = f.view().task.record.waivers[0];
    f.mutate('start-review', { candidateCommit: record.candidateCommit });
    expect(
        f.accept(
            f.prepare('REVIEW', {
                findings: [
                    old,
                    { ...finding('M2', 'MEDIUM', 'ACCEPTED'), waiverId: waiver.waiverId },
                ],
            }),
        ).status,
    ).toBe('REVIEW_APPROVED');
});

test('human changes can reopen an unchanged historical obligation without duplicating or rewriting its identity', () => {
    const f = fixture();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('REOPEN')] });
    f.mutate('resume', { reason: 'Fix known obligation', resolution: null });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    f.review({ findings: [finding('REOPEN', 'HIGH', 'RESOLVED')] });
    humanAction(
        f,
        'request-human-changes',
        { candidateCommit: f.view().task.record.candidateCommit, findings: [finding('REOPEN')] },
        { type: 'PRODUCT_DECISION' },
    ).apply();
    expect(f.view().task.record.findings).toEqual([finding('REOPEN')]);
    expect(f.view().task.record.reviewApproval).toBeNull();
});

test('replay compares any supplied sidecar canonically, rejects changed semantics, and still works with missing files', () => {
    const f = fixture(),
        action = humanAction(
            f,
            'extend-scope',
            { paths: ['src/new'] },
            { type: 'SCOPE_EXTENSION' },
        );
    const result = action.apply(),
        before = durableState(f);
    action.bundle.decision.resolution.reason = 'Changed human decision';
    fs.writeFileSync(action.file, JSON.stringify(action.bundle));
    unchanged(f, action.apply, 'IDEMPOTENCY_CONFLICT');
    action.bundle.decision.resolution.reason = action.input.authorization.reason;
    fs.writeFileSync(action.file, JSON.stringify(action.bundle, null, 4) + '\n');
    expect(action.apply()).toEqual(result);
    expect(durableState(f)).toEqual(before);
    fs.rmSync(action.file);
    expect(action.apply()).toEqual(result);
});

test('a replayed or superseded intervention revision cannot authorize another mutation', () => {
    const f = fixture();
    const action = humanAction(
        f,
        'extend-scope',
        { paths: ['src/first'] },
        { type: 'SCOPE_EXTENSION' },
    );
    action.apply();
    const again = humanAction(
        f,
        'extend-scope',
        { paths: ['src/second'], authorization: action.input.authorization },
        { type: 'SCOPE_EXTENSION' },
    );
    unchanged(f, again.apply, 'HUMAN_AUTHORIZATION_REQUIRED');
});

test.each(['version', 'extra-field', 'relative-execution-path', 'duplicate-evidence-id'])(
    'malformed %s sidecars fail closed without durable changes',
    (fault) => {
        const f = fixture();
        const action = humanAction(
            f,
            'extend-scope',
            { paths: ['src/new'] },
            {
                type: 'SCOPE_EXTENSION',
                mutate(bundle) {
                    if (fault === 'version') bundle.schemaVersion = 2;
                    if (fault === 'extra-field') bundle.unapprovedField = true;
                    if (fault === 'relative-execution-path')
                        bundle.executions = [
                            {
                                evidenceId: 'bad',
                                specFile: 'relative.json',
                                resultFile: '/missing',
                            },
                        ];
                    if (fault === 'duplicate-evidence-id')
                        bundle.executions = Array.from({ length: 2 }, () => ({
                            evidenceId: 'duplicate',
                            specFile: '/missing-spec',
                            resultFile: '/missing-result',
                        }));
                },
            },
        );
        unchanged(f, action.apply, 'INVALID_EVIDENCE');
    },
);

test('sidecars cannot be symlinked or placed inside a source worktree', () => {
    const f = fixture();
    const action = humanAction(
        f,
        'extend-scope',
        { paths: ['src/new'] },
        { type: 'SCOPE_EXTENSION' },
    );
    const symlink = path.join(f.temporary, 'linked-bundle.json');
    fs.symlinkSync(action.file, symlink);
    unchanged(
        f,
        () =>
            f
                .service()
                .execute('extend-scope', { input: action.input, evidenceBundleFile: symlink }),
        'INVALID_EVIDENCE',
    );
    const inside = path.join(f.one, 'bundle.json');
    fs.copyFileSync(action.file, inside);
    unchanged(
        f,
        () =>
            f
                .service()
                .execute('extend-scope', { input: action.input, evidenceBundleFile: inside }),
        'INVALID_EVIDENCE',
    );
});

test('a human actor cannot take over an active orchestrated assignment', () => {
    const f = fixture({ mode: 'ORCHESTRATED' });
    unchanged(
        f,
        humanAction(
            f,
            'extend-scope',
            { paths: ['src/new'], actor: { role: 'HUMAN', id: 'fixture-human' } },
            { type: 'SCOPE_EXTENSION' },
        ).apply,
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
});

test('candidate changes expire MEDIUM waivers rather than letting a new review reuse them', () => {
    const f = fixture();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('M', 'MEDIUM')] });
    const record = f.view().task.record;
    humanAction(
        f,
        'waive-finding',
        {
            candidateCommit: record.candidateCommit,
            findingId: 'M',
            reviewEvidenceId: record.reviewEvidenceId,
        },
        { type: 'REVIEW_EXCEPTION' },
    ).apply();
    const old = f.view().task.record.waivers[0];
    f.mutate('invalidate-review', {
        candidateCommit: record.candidateCommit,
        reason: 'New candidate requires new decisions',
    });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    expect(f.view().task.record.waivers).toEqual([]);
    f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit });
    unchanged(
        f,
        () =>
            f.accept(
                f.prepare('REVIEW', {
                    findings: [{ ...finding('M', 'MEDIUM', 'ACCEPTED'), waiverId: old.waiverId }],
                }),
            ),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
});

test('visual approval can bind immutable archived artifact bytes after the original attempt files are gone', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION', {
        resultPatch(result) {
            result.output.visualArtifacts = ['visual.txt'];
        },
    });
    fs.writeFileSync(
        path.join(attempt.directory, 'visual.txt'),
        'Synthetic visual artifact, not product validation',
    );
    f.accept(attempt);
    f.review();
    fs.rmSync(attempt.directory, { recursive: true });
    humanAction(
        f,
        'approve-design',
        { candidateCommit: f.view().task.record.candidateCommit, artifactRefs: ['visual.txt'] },
        { type: 'DESIGN_APPROVAL' },
    ).apply();
    expect(f.view().task.record.designApproval.artifacts[0].digest).toMatch(/^[a-f0-9]{64}$/);
});

test('a repair producer cannot independently validate the integrated result', () => {
    const f = fixture();
    integrated(f);
    repairAction(f).apply();
    resume(f, { type: 'INTEGRATION_FAILURE' }).apply();
    unchanged(
        f,
        () => f.accept(f.prepare('INTEGRATION_VALIDATION', { producerId: 'repairer-23' })),
        'INVALID_EVIDENCE',
    );
});

test('restoration scope is literal, never interpreted as a Git wildcard', () => {
    const f = fixture({ tasks: [task('A', ['src/a[1]'])] }),
        file = 'src/a[1]/implementation.txt';
    f.commit(file);
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    f.merge();
    failedValidation(f).apply();
    fs.writeFileSync(path.join(f.repository, file), 'Not restored');
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: not a semantic restoration');
    const record = f.view().task.record;
    const action = humanAction(
        f,
        'reconcile-revert',
        { revertCommit: git(f.repository, 'rev-parse', 'HEAD'), safeRelease },
        {
            type: 'INTEGRATION_FAILURE',
            safety: safety(f),
            restoration: {
                semanticRestored: true,
                dependenciesSafe: true,
                evidenceRefs: ['Synthetic claim contradicted by Git'],
                revertedCommits: [record.integration.mergeCommit],
            },
        },
    );
    unchanged(f, action.apply, 'INTEGRATION_NOT_VERIFIED');
});

test('OPEN human requests can be archived with a block but are not recorded as applied authorizations', () => {
    const f = fixture();
    const input = humanInput(f, 'block', {
        block: {
            reasonCode: 'MANUAL_INTERVENTION_REQUIRED',
            description: 'An inbox request is not an applied grant',
            requiresHuman: true,
            resumeCondition: { type: 'HUMAN_RESOLVED', description: 'Resolve later', paths: [] },
            interventionId: null,
        },
        observedIntegration: null,
    });
    const bundle = writeBundle(f, input, { decide: false });
    bundle.bundle.decision = {
        schemaVersion: 1,
        interventionId: randomUUID(),
        revision: 1,
        status: 'OPEN',
        context: {
            taskId: 'A',
            assignmentId: input.assignmentId,
            taskRevision: input.expectedRevision,
            executionId: null,
            attemptId: null,
            candidateCommit: null,
        },
        createdAt: new Date().toISOString(),
        request: {
            type: 'UNEXPECTED_CHANGE',
            summary: 'Fixture request',
            description: 'Not a decision',
            impact: 'Hold',
            requestedPaths: [],
            alternatives: [],
            recommendation: null,
            references: [],
        },
        resolution: null,
    };
    fs.writeFileSync(bundle.file, JSON.stringify(bundle.bundle));
    f.service().execute('block', { input, evidenceBundleFile: bundle.file });
    expect(f.view().task.record.appliedDecisions).toEqual([]);
});
