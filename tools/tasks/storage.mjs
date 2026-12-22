import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, backup } from 'node:sqlite';

export const STORAGE_SCHEMA_VERSION = 1;
const schema = fs.readFileSync(new URL('./storage-schema.sql', import.meta.url), 'utf8');

export class StorageError extends Error {
    constructor(code, message, options) {
        super(message, options);
        this.name = 'StorageError';
        this.code = code;
        this.retryable = code === 'STORAGE_BUSY';
    }
}

function translate(error) {
    if (error instanceof StorageError) return error;
    // SQLite extended result codes retain the primary result code in the low byte.
    const primary = error?.errcode & 0xff;
    const code = primary === 5 || primary === 6 ? 'STORAGE_BUSY' : 'STORAGE_ERROR';
    return new StorageError(
        code,
        error instanceof Error ? error.message : 'Unknown storage failure',
        { cause: error },
    );
}

function invalid(message) {
    throw new StorageError('INVALID_ARGUMENT', message);
}

function nonempty(value, name) {
    if (typeof value !== 'string' || value.length === 0) invalid(`${name} must be nonempty`);
}

// Only JSON values are accepted: no implicit dropping/coercion of request fields.
export function canonicalJson(value) {
    const ancestors = new Set();
    function normalize(item) {
        if (item === null || typeof item === 'boolean' || typeof item === 'string') return item;
        if (typeof item === 'number' && Number.isFinite(item)) return item;
        if (typeof item !== 'object' || ancestors.has(item)) invalid('Expected acyclic JSON data');
        ancestors.add(item);
        try {
            if (Object.getOwnPropertySymbols(item).length) invalid('Expected JSON keys');
            if (Array.isArray(item)) {
                if (Object.keys(item).length !== item.length) invalid('Expected dense JSON array');
                return Array.from({ length: item.length }, (_, index) => {
                    if (!Object.hasOwn(item, index)) invalid('Expected dense JSON array');
                    return normalize(item[index]);
                });
            }
            if (
                Object.getPrototypeOf(item) !== Object.prototype &&
                Object.getPrototypeOf(item) !== null
            )
                invalid('Expected plain JSON object');
            return Object.fromEntries(
                Object.keys(item)
                    .toSorted()
                    .map((key) => [key, normalize(item[key])]),
            );
        } finally {
            ancestors.delete(item);
        }
    }
    return JSON.stringify(normalize(value));
}

const digest = (value) => createHash('sha256').update(value).digest('hex');

/** Read-only Git discovery. Namespace is mandatory; the operational DB is never opened. */
export function developmentStoragePaths({ cwd, namespace }) {
    if (typeof namespace !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(namespace))
        invalid('An explicit development namespace (1..64 safe characters) is required');
    try {
        const git = (...args) =>
            execFileSync('git', ['-C', cwd, ...args], {
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe'],
            }).trim();
        const workspace = fs.realpathSync(git('rev-parse', '--show-toplevel'));
        const commonDirectory = fs.realpathSync(
            git('rev-parse', '--path-format=absolute', '--git-common-dir'),
        );
        const directory = path.join(commonDirectory, 'restaurant-tasks', 'development', namespace);
        return {
            workspace,
            commonDirectory,
            directory,
            databasePath: path.join(directory, 'state.sqlite'),
        };
    } catch (error) {
        throw new StorageError('GIT_ERROR', 'Cannot discover Git worktree identity', {
            cause: error,
        });
    }
}

// Inert until the reviewed replacement entrypoint is installed during cutover.
// Path discovery alone never creates directories or databases.
export function operationalStoragePaths({ cwd }) {
    const paths = developmentStoragePaths({ cwd, namespace: 'path-discovery-only' });
    const directory = path.join(paths.commonDirectory, 'restaurant-tasks');
    return {
        ...paths,
        directory,
        databasePath: path.join(directory, 'state.sqlite'),
        legacySourceDirectory: directory,
    };
}
export function taskStoragePaths(options) {
    if (options.storageMode === undefined || options.storageMode === 'development')
        return developmentStoragePaths(options);
    if (options.storageMode === 'operational') return operationalStoragePaths(options);
    invalid('Unsupported storage mode');
}
export function openDevelopmentStore(options) {
    return openTaskStore({ ...options, storageMode: 'development' });
}

function checkVersion(db) {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version !== STORAGE_SCHEMA_VERSION)
        throw new StorageError('UNSUPPORTED_VERSION', `Unsupported storage schema ${version}`);
    const recorded = db.prepare("SELECT value FROM metadata WHERE key = 'schemaVersion'").get();
    if (recorded?.value !== String(version))
        throw new StorageError('STORAGE_ERROR', 'Inconsistent storage schema metadata');
}

