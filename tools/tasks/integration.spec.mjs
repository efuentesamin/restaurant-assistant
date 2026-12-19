import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture, human, finding } from './test-support/lifecycle.mjs';
import { git } from './test-support/repository.mjs';

const fixtures = [];
function setup(options) {
    const f = lifecycleFixture(options);
    fixtures.push(f);
    f.implement();
    f.review();
    return f;
}
afterEach(() => {
    for (const f of fixtures) f.cleanup();
    fixtures.length = 0;
});
const expectCode = (callback, code) => expect(callback).toThrow(expect.objectContaining({ code }));
function durableState(f) {
    const store = f.store();
    try {
        return store.read((db) =>
            Object.fromEntries(
                ['tasks', 'assignments', 'evidence', 'transitions', 'requests'].map((table) => [
                    table,
                    db.prepare(`SELECT * FROM ${table}`).all(),
                ]),
            ),
        );
    } finally {
        store.close();
    }
}
function correctedFixture() {
    const f = lifecycleFixture();
    fixtures.push(f);
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
    f.mutate('resume', { reason: 'Correct historical obligation', resolution: null });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    f.review({ findings: [finding('F1', 'HIGH', 'RESOLVED')] });
    f.merge();
    return f;
}
function fact(f, mergeCommit) {
    return {
        method: 'MERGE_COMMIT',
        mergeCommit,
        targetRef: 'refs/heads/dev',
        pullRequestNumber: f.view().task.record.pullRequest?.number ?? null,
        mergedAt: '2026-01-01T01:00:00.000Z',
        humanAuthorization: {
            interventionId: null,
            authorizedBy: { ...human },
            authorizedAt: '2026-01-01T00:00:00.000Z',
            reason: 'Synthetic fixture authorization only',
        },
    };
}
function targetChange(f, file, content) {
    fs.mkdirSync(path.dirname(path.join(f.repository, file)), { recursive: true });
    fs.writeFileSync(path.join(f.repository, file), content);
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: target changes');
    return git(f.repository, 'rev-parse', 'HEAD');
}

test.each(['target', 'candidate', 'PR', 'human', 'actor', 'postdated-authorization'])(
    'integration rejects incorrect %s without losing scope or unlocking dependent',
    (kind) => {
        const f = setup({ mode: kind === 'PR' ? 'ORCHESTRATED' : 'MANUAL' });
        const integration = f.merge(false);
        let candidateCommit = f.view().task.record.candidateCommit,
            actor = human;
        if (kind === 'target') integration.targetRef = 'refs/heads/main';
        if (kind === 'candidate') candidateCommit = f.baseline;
        if (kind === 'PR') integration.pullRequestNumber++;
        if (kind === 'human') integration.humanAuthorization.authorizedBy.role = 'COORDINATOR';
        if (kind === 'actor') actor = { role: 'IMPLEMENTER', id: 'implementer' };
        if (kind === 'postdated-authorization')
            integration.humanAuthorization.authorizedAt = '2026-01-02T00:00:00.000Z';
        expect(() =>
            f.mutate(
                'integrated',
                { candidateCommit, integration },
                f.repository,
                kind === 'PR' ? { role: 'COORDINATOR', id: 'coordinator' } : actor,
            ),
        ).toThrow();
        expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
        expect(
            f
                .service()
                .execute('status')
                .activeAssignments.map((a) => a.taskId),
        ).toContain('A');
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((t) => t.id),
        ).not.toContain('D');
    },
);

test('merge authorization does not bypass a pinned visual gate whose handler belongs to H11-04', () => {
    const f = setup({
        policy: (document) => {
            document.tasks.A.visualApprovalRequired = true;
            return document;
        },
    });
    expectCode(() => f.merge(), 'HUMAN_AUTHORIZATION_REQUIRED');
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
});

