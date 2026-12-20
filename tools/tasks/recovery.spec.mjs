import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { lifecycleFixture, finding } from './test-support/lifecycle.mjs';
import { git } from './test-support/repository.mjs';
import {
    humanAction,
    block,
    resume,
    safety,
    safeRelease,
    durableState,
} from './test-support/human.mjs';
import { failedValidation, repairAction, rewriteAttempt } from './test-support/recovery.mjs';
const fixtures = [];
function fixture(options) {
    const f = lifecycleFixture(options);
    fixtures.push(f);
    return f;
}
function integrated(options) {
    const f = fixture(options);
    f.implement();
    f.review();
    f.merge();
    return f;
}
function blocked(options) {
    const f = integrated(options);
    failedValidation(f).apply();
    return f;
}
afterEach(() => {
    for (const f of fixtures.splice(0)) f.cleanup();
});
function unchanged(f, action, code) {
    const before = durableState(f);
    expect(action).toThrow(code ? expect.objectContaining({ code }) : undefined);
    expect(durableState(f)).toEqual(before);
}
function revertAction(f, revertCommit, overrides = {}) {
    const record = f.view().task.record,
        inventory = safety(f);
    inventory.pullRequests.forEach((pr) => {
        pr.state = 'MERGED';
    });
    const merges = [
        ...new Set(
            [
                record.integration?.mergeCommit,
                record.observedIntegration?.mergeCommit,
                ...(record.repairCommits ?? []),
            ].filter(Boolean),
        ),
    ];
    return humanAction(
        f,
        'reconcile-revert',
        { revertCommit, safeRelease },
        {
            type: record.observedIntegration ? 'UNEXPECTED_CHANGE' : 'INTEGRATION_FAILURE',
            safety: inventory,
            restoration: {
                semanticRestored: true,
                dependenciesSafe: true,
                evidenceRefs: ['synthetic semantic/dependency assessment'],
                revertedCommits: merges,
            },
            ...overrides,
        },
    );
}

test('failed integrated validation archives negative checks and findings and holds assignment/scope/dependents', () => {
    const f = integrated();
    const old = f.view().task.record,
        failure = failedValidation(f);
    expect(failure.apply().status).toBe('BLOCKED');
    const record = f.view().task.record;
    expect(record.previousStatus).toBe('INTEGRATED');
    expect(record.failedValidationEvidenceId).toBe(failure.entry.evidenceId);
    expect(record.integrationFindings).toEqual(failure.attempt.result.output.integrationFindings);
    expect(record.assignmentId).toBe(old.assignmentId);
    expect(record.effectiveScope).toEqual(old.effectiveScope);
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((task) => task.id),
    ).not.toContain('D');
    unchanged(f, () => resume(f, { type: 'INTEGRATION_FAILURE' }).apply(), 'REVIEW_REQUIRED');
    unchanged(
        f,
        humanAction(f, 'release', { safeRelease }, { type: 'CANCELLATION', safety: safety(f) })
            .apply,
        'INTEGRATION_NOT_VERIFIED',
    );
    fs.rmSync(failure.file);
    fs.rmSync(failure.attempt.directory, { recursive: true });
    expect(failure.apply().status).toBe('BLOCKED');
});

test.each(['self-validator', 'wrong-merge', 'historical-finding', 'passed-result'])(
    'failed validation rejects %s without durable side effects',
    (fault) => {
        const f = integrated();
        const failure = failedValidation(f);
        if (fault === 'self-validator') failure.attempt.result.producedBy.id = 'implementer';
        if (fault === 'wrong-merge') failure.attempt.result.output.mergeCommit = f.baseline;
        if (fault === 'historical-finding') {
            failure.attempt.result.output.integrationFindings[0].id = 'DUP';
            failure.attempt.result.output.integrationFindings.push({
                ...finding('DUP'),
                description: 'different obligation',
            });
        }
        if (fault === 'passed-result') failure.attempt.result.output.decision = 'PASSED';
        rewriteAttempt(failure.attempt);
        unchanged(f, failure.apply);
    },
);

