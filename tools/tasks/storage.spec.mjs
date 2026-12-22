import { execFileSync, fork, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { isolatedGitEnvironment } from './test-support/git-environment.mjs';
import {
    canonicalJson,
    developmentStoragePaths,
    openDevelopmentStore,
    StorageError,
} from './storage.mjs';

const worker = fileURLToPath(new URL('./test-support/storage-process.mjs', import.meta.url));
let temporary;
let repository;
let linked;
let stores;
let children;
const namespace = 'h11-01-tests';
const initialization = {
    requestId: 'init-1',
    targetRef: 'refs/heads/dev',
    observationRef: 'refs/heads/dev',
};

function git(cwd, ...args) {
    return execFileSync('git', ['-C', cwd, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: isolatedGitEnvironment({
            GIT_AUTHOR_NAME: 'Harness Test',
            GIT_AUTHOR_EMAIL: 'harness@example.invalid',
            GIT_COMMITTER_NAME: 'Harness Test',
            GIT_COMMITTER_EMAIL: 'harness@example.invalid',
        }),
    }).trim();
}

function open(cwd = repository, extra = {}) {
    const store = openDevelopmentStore({ cwd, namespace, ...extra });
    stores.push(store);
    return store;
}

function counts(store) {
    return store.read((db) =>
        Object.fromEntries(
            ['tasks', 'assignments', 'transitions', 'evidence', 'requests'].map((table) => [
                table,
                db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count,
            ]),
        ),
    );
}

function storageSnapshot(connection) {
    return connection.read((db) =>
        Object.fromEntries(
            ['metadata', 'tasks', 'assignments', 'evidence', 'transitions', 'requests'].map(
                (table) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()],
            ),
        ),
    );
}

function insertAssignment(db, taskId, assignmentId, workspace) {
    db.prepare('INSERT OR IGNORE INTO tasks VALUES (?, 0, ?)').run(taskId, '{}');
    db.prepare('INSERT INTO assignments VALUES (?, ?, ?, ?, ?, ?, NULL)').run(
        assignmentId,
        taskId,
        workspace,
        'MANUAL',
        '{"scope":["fixture"]}',
        new Date().toISOString(),
    );
}

async function startWorker(mode, cwd = repository) {
    const child = fork(worker, [cwd, namespace, mode], {
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    children.push(child);
    const [message] = await Promise.race([
        once(child, 'message'),
        once(child, 'exit').then(([code, signal]) => {
            throw new Error(`Worker exited before handshake: ${code}/${signal}`);
        }),
    ]);
    return { child, message };
}

async function kill(child) {
    const exited = once(child, 'exit');
    child.kill('SIGKILL');
    const [, signal] = await exited;
    expect(signal).toBe('SIGKILL');
}

beforeEach(() => {
    stores = [];
    children = [];
    temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'restaurant-h11-01-'));
    repository = path.join(temporary, 'repository');
    linked = path.join(temporary, 'linked');
    fs.mkdirSync(repository);
    git(repository, 'init', '-b', 'dev');
    fs.writeFileSync(path.join(repository, 'fixture.txt'), 'disposable repository\n');
    git(repository, 'add', 'fixture.txt');
    git(repository, 'commit', '-m', 'test: disposable baseline');
    git(repository, 'worktree', 'add', '-b', 'fixture-feature', linked, 'dev');
});

afterEach(async () => {
    await Promise.all(
        children.filter((child) => child.exitCode === null && child.signalCode === null).map(kill),
    );
    for (const store of stores) store.close();
    if (temporary) fs.rmSync(temporary, { recursive: true, force: true });
});

test('linked worktrees resolve one development DB and canonical caller identities without writes', () => {
    const a = developmentStoragePaths({ cwd: repository, namespace });
    const b = developmentStoragePaths({ cwd: linked, namespace });
    expect(a.databasePath).toBe(b.databasePath);
    expect(a.workspace).not.toBe(b.workspace);
    expect(fs.existsSync(a.directory)).toBe(false);
    const alias = path.join(temporary, 'alias');
    fs.symlinkSync(linked, alias, 'dir');
    expect(developmentStoragePaths({ cwd: alias, namespace })).toEqual(b);
});

