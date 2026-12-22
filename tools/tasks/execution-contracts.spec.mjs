import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { afterEach, expect, test } from 'vitest';
import {
    executionSpecSchema,
    executionResultSchema,
    lifecycleInputs,
    compileWireSchema,
} from './execution-contracts.mjs';
import { publishExecutionResult } from './execution-evidence.mjs';
import { lifecycleFixture } from './test-support/lifecycle.mjs';
import { fixture, git, task } from './test-support/repository.mjs';
import { gitContext } from './git-context.mjs';

const illustrativeSpec = JSON.parse(
    fs.readFileSync(new URL('./test-support/approved-implementation-spec.json', import.meta.url)),
);
const illustrativeResult = JSON.parse(
    fs.readFileSync(new URL('./test-support/approved-implementation-result.json', import.meta.url)),
);
function finalCriterionPending(result) {
    const criterion = result.acceptanceCriteria.find((entry) => entry.criterionId === 'final-only');
    criterion.status = 'NOT_VERIFIED';
    criterion.checkRefs = [];
}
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

test('approved illustrative fixtures and canonical CLI payload compile through the full Zod wire schemas', () => {
    expect(executionSpecSchema.safeParse(illustrativeSpec).success).toBe(true);
    expect(executionResultSchema.safeParse(illustrativeResult).success).toBe(true);
    expect(
        lifecycleInputs.implemented.safeParse({
            command: 'implemented',
            taskId: illustrativeResult.taskId,
            requestId: 'request',
            assignmentId: illustrativeResult.assignmentId,
            expectedRevision: 1,
            actor: { role: 'COORDINATOR', id: 'operator' },
            result: illustrativeResult,
        }).success,
    ).toBe(true);
});

test.each([
    [
        'unknown schema version',
        (s) => {
            s.schemaVersion = 2;
        },
    ],
    [
        'unknown execution type',
        (s) => {
            s.type = 'WORK';
        },
    ],
    [
        'empty opaque identity',
        (s) => {
            s.attemptId = '';
        },
    ],
    [
        'unknown property',
        (s) => {
            s.extra = true;
        },
    ],
    [
        'merge permission',
        (s) => {
            s.authorization.mergePullRequest = true;
        },
    ],
    [
        'force push permission',
        (s) => {
            s.authorization.forcePush = true;
        },
    ],
    [
        'scope traversal',
        (s) => {
            s.scope.allowedPaths = ['../escape'];
        },
    ],
    [
        'review input mismatch',
        (s) => {
            s.type = 'REVIEW';
        },
    ],
])('wire spec rejects %s', (_name, mutate) => {
    const spec = structuredClone(illustrativeSpec);
    mutate(spec);
    expect(executionSpecSchema.safeParse(spec).success).toBe(false);
});

test.each([
    [
        'nonzero passed executable',
        (r) => {
            r.checks[0].exitCode = 1;
        },
    ],
    [
        'zero failed executable',
        (r) => {
            r.checks[0].outcome = 'FAILED';
            r.checks[0].exitCode = 0;
        },
    ],
    [
        'assessment exit code',
        (r) => {
            r.checks[0].command = null;
        },
    ],
    [
        'invalid candidate',
        (r) => {
            r.output.candidateCommit = 'short';
        },
    ],
    [
        'wrong role',
        (r) => {
            r.producedBy.role = 'REVIEWER';
        },
    ],
    [
        'unknown output field',
        (r) => {
            r.output.extra = true;
        },
    ],
    [
        'unknown check field',
        (r) => {
            r.checks[0].extra = true;
        },
    ],
    [
        'failed outcome with success output',
        (r) => {
            r.outcome = 'FAILED';
        },
    ],
    [
        'blocked outcome without block',
        (r) => {
            r.outcome = 'BLOCKED';
        },
    ],
    [
        'non-UTC timestamp',
        (r) => {
            r.startedAt = '2026-01-01T00:00:00+00:00';
        },
    ],
])('wire result rejects %s', (_name, mutate) => {
    const result = structuredClone(illustrativeResult);
    mutate(result);
    expect(executionResultSchema.safeParse(result).success).toBe(false);
});

