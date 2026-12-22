import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, expect, test } from 'vitest';
import { z } from 'zod';
import { inputs, parse, success, failure } from './contracts.mjs';
import { assertAssignmentRevision, appendTransition, persistProjection } from './task-state.mjs';
import { cli, fixture, git, namespace, task } from './test-support/repository.mjs';

const fixtures = [];
const setup = (options) => {
    const f = fixture(options);
    fixtures.push(f);
    return f;
};
afterEach(() => {
    fixtures.forEach((f) => f.cleanup());
    fixtures.length = 0;
});
const expectCode = (callback, code) => expect(callback).toThrow(expect.objectContaining({ code }));
function rowCounts(f) {
    const store = f.store();
    try {
        return store.read((db) =>
            Object.fromEntries(
                ['tasks', 'assignments', 'transitions', 'requests'].map((name) => [
                    name,
                    db.prepare(`SELECT count(*) AS count FROM ${name}`).get().count,
                ]),
            ),
        );
    } finally {
        store.close();
    }
}
function advance(f, file = 'unrelated.txt', content = 'target advancement') {
    fs.writeFileSync(path.join(f.repository, file), content);
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: advance disposable target');
    return git(f.repository, 'rev-parse', 'HEAD');
}
function concurrentCli(f, cwd, id) {
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [cli, 'reserve', id, '--input', '-', '--development', namespace, '--json'],
            { cwd, stdio: ['pipe', 'pipe', 'pipe'] },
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
            try {
                resolve({ code, envelope: JSON.parse(stdout), stderr });
            } catch (error) {
                reject(error);
            }
        });
        child.stdin.end(JSON.stringify(f.reserve(id, `${cwd}-${id}`)));
    });
}

test('default entrypoint reports operational v1.1 and holds legacy input without writing SQLite', () => {
    const f = setup();
    const directory = path.join(f.paths.commonDirectory, 'restaurant-tasks');
    fs.mkdirSync(directory, { recursive: true });
    const legacy = path.join(directory, 'state.json');
    const source = '{"target":"refs/heads/dev","records":{}}\n';
    fs.writeFileSync(legacy, source);
    const info = f.invoke(
        f.repository,
        ['info', '--api-version', '1.1', '--json'],
        undefined,
        false,
    );
    expect(info.status).toBe(0);
    expect(JSON.parse(info.stdout)).toMatchObject({
        apiVersion: '1.1',
        ok: true,
        data: { initialized: false, migrationRequired: true },
    });
    const status = f.invoke(f.one, ['status', '--api-version', '1.1', '--json'], undefined, false);
    expect(status.status).toBe(1);
    expect(JSON.parse(status.stdout)).toMatchObject({
        apiVersion: '1.1',
        ok: false,
        error: { code: 'MIGRATION_REQUIRED' },
    });
    expect(fs.readFileSync(legacy, 'utf8')).toBe(source);
    expect(fs.existsSync(path.join(directory, 'state.sqlite'))).toBe(false);
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
});

test('uninitialized info and queries are read-only; stdin is ignored without --input -', () => {
    const f = setup();
    const result = f.invoke(f.one, ['info'], 'not JSON');
    expect(result.status).toBe(0);
    expect(result.envelope.data).toMatchObject({
        apiVersion: '1.1',
        initialized: false,
        migrationRequired: false,
    });
    expect(fs.existsSync(f.paths.directory)).toBe(false);
    const status = f.invoke(f.one, ['status']);
    expect(status.status).toBe(1);
    expect(status.envelope.error.code).toBe('NOT_INITIALIZED');
    expect(fs.existsSync(f.paths.directory)).toBe(false);
});

