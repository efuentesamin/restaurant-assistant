import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture, finding } from './test-support/lifecycle.mjs';
import { git, cli, namespace, task as makeTask } from './test-support/repository.mjs';
import { spawnSync } from 'node:child_process';
import { sha256 } from './execution-evidence.mjs';

const fixtures = [];
function setup(options) {
    const f = lifecycleFixture(options);
    fixtures.push(f);
    return f;
}
afterEach(() => {
    for (const f of fixtures) f.cleanup();
    fixtures.length = 0;
});
const expectCode = (callback, code) => expect(callback).toThrow(expect.objectContaining({ code }));
function counts(f) {
    const store = f.store();
    try {
        return store.read((db) =>
            Object.fromEntries(
                ['tasks', 'assignments', 'evidence', 'transitions', 'requests'].map((table) => [
                    table,
                    db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count,
                ]),
            ),
        );
    } finally {
        store.close();
    }
}
function rewrite(attempt, mutate) {
    mutate(attempt.result);
    fs.writeFileSync(attempt.spec.result.path, JSON.stringify(attempt.result));
}
function rewriteSpec(attempt, mutate) {
    mutate(attempt.spec);
    fs.writeFileSync(attempt.executionSpecFile, JSON.stringify(attempt.spec));
    rewrite(attempt, (result) => {
        result.specDigest = sha256(fs.readFileSync(attempt.executionSpecFile));
    });
}

test.each(['MANUAL', 'ORCHESTRATED'])(
    'happy lifecycle %s retains assignment, closes only after independent integrated validation and unlocks dependent',
    (mode) => {
        const f = setup({ mode });
        const original = f.view().task.record.assignmentId;
        f.implement();
        expect(f.view().task.record.status).toBe('IMPLEMENTED');
        f.review();
        expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
        f.merge();
        expect(f.view().task.record.status).toBe('INTEGRATED');
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((task) => task.id),
        ).not.toContain('D');
        f.accept(f.prepare('INTEGRATION_VALIDATION'));
        expect(f.view().task.record).toMatchObject({
            status: 'COMPLETED',
            assignmentId: original,
            requiresReconciliation: false,
        });
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((task) => task.id),
        ).toContain('D');
        expect(
            f
                .service()
                .execute('history', { id: 'A' })
                .transitions.map((entry) => entry.operation),
        ).toEqual([
            'reserve',
            'implemented',
            'start-review',
            'approve-review',
            'integrated',
            'complete',
        ]);
    },
);