test('type-specific review/validator outputs and permissions are conditional, not silently ignored allOf clauses', () => {
    const spec = structuredClone(illustrativeSpec);
    spec.type = 'REVIEW';
    spec.inputs = {
        candidateCommit: 'b'.repeat(40),
        implementationEvidenceId: 'evidence',
        previousFindings: [],
        waivers: [],
    };
    expect(executionSpecSchema.safeParse(spec).success).toBe(false);
    for (const key of [
        'modifyFiles',
        'createCommits',
        'pushAssignedBranch',
        'createDraftPullRequest',
        'updateDraftPullRequest',
    ])
        spec.authorization[key] = false;
    expect(executionSpecSchema.safeParse(spec).success).toBe(true);
    const result = structuredClone(illustrativeResult);
    result.type = 'REVIEW';
    result.producedBy.role = 'REVIEWER';
    result.output = {
        candidateCommit: 'b'.repeat(40),
        decision: 'CHANGES_REQUESTED',
        findings: [],
        residualRisks: [],
    };
    expect(executionResultSchema.safeParse(result).success).toBe(true); // shape, not a valid functional request-changes
    expect(
        lifecycleInputs['approve-review'].safeParse({
            command: 'approve-review',
            taskId: result.taskId,
            assignmentId: result.assignmentId,
            expectedRevision: 1,
            requestId: 'request',
            actor: result.producedBy,
            result,
        }).success,
    ).toBe(false);
    result.type = 'INTEGRATION_VALIDATION';
    result.producedBy.role = 'VALIDATOR';
    result.output = {
        candidateCommit: 'b'.repeat(40),
        mergeCommit: 'c'.repeat(40),
        validatedCommit: 'c'.repeat(40),
        decision: 'FAILED',
        integrationFindings: [],
        residualRisks: [],
    };
    expect(executionResultSchema.safeParse(result).success).toBe(true);
    expect(
        lifecycleInputs.complete.safeParse({
            command: 'complete',
            taskId: result.taskId,
            assignmentId: result.assignmentId,
            expectedRevision: 1,
            requestId: 'request',
            actor: result.producedBy,
            result,
        }).success,
    ).toBe(false);
});

test('schema compiler fails unknown vocabularies/references and enforces oneOf rather than anyOf', () => {
    expect(() => compileWireSchema({ invented: true })).toThrow();
    expect(() => compileWireSchema({ $ref: 'missing.schema.json' })).toThrow();
    expect(
        compileWireSchema({ oneOf: [{ type: 'string' }, { type: 'string' }] }).safeParse('both')
            .success,
    ).toBe(false);
});

test('producer publishes exclusively and atomically, refuses overwrite and accepted evidence retains its bytes', () => {
    const f = setup();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    fs.unlinkSync(attempt.spec.result.path);
    publishExecutionResult(attempt.spec.result.path, attempt.result);
    const before = fs.readFileSync(attempt.spec.result.path);
    expect(() => publishExecutionResult(attempt.spec.result.path, attempt.result)).toThrow();
    expect(fs.readFileSync(attempt.spec.result.path)).toEqual(before);
    expect(fs.statSync(attempt.spec.result.path).mode & 0o777).toBe(0o600);
    f.accept(attempt);
    expect(
        f.service().execute('history', { id: 'A' }).evidence[0].payload.published.bytesBase64,
    ).toBe(before.toString('base64'));
});