test('approved mutation schemas and envelope shapes agree on actual wire data', () => {
    const f = setup();
    const approvedInput = z.fromJSONSchema(
        JSON.parse(
            fs.readFileSync(
                new URL('./test-support/approved-inputs.schema.json', import.meta.url),
                'utf8',
            ),
        ),
    );
    const approvedResponse = z.fromJSONSchema(
        JSON.parse(
            fs.readFileSync(
                new URL('./test-support/approved-response.schema.json', import.meta.url),
                'utf8',
            ),
        ),
    );
    for (const input of [f.init, f.reserve(), { ...f.migration([]) }]) {
        expect(approvedInput.safeParse(input).success).toBe(true);
        expect(parse(inputs[input.command], input)).toEqual(input);
        expect(approvedInput.safeParse({ ...input, unknown: true }).success).toBe(false);
        expect(() => parse(inputs[input.command], { ...input, unknown: true })).toThrow();
    }
    for (const envelope of [
        success('next', { task: null }),
        failure('reserve', new Error('fixture')).envelope,
    ])
        expect(approvedResponse.safeParse(envelope).success).toBe(true);
    const initialized = f.invoke(f.one, ['init', '--input', '-'], f.init);
    expect(initialized.status).toBe(0);
    expect(approvedResponse.safeParse(initialized.envelope).success).toBe(true);
    const reserved = f.invoke(f.one, ['reserve', 'A', '--input', '-'], f.reserve());
    expect(reserved.status).toBe(0);
    expect(approvedResponse.safeParse(reserved.envelope).success).toBe(true);
});

test.each([
    [['unknown'], undefined, 'INVALID_ARGUMENT'],
    [['implemented', 'A'], undefined, 'INVALID_ARGUMENT'],
    [['info', '--api-version', '2'], undefined, 'UNSUPPORTED_VERSION'],
    [['info', '--bogus'], undefined, 'INVALID_ARGUMENT'],
    [['info', 'extra'], undefined, 'INVALID_ARGUMENT'],
    [['info', '--dry-run'], undefined, 'INVALID_ARGUMENT'],
    [['info', '--input', '-'], '{}', 'INVALID_ARGUMENT'],
    [['reserve', 'A'], undefined, 'INVALID_ARGUMENT'],
    [['reserve', 'A', '--input', '-'], '{', 'INVALID_ARGUMENT'],
    [['reserve', 'A', '--input', '-'], { taskId: 'B' }, 'INVALID_ARGUMENT'],
    [['init', '--input', '-'], { command: 'reserve' }, 'INVALID_ARGUMENT'],
    [
        ['init', '--input', '-'],
        {
            requestId: 'i',
            targetRef: 'refs/heads/dev',
            observationRef: 'refs/heads/dev',
            extra: true,
        },
        'INVALID_ARGUMENT',
    ],
])('malformed/unsupported invocation %j produces one structured envelope', (args, input, code) => {
    const f = setup();
    const result = f.invoke(f.one, args, input);
    expect(result.status, result.stderr).toBe(2);
    expect(result.envelope).toMatchObject({
        apiVersion: '1.1',
        ok: false,
        error: { code, retryable: false },
    });
    expect(result.stdout.trim().split('\n')).toHaveLength(1);
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
});

test('human mode formats the same data and complete errors, including reconciliation details', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    const human = (args, input) => {
        const result = spawnSync(process.execPath, [cli, ...args, '--development', namespace], {
            cwd: f.one,
            input: input ? JSON.stringify(input) : undefined,
            encoding: 'utf8',
        });
        return {
            status: result.status,
            body: JSON.parse(result.stdout.slice(result.stdout.indexOf(': ') + 2)),
        };
    };
    expect(human(['info'])).toEqual({ status: 0, body: f.invoke(f.one, ['info']).envelope.data });
    const input = f.reserve('U');
    const machine = f.invoke(f.one, ['reserve', 'U', '--input', '-'], input);
    expect(human(['reserve', 'U', '--input', '-'], input)).toEqual({
        status: machine.status,
        body: machine.envelope.error,
    });
    expect(machine.envelope.error.details).toHaveProperty('reasons');
});

test('input file and explicit stdin share normalization; file failures are operational', () => {
    const f = setup();
    const file = path.join(f.temporary, 'input.json');
    fs.writeFileSync(file, JSON.stringify(f.init));
    const result = f.invoke(f.one, ['init', '--input', file]);
    expect(result.status).toBe(0);
    expect(f.invoke(f.one, ['init', '--input', '-'], f.init).envelope).toEqual(result.envelope);
    const missing = f.invoke(f.one, ['init', '--input', path.join(f.temporary, 'missing')]);
    expect(missing.status).toBe(3);
    expect(missing.envelope.error.code).toBe('STORAGE_ERROR');
});