test.each([
    [
        'result execution identity',
        (a) =>
            rewrite(a, (r) => {
                r.executionId = 'different';
            }),
    ],
    [
        'attempt identity',
        (a) =>
            rewrite(a, (r) => {
                r.attemptId = 'different';
            }),
    ],
    [
        'task identity',
        (a) =>
            rewrite(a, (r) => {
                r.taskId = 'B';
            }),
    ],
    [
        'assignment identity',
        (a) =>
            rewrite(a, (r) => {
                r.assignmentId = 'old';
            }),
    ],
    [
        'result revision',
        (a) =>
            rewrite(a, (r) => {
                r.expectedRevision++;
            }),
    ],
    [
        'spec digest',
        (a) =>
            rewrite(a, (r) => {
                r.specDigest = '0'.repeat(64);
            }),
    ],
    [
        'producer role',
        (a) =>
            rewrite(a, (r) => {
                r.producedBy.role = 'REVIEWER';
            }),
    ],
    [
        'time order',
        (a) =>
            rewrite(a, (r) => {
                r.finishedAt = '2025-01-01T00:00:00.000Z';
            }),
    ],
    [
        'missing check',
        (a) =>
            rewrite(a, (r) => {
                r.checks = [];
            }),
    ],
    [
        'duplicate check',
        (a) =>
            rewrite(a, (r) => {
                r.checks.push(r.checks[0]);
            }),
    ],
    [
        'unknown check',
        (a) =>
            rewrite(a, (r) => {
                r.checks[0].id = 'made-up';
            }),
    ],
    [
        'wrong check SHA',
        (a, f) =>
            rewrite(a, (r) => {
                r.checks[0].commit = f.baseline;
            }),
    ],
    [
        'failed check',
        (a) =>
            rewrite(a, (r) => {
                r.checks[0].outcome = 'FAILED';
            }),
    ],
    [
        'skipped check',
        (a) =>
            rewrite(a, (r) => {
                r.checks[0].outcome = 'SKIPPED';
            }),
    ],
    [
        'unapproved applicability',
        (a) =>
            rewrite(a, (r) => {
                r.checks[0].outcome = 'NOT_APPLICABLE';
            }),
    ],
    [
        'assessment exit code',
        (a) =>
            rewrite(a, (r) => {
                r.checks[0].exitCode = 0;
            }),
    ],
    [
        'missing criterion',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria = [];
            }),
    ],
    [
        'duplicate criterion',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria.push(r.acceptanceCriteria[0]);
            }),
    ],
    [
        'unknown criterion',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria[0].criterionId = 'invented';
            }),
    ],
    [
        'unsatisfied criterion',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria[0].status = 'NOT_SATISFIED';
            }),
    ],
    [
        'criterion has no references',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria[0].checkRefs = [];
            }),
    ],
    [
        'criterion unknown check reference',
        (a) =>
            rewrite(a, (r) => {
                r.acceptanceCriteria[0].checkRefs = ['unknown'];
            }),
    ],
    [
        'incorrect changed paths',
        (a) =>
            rewrite(a, (r) => {
                r.output.changedPaths = ['src/a/missing.txt'];
            }),
    ],
    [
        'execution mode',
        (a) =>
            rewriteSpec(a, (s) => {
                s.mode = 'ORCHESTRATED';
            }),
    ],
    [
        'untrusted policy digest',
        (a) =>
            rewriteSpec(a, (s) => {
                s.validation.policyDigest = '0'.repeat(64);
            }),
    ],
    [
        'untrusted task digest',
        (a) =>
            rewriteSpec(a, (s) => {
                s.task.specDigest = '0'.repeat(64);
            }),
    ],
    [
        'weakened pinned check',
        (a) =>
            rewriteSpec(a, (s) => {
                s.validation.requirements[0].required = false;
            }),
    ],
    [
        'weakened pinned criterion',
        (a) =>
            rewriteSpec(a, (s) => {
                s.task.criteria[0].required = false;
            }),
    ],
    [
        'wrong start head',
        (a) =>
            rewriteSpec(a, (s) => {
                s.workspace.expectedHead = a.result.output.candidateCommit;
            }),
    ],
    [
        'wrong assigned branch',
        (a) =>
            rewriteSpec(a, (s) => {
                s.repository.branchRef = 'refs/heads/other';
            }),
    ],
    [
        'unauthorized target write',
        (a) =>
            rewriteSpec(a, (s) => {
                s.authorization.modifyTarget = true;
            }),
    ],
    [
        'no explicit commit permission',
        (a) =>
            rewriteSpec(a, (s) => {
                s.authorization.createCommits = false;
            }),
    ],
    [
        'unknown local effects',
        (a) =>
            rewrite(a, (r) => {
                r.partialEffects.workspaceModified = null;
            }),
    ],
    [
        'unknown remote effects',
        (a) =>
            rewrite(a, (r) => {
                r.partialEffects.remoteBranchPublished = null;
            }),
    ],
    [
        'out-of-scope declared effects',
        (a) =>
            rewrite(a, (r) => {
                r.partialEffects.knownPaths = ['outside/changed.txt'];
            }),
    ],
    [
        'unrelated commit effects',
        (a, f) =>
            rewrite(a, (r) => {
                r.partialEffects.commitsCreated = [
                    git(
                        f.repository,
                        'commit-tree',
                        git(f.repository, 'rev-parse', 'HEAD^{tree}'),
                        '-m',
                        'test: unrelated effects',
                    ),
                ];
            }),
    ],
    [
        'untrusted recovery',
        (a) =>
            rewriteSpec(a, (s) => {
                s.recovery = a.result.partialEffects;
            }),
    ],
])('implementation rejects %s with no evidence/history/receipt mutation', (_name, change) => {
    const f = setup();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    const before = counts(f);
    change(attempt, f);
    expect(() => f.accept(attempt)).toThrow();
    expect(counts(f)).toEqual(before);
    expect(f.view().task.revision).toBe(1);
});

