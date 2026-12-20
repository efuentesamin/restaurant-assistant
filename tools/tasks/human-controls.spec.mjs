import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture, finding } from './test-support/lifecycle.mjs';
import { git } from './test-support/repository.mjs';
import {
    humanAction,
    humanInput,
    writeBundle,
    authorization,
    block,
    resume,
    safety,
    safeRelease,
    durableState,
} from './test-support/human.mjs';
const fixtures = [];
const fixture = (options) => {
    const f = lifecycleFixture(options);
    fixtures.push(f);
    return f;
};
afterEach(() => {
    for (const f of fixtures.splice(0)) f.cleanup();
});
function unchanged(f, action, code) {
    const before = durableState(f);
    expect(action).toThrow(expect.objectContaining({ code }));
    expect(durableState(f)).toEqual(before);
}

test.each([
    'IN_PROGRESS',
    'IMPLEMENTED',
    'IN_REVIEW',
    'CHANGES_REQUESTED',
    'REVIEW_APPROVED',
    'INTEGRATED',
])('block records derived %s predecessor and resumes only that phase', (phase) => {
    const f = fixture();
    if (phase !== 'IN_PROGRESS') f.implement();
    if (phase === 'IN_REVIEW')
        f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit });
    if (phase === 'CHANGES_REQUESTED')
        f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
    if (['REVIEW_APPROVED', 'INTEGRATED'].includes(phase)) f.review();
    if (phase === 'INTEGRATED') f.merge();
    const original = f.view().task.record;
    expect(block(f).status).toBe('BLOCKED');
    expect(f.view().task.record.previousStatus).toBe(phase);
    unchanged(
        f,
        () => f.mutate('resume', { reason: 'Text alone cannot resolve', resolution: null }),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
    expect(
        resume(f, {
            type: phase === 'INTEGRATED' ? 'INTEGRATION_FAILURE' : 'UNEXPECTED_CHANGE',
        }).apply().status,
    ).toBe(phase);
    expect(f.view().task.record.assignmentId).toBe(original.assignmentId);
    expect(f.view().task.record.branch).toBe(original.branch);
    expect(f.view().task.record.pullRequest).toEqual(original.pullRequest);
});

test('block remains possible with a dirty or switched source checkout, without claiming cessation', () => {
    const f = fixture();
    git(f.one, 'switch', '-c', 'unexpected-source');
    fs.writeFileSync(path.join(f.one, 'unpublished.txt'), 'keep');
    expect(block(f, 'UNEXPECTED_REPOSITORY_CHANGE').status).toBe('BLOCKED');
    unchanged(f, () => resume(f).apply(), 'ASSIGNMENT_MISMATCH');
    expect(fs.readFileSync(path.join(f.one, 'unpublished.txt'), 'utf8')).toBe('keep');
});

test.each([
    'context',
    'resolution-context',
    'intervention',
    'intervention-revision',
    'candidate',
    'parameters',
    'digest',
    'human',
    'decision',
    'timestamp',
])('human decisions reject mismatched %s atomically', (fault) => {
    const f = fixture();
    const action = humanAction(
        f,
        'extend-scope',
        { paths: ['src/additional'] },
        {
            type: 'SCOPE_EXTENSION',
            mutate(bundle) {
                const d = bundle.decision;
                if (fault === 'context') d.context.taskRevision++;
                if (fault === 'resolution-context') d.resolution.context.assignmentId = 'other';
                if (fault === 'intervention') d.interventionId = 'other';
                if (fault === 'intervention-revision') d.resolution.expectedInterventionRevision++;
                if (fault === 'candidate') d.context.candidateCommit = f.baseline;
                if (fault === 'parameters') d.resolution.authorizedPaths = ['src/not-approved'];
                if (fault === 'digest') d.request.references = ['not-this-mutation'];
                if (fault === 'human') d.resolution.authorization.authorizedBy.id = 'another-human';
                if (fault === 'decision') d.resolution.decision = 'release';
                if (fault === 'timestamp') d.createdAt = '2099-01-01T00:00:00.000Z';
            },
        },
    );
    unchanged(f, action.apply, 'HUMAN_AUTHORIZATION_REQUIRED');
});