test.each([undefined, '', '..', '../escape', '/absolute', 'with/slash', 'with\\slash'])(
    'requires a safe explicit namespace: %s',
    (value) => {
        expect(() => openDevelopmentStore({ cwd: repository, namespace: value })).toThrow(
            expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
        );
    },
);

test('outside-Git discovery fails with a typed Git error', () => {
    expect(() => developmentStoragePaths({ cwd: temporary, namespace })).toThrow(
        expect.objectContaining({ code: 'GIT_ERROR' }),
    );
});

test('initializes transactionally; exact replay works, conflicting or new initialization refuses', () => {
    const store = open();
    const response = store.initialize(initialization);
    expect(store.initialize(initialization)).toEqual(response);
    expect(() =>
        store.initialize({ ...initialization, observationRef: 'refs/remotes/origin/dev' }),
    ).toThrow(expect.objectContaining({ code: 'IDEMPOTENCY_CONFLICT' }));
    expect(() => store.initialize({ ...initialization, requestId: 'another-init' })).toThrow(
        expect.objectContaining({ code: 'ALREADY_INITIALIZED' }),
    );
    expect(counts(store).requests).toBe(1);
    const second = open(linked);
    expect(
        second.read(
            (db) => db.prepare("SELECT value FROM metadata WHERE key = 'targetRef'").get().value,
        ),
    ).toBe('refs/heads/dev');
    expect(() => second.initialize(initialization)).toThrow(
        expect.objectContaining({ code: 'IDEMPOTENCY_CONFLICT' }),
    );
});

test('initialization failure rolls back configuration and receipt together', () => {
    const store = open();
    store.write((db) =>
        db.exec(
            "CREATE TRIGGER fail_init BEFORE INSERT ON metadata WHEN NEW.key = 'observationRef' BEGIN SELECT RAISE(ABORT, 'fixture failure'); END;",
        ),
    );
    expect(() => store.initialize(initialization)).toThrow(
        expect.objectContaining({ code: 'STORAGE_ERROR' }),
    );
    expect(
        store.read((db) =>
            db
                .prepare(
                    "SELECT key FROM metadata WHERE key IN ('targetRef', 'observationRef', 'initialized')",
                )
                .all(),
        ),
    ).toEqual([]);
    expect(counts(store).requests).toBe(0);
    store.write((db) => db.exec('DROP TRIGGER fail_init'));
    expect(store.initialize(initialization).schemaVersion).toBe(1);
});

test('full durability, bounded contention timeout and foreign keys are configured', () => {
    const store = open(repository, { busyTimeoutMs: 80 });
    expect(
        store.read((db) => ({
            foreignKeys: db.prepare('PRAGMA foreign_keys').get().foreign_keys,
            recursiveTriggers: db.prepare('PRAGMA recursive_triggers').get().recursive_triggers,
            synchronous: db.prepare('PRAGMA synchronous').get().synchronous,
            journalMode: db.prepare('PRAGMA journal_mode').get().journal_mode,
            timeout: db.prepare('PRAGMA busy_timeout').get().timeout,
        })),
    ).toEqual({
        foreignKeys: 1,
        recursiveTriggers: 1,
        synchronous: 2,
        journalMode: 'wal',
        timeout: 80,
    });
    expect(() =>
        store.write((db) =>
            db
                .prepare('INSERT INTO assignments VALUES (?, ?, ?, ?, ?, ?, NULL)')
                .run('a', 'missing', repository, 'MANUAL', '{}', 'now'),
        ),
    ).toThrow(StorageError);
    expect(counts(store).assignments).toBe(0);
});

