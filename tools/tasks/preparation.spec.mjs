import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { afterEach, expect, test } from 'vitest';
import {
    preparedLifecycle,
    preparedRepository,
    cliService,
    nodeSnippet,
    manifest,
    repositoryRoot,
    releaseRoot,
    activationBaseCommit,
    basePreimage,
    traces,
} from './test-support/preparation.mjs';
import { lifecycleFixture, finding } from './test-support/lifecycle.mjs';
import { git, task } from './test-support/repository.mjs';
import {
    block,
    resume,
    humanAction,
    humanInput,
    safeRelease,
    safety,
    durableState,
} from './test-support/human.mjs';
import { failedValidation, repairAction } from './test-support/recovery.mjs';
import { sha256 } from './execution-evidence.mjs';
import { openTaskStore } from './storage.mjs';
import { CAPABILITIES } from './task-service.mjs';
import { policySchema, parse } from './contracts.mjs';
import { resolvePolicy } from './validation-policy.mjs';

const fixtures = [];
function fixture(options) {
    const f = preparedLifecycle(options);
    fixtures.push(f);
    return f;
}
function repository(options) {
    const f = preparedRepository(options);
    fixtures.push(f);
    return f;
}
afterEach(() => {
    for (const f of fixtures.splice(0)) f.cleanup();
    traces.length = 0;
});
function rejectUnchanged(f, action, code) {
    const before = durableState(f);
    expect(action).toThrow(expect.objectContaining({ code }));
    expect(durableState(f)).toEqual(before);
}
function approve(f) {
    return humanAction(
        f,
        'approve-design',
        {
            candidateCommit: f.view().task.record.candidateCommit,
            artifactRefs: ['src/a/implementation.txt'],
        },
        { type: 'DESIGN_APPROVAL' },
    ).apply();
}

// Every lifecycle/state transition below is a child process executing the exact
// documented argv against the applied release patch. Fixture helpers only assemble
// synthetic reports/Git resources; they never call taskService in these scenarios.
test('manual happy path executes spec construction/publishing snippets and enables dependents only after completion', () => {
    const f = fixture(),
        launch = f.view(),
        directory = path.join(f.temporary, 'documented-attempt');
    fs.mkdirSync(directory);
    const show = path.join(directory, 'show.json'),
        specFile = path.join(directory, 'spec.json');
    fs.writeFileSync(show, JSON.stringify({ data: launch }));
    expect(
        nodeSnippet(f.one, 'make-spec', {
            SHOW: show,
            TYPE: 'IMPLEMENTATION',
            WORKSPACE: f.one,
            ATTEMPT: directory,
            SPEC: specFile,
        }).status,
    ).toBe(0);
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION'),
        spec = JSON.parse(fs.readFileSync(specFile));
    const result = {
        ...attempt.result,
        executionId: spec.executionId,
        attemptId: spec.attemptId,
        specDigest: sha256(fs.readFileSync(specFile)),
    };
    const draft = path.join(directory, 'draft.json');
    fs.writeFileSync(draft, JSON.stringify(result));
    expect(nodeSnippet(f.one, 'publish-result', { SPEC: specFile, DRAFT: draft }).status).toBe(0);
    expect(nodeSnippet(f.one, 'publish-result', { SPEC: specFile, DRAFT: draft }).status).not.toBe(
        0,
    );
    f.accept({ ...attempt, executionSpecFile: specFile, input: { ...attempt.input, result } });
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((t) => t.id),
    ).not.toContain('D');
    f.review();
    f.merge();
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((t) => t.id),
    ).not.toContain('D');
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((t) => t.id),
    ).toContain('D');
    expect(f.view().task.record.pullRequest).toBeNull();
    expect(f.service().execute('history', { id: 'A' }).transitions.at(-1).operation).toBe(
        'complete',
    );
}, 60000);