test.each(['tracked', 'untracked', 'head', 'branch'])(
    'assigned candidate rejects %s drift',
    (kind) => {
        const f = setup();
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        const before = counts(f);
        if (kind === 'tracked')
            fs.appendFileSync(path.join(f.one, 'src/a/implementation.txt'), 'dirty');
        if (kind === 'untracked') fs.writeFileSync(path.join(f.one, 'untracked.txt'), 'dirty');
        if (kind === 'head') git(f.one, 'commit', '--allow-empty', '-m', 'test: stale snapshot');
        if (kind === 'branch') git(f.one, 'checkout', '-b', 'wrong-branch');
        expect(() => f.accept(attempt)).toThrow();
        expect(counts(f)).toEqual(before);
    },
);

test('candidate-side policy edits cannot relax target-pinned requirements', () => {
    const f = setup({
        tasks: [makeTask('A', ['src/a', 'docs/implementation/harness-v1.1'])],
    });
    const policy = path.join(f.one, 'docs/implementation/harness-v1.1/validation-policy.json');
    const weakened = JSON.parse(fs.readFileSync(policy));
    weakened.checks['fixture-test'].required = false;
    fs.writeFileSync(policy, JSON.stringify(weakened));
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    rewrite(attempt, (r) => {
        r.checks = [];
        r.acceptanceCriteria[0].checkRefs = [];
        r.acceptanceCriteria[0].implementationRefs = ['src/a/implementation.txt'];
    });
    expectCode(() => f.accept(attempt), 'INVALID_EVIDENCE');
});

test('empty tree candidate cannot be registered even with claimed changed paths', () => {
    const f = setup();
    git(f.one, 'commit', '--allow-empty', '-m', 'test: empty tree');
    const attempt = f.prepare('IMPLEMENTATION');
    rewrite(attempt, (r) => {
        r.output.changedPaths = ['src/a/fake.txt'];
    });
    expectCode(() => f.accept(attempt), 'INVALID_EVIDENCE');
});

test.each([
    ['outside/old.txt', 'src/a/renamed.txt'],
    ['src/a/old.txt', 'outside/renamed.txt'],
])('rename %s to %s checks both sides', (from, to) => {
    const f = setup({ files: { [from]: 'fixture' } });
    fs.mkdirSync(path.dirname(path.join(f.one, to)), { recursive: true });
    git(f.one, 'mv', from, to);
    git(f.one, 'commit', '-m', 'test: rename crosses scope');
    expectCode(() => f.accept(f.prepare('IMPLEMENTATION')), 'SCOPE_VIOLATION');
});

test.each(['assignment', 'revision', 'role', 'workspace'])(
    'stale/unauthorized %s cannot register implementation',
    (kind) => {
        const f = setup();
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        if (kind === 'assignment') attempt.input.assignmentId = 'previous-assignment';
        if (kind === 'revision') attempt.input.expectedRevision = 999;
        if (kind === 'role')
            attempt.input.actor = { role: 'REVIEWER', id: attempt.result.producedBy.id };
        if (kind === 'workspace') attempt.cwd = f.repository;
        expect(() => f.accept(attempt)).toThrow();
        expect(f.view().task.revision).toBe(1);
    },
);

test.each([
    'missing',
    'different-head',
    'wrong-base',
    'wrong-repository',
    'wrong-repository-correction',
])('orchestrated PR %s refuses', (kind) => {
    const f = setup({ mode: 'ORCHESTRATED' });
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    if (kind === 'missing')
        rewrite(attempt, (r) => {
            r.output.pullRequest = null;
            r.partialEffects.pullRequest = null;
        });
    if (kind === 'different-head')
        rewrite(attempt, (r) => {
            r.output.pullRequest.headCommit = f.baseline;
        });
    if (kind === 'wrong-base')
        rewrite(attempt, (r) => {
            r.output.pullRequest.baseRef = 'main';
        });
    if (kind === 'wrong-repository')
        rewrite(attempt, (r) => {
            r.output.pullRequest.repository = 'untrusted/repository';
        });
    if (kind === 'wrong-repository-correction') {
        f.accept(attempt);
        f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
        f.mutate('resume', { reason: 'Correct', resolution: null });
        f.commit();
        const correction = f.prepare('CORRECTION');
        rewrite(correction, (r) => {
            r.output.pullRequest.repository = 'different/repository';
            r.partialEffects.pullRequest.repository = 'different/repository';
        });
        expectCode(() => f.accept(correction), 'INVALID_EVIDENCE');
        return;
    }
    expectCode(() => f.accept(attempt), 'INVALID_EVIDENCE');
});