test('competing producer processes publish exactly one immutable result, and abandoned claims fail closed', async () => {
    const f = setup();
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    fs.unlinkSync(attempt.spec.result.path);
    const producer = (id) =>
        new Promise((resolve, reject) => {
            const script = `import {publishExecutionResult} from ${JSON.stringify(new URL('./execution-evidence.mjs', import.meta.url).href)}; const result = ${JSON.stringify(illustrativeResult)}; result.summary = ${JSON.stringify(id)}; publishExecutionResult(${JSON.stringify(attempt.spec.result.path)}, result);`;
            const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
                stdio: 'ignore',
            });
            child.on('error', reject);
            child.on('exit', (status) => resolve({ id, status }));
        });
    const outcomes = await Promise.all([producer('first'), producer('second')]);
    expect(outcomes.filter((entry) => entry.status === 0)).toHaveLength(1);
    expect(JSON.parse(fs.readFileSync(attempt.spec.result.path)).summary).toBe(
        outcomes.find((entry) => entry.status === 0).id,
    );
    fs.unlinkSync(attempt.spec.result.path);
    fs.writeFileSync(attempt.spec.result.path + '.publish-lock', 'abandoned');
    expect(() => publishExecutionResult(attempt.spec.result.path, illustrativeResult)).toThrow();
    expect(fs.existsSync(attempt.spec.result.path + '.publish-lock')).toBe(true);
    expect(fs.existsSync(attempt.spec.result.path)).toBe(false);
});

test.each(['catalog', 'criteria', 'spec-digest'])(
    'incomplete provisional policy %s remains unrefined; no automatic weaker requirements',
    (kind) => {
        const f = fixture({
            policy: (document) => {
                if (kind === 'catalog') delete document.checks;
                if (kind === 'criteria') delete document.criteria;
                if (kind === 'spec-digest') delete document.specDigests;
                return document;
            },
        });
        fixtures.push(f);
        f.service().execute('init', { input: f.init });
        expect(f.service().execute('ready').tasks).toEqual([]);
        expect(() => f.service().execute('reserve', { input: f.reserve() })).toThrow(
            expect.objectContaining({ code: 'TASK_NOT_REFINED' }),
        );
    },
);

test('profile union and per-task additions deduplicate check IDs without allowing an alternate conflicting definition', () => {
    const f = setup({
        policy: (document) => {
            document.profiles.SECOND = {
                implementation: ['fixture-test'],
                review: ['fixture-review'],
                integrationValidation: ['fixture-integrated-test'],
            };
            document.tasks.A.profiles.push('SECOND');
            document.tasks.A.additionalChecks = {
                implementation: ['extra'],
                review: [],
                integrationValidation: [],
            };
            document.checks.extra = {
                ...document.checks['fixture-test'],
                id: 'extra',
                required: false,
            };
            return document;
        },
    });
    expect(
        f
            .view()
            .assignment.definition.policy.resolved.requirements.implementation.map(
                (check) => check.id,
            ),
    ).toEqual(['extra', 'fixture-test']);
    f.commit();
    const attempt = f.prepare('IMPLEMENTATION');
    attempt.result.checks = attempt.result.checks.filter((check) => check.id !== 'extra');
    attempt.result.acceptanceCriteria[0].checkRefs = ['fixture-test'];
    fs.writeFileSync(attempt.spec.result.path, JSON.stringify(attempt.result));
    f.accept(attempt);
});

test.each([
    'unknown-check',
    'contradictory-check-id',
    'criterion-id-duplicate',
    'missing-anchor',
    'unsupported-proof',
    'inactive-policy',
])('trusted policy %s refuses instead of defaulting', (kind) => {
    const f = fixture({
        policy: (document) => {
            if (kind === 'unknown-check') document.profiles.FIXTURE.implementation.push('absent');
            if (kind === 'contradictory-check-id') document.checks['fixture-test'].id = 'other';
            if (kind === 'criterion-id-duplicate') document.criteria.A.push(document.criteria.A[0]);
            if (kind === 'missing-anchor') document.criteria.A[0].reference = 'not in pinned spec';
            if (kind === 'unsupported-proof') {
                document.checks['fixture-test'].allowNotApplicable = true;
                document.checks['fixture-test'].applicabilityProofRule = 'invented';
            }
            if (kind === 'inactive-policy') document.status = 'EXAMPLE_NOT_ACTIVE';
            return document;
        },
    });
    fixtures.push(f);
    expect(() => {
        f.service().execute('init', { input: f.init });
        f.service().execute('reserve', { input: f.reserve() });
    }).toThrow(expect.objectContaining({ code: 'INVALID_REGISTRY' }));
});