test('orchestrated contract uses coordinator registration and a real fixture remote, never GitHub', () => {
    const f = fixture({ mode: 'ORCHESTRATED' });
    f.commit();
    git(f.one, 'push', 'origin', 'fixture-one');
    f.accept(f.prepare('IMPLEMENTATION'));
    expect(
        git(
            f.repository,
            '--git-dir',
            path.join(f.temporary, 'remote.git'),
            'rev-parse',
            'fixture-one',
        ),
    ).toBe(f.view().task.record.candidateCommit);
    f.review();
    f.merge();
    git(f.repository, 'push', 'origin', 'dev');
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
    expect(f.view().task.record.pullRequest.repository).toBe('fixture/restaurant');
}, 60000);

test('independent tasks progress with concurrent active reservations and separate review snapshots', () => {
    const a = fixture(),
        raw = a.raw;
    const swapped = {
        ...raw,
        one: raw.two,
        service: (cwd = raw.two, options = {}) => raw.service(cwd, options),
    };
    const b = lifecycleFixture({
        fixture: swapped,
        taskId: 'B',
        skipInit: true,
        reviewWorkspace: a.reviewWorkspace,
    });
    expect(a.service().execute('status').activeAssignments).toHaveLength(2);
    a.implement();
    b.commit('src/b/implementation.txt');
    b.accept(b.prepare('IMPLEMENTATION'));
    expect(a.view().task.record.status).toBe('IMPLEMENTED');
    expect(b.view().task.record.status).toBe('IMPLEMENTED');
    a.review();
    a.merge();
    a.accept(a.prepare('INTEGRATION_VALIDATION'));
    b.review();
    git(
        raw.repository,
        'merge',
        '--no-ff',
        'fixture-two',
        '-m',
        'test: second independently authorized merge',
    );
    b.mutate('integrated', {
        candidateCommit: b.view().task.record.candidateCommit,
        integration: {
            method: 'MERGE_COMMIT',
            mergeCommit: git(raw.repository, 'rev-parse', 'HEAD'),
            targetRef: 'refs/heads/dev',
            pullRequestNumber: null,
            mergedAt: '2026-01-01T01:00:00.000Z',
            humanAuthorization: {
                interventionId: null,
                authorizedBy: { role: 'HUMAN', id: 'fixture-human' },
                authorizedAt: '2026-01-01T00:59:00.000Z',
                reason: 'Synthetic explicit human merge',
            },
        },
    });
    expect(b.accept(b.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
}, 60000);

test('the documented blocked invalidate-review marker revokes a registered candidate without consuming a decision bundle', () => {
    const f = fixture();
    f.implement();
    const candidateCommit = f.view().task.record.candidateCommit;
    block(f);
    const input = humanInput(f, 'invalidate-review', {
        candidateCommit,
        reason: 'Explicitly revoke stale evidence while retaining the functional block',
    });
    const evidenceBefore = f.service().execute('history', { id: 'A' }).evidence.length;
    const result = f.service(f.repository).execute('invalidate-review', {
        input,
        // Execute the exact documented marker, without supplying a decision bundle.
        example: 'invalidate-review-blocked',
    });
    const invocation = traces.at(-1);
    expect(result.status).toBe('BLOCKED');
    expect(f.view().task.record).toMatchObject({
        status: 'BLOCKED',
        candidateCommit: null,
        block: { previousStatus: 'IN_PROGRESS', blockedFromStatus: 'IMPLEMENTED' },
    });
    expect(f.service().execute('history', { id: 'A' }).evidence).toHaveLength(evidenceBefore);
    expect(invocation.example).toBe('invalidate-review-blocked');
    expect(invocation.args).not.toContain('--evidence-bundle');
}, 60000);

test('findings require correction and independent rereview on the new exact candidate', () => {
    const f = fixture();
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding()] });
    const old = f.view().task.record;
    f.mutate('resume', { reason: 'Explicit correction launch', resolution: null });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    f.review({ findings: [finding('F1', 'HIGH', 'RESOLVED')] });
    expect(f.view().task.record.assignmentId).toBe(old.assignmentId);
    expect(f.view().task.record.candidateCommit).not.toBe(old.candidateCommit);
    f.merge();
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
}, 60000);