/** Shared storage implementation; selecting a path is not initialization authority. */
export function openTaskStore(options) {
    const paths = taskStoragePaths(options);
    const busyTimeoutMs = options.busyTimeoutMs ?? 250;
    if (!Number.isInteger(busyTimeoutMs) || busyTimeoutMs < 0 || busyTimeoutMs > 5000)
        invalid('busyTimeoutMs must be an integer between 0 and 5000');
    let db;
    try {
        // Check every existing directory ancestor before creating anything beneath it.
        let ancestor = paths.directory;
        while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
        if (
            fs.realpathSync(ancestor) !== ancestor ||
            fs.lstatSync(paths.databasePath, { throwIfNoEntry: false })?.isSymbolicLink()
        )
            throw new StorageError('STORAGE_ERROR', 'Development storage must not use symlinks');
        // Inspect existing databases read-only before changing journal settings or metadata.
        if (fs.existsSync(paths.databasePath)) {
            const inspection = new DatabaseSync(paths.databasePath, { readOnly: true });
            try {
                // A killed first bootstrap can leave an empty, version-0 database.
                // Only that empty case is safe to initialize; unknown populated schemas refuse.
                const empty =
                    inspection.prepare('PRAGMA user_version').get().user_version === 0 &&
                    inspection.prepare('SELECT count(*) AS count FROM sqlite_master').get()
                        .count === 0;
                if (!empty) checkVersion(inspection);
            } finally {
                inspection.close();
            }
        }
        if (options.readOnly) {
            if (!fs.existsSync(paths.databasePath))
                throw new StorageError(
                    'NOT_INITIALIZED',
                    'Development database is not initialized',
                );
            db = new DatabaseSync(paths.databasePath, { readOnly: true });
            db.exec(
                `PRAGMA busy_timeout = ${busyTimeoutMs}; PRAGMA foreign_keys = ON; PRAGMA query_only = ON;`,
            );
            checkVersion(db);
            if (
                db.prepare("SELECT value FROM metadata WHERE key = 'repository'").get()?.value !==
                paths.commonDirectory
            )
                throw new StorageError(
                    'STORAGE_ERROR',
                    'Database belongs to another Git common directory',
                );
            return new DevelopmentStore(db, paths);
        }
        fs.mkdirSync(paths.directory, { recursive: true, mode: 0o700 });
        // Refuse symlink redirection out of the isolated development directory.
        if (
            fs.realpathSync(paths.directory) !== paths.directory ||
            fs.lstatSync(paths.databasePath, { throwIfNoEntry: false })?.isSymbolicLink()
        )
            throw new StorageError('STORAGE_ERROR', 'Development storage must not use symlinks');
        db = new DatabaseSync(paths.databasePath);
        fs.chmodSync(paths.databasePath, 0o600);
        // REPLACE performs an implicit DELETE. Its immutability triggers only fire
        // when recursive_triggers is enabled on every writable connection.
        db.exec(
            `PRAGMA busy_timeout = ${busyTimeoutMs}; PRAGMA foreign_keys = ON; PRAGMA recursive_triggers = ON;`,
        );
        db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
        db.exec('BEGIN IMMEDIATE');
        try {
            const version = db.prepare('PRAGMA user_version').get().user_version;
            if (version === 0) {
                // A nonempty/unversioned DB is not a blank database and must not be adopted.
                if (
                    db
                        .prepare(
                            "SELECT count(*) AS count FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'",
                        )
                        .get().count
                )
                    throw new StorageError(
                        'UNSUPPORTED_VERSION',
                        'Refusing nonempty unversioned database',
                    );
                db.exec(schema);
                db.prepare('INSERT INTO metadata VALUES (?, ?)').run(
                    'schemaVersion',
                    String(STORAGE_SCHEMA_VERSION),
                );
                db.prepare('INSERT INTO metadata VALUES (?, ?)').run(
                    'repository',
                    paths.commonDirectory,
                );
            }
            checkVersion(db);
            if (
                db.prepare("SELECT value FROM metadata WHERE key = 'repository'").get()?.value !==
                paths.commonDirectory
            )
                throw new StorageError(
                    'STORAGE_ERROR',
                    'Database belongs to another Git common directory',
                );
            db.exec('COMMIT');
        } catch (error) {
            db.exec('ROLLBACK');
            throw error;
        }
        return new DevelopmentStore(db, paths);
    } catch (error) {
        if (db) db.close();
        throw translate(error);
    }
}

class DevelopmentStore {
    #db;
    #inTransaction = false;
    #backingUp = false;
    #closed = false;

    constructor(db, paths) {
        this.#db = db;
        this.paths = Object.freeze(paths);
    }