test('unique active task and canonical workspace constraints roll back partial writes', () => {
    const store = open();
    store.write((db) => insertAssignment(db, 'task-1', 'assignment-1', store.paths.workspace));
    expect(() =>
        store.write((db) => insertAssignment(db, 'task-1', 'assignment-2', linked)),
    ).toThrow(expect.objectContaining({ code: 'STORAGE_ERROR' }));
    expect(() =>
        store.write((db) => insertAssignment(db, 'task-2', 'assignment-3', store.paths.workspace)),
    ).toThrow(expect.objectContaining({ code: 'STORAGE_ERROR' }));
    expect(counts(store)).toMatchObject({ tasks: 1, assignments: 1 });
    store.write((db) => {
        db.prepare('UPDATE assignments SET ended_at = ? WHERE assignment_id = ?').run(
            'ended',
            'assignment-1',
        );
        insertAssignment(db, 'task-1', 'assignment-4', store.paths.workspace);
    });
    expect(counts(store).assignments).toBe(2);
});

test('projection, history and receipt commit together; replay survives revision advancement and restart', () => {
    const store = open();
    const request = { requestId: 'write-1', operation: 'fixture', payload: { b: 2, a: 1 } };
    const response = store.applyRequest(request, (db) => {
        db.prepare('INSERT INTO tasks VALUES (?, ?, ?)').run('task', 1, '{}');
        db.prepare(
            'INSERT INTO transitions (task_id, revision, operation, payload_json, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run('task', 1, 'fixture', '{}', 'now');
        return { task: 'task', revision: 1 };
    });
    store.write((db) => db.prepare('UPDATE tasks SET revision = 2 WHERE task_id = ?').run('task'));
    const reopened = open();
    expect(
        reopened.applyRequest({ ...request, payload: { a: 1, b: 2 } }, () => {
            throw new Error('must not run');
        }),
    ).toEqual(response);
    expect(() => reopened.applyRequest({ ...request, operation: 'different' }, () => null)).toThrow(
        expect.objectContaining({ code: 'IDEMPOTENCY_CONFLICT' }),
    );
    expect(counts(reopened)).toMatchObject({ tasks: 1, transitions: 1, requests: 1 });
});

test('failure rolls back projection, history and receipt; rejected requests may retry', () => {
    const store = open();
    const request = { requestId: 'failed', operation: 'fixture', payload: {} };
    expect(() =>
        store.applyRequest(request, (db) => {
            db.prepare('INSERT INTO tasks VALUES (?, ?, ?)').run('task', 1, '{}');
            db.prepare(
                'INSERT INTO transitions (task_id, revision, operation, payload_json, created_at) VALUES (?, ?, ?, ?, ?)',
            ).run('task', 1, 'fixture', '{}', 'now');
            throw new StorageError('FIXTURE_REJECTED', 'deliberate');
        }),
    ).toThrow(expect.objectContaining({ code: 'FIXTURE_REJECTED' }));
    expect(counts(store)).toMatchObject({ tasks: 0, transitions: 0, requests: 0 });
    expect(store.applyRequest(request, () => ({ retried: true }))).toEqual({ retried: true });
});

test('assignment identity, evidence, transitions and request receipts are immutable', () => {
    const store = open();
    store.applyRequest({ requestId: 'immutable', operation: 'fixture', payload: {} }, (db) => {
        insertAssignment(db, 'task', 'assignment', repository);
        db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
            'evidence',
            'assignment',
            '{}',
            'digest',
            'now',
        );
        db.prepare(
            'INSERT INTO transitions (task_id, assignment_id, revision, operation, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        ).run('task', 'assignment', 1, 'fixture', '{}', 'now');
        return {};
    });
    for (const sql of [
        "UPDATE assignments SET workspace = 'other'",
        'DELETE FROM assignments',
        "UPDATE evidence SET payload_json = '[]'",
        'DELETE FROM evidence',
        "UPDATE transitions SET operation = 'changed'",
        'DELETE FROM transitions',
        "UPDATE requests SET response_json = '[]'",
        'DELETE FROM requests',
    ])
        expect(() => store.write((db) => db.exec(sql)), sql).toThrow(StorageError);
    store.write((db) => db.exec("UPDATE assignments SET ended_at = 'ended'"));
    expect(() => store.write((db) => db.exec('UPDATE assignments SET ended_at = NULL'))).toThrow(
        StorageError,
    );
});

test.each([
    [
        'tasks revision',
        "INSERT OR REPLACE INTO tasks VALUES ('unreferenced', 0, '{}')",
        'retain task revision across assignments',
    ],
    [
        'assignment identity',
        "INSERT OR REPLACE INTO assignments SELECT assignment_id, task_id, workspace, 'ORCHESTRATED', definition_json, created_at, ended_at FROM assignments",
        'immutable assignment',
    ],
    [
        'active task uniqueness',
        "INSERT OR REPLACE INTO assignments SELECT 'replacement', task_id, 'other-workspace', mode, definition_json, created_at, ended_at FROM assignments",
        'immutable assignment',
    ],
    [
        'active workspace uniqueness',
        "INSERT OR REPLACE INTO assignments SELECT 'replacement', 'other-task', workspace, mode, definition_json, created_at, ended_at FROM assignments",
        'immutable assignment',
    ],
    [
        'evidence',
        "INSERT OR REPLACE INTO evidence SELECT evidence_id, assignment_id, '{\"changed\":true}', 'changed-digest', created_at FROM evidence",
        'immutable evidence',
    ],
    [
        'history sequence',
        "INSERT OR REPLACE INTO transitions SELECT sequence, task_id, assignment_id, revision + 1, 'replacement', payload_json, created_at FROM transitions",
        'append-only history',
    ],
    [
        'history task/revision uniqueness',
        "INSERT OR REPLACE INTO transitions SELECT sequence + 1, task_id, assignment_id, revision, 'replacement', payload_json, created_at FROM transitions",
        'append-only history',
    ],
    [
        'request receipt',
        'INSERT OR REPLACE INTO requests SELECT request_id, operation, normalized_json, context_json, digest, \'{"changed":true}\', created_at FROM requests',
        'immutable request',
    ],
    [
        'REPLACE shorthand',
        'REPLACE INTO requests SELECT request_id, operation, normalized_json, context_json, digest, \'{"changed":true}\', created_at FROM requests',
        'immutable request',
    ],
])(
    'replacement cannot bypass %s protections on new or reopened connections',
    (_name, sql, message) => {
        const store = open();
        const request = { requestId: 'replace-regression', operation: 'fixture', payload: {} };
        const original = store.applyRequest(request, (db) => {
            db.exec("INSERT INTO tasks VALUES ('unreferenced', 5, '{}'), ('other-task', 0, '{}')");
            insertAssignment(db, 'task', 'assignment', store.paths.workspace);
            db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
                'evidence',
                'assignment',
                '{}',
                'original-digest',
                'now',
            );
            db.exec(
                "INSERT INTO transitions (task_id, assignment_id, revision, operation, payload_json, created_at) VALUES ('task', 'assignment', 1, 'fixture', '{}', 'now')",
            );
            return { original: true };
        });
        const before = storageSnapshot(store);
        // The pragma is connection-local: test both creation and opening the same DB
        // from another real worktree, not merely the connection that created the schema.
        for (const connection of [store, open(linked)]) {
            expect(() =>
                connection.write((db) => {
                    db.exec("INSERT INTO metadata VALUES ('replace-marker', 'must roll back')");
                    db.exec(sql);
                }),
            ).toThrow(expect.objectContaining({ code: 'STORAGE_ERROR', message }));
            expect(storageSnapshot(connection)).toEqual(before);
            expect(
                store.applyRequest(request, () => {
                    throw new Error('must replay original receipt');
                }),
            ).toEqual(original);
        }
    },
);