test('withheld human visual approval prevents integration; a distinct approval unlocks only that candidate', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.implement();
    f.review();
    const beforeTarget = git(f.repository, 'rev-parse', 'HEAD');
    const integration = {
        method: 'MERGE_COMMIT',
        mergeCommit: beforeTarget,
        targetRef: 'refs/heads/dev',
        pullRequestNumber: null,
        mergedAt: '2026-01-01T01:00:00.000Z',
        humanAuthorization: {
            interventionId: null,
            authorizedBy: { role: 'HUMAN', id: 'fixture-human' },
            authorizedAt: '2026-01-01T00:59:00.000Z',
            reason: 'Synthetic unverified external merge claim cannot bypass visual gate',
        },
    };
    rejectUnchanged(
        f,
        () =>
            f.mutate('integrated', {
                candidateCommit: f.view().task.record.candidateCommit,
                integration,
            }),
        'HUMAN_AUTHORIZATION_REQUIRED',
    );
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
    expect(git(f.repository, 'rev-parse', 'HEAD')).toBe(beforeTarget);
    approve(f);
    f.merge();
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
}, 60000);

test('visual approval plus MEDIUM waiver-only rereview does not change candidate or correction round', () => {
    const f = fixture({
        policy: (p) => {
            p.tasks.A.visualApprovalRequired = true;
            return p;
        },
    });
    f.implement();
    f.review({ decision: 'CHANGES_REQUESTED', findings: [finding('M', 'MEDIUM')] });
    const old = f.view().task.record;
    humanAction(
        f,
        'waive-finding',
        {
            candidateCommit: old.candidateCommit,
            reviewEvidenceId: old.reviewEvidenceId,
            findingId: 'M',
        },
        { type: 'REVIEW_EXCEPTION' },
    ).apply();
    const waiver = f.view().task.record.waivers[0];
    f.review({ findings: [{ ...finding('M', 'MEDIUM', 'ACCEPTED'), waiverId: waiver.waiverId }] });
    approve(f);
    expect(f.view().task.record.correctionRound ?? 0).toBe(old.correctionRound ?? 0);
    expect(f.view().task.record.candidateCommit).toBe(old.candidateCommit);
    f.merge();
    expect(f.accept(f.prepare('INTEGRATION_VALIDATION')).status).toBe('COMPLETED');
}, 60000);

test('scope blocking, exact human grant, successor resolution and human changes use evidence bundles', () => {
    const f = fixture();
    block(f, 'SCOPE_EXTENSION_REQUIRED', {
        block: {
            reasonCode: 'SCOPE_EXTENSION_REQUIRED',
            description: 'Need one additional path',
            requiresHuman: true,
            resumeCondition: {
                type: 'SCOPE_AUTHORIZED',
                description: 'Exact grant',
                paths: ['extra/allowed'],
            },
            interventionId: null,
        },
    });
    rejectUnchanged(f, resume(f, { type: 'SCOPE_EXTENSION' }).apply, 'SCOPE_VIOLATION');
    const grant = humanAction(
        f,
        'extend-scope',
        { paths: ['extra/allowed'] },
        { type: 'SCOPE_EXTENSION' },
    );
    const inputFile = path.join(f.temporary, 'canonical-grant-input.json');
    fs.writeFileSync(inputFile, JSON.stringify(grant.input));
    const reference = nodeSnippet(f.repository, 'mutation-reference', { INPUT: inputFile });
    expect(reference.status).toBe(0);
    expect(reference.stdout.trim()).toBe(grant.bundle.decision.request.references[0]);
    grant.apply();
    expect(resume(f, { type: 'SCOPE_EXTENSION' }).apply().status).toBe('IN_PROGRESS');
    f.implement();
    f.review();
    humanAction(
        f,
        'request-human-changes',
        { candidateCommit: f.view().task.record.candidateCommit, findings: [finding('HUMAN')] },
        { type: 'PRODUCT_DECISION' },
    ).apply();
    f.mutate('resume', { reason: 'Manual mode without PR; explicit correction', resolution: null });
    f.commit();
    f.accept(f.prepare('CORRECTION'));
    f.review({ findings: [finding('HUMAN', 'HIGH', 'RESOLVED')] });
    expect(f.view().task.record.status).toBe('REVIEW_APPROVED');
}, 60000);