    #transaction(write, callback, { beforeCommit, afterCommit } = {}) {
        if (this.#closed || this.#inTransaction || this.#backingUp)
            throw new StorageError(
                'STORAGE_ERROR',
                'Closed store, nested transaction or backup in progress',
            );
        this.#inTransaction = true;
        let begun = false;
        try {
            if (!write) this.#db.exec('PRAGMA query_only = ON');
            this.#db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
            begun = true;
            const result = callback(this.#db);
            if (result && typeof result.then === 'function')
                invalid('Storage callbacks must be synchronous');
            beforeCommit?.();
            this.#db.exec('COMMIT');
            begun = false;
            afterCommit?.(result);
            return result;
        } catch (error) {
            if (begun) this.#db.exec('ROLLBACK');
            throw translate(error);
        } finally {
            if (!write) this.#db.exec('PRAGMA query_only = OFF');
            this.#inTransaction = false;
        }
    }

    // Trusted internal synchronous SQL callbacks only; lifecycle validation comes in H11-02+.
    write(callback, hooks) {
        return this.#transaction(true, callback, hooks);
    }
    read(callback) {
        return this.#transaction(false, callback);
    }

    applyRequest({ requestId, operation, payload }, mutate, hooks = {}) {
        nonempty(requestId, 'requestId');
        nonempty(operation, 'operation');
        const normalized = canonicalJson(payload);
        const context = canonicalJson({
            repository: this.paths.commonDirectory,
            workspace: this.paths.workspace,
        });
        const fingerprint = digest(
            canonicalJson({
                operation,
                payload: JSON.parse(normalized),
                context: JSON.parse(context),
            }),
        );
        let fresh = false;
        return this.write(
            (db) => {
                // Replay precedes all mutable preconditions in the caller's callback.
                const receipt = db
                    .prepare('SELECT * FROM requests WHERE request_id = ?')
                    .get(requestId);
                if (receipt) {
                    if (
                        receipt.digest !== fingerprint ||
                        receipt.operation !== operation ||
                        receipt.normalized_json !== normalized ||
                        receipt.context_json !== context
                    )
                        throw new StorageError(
                            'IDEMPOTENCY_CONFLICT',
                            'Request ID reused with different semantics',
                        );
                    // Optional immutable payload comparison only; never mutable task/Git preconditions.
                    hooks.verifyReplay?.(db, receipt);
                    return JSON.parse(receipt.response_json);
                }
                fresh = true;
                const response = mutate(db);
                const responseJson = canonicalJson(response);
                db.prepare('INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?, ?)').run(
                    requestId,
                    operation,
                    normalized,
                    context,
                    fingerprint,
                    responseJson,
                    new Date().toISOString(),
                );
                return JSON.parse(responseJson);
            },
            {
                beforeCommit: () => {
                    if (fresh) hooks.beforeCommit?.();
                },
                afterCommit: (result) => {
                    if (fresh) hooks.afterCommit?.(result);
                },
            },
        );
    }

    initialize({ requestId, targetRef, observationRef }) {
        for (const [name, ref] of Object.entries({ targetRef, observationRef })) {
            const allowed = name === 'targetRef' ? /^refs\/heads\// : /^refs\/(heads|remotes)\//;
            if (typeof ref !== 'string' || !allowed.test(ref))
                invalid(`${name} must be an explicit Git ref`);
            try {
                execFileSync('git', ['check-ref-format', ref], { stdio: 'pipe' });
            } catch (error) {
                throw new StorageError('INVALID_ARGUMENT', `Invalid ${name}`, { cause: error });
            }
        }
        return this.applyRequest(
            { requestId, operation: 'init', payload: { targetRef, observationRef } },
            (db) => {
                if (db.prepare("SELECT value FROM metadata WHERE key = 'initialized'").get())
                    throw new StorageError(
                        'ALREADY_INITIALIZED',
                        'Development database already initialized',
                    );
                const insert = db.prepare('INSERT INTO metadata VALUES (?, ?)');
                insert.run('targetRef', targetRef);
                insert.run('observationRef', observationRef);
                insert.run('initialized', 'true');
                return { schemaVersion: STORAGE_SCHEMA_VERSION, targetRef, observationRef };
            },
        );
    }

    async backupTo(destination) {
        if (this.#closed || this.#inTransaction || this.#backingUp)
            throw new StorageError(
                'STORAGE_ERROR',
                'Cannot back up a closed store or during a transaction or backup',
            );
        // Backups stay in this isolated namespace and never overwrite an existing file.
        if (path.dirname(path.resolve(destination)) !== this.paths.directory)
            invalid('Backup destination must be in the selected storage directory');
        this.#backingUp = true;
        let created = false;
        try {
            fs.closeSync(fs.openSync(destination, 'wx', 0o600));
            created = true;
            await backup(this.#db, destination);
            return destination;
        } catch (error) {
            if (created) fs.unlinkSync(destination);
            throw translate(error);
        } finally {
            this.#backingUp = false;
        }
    }

    close() {
        if (this.#closed) return;
        if (this.#inTransaction || this.#backingUp)
            throw new StorageError('STORAGE_ERROR', 'Cannot close during a transaction or backup');
        try {
            this.#db.close();
            this.#closed = true;
        } catch (error) {
            throw translate(error);
        }
    }
}
