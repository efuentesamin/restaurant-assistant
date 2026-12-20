import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture } from './test-support/lifecycle.mjs';
import { git } from './test-support/repository.mjs';
import { humanAction, safety, safeRelease, durableState, block } from './test-support/human.mjs';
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
function unchanged(f, action, code, details) {
    const before = durableState(f);
    expect(action).toThrow(
        expect.objectContaining({
            code,
            ...(details ? { details: expect.objectContaining(details) } : {}),
        }),
    );
    expect(durableState(f)).toEqual(before);
    const store = f.store();
    try {
        expect(
            store.read(
                (db) =>
                    db
                        .prepare('SELECT count(*) AS count FROM assignments WHERE ended_at IS NULL')
                        .get().count,
            ),
        ).toBe(1);
    } finally {
        store.close();
    }
}
function release(f) {
    return humanAction(f, 'release', { safeRelease }, { type: 'CANCELLATION', safety: safety(f) });
}
function squash(f) {
    git(f.repository, 'merge', '--squash', 'fixture-one');
    git(f.repository, 'commit', '-m', 'test: unexpected squash incorporation');
    return git(f.repository, 'rev-parse', 'HEAD');
}
function targetFile(f, file, text) {
    fs.mkdirSync(path.dirname(path.join(f.repository, file)), { recursive: true });
    fs.writeFileSync(path.join(f.repository, file), text);
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: target change');
}

test.each(['squash', 'cherry-pick'])(
    'release rejects %s incorporation with different Git identity and preserves every durable row',
    (kind) => {
        const f = fixture();
        f.implement();
        const candidate = f.view().task.record.candidateCommit;
        const incorporated =
            kind === 'squash'
                ? squash(f)
                : (git(f.repository, 'cherry-pick', '-x', candidate),
                  git(f.repository, 'rev-parse', 'HEAD'));
        expect(incorporated).not.toBe(candidate);
        expect(git(f.repository, 'diff', candidate, incorporated, '--', 'src/a')).toBe('');
        unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED');
        expect(f.view().task.record.status).toBe('IMPLEMENTED');
    },
);

test.each([
    'advanced-source',
    'additional-target-file',
    'subsequent-target-edit',
    'subsequent-revert',
])('release cannot hide a squash through %s', (change) => {
    const f = fixture();
    f.implement();
    const incorporated = squash(f);
    if (change === 'advanced-source') f.commit('src/a/later-source.txt');
    if (change === 'additional-target-file')
        targetFile(f, 'src/a/other.txt', 'other target effect');
    if (change === 'subsequent-target-edit')
        targetFile(f, 'src/a/implementation.txt', 'later edit obscures the equivalent tip');
    if (change === 'subsequent-revert') git(f.repository, 'revert', '--no-edit', incorporated);
    unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED');
});

test('release rejects equivalent patches even when unrelated edits in the same file prevent tree equality', () => {
    const file = 'src/a/shared.txt',
        lines = Array.from({ length: 40 }, (_, index) => `line ${index}\n`);
    const f = fixture({ files: { [file]: lines.join('') } });
    const source = [...lines];
    source[2] = 'source change\n';
    f.commit(file, source.join(''));
    f.accept(f.prepare('IMPLEMENTATION'));
    const candidate = git(f.one, 'rev-parse', 'HEAD');
    const target = [...lines];
    target[35] = 'unrelated target change\n';
    targetFile(f, file, target.join(''));
    git(f.repository, 'cherry-pick', '-x', candidate);
    expect(git(f.repository, 'diff', candidate, 'HEAD', '--', file)).not.toBe('');
    unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED', {
        incorporationKind: 'PATCH_EQUIVALENCE',
    });
});

