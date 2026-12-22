import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, expect, test } from 'vitest';
import { legacyReconciliationFixture, auditAction } from './test-support/legacy-reconciliation.mjs';
import { durableState } from './test-support/human.mjs';
import { git } from './test-support/repository.mjs';
import { sha256 } from './execution-evidence.mjs';
import {
    legacyCompletionAuditSchema,
    legacyCompletionAuditMutationSchema,
    wireDocuments,
} from './execution-contracts.mjs';
import { traces, repositoryRoot } from './test-support/preparation.mjs';
import { resolvePolicy } from './validation-policy.mjs';
import { policySchema } from './contracts.mjs';

const fixtures = [];
function fixture() {
    const f = legacyReconciliationFixture();
    fixtures.push(f);
    return f;
}
afterEach(() => {
    for (const f of fixtures.splice(0)) f.cleanup();
    traces.length = 0;
});
function unchanged(f, action, code) {
    const before = durableState(f);
    expect(action).toThrow(expect.objectContaining({ code }));
    expect(durableState(f)).toEqual(before);
}

// No fixture helper directly calls the mutation handler: every `apply` uses the
// versioned documented CLI command against the *applied* staged cutover patch.
test('migration preserves two completed legacies and released history; dependency ordering unlocks only after current-target audits', () => {
    const f = fixture(),
        service = f.service();
    expect(service.execute('info').capabilities).toContain('reconcile-legacy-completion');
    expect(service.execute('ready').tasks.map((t) => t.id)).not.toContain('D');
    expect(service.execute('show', { id: 'B' }).task.record.requiresReconciliation).toBe(true);
    unchanged(f, auditAction(f, 'B').apply, 'DEPENDENCIES_NOT_COMPLETED');
    const original = service.execute('history', { id: 'A' }).evidence[0],
        action = auditAction(f, 'A');
    expect(legacyCompletionAuditSchema.safeParse(action.audit).success).toBe(true);
    expect(legacyCompletionAuditMutationSchema.safeParse(action.input).success).toBe(true);
    expect(wireDocuments['cli.schema.json'].oneOf.at(-1).$ref).toBe(
        'legacy-completion-audit.schema.json#/$defs/mutation',
    );
    const response = action.apply();
    expect(response).toMatchObject({ status: 'COMPLETED', revision: 2, validatedCommit: f.target });
    expect(service.execute('show', { id: 'A' }).task.record).toMatchObject({
        requiresReconciliation: false,
        attestation: 'LEGACY_ATTESTATION',
        legacyValidatedCommit: f.baseline,
        validatedCommit: f.target,
    });
    expect(service.execute('ready').tasks.map((t) => t.id)).not.toContain('D');
    expect(service.execute('history', { id: 'A' }).evidence[0]).toEqual(original);
    expect(auditAction(f, 'B').apply()).toMatchObject({ status: 'COMPLETED', revision: 2 });
    expect(service.execute('ready').tasks.map((t) => t.id)).toContain('D');
    expect(service.execute('history', { id: 'D' }).evidence[0].payload.kind).toBe(
        'LEGACY_ATTESTATION',
    );
    expect(fs.readFileSync(path.join(f.paths.directory, 'state.json'))).toEqual(f.sources.state);
    expect(fs.readFileSync(path.join(f.paths.directory, 'released.jsonl'))).toEqual(
        f.sources.released,
    );
    expect(fs.readFileSync(path.join(f.receipt.backupDirectory, 'state.json'))).toEqual(
        f.sources.state,
    );
    expect(fs.readFileSync(path.join(f.receipt.backupDirectory, 'released.jsonl'))).toEqual(
        f.sources.released,
    );
}, 60000);