test.each(['squash', 'rebase', 'wrong-second-parent', 'octopus', 'off-target', 'reversed-parents'])(
    'integration rejects %s Git history',
    (kind) => {
        const f = setup();
        const candidate = f.view().task.record.candidateCommit;
        let mergeCommit;
        if (kind === 'squash') {
            git(f.repository, 'merge', '--squash', 'fixture-one');
            git(f.repository, 'commit', '-m', 'test: squash');
        }
        if (kind === 'rebase') {
            git(f.repository, 'commit', '--allow-empty', '-m', 'test: new target base');
            git(f.repository, 'cherry-pick', candidate);
        }
        if (kind === 'wrong-second-parent' || kind === 'octopus') {
            git(f.two, 'checkout', '-b', 'unrelated', f.baseline);
            fs.writeFileSync(path.join(f.two, 'other.txt'), 'unrelated');
            git(f.two, 'add', '.');
            git(f.two, 'commit', '-m', 'test: other branch');
            git(
                f.repository,
                'merge',
                '--no-ff',
                ...(kind === 'octopus' ? ['fixture-one', 'unrelated'] : ['unrelated']),
                '-m',
                'test: wrong integration',
            );
        }
        if (kind === 'off-target' || kind === 'reversed-parents') {
            mergeCommit = git(
                f.repository,
                'commit-tree',
                git(f.one, 'rev-parse', 'HEAD^{tree}'),
                '-p',
                kind === 'reversed-parents' ? candidate : f.baseline,
                '-p',
                kind === 'reversed-parents' ? f.baseline : candidate,
                '-m',
                'test: unaccepted merge',
            );
            if (kind === 'reversed-parents')
                git(f.repository, 'update-ref', 'refs/heads/dev', mergeCommit);
        } else mergeCommit = git(f.repository, 'rev-parse', 'HEAD');
        expectCode(
            () =>
                f.mutate('integrated', {
                    candidateCommit: candidate,
                    integration: fact(f, mergeCommit),
                }),
            'INTEGRATION_NOT_VERIFIED',
        );
        expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
    },
);

test('unexpected merge before independent approval cannot be retroactively approved into ordinary integration', () => {
    const f = lifecycleFixture();
    fixtures.push(f);
    f.implement();
    git(f.repository, 'merge', '--no-ff', 'fixture-one', '-m', 'test: premature merge');
    expectCode(
        () => f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit }),
        'INTEGRATION_NOT_VERIFIED',
    );
    expect(f.view().task.record.status).toBe('IMPLEMENTED');
});

test.each(['MANUAL', 'ORCHESTRATED'])(
    'unregistered earlier implementation merged before %s candidate advancement requires reconciliation',
    (mode) => {
        const f = lifecycleFixture({ mode });
        fixtures.push(f);
        const earlier = f.commit();
        git(
            f.repository,
            'merge',
            '--no-ff',
            'fixture-one',
            '-m',
            'test: premature unregistered ancestor',
        );
        const candidate = f.commit();
        expect(candidate).not.toBe(earlier);
        const attempt = f.prepare('IMPLEMENTATION');
        const before = durableState(f);
        expectCode(() => f.accept(attempt), 'INTEGRATION_NOT_VERIFIED');
        expect(durableState(f)).toEqual(before);
        expect(f.view().task.record.status).toBe('IN_PROGRESS');
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((task) => task.id),
        ).not.toContain('D');
    },
);

test('review refuses a registered candidate whose older implementation commit was subsequently merged early', () => {
    const f = lifecycleFixture();
    fixtures.push(f);
    const earlier = f.commit();
    f.commit();
    f.accept(f.prepare('IMPLEMENTATION'));
    git(f.repository, 'merge', '--no-ff', earlier, '-m', 'test: partial merge after registration');
    const before = durableState(f);
    expectCode(
        () => f.mutate('start-review', { candidateCommit: f.view().task.record.candidateCommit }),
        'INTEGRATION_NOT_VERIFIED',
    );
    expect(durableState(f)).toEqual(before);
    expect(f.view().task.record.status).toBe('IMPLEMENTED');
});

test('ordinary merge registration cannot conceal an earlier partial integration after technical approval', () => {
    const f = lifecycleFixture();
    fixtures.push(f);
    const earlier = f.commit();
    f.commit();
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    git(
        f.repository,
        'merge',
        '--no-ff',
        earlier,
        '-m',
        'test: partial integration before ordinary merge',
    );
    const integration = f.merge(false);
    const before = durableState(f);
    expectCode(
        () =>
            f.mutate('integrated', {
                candidateCommit: f.view().task.record.candidateCommit,
                integration,
            }),
        'INTEGRATION_NOT_VERIFIED',
    );
    expect(durableState(f)).toEqual(before);
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
});