test.each(['cherry-pick', 'multi-commit-squash'])(
    'reachable %s effects cannot disappear from the guard behind an ours merge',
    (kind) => {
        const f = fixture();
        f.commit();
        if (kind === 'multi-commit-squash') f.commit('src/a/second.txt');
        f.accept(f.prepare('IMPLEMENTATION'));
        const candidate = f.view().task.record.candidateCommit;
        git(f.repository, 'switch', '-c', 'rewritten-side', 'dev');
        if (kind === 'cherry-pick') git(f.repository, 'cherry-pick', '-x', candidate);
        else squash(f);
        git(f.repository, 'switch', 'dev');
        git(
            f.repository,
            'merge',
            '--no-ff',
            '-s',
            'ours',
            'rewritten-side',
            '-m',
            'test: discard visible side effects but retain incorporation history',
        );
        expect(git(f.repository, 'diff', f.baseline, 'HEAD', '--', 'src/a')).toBe('');
        unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED', {
            incorporationKind:
                kind === 'cherry-pick' ? 'PATCH_EQUIVALENCE' : 'SCOPED_TREE_EQUIVALENCE',
        });
    },
);

test('an unrelated target change does not masquerade as incorporation or prevent safe release', () => {
    const f = fixture();
    f.implement();
    targetFile(f, 'src/a/unrelated.txt', 'unrelated same-scope file');
    expect(release(f).apply().status).toBe('PENDING');
});

test('multi-commit squash is recognized through scoped tree equivalence', () => {
    const f = fixture();
    f.commit();
    f.commit('src/a/second.txt');
    f.accept(f.prepare('IMPLEMENTATION'));
    squash(f);
    unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED', {
        incorporationKind: 'SCOPED_TREE_EQUIVALENCE',
    });
});

test('overlapping composite effects without canonical tree/patch equivalence are held rather than assumed absent', () => {
    const file = 'src/a/shared.txt',
        lines = Array.from({ length: 40 }, (_, index) => `line ${index}\n`),
        f = fixture({ files: { [file]: lines.join('') } });
    const source = [...lines];
    source[2] = 'first source change\n';
    f.commit(file, source.join(''));
    source[4] = 'second source change\n';
    f.commit(file, source.join(''));
    f.accept(f.prepare('IMPLEMENTATION'));
    const target = [...lines];
    target[35] = 'unrelated target change\n';
    targetFile(f, file, target.join(''));
    squash(f);
    unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED', {
        incorporationKind: 'UNRECONCILED_PATH_OVERLAP',
    });
});

test('a later two-parent merge cannot legitimize an earlier unregistered squash', () => {
    const f = fixture();
    f.implement();
    f.review();
    squash(f);
    const integration = f.merge(false);
    unchanged(
        f,
        () =>
            f.mutate('integrated', {
                candidateCommit: f.view().task.record.candidateCommit,
                integration,
            }),
        'INTEGRATION_NOT_VERIFIED',
    );
});

test('a rejected squash release can still use explicit observation and authorized revert reconciliation', () => {
    const f = fixture();
    f.implement();
    const candidateCommit = f.view().task.record.candidateCommit,
        merged = squash(f);
    unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED');
    block(f, 'UNEXPECTED_REPOSITORY_CHANGE', {
        observedIntegration: {
            mergeCommit: merged,
            candidateCommit,
            pullRequestNumber: null,
            observedAt: new Date().toISOString(),
        },
    });
    expect(f.view().task.record.observedIntegration.candidateCorrelation).toBe(
        'SCOPE_TREE_EQUIVALENCE',
    );
    git(f.repository, 'revert', '--no-edit', merged);
    const action = humanAction(
        f,
        'reconcile-revert',
        { revertCommit: git(f.repository, 'rev-parse', 'HEAD'), safeRelease },
        {
            type: 'UNEXPECTED_CHANGE',
            safety: safety(f),
            restoration: {
                semanticRestored: true,
                dependenciesSafe: true,
                evidenceRefs: ['Synthetic explicit restoration assessment'],
                revertedCommits: [merged],
            },
        },
    );
    expect(action.apply().status).toBe('PENDING');
    expect(git(f.one, 'rev-parse', 'HEAD')).toBe(candidateCommit);
});