test('orchestrated agents cannot invoke transitions directly', () => {
    const f = setup({ mode: 'ORCHESTRATED' });
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    attempt.input.actor = attempt.result.producedBy;
    expectCode(() => f.accept(attempt), 'HUMAN_AUTHORIZATION_REQUIRED');
});

test('correction preserves assignment/branch/PR and old findings until independent re-review verifies resolution', () => {
    const f = setup({ mode: 'ORCHESTRATED' });
    f.implement();
    const original = f.view();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
    const failedReview = f.view().task.record.reviewEvidenceId;
    f.mutate('resume', { reason: 'Correct exact obligations', resolution: null });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    expect(f.view().task.record.findings[0].status).toBe('OPEN');
    expect(f.view().task.record.assignmentId).toBe(original.task.record.assignmentId);
    expect(f.view().task.record.branch).toBe(original.task.record.branch);
    expect(f.view().task.record.pullRequest.number).toBe(original.task.record.pullRequest.number);
    f.review({ findings: [finding('F1', 'HIGH', 'RESOLVED')] });
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
    const history = f.service().execute('history', { id: 'A' });
    expect(
        history.evidence.find((e) => e.evidenceId === failedReview).payload.result.output
            .findings[0].status,
    ).toBe('OPEN');
    expect(history.evidence.at(-1).payload.result.output.findings[0].status).toBe('RESOLVED');
});

test.each([
    'self-review',
    'different-candidate',
    'open-high',
    'open-medium',
    'forged-waiver',
    'duplicate-findings',
    'readonly-effects',
    'readonly-authorization',
])('review rejects %s', (kind) => {
    const f = setup();
    f.implement();
    f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit });
    const attempt = f.prepare('REVIEW');
    if (kind === 'self-review') {
        attempt.input.actor.id = 'implementer';
        rewrite(attempt, (r) => {
            r.producedBy.id = 'implementer';
        });
    }
    if (kind === 'different-candidate')
        rewrite(attempt, (r) => {
            r.output.candidateCommit = f.baseline;
        });
    if (kind === 'open-high')
        rewrite(attempt, (r) => {
            r.output.findings = [finding()];
        });
    if (kind === 'open-medium')
        rewrite(attempt, (r) => {
            r.output.findings = [finding('F1', 'MEDIUM')];
        });
    if (kind === 'forged-waiver')
        rewrite(attempt, (r) => {
            r.output.findings = [
                { ...finding('F1', 'MEDIUM', 'ACCEPTED'), waiverId: 'fabricated' },
            ];
        });
    if (kind === 'duplicate-findings')
        rewrite(attempt, (r) => {
            r.output.findings = [finding(), finding()];
        });
    if (kind === 'readonly-effects')
        rewrite(attempt, (r) => {
            r.partialEffects.commitsCreated = [f.baseline];
        });
    if (kind === 'readonly-authorization')
        rewriteSpec(attempt, (s) => {
            s.authorization.modifyFiles = true;
        });
    const before = counts(f);
    expect(() => f.accept(attempt)).toThrow();
    expect(counts(f)).toEqual(before);
});

test('LOW findings are nonblocking, and negative review can report failed assessments without inventing a pass', () => {
    const f = setup();
    f.implement();
    f.review({ findings: [finding('LOW-1', 'LOW')] });
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
    const g = setup();
    g.implement();
    g.mutate('start-review', { candidateCommit: g.view().task.record.candidateCommit });
    const negative = g.prepare('REVIEW', { decision: 'CHANGES_REQUESTED', findings: [finding()] });
    rewrite(negative, (r) => {
        r.checks[0].outcome = 'FAILED';
        r.acceptanceCriteria[0].status = 'NOT_SATISFIED';
    });
    g.accept(negative);
    expect(g.view().task.record.status).toBe('CHANGES_REQUESTED');
});