test('negative integrated validation, independent reviewed repair and fresh integrated validation retain ownership', () => {
    const f = fixture();
    f.implement();
    f.review();
    f.merge();
    failedValidation(f).apply();
    expect(
        f
            .service()
            .execute('ready')
            .tasks.map((t) => t.id),
    ).not.toContain('D');
    repairAction(f).apply();
    expect(f.view().task.record.status).toBe('BLOCKED');
    expect(resume(f, { type: 'INTEGRATION_FAILURE' }).apply().status).toBe('INTEGRATED');
    expect(
        f.accept(f.prepare('INTEGRATION_VALIDATION', { producerId: 'independent-final-validator' }))
            .status,
    ).toBe('COMPLETED');
}, 60000);

test('safe release preserves resources and explicit verified revert reconciliation restores scope', () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.one, 'src/a'), { recursive: true });
    fs.writeFileSync(path.join(f.one, 'src/a/unpublished.txt'), 'preserve');
    const action = humanAction(
        f,
        'release',
        { safeRelease },
        { type: 'CANCELLATION', safety: safety(f) },
    );
    expect(action.apply().status).toBe('PENDING');
    expect(fs.readFileSync(path.join(f.one, 'src/a/unpublished.txt'), 'utf8')).toBe('preserve');
    const g = fixture();
    g.implement();
    g.review();
    g.merge();
    failedValidation(g).apply();
    const merge = g.view().task.record.integration.mergeCommit;
    git(g.repository, 'revert', '-m', '1', '--no-edit', merge);
    expect(
        humanAction(
            g,
            'reconcile-revert',
            { revertCommit: git(g.repository, 'rev-parse', 'HEAD'), safeRelease },
            {
                type: 'INTEGRATION_FAILURE',
                safety: safety(g),
                restoration: {
                    semanticRestored: true,
                    dependenciesSafe: true,
                    evidenceRefs: ['Synthetic semantic/dependency restoration review'],
                    revertedCommits: [merge],
                },
            },
        ).apply().status,
    ).toBe('PENDING');
}, 60000);

test('stale evidence, lost replies and exact replay cannot duplicate transitions or authorize new work', () => {
    const f = fixture();
    f.commit();
    const stale = f.prepare('IMPLEMENTATION');
    block(f);
    rejectUnchanged(f, () => f.accept(stale), 'REVISION_CONFLICT');
    const action = resume(f),
        first = action.apply(); // Simulate a lost response by reusing the exact request, not rerunning effects.
    fs.unlinkSync(action.file);
    expect(action.apply()).toEqual(first);
    const replay = f.service().execute('history', { id: 'A' });
    expect(replay.transitions.filter((t) => t.operation === 'resume')).toHaveLength(1);
}, 60000);

test('prepared entrypoint reports the implemented API, refuses implicit bootstrap and keeps development isolated', () => {
    const f = repository(),
        service = f.service();
    expect(service.execute('info')).toMatchObject({
        cliVersion: '1.1',
        apiVersion: '1.1',
        initialized: false,
        capabilities: CAPABILITIES,
    });
    expect(() => service.execute('status')).toThrow(
        expect.objectContaining({ code: 'NOT_INITIALIZED' }),
    );
    expect(() => service.execute('reserve', { input: f.reserve() })).toThrow(
        expect.objectContaining({ code: 'NOT_INITIALIZED' }),
    );
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
    cliService({ cwd: f.one, namespace: 'isolated', storageMode: 'development' }).execute('init', {
        input: f.init,
    });
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
    service.execute('init', { input: f.init });
    expect(service.execute('validate').valid).toBe(true);
    expect(fs.readFileSync(path.join(repositoryRoot, 'tools/tasks/cli.mjs'), 'utf8')).toContain(
        'else await runOperationalCli(args)',
    );
}, 60000);