test.each(['untracked', 'staged-only'])(
    'release also holds %s source effects overlapping target changes before any candidate registration',
    (kind) => {
        const file = 'src/a/unpublished.txt',
            f = fixture({ files: kind === 'staged-only' ? { [file]: 'baseline' } : {} });
        fs.mkdirSync(path.dirname(path.join(f.one, file)), { recursive: true });
        fs.writeFileSync(path.join(f.one, file), 'copied unpublished effect');
        if (kind === 'staged-only') {
            git(f.one, 'add', '.');
            fs.writeFileSync(path.join(f.one, file), 'baseline');
            expect(git(f.one, 'diff', 'HEAD', '--', file)).toBe('');
        }
        targetFile(f, file, 'copied unpublished effect');
        unchanged(f, release(f).apply, 'INTEGRATION_NOT_VERIFIED', {
            incorporationKind: 'PENDING_PATH_OVERLAP',
        });
        expect(f.view().task.record.status).toBe('IN_PROGRESS');
    },
);

function repairFixture(visual = false) {
    const f = fixture({
        policy: (policy) => {
            policy.tasks.A.visualApprovalRequired = visual;
            return policy;
        },
    });
    f.implement();
    f.review();
    if (visual)
        humanAction(
            f,
            'approve-design',
            {
                candidateCommit: f.view().task.record.candidateCommit,
                artifactRefs: ['src/a/implementation.txt'],
            },
            { type: 'DESIGN_APPROVAL' },
        ).apply();
    f.merge();
    failedValidation(f).apply();
    return f;
}
function visualDecision(bundle, authorizedAt) {
    const candidateCommit = bundle.mutation.repairs[0].candidateCommit,
        decision = structuredClone(bundle.decision);
    decision.interventionId = randomUUID();
    decision.resolution.authorization.interventionId = decision.interventionId;
    decision.createdAt = '2026-01-01T00:00:00.000Z';
    decision.resolution.authorization.authorizedAt = authorizedAt;
    decision.request.type = 'DESIGN_APPROVAL';
    decision.context.candidateCommit = candidateCommit;
    decision.resolution.context.candidateCommit = candidateCommit;
    decision.resolution.decision = 'approve-design';
    const approval = { candidateCommit, artifactRefs: ['src/a/implementation.txt'], decision };
    decision.request.references = [mutationReference(repairDesignInput(bundle.mutation, approval))];
    bundle.repairDesignApprovals.push(approval);
}

test('repair rejects a review explicitly finished after merge with full transactional rollback', () => {
    const f = repairFixture();
    const repair = repairAction(f, {
        reviewPatch(attempt) {
            attempt.result.finishedAt = '2026-01-02T00:00:00.000Z';
        },
    });
    const merge = git(f.repository, 'rev-parse', 'HEAD');
    unchanged(f, repair.apply, 'INVALID_EVIDENCE');
    expect(f.view().task.record.status).toBe('BLOCKED');
    expect(git(f.repository, 'rev-parse', 'HEAD')).toBe(merge);
});

test('repair rejects an applicable visual decision explicitly authorized after merge with full transactional rollback', () => {
    const f = repairFixture(true);
    const repair = repairAction(f, {
        bundlePatch(bundle) {
            visualDecision(bundle, '2026-01-02T00:00:00.000Z');
        },
    });
    const merge = git(f.repository, 'rev-parse', 'HEAD');
    unchanged(f, repair.apply, 'INVALID_EVIDENCE');
    expect(f.view().task.record.status).toBe('BLOCKED');
    expect(git(f.repository, 'rev-parse', 'HEAD')).toBe(merge);
});

test.each(['2026-01-01T00:59:59.000Z', '2026-01-01T01:00:00.000Z'])(
    'review and visual gates no later than merge remain valid (%s)',
    (time) => {
        const f = repairFixture(true);
        const repair = repairAction(f, {
            reviewPatch(attempt) {
                attempt.result.finishedAt = time;
            },
            bundlePatch(bundle) {
                visualDecision(bundle, time);
            },
        });
        expect(repair.apply().status).toBe('BLOCKED');
        expect(f.view().task.record.repairs).toHaveLength(1);
    },
);