test.each(['MANUAL', 'ORCHESTRATED'])(
    'authorized independent %s repair preserves original integration, then fresh validation includes every repair from original base',
    (mode) => {
        const f = blocked({ mode });
        const original = f.view().task.record;
        const repair = repairAction(f);
        expect(repair.apply().status).toBe('BLOCKED');
        const repaired = f.view().task.record;
        expect(repaired.integration).toEqual(original.integration);
        expect(repaired.integrationBaseCommit).toBe(original.integrationBaseCommit);
        expect(repaired.candidateCommit).toBe(original.candidateCommit);
        expect(repaired.assignmentId).toBe(original.assignmentId);
        expect(repaired.branch).toBe(original.branch);
        expect(repaired.repairCommits).toEqual([repair.repair.integration.mergeCommit]);
        expect(resume(f, { type: 'INTEGRATION_FAILURE' }).apply().status).toBe('INTEGRATED');
        const stale = f.prepare('INTEGRATION_VALIDATION', {
            snapshot: original.integration.mergeCommit,
        });
        unchanged(f, () => f.accept(stale), 'INVALID_EVIDENCE');
        const fresh = f.prepare('INTEGRATION_VALIDATION');
        expect(fresh.spec.inputs.integrationBaseCommit).toBe(original.integrationBaseCommit);
        expect(fresh.spec.inputs.repairCommits).toEqual(repaired.repairCommits);
        expect(f.accept(fresh).status).toBe('COMPLETED');
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((task) => task.id),
        ).toContain('D');
    },
);

test.each([
    'self-review',
    'original-implementer-review',
    'missing-review',
    'wrong-review-candidate',
    'rewritten-obligation',
    'open-high',
    'wrong-paths',
    'wrong-pr',
    'out-of-scope',
    'unknown-workers',
])('repair rejects %s atomically', (fault) => {
    const f = blocked();
    const action = repairAction(f, {
        file: fault === 'out-of-scope' ? 'src/b/unauthorized.txt' : undefined,
        reviewPatch(attempt) {
            if (fault === 'self-review') attempt.result.producedBy.id = 'repairer-23';
            if (fault === 'original-implementer-review')
                attempt.result.producedBy.id = 'implementer';
            if (fault === 'wrong-review-candidate')
                attempt.result.output.candidateCommit = f.baseline;
            if (fault === 'rewritten-obligation')
                attempt.result.output.findings[0].severity = 'LOW';
            if (fault === 'open-high') attempt.result.output.findings[0].status = 'OPEN';
        },
        repairPatch(repair) {
            if (fault === 'wrong-paths') repair.changedPaths = ['src/a/absent'];
            if (fault === 'wrong-pr') repair.integration.pullRequestNumber = 99;
        },
        bundlePatch(bundle) {
            if (fault === 'missing-review') bundle.executions.pop();
            if (fault === 'unknown-workers') bundle.safety.workers = 'UNKNOWN';
        },
    });
    unchanged(f, action.apply);
});

test('a later failed validation requires a new repair rather than reusing the earlier repair', () => {
    const f = blocked();
    repairAction(f).apply();
    resume(f, { type: 'INTEGRATION_FAILURE' }).apply();
    failedValidation(f).apply();
    unchanged(f, () => resume(f, { type: 'INTEGRATION_FAILURE' }).apply(), 'REVIEW_REQUIRED');
    const second = repairAction(f, { branch: 'fixture-second-repair', number: 24 });
    second.apply();
    resume(f, { type: 'INTEGRATION_FAILURE' }).apply();
    expect(f.view().task.record.repairCommits).toHaveLength(2);
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
});

test('repair registration rejects unrecorded in-scope target changes before repair while allowing unrelated changes', () => {
    const f = blocked();
    fs.writeFileSync(
        path.join(f.repository, 'src/a/implementation.txt'),
        'unreviewed target change',
    );
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: unregistered in-scope effect');
    const action = repairAction(f);
    unchanged(f, action.apply, 'VALIDATION_STALE');
});

test('ordinary integrated revert needs actual restoration and explicit semantic/dependency safety, then preserves resources and permits a later assignment', () => {
    const f = blocked({ mode: 'ORCHESTRATED' });
    const old = f.view();
    const merge = old.task.record.integration.mergeCommit;
    git(f.repository, 'revert', '-m', '1', '--no-edit', merge);
    const revertCommit = git(f.repository, 'rev-parse', 'HEAD');
    const action = revertAction(f, revertCommit);
    const response = action.apply();
    expect(response.status).toBe('PENDING');
    expect(git(f.one, 'rev-parse', 'HEAD')).toBe(old.task.record.candidateCommit);
    expect(fs.existsSync(path.join(f.one, 'src/a/implementation.txt'))).toBe(true);
    fs.rmSync(action.file);
    expect(action.apply()).toEqual(response);
    git(f.two, 'switch', '-c', 'fixture-retry', 'refs/heads/dev');
    f.service(f.two).execute('reserve', {
        input: { ...f.reserve('A', 'after-revert'), targetCommit: revertCommit },
    });
    expect(f.view().task.revision).toBeGreaterThan(response.revision);
    expect(f.view().task.record.assignmentId).not.toBe(old.task.record.assignmentId);
});

