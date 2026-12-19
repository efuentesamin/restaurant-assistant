import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { fixture, git, task } from './test-support/repository.mjs';

const fixtures = [];
function setup(options) {
    const f = fixture(options);
    fixtures.push(f);
    return f;
}
afterEach(() => {
    fixtures.forEach((f) => f.cleanup());
    fixtures.length = 0;
});

test.each(['status', 'ready', 'next', 'show', 'history', 'validate'])(
    '%s uses the API envelope at the stable CLI entrypoint',
    (command) => {
        const f = setup();
        f.service().execute('init', { input: f.init });
        f.service().execute('reserve', { input: f.reserve() });
        const result = f.invoke(f.two, [
            command,
            ...(['show', 'history'].includes(command) ? ['A'] : []),
        ]);
        expect(result.status, result.stderr).toBe(0);
        expect(result.envelope).toMatchObject({ apiVersion: '1.1', ok: true, command });
        expect(result.stdout.trim().split('\n')).toHaveLength(1);
    },
);

test('reserve without initialization does not create a database', () => {
    const f = setup();
    const result = f.invoke(f.one, ['reserve', 'A', '--input', '-'], f.reserve());
    expect(result.envelope.error.code).toBe('NOT_INITIALIZED');
    expect(fs.existsSync(f.paths.directory)).toBe(false);
});

test.each(['toString', '__proto__'])(
    'opaque task ID %s is supported without prototype lookups or dropped legacy records',
    (id) => {
        const f = setup({ tasks: [task(id, ['a'])] });
        f.service().execute('init', { input: f.init });
        const reservation = f.service().execute('reserve', { input: f.reserve(id) });
        expect(reservation.taskId).toBe(id);
        expect(f.service().execute('show', { id }).task.record.assignmentId).toBe(
            reservation.assignmentId,
        );
        const g = setup({ tasks: [task(id, ['a'])] });
        g.legacy(Object.fromEntries([[id, g.record()]]));
        g.service().execute('migrate', { input: g.migration([g.mapping(id)]) });
        expect(g.service().execute('show', { id }).task.record.legacyRecord.owner).toBe(
            'legacy-owner',
        );
    },
);

test('unknown storage version is a structured refusal and query does not rewrite the database', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    const store = f.store();
    try {
        store.write((db) => db.exec('PRAGMA user_version = 99'));
    } finally {
        store.close();
    }
    const before = fs.readFileSync(f.paths.databasePath);
    const result = f.invoke(f.one, ['info']);
    expect(result.status).toBe(2);
    expect(result.envelope.error.code).toBe('UNSUPPORTED_VERSION');
    expect(fs.readFileSync(f.paths.databasePath)).toEqual(before);
});

test('Git errors are not downgraded to nonancestry or domain rejection', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    const store = f.store();
    try {
        store.write((db) =>
            db
                .prepare("UPDATE metadata SET value = ? WHERE key = 'observedTargetCommit'")
                .run('a'.repeat(40)),
        );
    } finally {
        store.close();
    }
    const result = f.invoke(f.one, ['ready']);
    expect(result.status).toBe(3);
    expect(result.envelope.error.code).toBe('GIT_ERROR');
});

test('noncanonical SHA and wrong snapshot refuse without mutation', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    for (const targetCommit of [f.baseline.toUpperCase(), f.baseline.slice(0, 7), '0'.repeat(64)]) {
        const result = f.invoke(f.one, ['reserve', 'A', '--input', '-'], {
            ...f.reserve(),
            targetCommit,
        });
        expect(result.status).toBe(2);
        expect(result.envelope.error.code).toBe('INVALID_ARGUMENT');
    }
    const wrong = f.invoke(f.one, ['reserve', 'A', '--input', '-'], {
        ...f.reserve(),
        targetCommit: 'a'.repeat(40),
    });
    expect(wrong.status).toBe(1);
    expect(wrong.envelope.error.code).toBe('TARGET_CHANGED');
});