test.each(['omit', 'rewrite', 'supersede-away', 'cycle', 'disposition'])(
    'correction/re-review cannot discard finding through %s',
    (kind) => {
        const f = setup();
        f.implement();
        f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
        f.mutate('resume', { reason: 'Correct', resolution: null });
        f.commit();
        const correction = f.prepare('CORRECTION');
        if (kind === 'disposition') {
            rewrite(correction, (r) => {
                r.output.resolvedFindings = [];
            });
            expectCode(() => f.accept(correction), 'INVALID_EVIDENCE');
            return;
        }
        f.accept(correction);
        f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit });
        const review = f.prepare('REVIEW', { findings: [finding('F1', 'HIGH', 'RESOLVED')] });
        rewrite(review, (r) => {
            if (kind === 'omit') r.output.findings = [];
            if (kind === 'rewrite') r.output.findings[0].severity = 'LOW';
            if (kind === 'supersede-away')
                r.output.findings = [
                    { ...finding(), status: 'SUPERSEDED', supersededBy: 'F2' },
                    finding('F2', 'LOW', 'RESOLVED'),
                ];
            if (kind === 'cycle')
                r.output.findings = [
                    { ...finding(), status: 'SUPERSEDED', supersededBy: 'F2' },
                    { ...finding('F2'), status: 'SUPERSEDED', supersededBy: 'F1' },
                ];
        });
        expectCode(() => f.accept(review), 'INVALID_EVIDENCE');
    },
);

test('candidate change requires invalidation, fresh evidence and new independent review; historical approval is immutable', () => {
    const f = setup();
    f.implement();
    f.review();
    const approved = f.view().task.record,
        prior = approved.reviewEvidenceId;
    f.commit();
    expectCode(
        () => f.mutate('start-review', { candidateCommit: approved.candidateCommit }),
        'INVALID_TRANSITION',
    );
    f.mutate('invalidate-review', {
        candidateCommit: approved.candidateCommit,
        reason: 'Candidate changed',
    });
    expect(f.view().task.record).toMatchObject({
        status: 'IN_PROGRESS',
        candidateCommit: null,
        reviewApproval: null,
        designApproval: null,
        waivers: [],
    });
    expectCode(
        () =>
            f.mutate('integrated', { candidateCommit: approved.candidateCommit, integration: {} }),
        'INVALID_ARGUMENT',
    );
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    const history = f.service().execute('history', { id: 'A' });
    expect(
        history.evidence.find((entry) => entry.evidenceId === prior).payload.result.output
            .candidateCommit,
    ).toBe(approved.candidateCommit);
});

test.each(['beforeCommit', 'afterCommit'])(
    'lifecycle target race at %s rolls back or returns committed reconciliation with receipt',
    (phase) => {
        const f = setup();
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        const before = counts(f);
        const service = f.service(f.one, {
            hooks: {
                [phase]: () =>
                    git(f.repository, 'commit', '--allow-empty', '-m', 'test: target race'),
            },
        });
        expect(() =>
            service.execute('implemented', {
                input: attempt.input,
                executionSpecFile: attempt.executionSpecFile,
            }),
        ).toThrow(
            expect.objectContaining({
                code: 'TARGET_CHANGED',
                details: expect.objectContaining({ committed: phase === 'afterCommit' }),
            }),
        );
        if (phase === 'beforeCommit') expect(counts(f)).toEqual(before);
        else expect(f.accept(attempt).status).toBe('IMPLEMENTED');
    },
);

test.each(['artifact', 'spec', 'snapshot'])(
    'execution %s mutation before commit rolls back',
    (kind) => {
        const f = setup();
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        if (kind === 'artifact') {
            fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'original');
            rewrite(attempt, (r) => {
                r.checks[0].artifactRefs = ['proof.txt'];
                r.checks[0].trust = 'ARTIFACT_BACKED';
            });
        }
        const before = counts(f);
        expect(() =>
            f.accept(attempt, {
                hooks: {
                    beforeCommit: () => {
                        if (kind === 'artifact')
                            fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'changed');
                        if (kind === 'spec') fs.appendFileSync(attempt.executionSpecFile, ' ');
                        if (kind === 'snapshot')
                            git(f.one, 'commit', '--allow-empty', '-m', 'test: snapshot moved');
                    },
                },
            }),
        ).toThrow();
        expect(counts(f)).toEqual(before);
    },
);

test('artifact escapes and symlinks refuse; accepted artifacts remain immutable after external files change', () => {
    const f = setup();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    const outside = path.join(f.temporary, 'outside-proof');
    fs.writeFileSync(outside, 'outside');
    fs.symlinkSync(outside, path.join(attempt.directory, 'link.txt'));
    rewrite(attempt, (r) => {
        r.checks[0].artifactRefs = ['link.txt'];
    });
    expectCode(() => f.accept(attempt), 'INVALID_EVIDENCE');
    fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'captured');
    rewrite(attempt, (r) => {
        r.checks[0].artifactRefs = ['proof.txt'];
    });
    f.accept(attempt);
    fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'changed externally');
    expect(
        f.service().execute('history', { id: 'A' }).evidence[0].payload.artifacts[0].bytesBase64,
    ).toBe(Buffer.from('captured').toString('base64'));
});

