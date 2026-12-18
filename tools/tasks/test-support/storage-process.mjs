// Child process for real lock/crash tests. Never invoked by the operational CLI.
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { developmentStoragePaths, openDevelopmentStore } from '../storage.mjs';

const [cwd, namespace, mode, requestId = 'child-request'] = process.argv.slice(2);
let store;
const waitForKill = () => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
try {
    if (mode === 'bootstrap-before-commit') {
        const paths = developmentStoragePaths({ cwd, namespace });
        fs.mkdirSync(paths.directory, { recursive: true });
        const interrupted = new DatabaseSync(paths.databasePath);
        interrupted.exec(
            'PRAGMA journal_mode = WAL; BEGIN IMMEDIATE; CREATE TABLE uncommitted_bootstrap (id TEXT);',
        );
        process.send({ phase: mode });
        waitForKill();
    }
    store = openDevelopmentStore({ cwd, namespace, busyTimeoutMs: 50 });
    if (mode === 'hold') {
        store.write(() => {
            process.send({ phase: 'locked' });
            waitForKill();
        });
    } else {
        const response = store.applyRequest(
            { requestId, operation: 'fixture-write', payload: { task: 'crash-task' } },
            (db) => {
                db.prepare('INSERT INTO tasks VALUES (?, ?, ?)').run(
                    'crash-task',
                    1,
                    '{"status":"fixture"}',
                );
                db.prepare(
                    'INSERT INTO transitions (task_id, revision, operation, payload_json, created_at) VALUES (?, ?, ?, ?, ?)',
                ).run('crash-task', 1, 'fixture-write', '{}', new Date().toISOString());
                if (mode === 'before-commit') {
                    process.send({ phase: 'before-commit' });
                    waitForKill();
                }
                return { task: 'crash-task', revision: 1 };
            },
        );
        if (mode === 'after-commit') {
            process.send({ phase: 'after-commit', response });
            waitForKill();
        }
        console.log(JSON.stringify({ ok: true, response }));
    }
} catch (error) {
    console.log(JSON.stringify({ ok: false, code: error.code, retryable: error.retryable }));
    process.exitCode = 1;
} finally {
    if (store) store.close();
}