test('scope extension atomically respects active reservations; unchanged authorization survives a conflicting attempt', () => {
    const f = fixture();
    f.service(f.two).execute('reserve', { input: f.reserve('B') });
    const action = humanAction(
        f,
        'extend-scope',
        { paths: ['src/b/extra'] },
        { type: 'SCOPE_EXTENSION' },
    );
    unchanged(f, action.apply, 'SCOPE_CONFLICT');
    // Independently release B, leaving A and its decision context unchanged.
    const shown = f.service().execute('show', { id: 'B' });
    const adapter = { ...f, one: f.two, view: () => f.service().execute('show', { id: 'B' }) };
    const input = {
        ...humanInput(adapter, 'release', {
            authorization: authorization(),
            reason: 'Fixture B done',
            safeRelease,
        }),
        taskId: 'B',
        assignmentId: shown.task.record.assignmentId,
    };
    const captured = writeBundle(adapter, input, { type: 'CANCELLATION', safety: safety(adapter) });
    f.service().execute('release', { input, evidenceBundleFile: captured.file });
    expect(action.apply().status).toBe('IN_PROGRESS');
    expect(f.view().task.record.effectiveScope).toEqual(['src/a', 'src/b/extra']);
    const response = action.apply();
    fs.rmSync(action.file);
    expect(action.apply()).toEqual(response);
});

test('material scope extension invalidates blocked review evidence and requires fresh implementation', () => {
    const f = fixture();
    f.implement();
    f.review();
    const old = f.view().task.record;
    block(f, 'SCOPE_EXTENSION_REQUIRED', {
        block: {
            reasonCode: 'SCOPE_EXTENSION_REQUIRED',
            description: 'Need exact new path',
            requiresHuman: true,
            resumeCondition: {
                type: 'SCOPE_AUTHORIZED',
                description: 'New scope registered',
                paths: ['src/new'],
            },
            interventionId: null,
        },
    });
    unchanged(f, () => resume(f, { type: 'SCOPE_EXTENSION' }).apply(), 'SCOPE_VIOLATION');
    humanAction(f, 'extend-scope', { paths: ['src/new'] }, { type: 'SCOPE_EXTENSION' }).apply();
    expect(f.view().task.record.reviewApproval).toBeNull();
    expect(f.view().task.record.previousStatus).toBe('IN_PROGRESS');
    expect(resume(f, { type: 'SCOPE_EXTENSION' }).apply().status).toBe('IN_PROGRESS');
    f.commit('src/new/fresh.txt');
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    expect(f.view().task.record.candidateCommit).not.toBe(old.candidateCommit);
    expect(f.view().task.record.assignmentId).toBe(old.assignmentId);
});

test('a human MEDIUM waiver permits independent waiver-only rereview without a correction round or code change', () => {
    const f = fixture();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('M', 'MEDIUM')] });
    const old = f.view().task.record;
    const action = humanAction(
        f,
        'waive-finding',
        {
            candidateCommit: old.candidateCommit,
            reviewEvidenceId: old.reviewEvidenceId,
            findingId: 'M',
        },
        { type: 'REVIEW_EXCEPTION' },
    );
    action.apply();
    expect(f.view().task.record.status).toBe('CHANGES_REQUESTED');
    const waiver = f.view().task.record.waivers[0];
    f.mutate('start-review', { candidateCommit: old.candidateCommit });
    const attempt = f.prepare('REVIEW', {
        findings: [{ ...finding('M', 'MEDIUM', 'ACCEPTED'), waiverId: waiver.waiverId }],
    });
    f.accept(attempt);
    const now = f.view().task.record;
    expect(now.status).toBe('REVIEW_APPROVED');
    expect(now.candidateCommit).toBe(old.candidateCommit);
    expect(now.correctionRound ?? 0).toBe(old.correctionRound ?? 0);
    f.merge();
    expect(
        f.accept(
            f.prepare('INTEGRATION_VALIDATION', {
                findings: [{ ...finding('M', 'MEDIUM', 'ACCEPTED'), waiverId: waiver.waiverId }],
            }),
        ).status,
    ).toBe('COMPLETED');
});