test.each(['artifact', 'snapshot'])(
    'postcommit %s race reports the committed receipt instead of claiming rollback',
    (kind) => {
        const f = setup();
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        if (kind === 'artifact') {
            fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'original');
            rewrite(attempt, (r) => {
                r.checks[0].artifactRefs = ['proof.txt'];
            });
        }
        expect(() =>
            f.accept(attempt, {
                hooks: {
                    afterCommit: () => {
                        if (kind === 'artifact')
                            fs.writeFileSync(path.join(attempt.directory, 'proof.txt'), 'changed');
                        else
                            git(
                                f.one,
                                'commit',
                                '--allow-empty',
                                '-m',
                                'test: source postcommit race',
                            );
                    },
                },
            }),
        ).toThrow(
            expect.objectContaining({
                details: expect.objectContaining({
                    committed: true,
                    requestId: attempt.input.requestId,
                }),
            }),
        );
        expect(f.accept(attempt).status).toBe('IMPLEMENTED');
    },
);

test('LOW technical acceptance needs no MEDIUM waiver; BLOCKER/HIGH cannot be waived', () => {
    const f = setup();
    f.implement();
    f.review({ findings: [finding('L1', 'LOW', 'ACCEPTED')] });
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
    for (const severity of ['HIGH', 'BLOCKER']) {
        const g = setup();
        g.implement();
        expect(() => g.review({ findings: [finding('B1', severity, 'ACCEPTED')] })).toThrow(
            expect.objectContaining({ code: 'REVIEW_REQUIRED' }),
        );
    }
});

test('an empty-commit correction cannot fake material progress', () => {
    const f = setup();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
    f.mutate('resume', { reason: 'Correct', resolution: null });
    git(f.one, 'commit', '--allow-empty', '-m', 'test: no material correction');
    expectCode(() => f.accept(f.prepare('CORRECTION')), 'INVALID_EVIDENCE');
});

test('unrelated candidate history cannot replace the reservation baseline', () => {
    const f = setup();
    f.commit();
    const orphan = git(
        f.one,
        'commit-tree',
        git(f.one, 'rev-parse', 'HEAD^{tree}'),
        '-m',
        'test: orphan candidate',
    );
    git(f.one, 'update-ref', 'refs/heads/fixture-one', orphan);
    expectCode(() => f.accept(f.prepare('IMPLEMENTATION')), 'INVALID_BASELINE');
});

test('criterion references can identify scoped deletions but cannot escape the repository', () => {
    const f = setup({ files: { 'src/a/obsolete.txt': 'obsolete' } });
    git(f.one, 'rm', 'src/a/obsolete.txt');
    git(f.one, 'commit', '-m', 'test: delete obsolete source');
    const attempt = f.prepare('IMPLEMENTATION');
    rewrite(attempt, (r) => {
        r.acceptanceCriteria[0].implementationRefs = ['src/a/obsolete.txt'];
    });
    expect(f.accept(attempt).status).toBe('IMPLEMENTED');
    const g = setup();
    g.commit();
    const escape = g.prepare('IMPLEMENTATION');
    rewrite(escape, (r) => {
        r.acceptanceCriteria[0].testRefs = ['../escape'];
    });
    expect(() => g.accept(escape)).toThrow();
});

test('CLI result transport requires the explicit spec; receipt replay needs no remaining external files', () => {
    const f = setup();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    const invoke = (extra) =>
        spawnSync(
            process.execPath,
            [
                cli,
                'implemented',
                'A',
                '--input',
                '-',
                '--development',
                namespace,
                '--json',
                ...extra,
            ],
            { cwd: f.one, input: JSON.stringify(attempt.input), encoding: 'utf8' },
        );
    const absent = invoke([]);
    expect(absent.status).toBe(2);
    const accepted = invoke(['--execution-spec', attempt.executionSpecFile]);
    expect(accepted.status).toBe(0);
    fs.rmSync(attempt.directory, { recursive: true });
    const replay = invoke(['--execution-spec', attempt.executionSpecFile]);
    expect(replay.status).toBe(0);
    expect(JSON.parse(replay.stdout)).toEqual(JSON.parse(accepted.stdout));
});