test('read transactions reject writes, nested transactions and asynchronous callbacks roll back', () => {
    const store = open();
    expect(() =>
        store.read((db) => db.exec("INSERT INTO tasks VALUES ('read-write', 0, '{}')")),
    ).toThrow(StorageError);
    expect(() => store.write(() => store.write(() => null))).toThrow(StorageError);
    expect(() =>
        store.write((db) => {
            db.exec("INSERT INTO tasks VALUES ('async', 0, '{}')");
            return Promise.resolve(null);
        }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ARGUMENT' }));
    expect(counts(store).tasks).toBe(0);
    store.write((db) => db.exec("INSERT INTO tasks VALUES ('valid', 0, '{}')"));
    expect(counts(store).tasks).toBe(1);
});

test('canonical requests reject lossy/non-JSON inputs', () => {
    const cycle = {};
    cycle.self = cycle;
    for (const value of [
        undefined,
        { field: undefined },
        Number.NaN,
        BigInt(1),
        cycle,
        new Date(),
        Array(1),
    ])
        expect(() => canonicalJson(value)).toThrow(
            expect.objectContaining({ code: 'INVALID_ARGUMENT' }),
        );
    expect(canonicalJson({ z: [{ b: 2, a: 1 }], a: null })).toBe('{"a":null,"z":[{"a":1,"b":2}]}');
});

test('WAL read snapshots remain consistent while another worktree commits', () => {
    const reader = open();
    const writer = open(linked);
    const snapshot = reader.read((db) => {
        const before = db.prepare('SELECT count(*) AS count FROM tasks').get().count;
        writer.write((other) => other.exec("INSERT INTO tasks VALUES ('concurrent', 0, '{}')"));
        const after = db.prepare('SELECT count(*) AS count FROM tasks').get().count;
        return { before, after };
    });
    expect(snapshot).toEqual({ before: 0, after: 0 });
    expect(counts(reader).tasks).toBe(1);
});

test('task identity and revision cannot be reset on release/reassignment', () => {
    const store = open();
    store.write((db) => db.exec("INSERT INTO tasks VALUES ('retained', 2, '{}')"));
    for (const sql of [
        'UPDATE tasks SET revision = 1',
        'UPDATE tasks SET revision = 2',
        "UPDATE tasks SET task_id = 'replacement', revision = 3",
        'DELETE FROM tasks',
    ])
        expect(() => store.write((db) => db.exec(sql))).toThrow(StorageError);
    store.write((db) => db.exec('UPDATE tasks SET revision = 3'));
    expect(store.read((db) => db.prepare('SELECT revision FROM tasks').get().revision)).toBe(3);
});

test('symlink database/directory redirection cannot create or open operational storage', () => {
    const paths = developmentStoragePaths({ cwd: repository, namespace });
    fs.mkdirSync(paths.directory, { recursive: true });
    const operational = path.join(paths.commonDirectory, 'restaurant-tasks', 'state.sqlite');
    fs.symlinkSync(operational, paths.databasePath); // Dangling link must also be rejected.
    expect(() => open()).toThrow(expect.objectContaining({ code: 'STORAGE_ERROR' }));
    expect(fs.existsSync(operational)).toBe(false);
    fs.unlinkSync(paths.databasePath);
    fs.rmdirSync(paths.directory);
    fs.symlinkSync(temporary, paths.directory, 'dir');
    expect(() => open()).toThrow(expect.objectContaining({ code: 'STORAGE_ERROR' }));
    expect(fs.existsSync(path.join(temporary, 'state.sqlite'))).toBe(false);
});

test('invalid initialization and non-JSON responses leave no initialized marker or receipt', () => {
    const store = open();
    expect(() =>
        store.initialize({ ...initialization, targetRef: 'refs/remotes/origin/dev' }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ARGUMENT' }));
    expect(() =>
        store.initialize({ ...initialization, observationRef: 'refs/heads/../bad' }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ARGUMENT' }));
    expect(() =>
        store.applyRequest(
            { requestId: 'bad-response', operation: 'fixture', payload: {} },
            (db) => {
                db.exec("INSERT INTO tasks VALUES ('rolled-back', 0, '{}')");
                return undefined;
            },
        ),
    ).toThrow(expect.objectContaining({ code: 'INVALID_ARGUMENT' }));
    expect(counts(store)).toMatchObject({ tasks: 0, requests: 0 });
    expect(
        store.read((db) =>
            db.prepare("SELECT value FROM metadata WHERE key = 'initialized'").get(),
        ),
    ).toBeUndefined();
});

test('writer contention has a bounded typed result and no partial state; no mkdir lock dependence', async () => {
    const store = open();
    fs.mkdirSync(path.join(path.dirname(path.dirname(store.paths.directory)), 'lock'));
    const { child, message } = await startWorker('hold');
    expect(message.phase).toBe('locked');
    const result = spawnSync(process.execPath, [worker, linked, namespace, 'write'], {
        encoding: 'utf8',
        timeout: 5000,
    });
    expect(result.status, result.stderr).toBe(1);
    expect(JSON.parse(result.stdout)).toEqual({ ok: false, code: 'STORAGE_BUSY', retryable: true });
    expect(counts(store)).toMatchObject({ tasks: 0, transitions: 0, requests: 0 });
    expect(() =>
        store.write((db) => db.exec("INSERT INTO tasks VALUES ('contender', 0, '{}')")),
    ).toThrow(expect.objectContaining({ code: 'STORAGE_BUSY', retryable: true }));
    await kill(child);
    expect(
        store.applyRequest({ requestId: 'after-lock', operation: 'fixture', payload: {} }, () => ({
            ok: true,
        })),
    ).toEqual({ ok: true });
});

test('SIGKILL during initial schema creation recovers an empty bootstrap, not a partial schema', async () => {
    const { child, message } = await startWorker('bootstrap-before-commit');
    expect(message.phase).toBe('bootstrap-before-commit');
    await kill(child);
    const recovered = open();
    expect(recovered.initialize(initialization).schemaVersion).toBe(1);
    expect(
        recovered.read((db) =>
            db.prepare("SELECT name FROM sqlite_master WHERE name = 'uncommitted_bootstrap'").all(),
        ),
    ).toEqual([]);
    expect(recovered.read((db) => db.prepare('PRAGMA integrity_check').get().integrity_check)).toBe(
        'ok',
    );
});

test.each(['before-commit', 'after-commit'])(
    'SIGKILL %s recovers consistent projection/history/receipt and replay',
    async (mode) => {
        const store = open();
        const { child, message } = await startWorker(mode, linked);
        expect(message.phase).toBe(mode);
        await kill(child);
        const recovered = open(linked);
        const committed = mode === 'after-commit' ? 1 : 0;
        expect(counts(recovered)).toMatchObject({
            tasks: committed,
            transitions: committed,
            requests: committed,
        });
        expect(
            recovered.read((db) => db.prepare('PRAGMA integrity_check').get().integrity_check),
        ).toBe('ok');
        expect(recovered.read((db) => db.prepare('PRAGMA foreign_key_check').all())).toEqual([]);
        const replay = spawnSync(process.execPath, [worker, linked, namespace, 'write'], {
            encoding: 'utf8',
            timeout: 5000,
        });
        expect(replay.status, replay.stderr).toBe(0);
        expect(JSON.parse(replay.stdout)).toEqual({
            ok: true,
            response: { task: 'crash-task', revision: 1 },
        });
        expect(counts(store)).toMatchObject({ tasks: 1, transitions: 1, requests: 1 });
    },
);

test('backup API includes committed WAL data; offline restore preserves history and replay', async () => {
    const store = open();
    store.initialize(initialization);
    store.applyRequest({ requestId: 'backup-write', operation: 'fixture', payload: {} }, (db) => {
        db.exec("INSERT INTO tasks VALUES ('backed-up', 1, '{}')");
        db.exec(
            "INSERT INTO transitions (task_id, revision, operation, payload_json, created_at) VALUES ('backed-up', 1, 'fixture', '{}', 'now')",
        );
        return { saved: true };
    });
    const destination = path.join(store.paths.directory, 'backup.sqlite');
    await expect(store.backupTo(destination)).resolves.toBe(destination);
    await expect(store.backupTo(destination)).rejects.toMatchObject({ code: 'STORAGE_ERROR' });
    await expect(store.backupTo(path.join(temporary, 'outside.sqlite'))).rejects.toMatchObject({
        code: 'INVALID_ARGUMENT',
    });
    const snapshot = new DatabaseSync(destination, { readOnly: true });
    try {
        expect(snapshot.prepare('SELECT count(*) AS count FROM requests').get().count).toBe(2);
        expect(snapshot.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
    } finally {
        snapshot.close();
    }
    store.close();
    stores = stores.filter((item) => item !== store);
    // Offline fixture restore only: never copy an open WAL database.
    fs.rmSync(store.paths.databasePath);
    fs.copyFileSync(destination, store.paths.databasePath);
    const restored = open();
    expect(restored.initialize(initialization)).toEqual({
        schemaVersion: 1,
        targetRef: 'refs/heads/dev',
        observationRef: 'refs/heads/dev',
    });
    expect(
        restored.applyRequest(
            { requestId: 'backup-write', operation: 'fixture', payload: {} },
            () => {
                throw new Error('must replay');
            },
        ),
    ).toEqual({ saved: true });
    expect(counts(restored)).toMatchObject({ tasks: 1, transitions: 1, requests: 2 });
});

test('closed stores fail with typed errors; close itself is idempotent', async () => {
    const store = open();
    store.close();
    store.close();
    expect(() => store.read(() => null)).toThrow(
        expect.objectContaining({ code: 'STORAGE_ERROR' }),
    );
    expect(() => store.write(() => null)).toThrow(
        expect.objectContaining({ code: 'STORAGE_ERROR' }),
    );
    await expect(
        store.backupTo(path.join(store.paths.directory, 'closed.sqlite')),
    ).rejects.toMatchObject({ code: 'STORAGE_ERROR' });
});

test.each([0, 99])(
    'unknown existing schema %s refuses without altering the database',
    (version) => {
        const paths = developmentStoragePaths({ cwd: repository, namespace });
        fs.mkdirSync(paths.directory, { recursive: true });
        const db = new DatabaseSync(paths.databasePath);
        db.exec(`CREATE TABLE foreign_data (value TEXT); PRAGMA user_version = ${version};`);
        db.close();
        const before = fs.readFileSync(paths.databasePath);
        expect(() => open()).toThrow(expect.objectContaining({ code: 'UNSUPPORTED_VERSION' }));
        expect(fs.readFileSync(paths.databasePath)).toEqual(before);
    },
);

test('legacy JSON/history, operational SQLite path, refs, worktrees and working files remain untouched', () => {
    const paths = developmentStoragePaths({ cwd: repository, namespace });
    const live = path.join(paths.commonDirectory, 'restaurant-tasks');
    fs.mkdirSync(live);
    const state = '{"target":"refs/heads/dev","records":{"legacy":{"status":"IN_PROGRESS"}}}\n';
    const history = '{"id":"old","reason":"fixture"}\n';
    fs.writeFileSync(path.join(live, 'state.json'), state);
    fs.writeFileSync(path.join(live, 'released.jsonl'), history);
    const refs = git(repository, 'show-ref');
    const worktrees = git(repository, 'worktree', 'list', '--porcelain');
    open().initialize(initialization);
    expect(fs.readFileSync(path.join(live, 'state.json'), 'utf8')).toBe(state);
    expect(fs.readFileSync(path.join(live, 'released.jsonl'), 'utf8')).toBe(history);
    expect(fs.existsSync(path.join(live, 'state.sqlite'))).toBe(false);
    expect(git(repository, 'show-ref')).toBe(refs);
    expect(git(repository, 'worktree', 'list', '--porcelain')).toBe(worktrees);
    expect(git(repository, 'status', '--porcelain')).toBe('');
    expect(git(linked, 'status', '--porcelain')).toBe('');
    expect(fs.readFileSync(path.join(repository, 'fixture.txt'), 'utf8')).toBe(
        'disposable repository\n',
    );
});