test.each([
    'semantic-unknown',
    'dependencies-unsafe',
    'wrong-reverted-set',
    'not-restored',
    'later-scope-touch',
    'worker-unknown',
    'open-pr',
])('revert reconciliation refuses %s atomically', (fault) => {
    const f = blocked({ mode: 'ORCHESTRATED' }),
        merge = f.view().task.record.integration.mergeCommit;
    if (fault !== 'not-restored') git(f.repository, 'revert', '-m', '1', '--no-edit', merge);
    else {
        fs.writeFileSync(path.join(f.repository, 'src/a/implementation.txt'), 'not a restoration');
        git(f.repository, 'add', '.');
        git(f.repository, 'commit', '-m', 'test: insufficient manual correction');
    }
    const revert = git(f.repository, 'rev-parse', 'HEAD');
    if (fault === 'later-scope-touch') {
        fs.mkdirSync(path.join(f.repository, 'src/a'), { recursive: true });
        fs.writeFileSync(path.join(f.repository, 'src/a/later.txt'), 'late');
        git(f.repository, 'add', '.');
        git(f.repository, 'commit', '-m', 'test: later scope touch');
    }
    const action = revertAction(f, revert, {
        mutate(bundle) {
            if (fault === 'semantic-unknown') bundle.restoration.semanticRestored = false;
            if (fault === 'dependencies-unsafe') bundle.restoration.dependenciesSafe = false;
            if (fault === 'wrong-reverted-set') bundle.restoration.revertedCommits = [f.baseline];
            if (fault === 'worker-unknown') bundle.safety.workers = 'UNKNOWN';
            if (fault === 'open-pr') bundle.safety.pullRequests[0].state = 'OPEN';
        },
    });
    unchanged(f, action.apply);
});

test('revert after an authorized repair must reconcile all repair merges and restore the original base', () => {
    const f = blocked();
    const repair = repairAction(f);
    repair.apply();
    const original = f.view().task.record.integration.mergeCommit;
    git(f.repository, 'revert', '-m', '1', '--no-edit', repair.repair.integration.mergeCommit);
    git(f.repository, 'revert', '-m', '1', '--no-edit', original);
    expect(revertAction(f, git(f.repository, 'rev-parse', 'HEAD')).apply().status).toBe('PENDING');
    expect(f.view().task.record.repairs).toHaveLength(1);
});

test('an unexpected merge is recorded without legitimization; ordinary resume/repair/release refuse, verified human revert can reconcile', () => {
    const f = fixture();
    f.implement();
    const record = f.view().task.record,
        integration = f.merge(false);
    block(f, 'UNEXPECTED_REPOSITORY_CHANGE', {
        observedIntegration: {
            candidateCommit: record.candidateCommit,
            mergeCommit: integration.mergeCommit,
            pullRequestNumber: null,
            observedAt: new Date().toISOString(),
        },
    });
    expect(f.view().task.record.integration).toBeUndefined();
    expect(f.view().task.record.observedIntegration.verification).toBe(
        'GIT_OBSERVED_NOT_AUTHORIZED',
    );
    unchanged(f, () => resume(f).apply(), 'INTEGRATION_NOT_VERIFIED');
    unchanged(
        f,
        humanAction(f, 'record-repair', { repairs: [] }, { type: 'INTEGRATION_FAILURE' }).apply,
    );
    unchanged(
        f,
        humanAction(f, 'release', { safeRelease }, { type: 'CANCELLATION', safety: safety(f) })
            .apply,
        'INTEGRATION_NOT_VERIFIED',
    );
    git(f.repository, 'revert', '-m', '1', '--no-edit', integration.mergeCommit);
    expect(revertAction(f, git(f.repository, 'rev-parse', 'HEAD')).apply().status).toBe('PENDING');
});

test('unexpected incorporation cannot use a later target checkpoint to retain earlier unapproved source effects in the restoration base', () => {
    const f = fixture();
    f.implement();
    const c1 = f.view().task.record.candidateCommit;
    f.merge(false);
    f.commit('src/a/addition.txt');
    const c2 = git(f.one, 'rev-parse', 'HEAD');
    const second = f.merge(false);
    block(f, 'UNEXPECTED_REPOSITORY_CHANGE', {
        observedIntegration: {
            candidateCommit: c2,
            mergeCommit: second.mergeCommit,
            pullRequestNumber: null,
            observedAt: new Date().toISOString(),
        },
    });
    git(f.repository, 'revert', '-m', '1', '--no-edit', second.mergeCommit);
    expect(fs.existsSync(path.join(f.repository, 'src/a/implementation.txt'))).toBe(true);
    unchanged(
        f,
        revertAction(f, git(f.repository, 'rev-parse', 'HEAD')).apply,
        'INTEGRATION_NOT_VERIFIED',
    );
    expect(git(f.one, 'merge-base', '--is-ancestor', c1, c2)).toBe('');
});