test('merged-target overlay preimages and prepared sources are pinned; only F01-T02 gains active authority', () => {
    expect(activationBaseCommit).toBe('5d8a8500f53cfb13e1f8aa1dc8cd980a156b0544');
    expect(manifest.entries).toHaveLength(23);
    for (const entry of manifest.entries) {
        const prepared = fs.readFileSync(path.join(repositoryRoot, entry.source), 'utf8');
        expect(sha256(prepared)).toBe(entry.preparedDigest);
        if (entry.previousDigest !== null) {
            const preimage = basePreimage(entry.destination);
            expect(preimage.status).toBe(0);
            expect(sha256(preimage.stdout)).toBe(entry.previousDigest);
        } else expect(basePreimage(entry.destination).status).not.toBe(0);
        const active = fs.readFileSync(path.join(repositoryRoot, entry.destination), 'utf8');
        if (entry.destination === 'docs/implementation/harness-v1.1/TASK-CLI.md') {
            expect(active).toBe(
                prepared.replace(
                    'Configure logical targetRef (refs/heads/dev) and observationRef (refs/heads/dev for local mode, refs/remotes/origin/dev for GitHub automation). Orchestrator fetches',
                    'For approved operational MANUAL and ORCHESTRATED runs, configure logical targetRef `refs/heads/dev` and fetched observationRef `refs/remotes/origin/dev`. Use `refs/heads/dev` as the observation only in explicitly isolated local fixtures, not as evidence of remote freshness. Orchestrator fetches',
                ),
            );
        } else expect(sha256(active)).toBe(entry.preparedDigest);
    }
    const proposal = JSON.parse(
        fs.readFileSync(path.join(releaseRoot, 'validation-policy.proposal.json')),
    );
    const policy = JSON.parse(fs.readFileSync(path.join(releaseRoot, 'validation-policy.json')));
    expect(policySchema.safeParse(proposal).success).toBe(false);
    parse(policySchema, policy);
    expect(policy.tasks['F01-T02']).toEqual(proposal.proposedTaskMappings['F01-T02']);
    expect(Object.keys(policy.tasks).toSorted()).toEqual(['F01-T01', 'F01-T02', 'UX-T01']);
    expect(policy.checks['F01-T02.behavior']).toMatchObject({
        commandKind: 'EXECUTABLE',
        required: true,
        allowNotApplicable: false,
    });
    expect(policy.checks['F01-T02.behavior'].command).toContain('src/kernel.behavior.spec.ts');
    expect(policy.checks['F01-T02.behavior'].command).toContain('numPassedTests>=2');
    for (const [id, anchors] of Object.entries(proposal.sourceAnchors)) {
        const file = fs.readFileSync(path.join(repositoryRoot, anchors[0].path), 'utf8');
        expect(sha256(file)).toBe(policy.specDigests[id]);
        expect(resolvePolicy(policy, { id }, file) !== null).toBe(Object.hasOwn(policy.tasks, id));
        for (const anchor of anchors)
            expect(
                file
                    .split('\n')
                    .slice(anchor.lineStart - 1, anchor.lineEnd)
                    .join('\n'),
            ).toBe(anchor.fullText);
    }
    expect(proposal.ineligible).toHaveLength(36); // archived preparation envelope
    expect(fs.readFileSync(path.join(releaseRoot, 'MANUAL.md'), 'utf8')).toContain(
        '--observation-ref refs/remotes/origin/dev',
    );
    expect(fs.readFileSync(path.join(releaseRoot, 'CUTOVER-RUNBOOK.md'), 'utf8')).toContain(
        '--observation-ref refs/remotes/origin/dev',
    );
});