test('importing unrelated target history into the assigned branch is not mistaken for premature implementation integration', () => {
    const f = lifecycleFixture();
    fixtures.push(f);
    f.commit();
    git(f.repository, 'commit', '--allow-empty', '-m', 'test: unrelated target progression');
    git(f.one, 'merge', '--no-ff', 'dev', '-m', 'test: import target history');
    f.accept(f.prepare('IMPLEMENTATION'));
    f.review();
    f.merge();
    f.accept(f.prepare('INTEGRATION_VALIDATION'));
    expect(f.view().task.record.status).toBe('COMPLETED');
});

test.each(['severity', 'category', 'description', 'impact', 'requiredAction'])(
    'integrated findings cannot rewrite assignment-wide historical %s',
    (field) => {
        const f = correctedFixture();
        const reused = finding('F1', 'LOW');
        // Isolate each immutable field; LOW avoids a separate mandatory-finding rejection.
        if (field !== 'severity') {
            reused.severity = 'HIGH';
            reused.status = 'RESOLVED';
            reused[field] = field === 'category' ? 'SECURITY' : 'Different historical obligation';
        }
        const attempt = f.prepare('INTEGRATION_VALIDATION', { findings: [reused] });
        const before = durableState(f);
        expectCode(() => f.accept(attempt), 'INVALID_EVIDENCE');
        expect(durableState(f)).toEqual(before);
        expect(f.view().task.record.status).toBe('INTEGRATED');
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((task) => task.id),
        ).not.toContain('D');
    },
);

test.each(['omitted-resolved', 'unchanged-resolved', 'new-low'])(
    'integrated findings allow %s without requiring all old resolved IDs',
    (kind) => {
        const f = correctedFixture();
        const findings =
            kind === 'omitted-resolved'
                ? []
                : kind === 'unchanged-resolved'
                  ? [finding('F1', 'HIGH', 'RESOLVED')]
                  : [finding('I2', 'LOW')];
        f.accept(f.prepare('INTEGRATION_VALIDATION', { findings }));
        expect(f.view().task.record.status).toBe('COMPLETED');
    },
);

test('reopening the unchanged historical HIGH obligation remains blocking at integrated validation', () => {
    const f = correctedFixture();
    const attempt = f.prepare('INTEGRATION_VALIDATION', { findings: [finding()] });
    const before = durableState(f);
    expectCode(() => f.accept(attempt), 'REVIEW_REQUIRED');
    expect(durableState(f)).toEqual(before);
});

test('candidate movement after approval or integration rejects registration/completion', () => {
    const f = setup();
    f.commit();
    expectCode(() => f.merge(), 'CANDIDATE_MISMATCH');
    const g = setup();
    g.merge();
    const attempt = g.prepare('INTEGRATION_VALIDATION');
    g.commit();
    expectCode(() => g.accept(attempt), 'CANDIDATE_MISMATCH');
});

test('D08 accepts an independently validated integrated ancestor after unrelated target changes', () => {
    const f = setup();
    const integration = f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION');
    targetChange(f, 'other/new.txt', 'unrelated');
    f.accept(attempt);
    expect(f.view().task.record).toMatchObject({
        status: 'COMPLETED',
        validatedCommit: integration.mergeCommit,
    });
});

test('D08 rejects stale scope validation, retaining assignment, and requires a fresh execution at a new exact snapshot', () => {
    const f = setup();
    f.merge();
    const old = f.prepare('INTEGRATION_VALIDATION');
    const previous = f.view().task;
    const latest = targetChange(f, 'src/a/new.txt', 'scope changed');
    expectCode(() => f.accept(old), 'VALIDATION_STALE');
    expect(f.view().task).toMatchObject({
        revision: previous.revision,
        record: { status: 'INTEGRATED', assignmentId: previous.record.assignmentId },
    });
    const fresh = f.prepare('INTEGRATION_VALIDATION', { snapshot: latest });
    expect(fresh.result.executionId).not.toBe(old.result.executionId);
    f.accept(fresh);
    expect(f.view().task.record.validatedCommit).toBe(latest);
});