test('canonical Git SHA checks reject trailing line terminators', () => {
    const f = setup();
    expect(() => gitContext(f.one).verifySha(f.baseline + '\n')).toThrow(
        expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
    );
});

test('orchestrated reservation requires a pinned PR repository while offline manual work does not', () => {
    const f = fixture({
        policy: (document) => {
            delete document.pullRequestRepository;
            return document;
        },
    });
    fixtures.push(f);
    f.service().execute('init', { input: f.init });
    expect(() =>
        f.service().execute('reserve', {
            input: f.reserve('A', 'orchestrated', 'ORCHESTRATED'),
        }),
    ).toThrow(expect.objectContaining({ code: 'TASK_NOT_REFINED' }));
    expect(f.service().execute('reserve', { input: f.reserve() }).status).toBe('IN_PROGRESS');
});

test('documentation-only approved profiles use their own assessment checks rather than fabricated runtime/build checks', () => {
    const f = setup({
        tasks: [task('A', ['docs/narrative'])],
        policy: (document) => {
            document.profiles.DOCUMENTATION = {
                implementation: ['doc-edit'],
                review: ['doc-review'],
                integrationValidation: ['doc-integrated'],
            };
            document.tasks.A.profiles = ['DOCUMENTATION'];
            for (const id of ['doc-edit', 'doc-review', 'doc-integrated'])
                document.checks[id] = { ...document.checks['fixture-review'], id };
            return document;
        },
    });
    f.commit('docs/narrative/README.md');
    const attempt = f.prepare('IMPLEMENTATION');
    expect(attempt.result.checks.map((check) => check.id)).toEqual(['doc-edit']);
    f.accept(attempt);
});

test.each([
    'valid',
    'wrong-project',
    'wrong-target',
    'target-exists',
    'wrong-command',
    'wrong-base',
    'wrong-sha',
    'no-proof',
])(
    'missing-target applicability %s is explicitly bound to trusted project, target, base and SHA',
    (kind) => {
        const f = setup({
            policy: (document) => {
                Object.assign(document.checks['fixture-test'], {
                    commandKind: 'EXECUTABLE',
                    command: 'bunx nx run task-harness:typecheck',
                    allowNotApplicable: true,
                    applicabilityProofRule: 'NO_CONFIGURED_TARGET',
                    applicabilityContext: { project: 'task-harness', target: 'typecheck' },
                });
                return document;
            },
        });
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        const proof = {
            schemaVersion: 1,
            rule: 'NO_CONFIGURED_TARGET',
            baseline: f.baseline,
            commit: attempt.result.output.candidateCommit,
            checkId: 'fixture-test',
            command: 'bunx nx show project task-harness --json',
            exitCode: 0,
            project: 'task-harness',
            target: 'typecheck',
            configuredTargets: ['lint', 'test'],
        };
        if (kind === 'wrong-project') {
            proof.project = 'other';
            proof.command = 'bunx nx show project other --json';
        }
        if (kind === 'wrong-target') proof.target = 'build';
        if (kind === 'target-exists') proof.configuredTargets.push('typecheck');
        if (kind === 'wrong-command') proof.command = 'echo success';
        if (kind === 'wrong-base') proof.baseline = proof.commit;
        if (kind === 'wrong-sha') proof.commit = f.baseline;
        fs.writeFileSync(path.join(attempt.directory, 'proof.json'), JSON.stringify(proof));
        Object.assign(attempt.result.checks[0], {
            outcome: 'NOT_APPLICABLE',
            exitCode: null,
            artifactRefs: kind === 'no-proof' ? [] : ['proof.json'],
        });
        fs.writeFileSync(attempt.spec.result.path, JSON.stringify(attempt.result));
        if (kind === 'valid') expect(f.accept(attempt).status).toBe('IMPLEMENTED');
        else expect(() => f.accept(attempt)).toThrow();
    },
);