test('proposed future target binding remains ineligible yet fails closed when approved in a disposable fixture', () => {
    const proposal = JSON.parse(
            fs.readFileSync(path.join(releaseRoot, 'validation-policy.proposal.json')),
        ),
        command = proposal.policy.checks['project.shared-kernel.test'].command;
    const f = fixture({
        tasks: [task('A', ['libs/shared/kernel'])],
        files: {
            'nx.json': '{"plugins":[]}',
            'package.json':
                '{"name":"manual-fixture","private":true,"type":"module","packageManager":"bun@1.4.2"}',
        },
        policy: (p) => {
            p.checks['fixture-test'].commandKind = 'EXECUTABLE';
            p.checks['fixture-test'].command = command;
            return p;
        },
    });
    const run = () =>
        spawnSync('sh', ['-c', command], {
            cwd: f.one,
            encoding: 'utf8',
            timeout: 30000,
            env: { ...process.env, CI: 'true' },
        });
    expect(f.view().task.record.status).toBe('IN_PROGRESS');
    expect(run().status).not.toBe(0);
    f.commit(
        'libs/shared/kernel/project.json',
        JSON.stringify({
            name: '@project/shared-kernel',
            targets: {
                test: {
                    executor: 'nx:run-commands',
                    options: { command: 'vitest', cwd: 'libs/shared/kernel' },
                },
            },
        }),
    );
    f.commit(
        'libs/shared/kernel/vitest.config.mjs',
        "export default {test:{include:['kernel.spec.mjs'],passWithNoTests:true}};",
    );
    expect(run().status).not.toBe(0);
    fs.writeFileSync(
        path.join(f.one, 'libs/shared/kernel/kernel.mjs'),
        'export const append = (events, event) => Object.freeze([...events, Object.freeze({...event})]);',
    );
    f.commit(
        'libs/shared/kernel/kernel.spec.mjs',
        "import{test,expect}from'vitest';import{append}from'./kernel.mjs';test('immutable ordered events preserve original',()=>{const old=[{id:1}], next=append(old,{id:2});expect(old).toEqual([{id:1}]);expect(next.map(e=>e.id)).toEqual([1,2]);expect(Object.isFrozen(next)).toBe(true);expect(Object.isFrozen(next[1])).toBe(true)});",
    );
    const observed = run();
    expect(observed.status, observed.stdout + observed.stderr).toBe(0);
    const attempt = f.prepare('IMPLEMENTATION');
    attempt.result.checks[0].exitCode = observed.status;
    expect(f.accept(attempt).status).toBe('IMPLEMENTED');
}, 60000);

test('F01-T02 behavioral command fails closed until a scoped, nonempty named suite exists', () => {
    const policy = JSON.parse(fs.readFileSync(path.join(releaseRoot, 'validation-policy.json')));
    const command = policy.checks['F01-T02.behavior'].command;
    const f = fixture({
        tasks: [task('A', ['libs/shared/kernel'])],
        files: {
            'nx.json': '{"plugins":[]}',
            'package.json':
                '{"name":"manual-fixture","private":true,"type":"module","packageManager":"bun@1.4.2"}',
        },
    });
    const run = () =>
        spawnSync('sh', ['-c', command], {
            cwd: f.one,
            encoding: 'utf8',
            timeout: 30000,
            env: { ...process.env, CI: 'true' },
        });
    expect(run().status).not.toBe(0); // missing project is not a prerequisite to reserve
    f.commit(
        'libs/shared/kernel/project.json',
        JSON.stringify({
            name: '@project/shared-kernel',
            targets: {
                test: {
                    executor: 'nx:run-commands',
                    options: { command: 'vitest', cwd: 'libs/shared/kernel' },
                },
            },
        }),
    );
    f.commit(
        'libs/shared/kernel/vitest.config.mjs',
        "export default {test:{include:['src/kernel.behavior.spec.ts'],passWithNoTests:true}};",
    );
    expect(run().status).not.toBe(0); // missing mandatory behavioral file
    f.commit(
        'libs/shared/kernel/src/kernel.behavior.spec.ts',
        "import{test,expect}from'vitest';test('unrelated passing assertion',()=>expect(1).toBe(1));test('another unrelated assertion',()=>expect(2).toBe(2));",
    );
    expect(run().status).not.toBe(0); // nonempty generic tests cannot satisfy the two named cases
    f.commit(
        'libs/shared/kernel/src/kernel.behavior.spec.ts',
        "import{test,expect}from'vitest';test('domain events are immutable and recorded in order',()=>{const events=Object.freeze([1,2]);expect(Object.isFrozen(events)).toBe(true);expect(events).toEqual([1,2])});test('UUIDv7 respects injected clock',()=>{const clock=()=>123;expect(clock()).toBe(123)});",
    );
    const observed = run();
    expect(observed.status, observed.stdout + observed.stderr).toBe(0);
    // Synthetic command-binding proof only; a real product suite requires substantive assertions and independent review.
}, 60000);