test('malformed projection/history state is rejected by validate', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    f.service().execute('reserve', { input: f.reserve() });
    const store = f.store();
    try {
        store.write((db) =>
            db
                .prepare(
                    "UPDATE tasks SET revision = 2, projection_json = '{}' WHERE task_id = 'A'",
                )
                .run(),
        );
    } finally {
        store.close();
    }
    const result = f.invoke(f.one, ['validate']);
    expect(result.status).toBe(3);
    expect(result.envelope.error.code).toBe('STORAGE_ERROR');
});

test('migration duplicate active workspaces translate SQLite conflict to domain WORKTREE_BUSY', () => {
    const f = setup();
    f.legacy({ A: f.record(), B: f.record() });
    const input = f.migration([f.mapping('A'), f.mapping('B')]);
    const result = f.invoke(f.one, ['migrate', '--input', '-'], input);
    expect(result.status).toBe(1);
    expect(result.envelope.error.code).toBe('WORKTREE_BUSY');
    const store = f.store();
    try {
        expect(
            store.read((db) => db.prepare('SELECT count(*) AS count FROM tasks').get().count),
        ).toBe(0);
    } finally {
        store.close();
    }
});

test('storage/query path symlinks cannot redirect to operational inputs', () => {
    const f = setup();
    const outside = path.join(f.temporary, 'outside');
    fs.mkdirSync(outside);
    fs.mkdirSync(f.paths.directory, { recursive: true });
    fs.symlinkSync(outside, path.join(f.paths.directory, 'legacy'));
    fs.writeFileSync(path.join(outside, 'state.json'), 'secret outside namespace');
    const result = f.invoke(f.one, ['migrate', '--dry-run']);
    expect(result.status).toBe(3);
    expect(result.envelope.error.code).toBe('STORAGE_ERROR');
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
});

test('successful query advancement is durably checkpointed; later rewind is rejected without a reservation', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    git(f.repository, 'commit', '--allow-empty', '-m', 'test: observed advancement');
    const advanced = git(f.repository, 'rev-parse', 'HEAD');
    expect(f.service().execute('ready').targetCommit).toBe(advanced);
    git(f.repository, 'update-ref', 'refs/heads/dev', f.baseline);
    expect(() => f.service().execute('status')).toThrow(
        expect.objectContaining({ code: 'TARGET_HISTORY_CHANGED' }),
    );
});

test('API writer contention is a retryable operational envelope with no partial task state', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    const holder = new DatabaseSync(f.paths.databasePath);
    try {
        holder.exec('BEGIN IMMEDIATE');
        const result = f.invoke(f.two, ['reserve', 'B', '--input', '-'], f.reserve('B'));
        expect(result.status).toBe(3);
        expect(result.envelope.error).toMatchObject({ code: 'STORAGE_BUSY', retryable: true });
        expect(holder.prepare('SELECT count(*) AS count FROM tasks').get().count).toBe(0);
        holder.exec('ROLLBACK');
    } finally {
        holder.close();
    }
    expect(f.service(f.two).execute('reserve', { input: f.reserve('B') }).revision).toBe(1);
});

test('Git failure after commit reports committed receipt and permits exact replay for reconciliation', () => {
    const f = setup();
    git(f.repository, 'update-ref', 'refs/remotes/origin/dev', f.baseline);
    f.service().execute('init', {
        input: { ...f.init, observationRef: 'refs/remotes/origin/dev' },
    });
    expect(() =>
        f
            .service(f.one, {
                hooks: {
                    afterCommit: () =>
                        git(f.repository, 'update-ref', '-d', 'refs/remotes/origin/dev'),
                },
            })
            .execute('reserve', { input: f.reserve() }),
    ).toThrow(
        expect.objectContaining({
            code: 'GIT_ERROR',
            details: expect.objectContaining({ committed: true, requestId: f.reserve().requestId }),
        }),
    );
    expect(f.service().execute('reserve', { input: f.reserve() })).toMatchObject({
        taskId: 'A',
        revision: 1,
    });
});