test.each(['BLOCKER', 'HIGH', 'LOW'])(
    '%s cannot use the human MEDIUM waiver handler',
    (severity) => {
        const f = fixture();
        f.implement();
        f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('F', severity)] });
        const record = f.view().task.record;
        unchanged(
            f,
            humanAction(
                f,
                'waive-finding',
                {
                    candidateCommit: record.candidateCommit,
                    findingId: 'F',
                    reviewEvidenceId: record.reviewEvidenceId,
                },
                { type: 'REVIEW_EXCEPTION' },
            ).apply,
            'REVIEW_REQUIRED',
        );
    },
);

test('design approval binds exact candidate and artifacts and is separate from merge authorization', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.implement();
    f.review();
    const record = f.view().task.record,
        integration = f.merge(false);
    // Existing integration handler still requires the separate visual gate.
    unchanged(
        f,
        () => f.mutate('integrated', { candidateCommit: record.candidateCommit, integration }),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
    // A gate cannot be retroactively approved after an unauthorized integration.
    unchanged(
        f,
        humanAction(
            f,
            'approve-design',
            { candidateCommit: record.candidateCommit, artifactRefs: ['src/a/implementation.txt'] },
            { type: 'DESIGN_APPROVAL' },
        ).apply,
        'INTEGRATION_NOT_VERIFIED',
    );
});

test('preintegration design approval registers immutable candidate artifacts and permits later ordinary merge', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.implement();
    f.review();
    const action = humanAction(
        f,
        'approve-design',
        {
            candidateCommit: f.view().task.record.candidateCommit,
            artifactRefs: ['src/a/implementation.txt'],
        },
        { type: 'DESIGN_APPROVAL' },
    );
    action.apply();
    expect(f.view().task.record.designApproval.artifacts[0].objectId).toBe(
        git(f.one, 'rev-parse', 'HEAD:src/a/implementation.txt'),
    );
    expect(f.merge().mergeCommit).toBeTruthy();
    expect(f.view().task.record.status).toBe('INTEGRATED');
});

test('human change requests retain assignment/PR/findings and require correction plus independent rereview', () => {
    const f = fixture({ mode: 'ORCHESTRATED' });
    f.implement();
    f.review();
    const old = f.view().task.record;
    humanAction(
        f,
        'request-human-changes',
        { candidateCommit: old.candidateCommit, findings: [finding('HUMAN')] },
        { type: 'PRODUCT_DECISION' },
    ).apply();
    expect(f.view().task.record.status).toBe('CHANGES_REQUESTED');
    expect(f.view().task.record.draftRequiredBeforeCorrection).toBe(true);
    f.mutate('resume', {
        reason: 'Coordinator must return PR to Draft before launching correction',
        resolution: null,
    });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    f.review({ findings: [finding('HUMAN', 'HIGH', 'RESOLVED')] });
    expect(f.view().task.record.assignmentId).toBe(old.assignmentId);
    expect(f.view().task.record.pullRequest.number).toBe(old.pullRequest.number);
});