test('active/released legacy facts remain auditable and an actual old CLI participant forces migrationRequired', () => {
    const f = repository();
    f.legacy(
        {
            A: { ...f.record('COMPLETED'), commit: f.baseline, evidence: 'Legacy only' },
            B: f.record('IN_PROGRESS', f.two),
        },
        [{ id: 'C', record: f.record('IN_PROGRESS'), reason: 'Historical safe release' }],
    );
    f.service().execute('migrate', {
        input: f.migration([
            f.mapping('A', 'PRESERVE_COMPLETED'),
            f.mapping('B', 'PRESERVE_ACTIVE_PHASE'),
        ]),
    });
    const shown = f.service().execute('show', { id: 'B' });
    expect(shown.task.record.requiresReconciliation).toBe(true);
    rejectUnchanged(
        f,
        () =>
            f.service().execute('block', {
                input: {
                    command: 'block',
                    taskId: 'B',
                    requestId: randomUUID(),
                    assignmentId: shown.task.record.assignmentId,
                    expectedRevision: shown.task.revision,
                    actor: { role: 'HUMAN', id: 'fixture-human' },
                    block: {
                        reasonCode: 'MANUAL_INTERVENTION_REQUIRED',
                        description: 'Cannot override migration gate',
                        requiresHuman: true,
                        resumeCondition: {
                            type: 'HUMAN_RESOLVED',
                            description: 'No generic override',
                            paths: [],
                        },
                        interventionId: null,
                    },
                    observedIntegration: null,
                },
            }),
        'ASSIGNMENT_MISMATCH',
    );
    expect(f.service().execute('history', { id: 'C' }).evidence[0].payload.kind).toBe(
        'LEGACY_ATTESTATION',
    );
    const before = durableState(f),
        old = spawnSync(
            process.execPath,
            ['tools/tasks/legacy-cli.mjs', 'reserve', 'D', 'legacy-client'],
            { cwd: f.one, encoding: 'utf8' },
        );
    expect(old.status, old.stderr).toBe(0);
    expect(f.service().execute('info').migrationRequired).toBe(true);
    expect(() => f.service().execute('status')).toThrow(
        expect.objectContaining({ code: 'MIGRATION_REQUIRED' }),
    );
    expect(durableState(f)).toEqual(before);
}, 60000);

test('unsafe legacy lock refuses import atomically and dry-run makes no database', () => {
    const f = repository(),
        directory = f.legacy({ A: f.record() });
    const input = f.migration([f.mapping('A')]);
    fs.mkdirSync(path.join(directory, 'lock'));
    expect(f.service().execute('migrate', { dryRun: true }).valid).toBe(false);
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
    expect(() => f.service().execute('migrate', { input })).toThrow(
        expect.objectContaining({ code: 'INVALID_REGISTRY' }),
    );
    expect(durableState(f)).toEqual({
        tasks: [],
        assignments: [],
        evidence: [],
        transitions: [],
        requests: [],
    });
}, 60000);

test('consistent SQLite backup and deliberate offline restore preserve both audit branches without copying live WAL', async () => {
    const f = fixture(),
        before = durableState(f),
        backup = path.join(f.paths.directory, 'reviewed-backup.sqlite');
    const store = openTaskStore({ cwd: f.one, storageMode: 'operational', readOnly: true });
    try {
        await store.backupTo(backup);
    } finally {
        store.close();
    }
    block(f);
    const progressed = durableState(f),
        quarantine = path.join(f.paths.directory, 'quarantined-state.sqlite');
    // All child CLI processes and stores are closed. Preserve the entire current
    // database family; never attach its WAL to the older consistent snapshot.
    for (const suffix of ['', '-wal', '-shm'])
        if (fs.existsSync(f.paths.databasePath + suffix))
            fs.renameSync(f.paths.databasePath + suffix, quarantine + suffix);
    fs.copyFileSync(backup, f.paths.databasePath, fs.constants.COPYFILE_EXCL);
    expect(durableState(f)).toEqual(before);
    expect(fs.existsSync(quarantine)).toBe(true);
    expect(progressed.transitions.length).toBe(before.transitions.length + 1);
    expect(f.service().execute('info').initialized).toBe(true);
}, 60000);