test('queries expose deterministic global eligibility, pinned identities and history', () => {
    const f = setup();
    const service = f.service();
    service.execute('init', { input: f.init });
    const before = service.execute('ready').tasks.map((t) => t.id);
    expect(before).toEqual(['A', 'B', 'P', 'C']);
    expect(service.execute('next').task.id).toBe('A');
    expect(service.execute('show', { id: 'U' }).task.ineligibilityReasons).toContainEqual(
        expect.objectContaining({ code: 'TASK_NOT_REFINED' }),
    );
    expectCode(() => service.execute('show', { id: 'missing' }), 'TASK_NOT_FOUND');
    const result = service.execute('reserve', { input: f.reserve() });
    expect(result.assignmentId).toMatch(/^[a-f0-9-]{36}$/);
    expect(result.revision).toBe(1);
    expect(result.definition.task.specIdentity.objectId).toMatch(/^[a-f0-9]{40}$/);
    expect(result.definition.policy.mapping).toEqual({
        profiles: ['FIXTURE'],
        visualApprovalRequired: false,
    });
    // Caller is now busy; unrelated B is still globally eligible from either workspace.
    expect(service.execute('ready').tasks.map((t) => t.id)).toEqual(['B', 'P', 'C']);
    expect(f.service(f.two).execute('ready')).toEqual(service.execute('ready'));
    expectCode(() => service.execute('reserve', { input: f.reserve('B') }), 'WORKTREE_BUSY');
    expect(service.execute('history', { id: 'A' }).transitions).toMatchObject([
        { revision: 1, operation: 'reserve', assignmentId: result.assignmentId },
    ]);
    expect(service.execute('validate').valid).toBe(true);
    expect(service.execute('status').activeAssignments).toMatchObject([
        { taskId: 'A', workspace: f.one },
    ]);
});

test.each([
    ['A', 'A', 1],
    ['P', 'C', 1],
    ['C', 'P', 1],
    ['A', 'B', 2],
])('competing processes reserve %s/%s: %s assignments', async (a, b, expected) => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    const results = await Promise.all([concurrentCli(f, f.one, a), concurrentCli(f, f.two, b)]);
    expect(results.filter((r) => r.code === 0)).toHaveLength(expected);
    for (const result of results.filter((r) => r.code !== 0))
        expect(['ALREADY_ASSIGNED', 'SCOPE_CONFLICT']).toContain(result.envelope.error.code);
    expect(rowCounts(f)).toEqual({
        tasks: expected,
        assignments: expected,
        transitions: expected,
        requests: expected + 1,
    });
});

test.each(['U', 'D'])('reservation refuses unrefined or incomplete dependency task %s', (id) => {
    const f = setup();
    const service = f.service();
    service.execute('init', { input: f.init });
    expectCode(
        () => service.execute('reserve', { input: f.reserve(id) }),
        id === 'U' ? 'TASK_NOT_REFINED' : 'DEPENDENCIES_NOT_COMPLETED',
    );
    expect(rowCounts(f)).toMatchObject({ tasks: 0, assignments: 0, transitions: 0, requests: 1 });
});

test('missing policy is ineligible, not silently assigned a default', () => {
    const f = setup({ policy: false });
    const service = f.service();
    service.execute('init', { input: f.init });
    expect(service.execute('next').task).toBeNull();
    expect(service.execute('ready').tasks).toEqual([]);
    expectCode(() => service.execute('reserve', { input: f.reserve() }), 'TASK_NOT_REFINED');
});

test('dirty tracked/untracked worktrees, detached/target branches and nonexact baselines refuse', () => {
    const f = setup();
    const service = f.service();
    service.execute('init', { input: f.init });
    fs.writeFileSync(path.join(f.one, 'untracked'), 'dirty');
    expectCode(() => service.execute('reserve', { input: f.reserve() }), 'WORKTREE_DIRTY');
    fs.unlinkSync(path.join(f.one, 'untracked'));
    const spec = path.join(f.one, 'docs/implementation/tasks/F/A.md');
    const original = fs.readFileSync(spec);
    fs.writeFileSync(spec, 'modified');
    expectCode(() => service.execute('reserve', { input: f.reserve() }), 'WORKTREE_DIRTY');
    fs.writeFileSync(spec, original);
    expectCode(
        () => f.service(f.repository).execute('reserve', { input: f.reserve() }),
        'INVALID_BASELINE',
    );
    git(f.one, 'checkout', '--detach');
    expectCode(() => service.execute('reserve', { input: f.reserve() }), 'INVALID_BASELINE');
    git(f.one, 'checkout', 'fixture-one');
    git(f.one, 'commit', '--allow-empty', '-m', 'test: wrong baseline');
    expectCode(() => service.execute('reserve', { input: f.reserve() }), 'INVALID_BASELINE');
    expect(rowCounts(f).tasks).toBe(0);
});