test('D08 detects a scope touch subsequently reverted even when net tree diff is empty', () => {
    const f = setup();
    const integration = f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION');
    const touched = targetChange(f, 'src/a/transient.txt', 'temporary');
    git(f.repository, 'revert', '--no-edit', touched);
    expect(git(f.repository, 'diff', integration.mergeCommit, 'HEAD', '--', 'src/a')).toBe('');
    expectCode(() => f.accept(attempt), 'VALIDATION_STALE');
});

test('D08 rejects side-parent validation even if it is an ancestor of target', () => {
    const f = setup();
    f.merge();
    const candidate = f.view().task.record.candidateCommit;
    const attempt = f.prepare('INTEGRATION_VALIDATION', { snapshot: candidate });
    expectCode(() => f.accept(attempt), 'VALIDATION_STALE');
});

test('incompatible target rewrite refuses completion and does not release its active assignment', () => {
    const f = setup();
    f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION');
    git(f.repository, 'update-ref', 'refs/heads/dev', f.baseline);
    expectCode(() => f.accept(attempt), 'TARGET_HISTORY_CHANGED');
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
});

test.each([
    'failed-decision',
    'wrong-merge',
    'wrong-candidate',
    'mandatory-finding',
    'self-validator',
    'unknown-repair',
])('completion rejects %s', (kind) => {
    const f = setup();
    f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION', {
        producerId: kind === 'self-validator' ? 'implementer' : undefined,
        findings: kind === 'mandatory-finding' ? [finding('I1')] : [],
        resultPatch: (result) => {
            if (kind === 'failed-decision') result.output.decision = 'FAILED';
            if (kind === 'wrong-merge') result.output.mergeCommit = f.baseline;
            if (kind === 'wrong-candidate') result.output.candidateCommit = f.baseline;
        },
        specPatch: (spec) => {
            if (kind === 'unknown-repair') spec.inputs.repairCommits = [f.baseline];
        },
    });
    expect(() => f.accept(attempt)).toThrow();
    expect(f.view().task.record.status).toBe('INTEGRATED');
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((task) => task.id),
    ).not.toContain('D');
});

test('merge parents alone cannot authorize out-of-scope edits in a manually constructed merge tree', () => {
    const f = setup();
    const candidate = f.view().task.record.candidateCommit;
    fs.writeFileSync(path.join(f.one, 'unapproved.txt'), 'outside scope');
    git(f.one, 'add', '.');
    const mergeCommit = git(
        f.one,
        'commit-tree',
        git(f.one, 'write-tree'),
        '-p',
        f.baseline,
        '-p',
        candidate,
        '-m',
        'test: unsafe merge tree',
    );
    git(f.one, 'reset', '--hard', candidate);
    git(f.repository, 'reset', '--hard', mergeCommit);
    expectCode(
        () =>
            f.mutate('integrated', {
                candidateCommit: candidate,
                integration: fact(f, mergeCommit),
            }),
        'SCOPE_VIOLATION',
    );
});

test('integration executable commands use the actual merge base and exact validated target, not the original reservation baseline', () => {
    const f = setup({
        policy: (document) => {
            Object.assign(document.checks['fixture-integrated-test'], {
                commandKind: 'EXECUTABLE',
                command: 'bunx nx affected -t test --base={baseline} --head={commit}',
            });
            return document;
        },
    });
    const integrationBase = targetChange(f, 'other/before-merge.txt', 'unrelated');
    const integration = f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION');
    expect(attempt.result.checks[0].command).toBe(
        `bunx nx affected -t test --base=${integrationBase} --head=${integration.mergeCommit}`,
    );
    f.accept(attempt);
});

test('target movement during integration validation rolls back completion', () => {
    const f = setup();
    f.merge();
    const attempt = f.prepare('INTEGRATION_VALIDATION');
    expect(() =>
        f.accept(attempt, {
            hooks: { beforeCommit: () => targetChange(f, 'other/race.txt', 'race') },
        }),
    ).toThrow(expect.objectContaining({ code: 'TARGET_CHANGED' }));
    expect(f.view().task.record.status).toBe('INTEGRATED');
});