test.each(['before-commit', 'lost-receipt'])(
    'migration rehearsal survives %s, preserves bytes/backups and keeps historical completion gated',
    (phase) => {
        const f = repository();
        const released = {
            id: 'P',
            record: f.record('IN_PROGRESS', f.two),
            reason: 'Prior safe release',
        };
        const directory = f.legacy(
            {
                A: {
                    ...f.record('COMPLETED'),
                    candidate: f.baseline,
                    commit: f.baseline,
                    evidence: 'Legacy prose only',
                    review: 'Legacy review prose',
                },
                B: {
                    ...f.record('COMPLETED', f.two),
                    candidate: f.baseline,
                    commit: f.baseline,
                    evidence: 'Second independent historical completion',
                },
            },
            [released],
        );
        const original = fs.readFileSync(path.join(directory, 'state.json')),
            releases = fs.readFileSync(path.join(directory, 'released.jsonl'));
        const dry = f.service().execute('migrate', { dryRun: true });
        expect(dry.valid).toBe(true);
        expect(fs.existsSync(f.paths.databasePath)).toBe(false);
        expect(() => f.service().execute('init', { input: f.init })).toThrow(
            expect.objectContaining({ code: 'MIGRATION_REQUIRED' }),
        );
        const input = f.migration([
                f.mapping('A', 'PRESERVE_COMPLETED'),
                f.mapping('B', 'PRESERVE_COMPLETED'),
            ]),
            file = path.join(f.temporary, 'migration.json'),
            preload = path.join(f.temporary, 'interrupt.mjs');
        fs.writeFileSync(file, JSON.stringify(input));
        fs.writeFileSync(
            preload,
            phase === 'lost-receipt'
                ? `process.stdout.write = () => process.kill(process.pid, 'SIGKILL');`
                : `import fs from 'node:fs'; import path from 'node:path'; const original = fs.openSync; fs.openSync = (...args) => { const fd = original(...args); if (String(args[0]).includes(path.sep+'backups'+path.sep)) process.kill(process.pid, 'SIGKILL'); return fd; };`,
        );
        const interrupted = spawnSync(
            process.execPath,
            [
                '--import',
                preload,
                'tools/tasks/cli.mjs',
                'migrate',
                '--input',
                file,
                '--api-version',
                '1.1',
                '--json',
            ],
            { cwd: f.one, encoding: 'utf8', timeout: 15000 },
        );
        expect(interrupted.signal).toBe('SIGKILL');
        const initialized = f.service().execute('info').initialized;
        expect(initialized).toBe(phase === 'lost-receipt');
        const result = f.service().execute('migrate', { input });
        expect(f.service().execute('migrate', { input })).toEqual(result);
        expect(fs.readFileSync(path.join(directory, 'state.json'))).toEqual(original);
        expect(fs.readFileSync(path.join(directory, 'released.jsonl'))).toEqual(releases);
        expect(fs.readFileSync(path.join(result.backupDirectory, 'state.json'))).toEqual(original);
        expect(fs.readFileSync(path.join(result.backupDirectory, 'released.jsonl'))).toEqual(
            releases,
        );
        expect(f.service().execute('show', { id: 'A' }).task.record).toMatchObject({
            attestation: 'LEGACY_ATTESTATION',
            requiresReconciliation: true,
        });
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((t) => t.id),
        ).not.toContain('D');
        expect(f.service().execute('history', { id: 'A' }).transitions).toHaveLength(1);
        expect(f.service().execute('show', { id: 'B' }).task.record).toMatchObject({
            attestation: 'LEGACY_ATTESTATION',
            requiresReconciliation: true,
        });
        expect(f.service().execute('history', { id: 'P' }).evidence[0].payload.kind).toBe(
            'LEGACY_ATTESTATION',
        );
        expect(() =>
            f.service().execute('migrate', { input: { ...input, requestId: randomUUID() } }),
        ).toThrow(expect.objectContaining({ code: 'ALREADY_INITIALIZED' }));
    },
    60000,
);