test('phase-specific criteria remain stable IDs without requiring final-only acceptance before technical review', () => {
    const f = setup({
        policy: (document) => {
            document.criteria.A.push({
                id: 'final-only',
                description: 'Synthetic final-only criterion',
                required: true,
                reference: 'Fixture specification',
                requiredPhases: ['integrationValidation'],
            });
            return document;
        },
    });
    f.commit();
    const implementation = f.prepare('IMPLEMENTATION');
    expect(
        implementation.spec.task.criteria.find((entry) => entry.id === 'final-only').required,
    ).toBe(false);
    finalCriterionPending(implementation.result);
    fs.writeFileSync(implementation.spec.result.path, JSON.stringify(implementation.result));
    f.accept(implementation);
    f.review({ resultPatch: finalCriterionPending });
    f.merge();
    const validation = f.prepare('INTEGRATION_VALIDATION', { resultPatch: finalCriterionPending });
    expect(validation.spec.task.criteria.find((entry) => entry.id === 'final-only').required).toBe(
        true,
    );
    expect(() => f.accept(validation)).toThrow(
        expect.objectContaining({ code: 'INVALID_EVIDENCE' }),
    );
    f.accept(f.prepare('INTEGRATION_VALIDATION'));
});

test('task spec changes without a newly approved digest mapping become unrefined', () => {
    const f = fixture();
    fixtures.push(f);
    fs.appendFileSync(
        path.join(f.repository, 'docs/implementation/tasks/F/A.md'),
        '\nNew mandatory criterion\n',
    );
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: unmapped criterion');
    f.service().execute('init', { input: f.init });
    expect(f.service().execute('show', { id: 'A' }).task.ineligibilityReasons).toContainEqual(
        expect.objectContaining({ code: 'TASK_NOT_REFINED' }),
    );
});

test.each(['PASSED', 'FAILED', 'NOT_APPLICABLE'])(
    'executable requirement handles %s with trusted command and applicability proof',
    (outcome) => {
        const f = setup({
            policy: (document) => {
                Object.assign(document.checks['fixture-test'], {
                    commandKind: 'EXECUTABLE',
                    command: 'bunx nx affected -t test --base={baseline} --head={commit}',
                    allowNotApplicable: true,
                    applicabilityProofRule: 'NO_AFFECTED_PROJECTS',
                });
                return document;
            },
        });
        f.commit();
        const attempt = f.prepare('IMPLEMENTATION');
        attempt.result.checks[0].outcome = outcome;
        if (outcome === 'FAILED') attempt.result.checks[0].exitCode = 1;
        if (outcome === 'NOT_APPLICABLE') {
            const proof = {
                schemaVersion: 1,
                rule: 'NO_AFFECTED_PROJECTS',
                baseline: f.baseline,
                commit: attempt.result.output.candidateCommit,
                checkId: 'fixture-test',
                command: `bunx nx show projects --affected --base=${f.baseline} --head=${attempt.result.output.candidateCommit} --json`,
                exitCode: 0,
                projects: [],
            };
            fs.writeFileSync(path.join(attempt.directory, 'proof.json'), JSON.stringify(proof));
            attempt.result.checks[0].artifactRefs = ['proof.json'];
            attempt.result.checks[0].exitCode = null;
        }
        fs.writeFileSync(attempt.spec.result.path, JSON.stringify(attempt.result));
        if (outcome === 'FAILED') expect(() => f.accept(attempt)).toThrow();
        else expect(f.accept(attempt).status).toBe('IMPLEMENTED');
    },
);