test.each([
    [
        'wrong-assignment',
        ({ input }) => {
            input.assignmentId = randomUUID();
        },
        'ASSIGNMENT_MISMATCH',
    ],
    [
        'stale-revision',
        ({ input }) => {
            input.expectedRevision += 1;
        },
        'REVISION_CONFLICT',
    ],
    [
        'audit-mutation',
        ({ audit }) => {
            audit.mutation.requestId = 'forged';
        },
        'INVALID_EVIDENCE',
    ],
    [
        'wrong-policy',
        ({ audit }) => {
            audit.authority.policyDigest = 'a'.repeat(64);
        },
        'INVALID_EVIDENCE',
    ],
    [
        'wrong-spec',
        ({ audit }) => {
            audit.authority.specDigest = 'a'.repeat(64);
        },
        'INVALID_EVIDENCE',
    ],
    [
        'wrong-imported',
        ({ audit }) => {
            audit.imported.digest = 'a'.repeat(64);
        },
        'INVALID_EVIDENCE',
    ],
    [
        'wrong-root',
        ({ audit }) => {
            audit.repository.comparisonBase = audit.repository.targetCommit;
        },
        'INVALID_EVIDENCE',
    ],
    [
        'wrong-actor',
        ({ input, audit }) => {
            input.actor.id = 'different';
            audit.mutation.actor.id = 'different';
        },
        'HUMAN_AUTHORIZATION_REQUIRED',
    ],
    [
        'self-review',
        ({ audit }) => {
            audit.review.producedBy = 'legacy-A';
        },
        'HUMAN_AUTHORIZATION_REQUIRED',
    ],
    [
        'same-producer',
        ({ audit }) => {
            audit.validation.producedBy = audit.review.producedBy;
        },
        'HUMAN_AUTHORIZATION_REQUIRED',
    ],
    [
        'failed-check',
        ({ audit }) => {
            audit.review.checks[0].outcome = 'FAILED';
        },
        'INVALID_EVIDENCE',
    ],
    [
        'missing-check',
        ({ audit }) => {
            audit.validation.checks.pop();
        },
        'INVALID_EVIDENCE',
    ],
    [
        'empty-test',
        ({ audit }) => {
            const check = audit.review.checks.find((c) => c.id === 'fixture.test');
            fs.writeFileSync(
                check.output.path,
                JSON.stringify({
                    success: true,
                    numPassedTests: 0,
                    numFailedTests: 0,
                    numPendingTests: 0,
                    testResults: [],
                }),
            );
            check.output.digest = sha256(fs.readFileSync(check.output.path));
        },
        'INVALID_EVIDENCE',
    ],
    [
        'changed-report',
        ({ audit }) => {
            audit.review.checks[0].report.digest = 'a'.repeat(64);
        },
        'INVALID_EVIDENCE',
    ],
    [
        'missing-report',
        ({ audit }) => {
            fs.unlinkSync(audit.review.checks[0].report.path);
        },
        'INVALID_EVIDENCE',
    ],
    [
        'reused-check-output',
        ({ audit }) => {
            audit.validation.checks.find((check) => check.id === 'fixture.test').output =
                structuredClone(
                    audit.review.checks.find((check) => check.id === 'fixture.test').output,
                );
        },
        'INVALID_EVIDENCE',
    ],
    [
        'late-review',
        ({ audit }) => {
            audit.review.finishedAt = '2026-01-02T00:00:00.000Z';
        },
        'HUMAN_AUTHORIZATION_REQUIRED',
    ],
    [
        'wrong-snapshot',
        ({ input, audit }) => {
            input.validatedCommit = audit.repository.comparisonBase;
            audit.mutation.validatedCommit = input.validatedCommit;
        },
        'TARGET_CHANGED',
    ],
])(
    'refuses %s with complete durable rollback',
    (_name, mutate, code) => {
        const f = fixture();
        const action = auditAction(f, 'A', { mutate });
        unchanged(f, action.apply, code);
        expect(f.service().execute('show', { id: 'A' }).task.record.requiresReconciliation).toBe(
            true,
        );
    },
    60000,
);

test('UX-T01 phase-specific criterion coverage accepts review NOT_VERIFIED only with mandatory integrated visual evidence and human approval', () => {
    const f = fixture(),
        action = auditAction(f, 'UX-T01');
    expect(action.audit.review.criteria).toMatchObject([
        { id: 'UX-T01.AC-01', status: 'SATISFIED' },
        { id: 'UX-T01.AC-VISUAL', status: 'NOT_VERIFIED', checkRefs: [] },
    ]);
    expect(action.audit.validation.criteria).toMatchObject([
        { id: 'UX-T01.AC-01', status: 'SATISFIED' },
        { id: 'UX-T01.AC-VISUAL', status: 'SATISFIED' },
    ]);
    expect(legacyCompletionAuditSchema.safeParse(action.audit).success).toBe(true);
    expect(action.apply()).toMatchObject({ status: 'COMPLETED', validatedCommit: f.target });
    expect(f.service().execute('show', { id: 'UX-T01' }).task.record.requiresReconciliation).toBe(
        false,
    );
}, 60000);