test.each([
    [task('A', ['../escape'])],
    [task('A', ['a//b'])],
    [task('A', ['a/./b'])],
    [task('A', ['.GIT/config'])],
    [task('A', ['/absolute'])],
    [task('A', ['a\\b'])],
    [task('A', ['a\u0000b'])],
    [task('A', ['a']), task('A', ['b'])],
    [task('A', ['a'], ['missing'])],
    [task('A', ['a'], ['B']), task('B', ['b'], ['A'])],
    [task('A', ['Src/a']), task('B', ['src/b'])],
])('invalid registry/path/dependency graph refuses init (%j)', (...tasks) => {
    const f = setup({ tasks });
    expectCode(() => f.service().execute('init', { input: f.init }), 'INVALID_REGISTRY');
    expect(rowCounts(f)).toMatchObject({ tasks: 0, assignments: 0, transitions: 0, requests: 0 });
});

test('duplicate scopes normalize; missing specs and invalid priorities refuse', () => {
    const f = setup({ tasks: [task('A', ['src/a', 'src/a'])] });
    expect(f.service().execute('init', { input: f.init })).toHaveProperty('targetCommit');
    expect(f.service().execute('reserve', { input: f.reserve() }).definition.task.scope).toEqual([
        'src/a',
    ]);
    const bad = setup();
    bad.json('docs/implementation/tasks.json', {
        version: 1,
        tasks: [{ ...task('A', ['a']), priority: 'bad' }],
    });
    advance(bad);
    expectCode(() => bad.service().execute('init', { input: bad.init }), 'INVALID_REGISTRY');
    const missing = setup();
    fs.unlinkSync(path.join(missing.repository, 'docs/implementation/tasks/F/A.md'));
    advance(missing);
    expectCode(
        () => missing.service().execute('init', { input: missing.init }),
        'INVALID_REGISTRY',
    );
});

test.each(['spec', 'scope', 'dependencies', 'policy'])(
    'active %s changes on target reject queries/reservation',
    (change) => {
        const f = setup();
        const service = f.service();
        service.execute('init', { input: f.init });
        service.execute('reserve', { input: f.reserve() });
        if (change === 'spec')
            fs.appendFileSync(
                path.join(f.repository, 'docs/implementation/tasks/F/A.md'),
                'changed',
            );
        if (change === 'scope' || change === 'dependencies') {
            const tasks = structuredClone(f.tasks);
            if (change === 'scope') tasks[0].scope = ['other'];
            else tasks[0].dependencies = ['B'];
            f.json('docs/implementation/tasks.json', { version: 1, tasks });
        }
        if (change === 'policy') {
            const file = 'docs/implementation/harness-v1.1/validation-policy.json';
            const policy = JSON.parse(fs.readFileSync(path.join(f.repository, file)));
            policy.profiles.FIXTURE.review.push('new-review');
            f.json(file, policy);
        }
        const targetCommit = advance(f);
        expectCode(() => service.execute('status'), 'INVALID_REGISTRY');
        expectCode(
            () =>
                f.service(f.two).execute('reserve', { input: { ...f.reserve('B'), targetCommit } }),
            'INVALID_REGISTRY',
        );
    },
);

test('target advancement remains observable; a later rewrite is rejected', () => {
    const f = setup();
    const service = f.service();
    service.execute('init', { input: f.init });
    const advanced = advance(f);
    expect(service.execute('status').targetCommit).toBe(advanced);
    const third = path.join(f.temporary, 'third');
    git(f.repository, 'worktree', 'add', '-b', 'third', third, 'dev');
    f.service(third).execute('reserve', { input: { ...f.reserve(), targetCommit: advanced } });
    const tree = git(f.repository, 'rev-parse', 'HEAD^{tree}');
    const rewritten = git(
        f.repository,
        'commit-tree',
        tree,
        '-m',
        'test: rewritten disposable history',
    );
    git(f.repository, 'update-ref', 'refs/heads/dev', rewritten);
    expectCode(() => service.execute('ready'), 'TARGET_HISTORY_CHANGED');
});