test('orchestrated reservation uses explicit task identity; observed local target branch is not assignable', () => {
    const f = setup();
    f.service().execute('init', { input: f.init });
    expect(
        f.service().execute('reserve', { input: f.reserve('A', 'orchestrated', 'ORCHESTRATED') })
            .mode,
    ).toBe('ORCHESTRATED');
    const g = setup();
    g.service().execute('init', { input: { ...g.init, observationRef: 'refs/heads/fixture-one' } });
    expect(() => g.service().execute('reserve', { input: g.reserve() })).toThrow(
        expect.objectContaining({ code: 'INVALID_BASELINE' }),
    );
});

test('migration refuses active definition drift between legacy baseline and current target', () => {
    const f = setup();
    f.legacy({ A: f.record() });
    f.tasks[0].scope = ['changed'];
    f.json('docs/implementation/tasks.json', { version: 1, tasks: f.tasks });
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: drift before migration');
    const analysis = f.service().execute('migrate', { dryRun: true });
    expect(analysis.valid).toBe(false);
    expect(analysis.diagnostics[0].problems).toContain('ACTIVE_DEFINITION_CHANGED');
    expect(() => f.service().execute('migrate', { input: f.migration([f.mapping('A')]) })).toThrow(
        expect.objectContaining({ code: 'INVALID_REGISTRY' }),
    );
});

test.each(['released.jsonl', 'lock'])(
    'orphan legacy %s is migration-required, never fresh-init eligible',
    (artifact) => {
        const f = setup();
        const directory = path.join(f.paths.directory, 'legacy');
        fs.mkdirSync(directory, { recursive: true });
        if (artifact === 'lock') fs.mkdirSync(path.join(directory, artifact));
        else fs.writeFileSync(path.join(directory, artifact), '');
        expect(f.service().execute('info').migrationRequired).toBe(true);
        expect(() => f.service().execute('init', { input: f.init })).toThrow(
            expect.objectContaining({ code: 'MIGRATION_REQUIRED' }),
        );
    },
);

test.each(['source', 'lock'])(
    'post-import legacy %s drift blocks advancement without overwriting state',
    (kind) => {
        const f = setup();
        const directory = f.legacy({ A: { ...f.record('COMPLETED'), commit: f.baseline } });
        const input = f.migration([f.mapping('A', 'PRESERVE_COMPLETED')]);
        const original = f.service().execute('migrate', { input });
        if (kind === 'source') fs.appendFileSync(path.join(directory, 'state.json'), '\n');
        else fs.mkdirSync(path.join(directory, 'lock'));
        expect(f.service().execute('info')).toMatchObject({
            initialized: true,
            migrationRequired: true,
        });
        expect(() => f.service().execute('reserve', { input: f.reserve('B') })).toThrow(
            expect.objectContaining({ code: 'MIGRATION_REQUIRED' }),
        );
        expect(f.service().execute('migrate', { input })).toEqual(original); // old receipt is not permission to act on old state
    },
);

test('legacy inputs appearing during init force rollback instead of parallel initialization', () => {
    const f = setup();
    expect(() =>
        f
            .service(f.one, { hooks: { beforeCommit: () => f.legacy({}) } })
            .execute('init', { input: f.init }),
    ).toThrow(expect.objectContaining({ code: 'MIGRATION_REQUIRED' }));
    const store = f.store();
    try {
        expect(
            store.read((db) =>
                db.prepare("SELECT value FROM metadata WHERE key = 'initialized'").get(),
            ),
        ).toBeUndefined();
    } finally {
        store.close();
    }
});

test('material dependency entry changes are rejected even if direct dependency IDs stay fixed', () => {
    const f = setup({ tasks: [task('A', ['a']), task('B', ['b'], ['A'])] });
    f.legacy({
        A: { ...f.record('COMPLETED'), commit: f.baseline },
        B: f.record('IN_PROGRESS', f.two),
    });
    f.service().execute('migrate', {
        input: f.migration([f.mapping('A', 'PRESERVE_COMPLETED'), f.mapping('B')]),
    });
    f.tasks[0].scope = ['changed'];
    f.json('docs/implementation/tasks.json', { version: 1, tasks: f.tasks });
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: changed dependency entry');
    expect(() => f.service().execute('ready')).toThrow(
        expect.objectContaining({ code: 'INVALID_REGISTRY' }),
    );
});