test('UX-T01 accepts a non-required review criterion marked SATISFIED with distinct valid stage check references', () => {
    const f = fixture(),
        action = auditAction(f, 'UX-T01', {
            mutate: ({ audit }) => {
                audit.review.criteria[1].status = 'SATISFIED';
                audit.review.criteria[1].checkRefs = audit.review.checks.map((check) => check.id);
            },
        });
    expect(action.audit.review.criteria[1].checkRefs.length).toBeGreaterThan(1);
    expect(action.apply()).toMatchObject({ status: 'COMPLETED', validatedCommit: f.target });
    expect(f.service().execute('show', { id: 'UX-T01' }).task.record.requiresReconciliation).toBe(
        false,
    );
}, 60000);

test.each([
    [
        'missing visual authorization',
        ({ audit }) => {
            audit.visualApproval = null;
        },
        'HUMAN_AUTHORIZATION_REQUIRED',
    ],
    [
        'mandatory review criterion not verified',
        ({ audit }) => {
            audit.review.criteria[0].status = 'NOT_VERIFIED';
            audit.review.criteria[0].checkRefs = [];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'mandatory integrated visual criterion not verified',
        ({ audit }) => {
            audit.validation.criteria[1].status = 'NOT_VERIFIED';
            audit.validation.criteria[1].checkRefs = [];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'unverified visual criterion with check references',
        ({ audit }) => {
            audit.review.criteria[1].checkRefs = [audit.review.checks[0].id];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'non-required satisfied review criterion without evidence references',
        ({ audit }) => {
            audit.review.criteria[1].status = 'SATISFIED';
            audit.review.criteria[1].checkRefs = [];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'non-required satisfied review criterion with unknown check reference',
        ({ audit }) => {
            audit.review.criteria[1].status = 'SATISFIED';
            audit.review.criteria[1].checkRefs = ['unknown-check'];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'non-required satisfied review criterion with duplicate check references',
        ({ audit }) => {
            audit.review.criteria[1].status = 'SATISFIED';
            audit.review.criteria[1].checkRefs = [
                audit.review.checks[0].id,
                audit.review.checks[0].id,
            ];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'mandatory satisfied criterion with duplicate check references',
        ({ audit }) => {
            audit.validation.criteria[1].checkRefs = [
                audit.validation.checks[0].id,
                audit.validation.checks[0].id,
            ];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'satisfied criterion without evidence references',
        ({ audit }) => {
            audit.validation.criteria[1].checkRefs = [];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'satisfied criterion with unknown check reference',
        ({ audit }) => {
            audit.validation.criteria[1].checkRefs = ['unknown-check'];
        },
        'INVALID_EVIDENCE',
    ],
    [
        'duplicate criterion',
        ({ audit }) => {
            audit.review.criteria.push(structuredClone(audit.review.criteria[0]));
        },
        'INVALID_EVIDENCE',
    ],
    [
        'missing visual criterion',
        ({ audit }) => {
            audit.review.criteria.pop();
        },
        'INVALID_EVIDENCE',
    ],
    [
        'unknown criterion',
        ({ audit }) => {
            audit.review.criteria[1].id = 'unknown-criterion';
        },
        'INVALID_EVIDENCE',
    ],
])(
    'UX-T01 rejects %s without clearing reconciliation',
    (_name, mutate, code) => {
        const f = fixture();
        unchanged(f, auditAction(f, 'UX-T01', { mutate }).apply, code);
        expect(
            f.service().execute('show', { id: 'UX-T01' }).task.record.requiresReconciliation,
        ).toBe(true);
    },
    60000,
);

test('visual historical completion requires separately authorized exact current reference, never only technical review', () => {
    const f = fixture();
    for (const mutate of [
        ({ audit }) => {
            audit.visualApproval = null;
        },
        ({ audit }) => {
            audit.visualApproval.objectId = f.baseline;
        },
        ({ audit }) => {
            audit.visualApproval.authorizedAt = '2026-01-02T00:00:00.000Z';
        },
    ])
        unchanged(f, auditAction(f, 'UX-T01', { mutate }).apply, 'HUMAN_AUTHORIZATION_REQUIRED');
    expect(auditAction(f, 'UX-T01').apply()).toMatchObject({
        status: 'COMPLETED',
        validatedCommit: f.target,
    });
    expect(f.service().execute('show', { id: 'UX-T01' }).task.record.requiresReconciliation).toBe(
        false,
    );
}, 60000);

test('visual approval cannot name an ancestor outside the imported scope even if target replaced that directory with a file', () => {
    const f = legacyReconciliationFixture({ visualAncestorScope: true });
    fixtures.push(f);
    const service = f.service(),
        allowed = 'docs/design/reference.html/only-this',
        reference = 'docs/design/reference.html';
    expect(service.execute('show', { id: 'UX-T01' }).task.record.effectiveScope).toEqual([allowed]);
    expect(git(f.repository, 'ls-tree', f.baseline, '--', `${allowed}/historical.txt`)).toContain(
        'historical.txt',
    );
    expect(git(f.repository, 'ls-tree', f.target, '--', reference)).toContain('blob');
    expect(service.execute('ready').tasks.map((task) => task.id)).not.toContain('V');
    unchanged(f, auditAction(f, 'UX-T01').apply, 'HUMAN_AUTHORIZATION_REQUIRED');
    expect(service.execute('show', { id: 'UX-T01' }).task.record.requiresReconciliation).toBe(true);
    expect(service.execute('ready').tasks.map((task) => task.id)).not.toContain('V');
}, 60000);

test('exact replay survives deleted audit/report files; changed existing sidecar conflicts and cannot revive an ended assignment', () => {
    const f = fixture(),
        action = auditAction(f, 'A'),
        result = action.apply();
    expect(action.apply()).toEqual(result);
    fs.writeFileSync(
        action.file,
        JSON.stringify({
            ...action.audit,
            independence: { ...action.audit.independence, summary: 'changed' },
        }),
    );
    unchanged(f, action.apply, 'IDEMPOTENCY_CONFLICT');
    fs.unlinkSync(action.file);
    expect(action.apply()).toEqual(result);
    unchanged(f, auditAction(f, 'A').apply, 'ASSIGNMENT_MISMATCH');
    expect(
        f
            .service()
            .execute('history', { id: 'A' })
            .transitions.map((x) => x.operation),
    ).toEqual(['migrate', 'reconcile-legacy-completion']);
}, 60000);

test.each(['beforeCommit', 'afterCommit'])(
    'interrupted %s legacy reconciliation has one recoverable outcome and no fabricated transition',
    (phase) => {
        const f = fixture(),
            action = auditAction(f, 'A');
        f.service(f.repository).execute('info');
        const before = durableState(f);
        const script = `import {taskService} from './tools/tasks/task-service.mjs';
        const input=JSON.parse(process.argv[1]), auditFile=process.argv[2];
        const hooks={${phase}:()=>process.kill(process.pid,'SIGKILL')};
        taskService({cwd:process.cwd(),storageMode:'operational',hooks}).execute('reconcile-legacy-completion',{input,legacyAuditFile:auditFile});`;
        const interrupted = spawnSync(
            process.execPath,
            ['--input-type=module', '-e', script, JSON.stringify(action.input), action.file],
            { cwd: f.repository, encoding: 'utf8', timeout: 15000 },
        );
        expect(interrupted.signal, interrupted.stderr).toBe('SIGKILL');
        const interim = durableState(f);
        expect(interim.transitions.length).toBe(
            before.transitions.length + (phase === 'beforeCommit' ? 0 : 1),
        );
        const result = action.apply();
        expect(result.status).toBe('COMPLETED');
        expect(action.apply()).toEqual(result);
        expect(
            f
                .service()
                .execute('history', { id: 'A' })
                .transitions.filter((x) => x.operation === 'reconcile-legacy-completion'),
        ).toHaveLength(1);
    },
    60000,
);

test('machine envelopes reject missing audit flag and mismatched version before state mutation', () => {
    const f = fixture();
    f.service(f.repository).execute('info');
    const run = (...args) =>
        spawnSync(
            process.execPath,
            ['tools/tasks/cli.mjs', 'reconcile-legacy-completion', 'A', ...args, '--json'],
            { cwd: f.repository, encoding: 'utf8', timeout: 15000 },
        );
    const missing = run('--api-version', '1.1');
    expect(missing.status).toBe(2);
    expect(JSON.parse(missing.stdout)).toMatchObject({
        apiVersion: '1.1',
        ok: false,
        command: 'reconcile-legacy-completion',
        error: { code: 'INVALID_ARGUMENT' },
    });
    const wrong = run('--api-version', '2', '--legacy-audit', '/absent');
    expect(wrong.status).toBe(2);
    expect(JSON.parse(wrong.stdout).error.code).toBe('UNSUPPORTED_VERSION');
}, 60000);

test('inactive revised policy binds exact target spec anchors, multiproject checks, nonempty test reports and separate UX visual gate', () => {
    const proposal = JSON.parse(
        fs.readFileSync(
            path.join(
                repositoryRoot,
                'docs/implementation/harness-v1.1/validation-policy.proposal.json',
            ),
        ),
    );
    expect(proposal.approval).toBe('PENDING_EXPLICIT_HUMAN_REVIEW');
    expect(policySchema.safeParse(proposal.policy).success).toBe(true);
    expect(proposal.policy.tasks['UX-T01'].visualApprovalRequired).toBe(true);
    expect(proposal.policy.criteria['UX-T01'].map((c) => c.id)).toContain('UX-T01.AC-VISUAL');
    expect(
        proposal.policy.criteria['UX-T01'].find((c) => c.id === 'UX-T01.AC-VISUAL').requiredPhases,
    ).toEqual(['integrationValidation']);
    expect(Object.keys(proposal.policy.tasks).toSorted()).toEqual(['F01-T01', 'UX-T01']);
    expect(proposal.proposedTaskMappings).toHaveProperty('F01-T02');
    expect(proposal.ineligible).toHaveLength(36);
    for (const id of ['F01-T05', 'F01-T06', 'F01-T07', 'F01-T08', 'F01-T09', 'F01-T10']) {
        const testIds = proposal.policy.profiles[id].integrationValidation.filter((x) =>
            x.endsWith('.test'),
        );
        expect(testIds.length).toBeGreaterThanOrEqual(id === 'F01-T10' ? 1 : 2);
        for (const checkId of testIds)
            expect(proposal.policy.checks[checkId]).toMatchObject({
                required: true,
                commandKind: 'EXECUTABLE',
                allowNotApplicable: false,
            });
    }
    const harness = spawnSync('bunx', ['nx', 'show', 'project', 'task-harness', '--json'], {
        cwd: repositoryRoot,
        encoding: 'utf8',
        env: { ...process.env, NX_DAEMON: 'false' },
        timeout: 15000,
    });
    expect(harness.status, harness.stderr).toBe(0);
    const targets = Object.keys(JSON.parse(harness.stdout).targets);
    expect(targets).toContain('lint');
    expect(targets).toContain('test');
    for (const target of ['typecheck', 'build']) {
        expect(targets).not.toContain(target);
        const id = `F01-T01.workspace.${target}`;
        expect(proposal.policy.checks[`F01-T01.task-harness.${target}`]).toBeUndefined();
        for (const phase of ['implementation', 'review', 'integrationValidation'])
            expect(proposal.policy.profiles['F01-T01'][phase]).toContain(id);
        expect(proposal.policy.checks[id]).toMatchObject({
            required: true,
            commandKind: 'EXECUTABLE',
            allowNotApplicable: false,
        });
        expect(proposal.policy.checks[id].command).toContain(`bunx nx run-many -t ${target} `);
        const resolved = spawnSync(
            'bunx',
            ['nx', 'show', 'projects', '--withTarget', target, '--json'],
            {
                cwd: repositoryRoot,
                encoding: 'utf8',
                env: { ...process.env, NX_DAEMON: 'false' },
                timeout: 15000,
            },
        );
        expect(resolved.status, resolved.stderr).toBe(0);
        const projects = JSON.parse(resolved.stdout);
        expect(projects.length).toBeGreaterThan(0);
        expect(projects).not.toContain('task-harness');
    }
    expect(
        proposal.futureBindings.find(
            (binding) => binding.taskId === 'F01-T01' && binding.project === 'task-harness',
        ).targets,
    ).toEqual(['lint', 'test']);
    for (const phase of ['implementation', 'review', 'integrationValidation']) {
        expect(proposal.policy.profiles['F01-T01'][phase]).toContain('F01-T01.task-harness.lint');
        expect(proposal.policy.profiles['F01-T01'][phase]).toContain('F01-T01.task-harness.test');
    }
    expect(proposal.policy.checks['project.shared-kernel.test'].command).toContain('--outputFile=');
    const executableCommands = new Map();
    for (const [id, check] of Object.entries(proposal.policy.checks)) {
        if (check.command === null) continue;
        const previous = executableCommands.get(check.command);
        expect(
            previous,
            `Duplicate mandatory executable command: ${previous} and ${id}`,
        ).toBeUndefined();
        executableCommands.set(check.command, id);
    }
    expect(proposal.policy.checks['configured-checks']).toMatchObject({
        allowNotApplicable: false,
        applicabilityProofRule: null,
    });
    expect(proposal.policy.checks['UX-T01.configured-checks']).toMatchObject({
        allowNotApplicable: true,
        applicabilityProofRule: 'NO_AFFECTED_PROJECTS',
    });
    expect(proposal.policy.checks['UX-T01.configured-checks'].command).toContain(
        '--output-style=static',
    );
    for (const check of Object.values(proposal.policy.checks).filter((c) =>
        c.id.endsWith('.test'),
    )) {
        expect(check.command).toContain('--outputFile=');
        expect(check.command).toContain('numPassedTests>0');
        expect(check.description).toContain('immutable result artifact');
    }
    for (const phase of ['implementation', 'review', 'integrationValidation']) {
        expect(proposal.policy.profiles['UX-T01'][phase]).toContain('UX-T01.configured-checks');
        expect(proposal.policy.profiles['F01-T01'][phase]).toContain('configured-checks');
    }
    expect(new Set(proposal.futureBindings.map((b) => `${b.taskId}:${b.project}`)).size).toBe(
        proposal.futureBindings.length,
    );
    expect(
        proposal.futureBindings.find(
            (b) => b.taskId === 'F01-T08' && b.project === '@project/shared-messaging',
        ).creationIsDeliverable,
    ).toBe(true);
    expect(
        proposal.futureBindings.some(
            (b) => b.taskId === 'F01-T10' && b.project === '@project/shared-infrastructure',
        ),
    ).toBe(false);
    for (const [id, anchors] of Object.entries(proposal.sourceAnchors)) {
        const pathName = anchors[0].path,
            source = git(repositoryRoot, 'show', `dev:${pathName}`);
        const bytes = fs.readFileSync(path.join(repositoryRoot, pathName));
        expect(sha256(source + '\n')).toBe(proposal.policy.specDigests[id]);
        expect(sha256(bytes)).toBe(proposal.policy.specDigests[id]);
        expect(resolvePolicy(proposal.policy, { id }, bytes.toString()) !== null).toBe(
            Object.hasOwn(proposal.policy.tasks, id),
        );
        for (const anchor of anchors)
            expect(
                bytes
                    .toString()
                    .split('\n')
                    .slice(anchor.lineStart - 1, anchor.lineEnd)
                    .join('\n'),
            ).toBe(anchor.fullText);
    }
}, 60000);

test('target advancement cannot be approved by a stale audit', () => {
    const f = fixture(),
        stale = auditAction(f, 'A');
    fs.writeFileSync(path.join(f.repository, 'unrelated.txt'), 'target advanced');
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: target moved');
    unchanged(f, stale.apply, 'TARGET_CHANGED');
}, 60000);

function concurrent(f, action) {
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [
                'tools/tasks/cli.mjs',
                'reconcile-legacy-completion',
                'A',
                '--input',
                '-',
                '--legacy-audit',
                action.file,
                '--api-version',
                '1.1',
                '--json',
            ],
            { cwd: f.repository, stdio: ['pipe', 'pipe', 'pipe'] },
        );
        let stdout = '',
            stderr = '';
        child.stdout.on('data', (chunk) => {
            stdout += chunk;
        });
        child.stderr.on('data', (chunk) => {
            stderr += chunk;
        });
        child.on('error', reject);
        child.on('close', (code) => {
            if (!stdout.trim())
                return reject(new Error(`CLI exited ${code} with no envelope: ${stderr}`));
            try {
                resolve({ code, envelope: JSON.parse(stdout), stderr });
            } catch (error) {
                reject(error);
            }
        });
        child.stdin.end(JSON.stringify(action.input));
    });
}
test('competing CLI processes at same revision: one wins, the other is rejected; history contains one audit', async () => {
    const f = fixture(),
        left = auditAction(f, 'A'),
        right = auditAction(f, 'A');
    f.service(f.repository).execute('info'); // installs only the disposable node_modules link for both CLI processes
    const results = await Promise.all([concurrent(f, left), concurrent(f, right)]);
    expect(results.map((r) => r.code).toSorted()).toEqual([0, 1]);
    expect(results.find((r) => r.code === 1).envelope.error.code).toBe('REVISION_CONFLICT');
    expect(
        f
            .service()
            .execute('history', { id: 'A' })
            .transitions.filter((t) => t.operation === 'reconcile-legacy-completion'),
    ).toHaveLength(1);
}, 60000);