test('observation ref is explicit and independent from checked-out logical target', () => {
    const f = setup();
    git(f.repository, 'update-ref', 'refs/remotes/origin/dev', f.baseline);
    const service = f.service();
    service.execute('init', { input: { ...f.init, observationRef: 'refs/remotes/origin/dev' } });
    advance(f);
    expect(service.execute('status').targetCommit).toBe(f.baseline);
    expect(service.execute('reserve', { input: f.reserve() }).baseline).toBe(f.baseline);
});

test.each(['beforeCommit', 'afterCommit'])(
    'target moves at %s: rollback or explicit committed reconciliation outcome',
    (phase) => {
        const f = setup();
        f.service().execute('init', { input: f.init });
        const service = f.service(f.one, { hooks: { [phase]: () => advance(f) } });
        let rejected;
        try {
            service.execute('reserve', { input: f.reserve() });
        } catch (error) {
            rejected = error;
        }
        expect(rejected).toMatchObject({
            code: 'TARGET_CHANGED',
            details: { committed: phase === 'afterCommit' },
        });
        expect(rowCounts(f)).toMatchObject({
            tasks: phase === 'afterCommit' ? 1 : 0,
            requests: phase === 'afterCommit' ? 2 : 1,
        });
        if (phase === 'afterCommit')
            expect(f.service().execute('reserve', { input: f.reserve() })).toMatchObject({
                taskId: 'A',
                revision: 1,
                baseline: f.baseline,
            });
    },
);

test('query target race and worktree mutation before commit reject', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    expectCode(
        () =>
            f.service(f.one, { hooks: { beforeQueryReturn: () => advance(f) } }).execute('status'),
        'TARGET_CHANGED',
    );
    const g = setup();
    g.service().execute('init', { input: g.init });
    expectCode(
        () =>
            g
                .service(g.one, {
                    hooks: {
                        beforeCommit: () => fs.writeFileSync(path.join(g.one, 'raced'), 'dirty'),
                    },
                })
                .execute('reserve', { input: g.reserve() }),
        'INVALID_BASELINE',
    );
    expect(rowCounts(g).tasks).toBe(0);
});

test('replay precedes mutable conditions and persists after fixture-only release/rereserve', () => {
    const f = setup();
    const service = f.service();
    service.execute('init', { input: f.init });
    const original = service.execute('reserve', { input: f.reserve() });
    const store = f.store();
    try {
        store.write((db) => {
            expectCode(
                () => assertAssignmentRevision(db, 'A', 'obsolete', 1),
                'ASSIGNMENT_MISMATCH',
            );
            expectCode(
                () => assertAssignmentRevision(db, 'A', original.assignmentId, 0),
                'REVISION_CONFLICT',
            );
            const row = assertAssignmentRevision(db, 'A', original.assignmentId, 1);
            const projection = JSON.parse(row.projection_json);
            projection.status = 'RELEASED';
            db.prepare('UPDATE assignments SET ended_at = ? WHERE assignment_id = ?').run(
                'fixture-ended',
                original.assignmentId,
            );
            persistProjection(db, 'A', 2, projection);
            appendTransition(db, {
                taskId: 'A',
                assignmentId: original.assignmentId,
                revision: 2,
                operation: 'fixture-only-release',
                payload: {},
                at: 'now',
            });
        });
    } finally {
        store.close();
    }
    const next = service.execute('reserve', { input: f.reserve('A', 'rereserve') });
    expect(next.revision).toBe(3);
    expect(next.assignmentId).not.toBe(original.assignmentId);
    const reopened = f.store();
    try {
        reopened.read((db) => {
            expectCode(
                () => assertAssignmentRevision(db, 'A', original.assignmentId, 1),
                'ASSIGNMENT_MISMATCH',
            );
            expectCode(
                () => assertAssignmentRevision(db, 'A', next.assignmentId, 2),
                'REVISION_CONFLICT',
            );
        });
    } finally {
        reopened.close();
    }
    fs.writeFileSync(path.join(f.one, 'dirty-after-commit'), 'dirty');
    expect(service.execute('reserve', { input: f.reserve() })).toEqual(original);
    expectCode(
        () => service.execute('reserve', { input: { ...f.reserve(), owner: 'changed' } }),
        'IDEMPOTENCY_CONFLICT',
    );
    expectCode(
        () => f.service(f.two).execute('reserve', { input: f.reserve() }),
        'IDEMPOTENCY_CONFLICT',
    );
});