test.each(['MANUAL', 'ORCHESTRATED'])(
    'safe %s release preserves unpublished resources and monotonic revisions across a new assignment',
    (mode) => {
        const f = fixture({ mode });
        f.commit();
        fs.writeFileSync(path.join(f.one, 'unpublished.txt'), 'never delete');
        const original = f.view(),
            head = git(f.one, 'rev-parse', 'HEAD');
        const action = humanAction(
            f,
            'release',
            { safeRelease },
            { type: 'CANCELLATION', safety: safety(f, { sourceHead: head }) },
        );
        const released = action.apply();
        expect(released.status).toBe('PENDING');
        expect(fs.readFileSync(path.join(f.one, 'unpublished.txt'), 'utf8')).toBe('never delete');
        expect(git(f.one, 'rev-parse', 'HEAD')).toBe(head);
        fs.rmSync(action.file);
        expect(action.apply()).toEqual(released);
        f.service(f.two).execute('reserve', {
            input: {
                ...f.reserve('A', 'second-assignment', mode),
                targetCommit: git(f.repository, 'rev-parse', 'dev'),
            },
        });
        const next = f.view();
        expect(next.task.revision).toBeGreaterThan(released.revision);
        expect(next.task.record.assignmentId).not.toBe(original.task.record.assignmentId);
        unchanged(
            f,
            () =>
                f.mutate('block', {
                    assignmentId: original.task.record.assignmentId,
                    block: {
                        reasonCode: 'MANUAL_INTERVENTION_REQUIRED',
                        description: 'stale',
                        requiresHuman: true,
                        resumeCondition: {
                            type: 'HUMAN_RESOLVED',
                            description: 'stale',
                            paths: [],
                        },
                        interventionId: null,
                    },
                    observedIntegration: null,
                }),
            'ASSIGNMENT_MISMATCH',
        );
    },
);

test.each(['UNKNOWN', 'CANCEL_REQUESTED'])(
    'release refuses %s worker attestations atomically',
    (workers) => {
        const f = fixture();
        unchanged(
            f,
            humanAction(
                f,
                'release',
                { safeRelease },
                { type: 'CANCELLATION', safety: safety(f, { workers }) },
            ).apply,
            'INVALID_EVIDENCE',
        );
    },
);

test('release rejects observed integration, even when the candidate later advances', () => {
    const f = fixture();
    f.implement();
    f.merge(false);
    f.commit();
    unchanged(
        f,
        humanAction(
            f,
            'release',
            { safeRelease },
            {
                type: 'CANCELLATION',
                safety: safety(f, { sourceHead: git(f.one, 'rev-parse', 'HEAD') }),
            },
        ).apply,
        'INTEGRATION_NOT_VERIFIED',
    );
});

test.each(['OPEN', 'UNKNOWN', 'MERGED'])('ordinary release rejects a %s PR inventory', (state) => {
    const f = fixture({ mode: 'ORCHESTRATED' });
    f.implement();
    const inventory = safety(f);
    inventory.pullRequests[0].state = state;
    unchanged(
        f,
        humanAction(f, 'release', { safeRelease }, { type: 'CANCELLATION', safety: inventory })
            .apply,
        'INTEGRATION_NOT_VERIFIED',
    );
});

test('human controls share precommit rollback, postcommit receipts and exact CLI replay', () => {
    const f = fixture();
    const action = humanAction(
        f,
        'extend-scope',
        { paths: ['src/additional'] },
        { type: 'SCOPE_EXTENSION' },
    );
    const before = durableState(f);
    expect(() =>
        action.apply({ hooks: { beforeCommit: () => fs.appendFileSync(action.file, ' ') } }),
    ).toThrow();
    expect(durableState(f)).toEqual(before);
    fs.writeFileSync(action.file, JSON.stringify(action.bundle));
    expect(() =>
        action.apply({
            hooks: {
                afterCommit: () => {
                    git(
                        f.repository,
                        'commit',
                        '--allow-empty',
                        '-m',
                        'test: postcommit target race',
                    );
                },
            },
        }),
    ).toThrow(expect.objectContaining({ details: expect.objectContaining({ committed: true }) }));
    fs.rmSync(action.file);
    expect(action.apply().status).toBe('IN_PROGRESS');
    const replay = f.invoke(
        f.repository,
        ['extend-scope', 'A', '--input', '-', '--evidence-bundle', action.file],
        action.input,
    );
    expect(replay.status).toBe(0);
    expect(replay.envelope.ok).toBe(true);
});
