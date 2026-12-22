import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { fixture, git, task } from './test-support/repository.mjs';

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
function contents(directory) {
    if (!fs.existsSync(directory)) return null;
    return Object.fromEntries(
        fs
            .readdirSync(directory, { recursive: true, withFileTypes: true })
            .filter((entry) => entry.isFile())
            .map((entry) => {
                const file = path.join(entry.parentPath, entry.name);
                return [path.relative(directory, file), fs.readFileSync(file).toString('base64')];
            }),
    );
}
function assertEmptyImport(f) {
    const store = f.store();
    try {
        store.read((db) => {
            expect(
                db.prepare("SELECT value FROM metadata WHERE key = 'initialized'").get(),
            ).toBeUndefined();
            for (const table of ['tasks', 'assignments', 'evidence', 'transitions', 'requests'])
                expect(db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count).toBe(0);
        });
    } finally {
        store.close();
    }
}

test('migration dry-run reads isolated legacy sources without creating DB, backups, lock or changing bytes', () => {
    const f = setup();
    const directory = f.legacy({
        A: { ...f.record('IN_REVIEW'), candidate: f.baseline, review: 'ambiguous old review' },
    });
    const before = contents(f.paths.directory);
    const refs = git(f.repository, 'show-ref');
    const dry = f.invoke(f.one, ['migrate', '--dry-run']);
    expect(dry.status).toBe(0);
    expect(dry.envelope.data).toMatchObject({
        valid: true,
        records: 1,
        requiresOfflineHumanAuthorization: true,
    });
    expect(dry.envelope.data.diagnostics).toContainEqual(
        expect.objectContaining({
            taskId: 'A',
            problems: expect.arrayContaining([
                'ACTIVE_ASSIGNMENT_REQUIRES_MAPPING',
                'MISSING_LEGACY_EVIDENCE',
            ]),
        }),
    );
    expect(contents(f.paths.directory)).toEqual(before);
    expect(fs.existsSync(f.paths.databasePath)).toBe(false);
    expect(git(f.repository, 'show-ref')).toBe(refs);
    expect(fs.existsSync(path.join(directory, 'lock'))).toBe(false);
    expect(f.service().execute('info').migrationRequired).toBe(true);
    expectCode(() => f.service().execute('init', { input: f.init }), 'MIGRATION_REQUIRED');
    assertEmptyImport(f);
});

test('completed ancestry retained as legacy attestation, not invented approvals; dependents stay locked', () => {
    const f = setup();
    const original = {
        ...f.record('COMPLETED'),
        commit: f.baseline,
        evidence: 'Legacy human/test attestation only',
    };
    const directory = f.legacy({ A: original });
    const before = contents(directory);
    const input = f.migration([f.mapping('A', 'PRESERVE_COMPLETED')]);
    const imported = f.service().execute('migrate', { input });
    expect(imported.imported).toMatchObject([{ taskId: 'A', revision: 1, status: 'COMPLETED' }]);
    expect(contents(imported.backupDirectory)).toEqual(before);
    expect(contents(directory)).toEqual(before);
    const service = f.service();
    const view = service.execute('show', { id: 'A' }).task;
    expect(view.record).toMatchObject({
        status: 'COMPLETED',
        validatedCommit: f.baseline,
        attestation: 'LEGACY_ATTESTATION',
        requiresReconciliation: true,
        legacyRecord: original,
    });
    expect(view.record).not.toHaveProperty('reviewApproved');
    expect(service.execute('ready').tasks.map((t) => t.id)).not.toContain('D');
    expectCode(() => service.execute('validate'), 'INVALID_REGISTRY');
    const history = service.execute('history', { id: 'A' });
    expect(history.evidence[0].payload).toMatchObject({
        kind: 'LEGACY_ATTESTATION',
        record: original,
    });
    expect(service.execute('migrate', { input })).toEqual(imported); // exact retry returns original receipt
    expectCode(
        () => service.execute('migrate', { input: { ...input, requestId: 'new-migration' } }),
        'ALREADY_INITIALIZED',
    );
    expect(contents(directory)).toEqual(before);
});

test.each(['missing', 'foreign'])(
    'COMPLETED to HOLD_BLOCKED refuses %s workspace and rolls back earlier imported records',
    (kind) => {
        const f = setup();
        const workspace =
            kind === 'missing' ? path.join(f.temporary, 'missing-worktree') : setup().one;
        const directory = f.legacy({
            A: f.record(),
            B: { ...f.record('COMPLETED', workspace), commit: f.baseline },
        });
        const before = contents(directory);
        expectCode(
            () =>
                f
                    .service()
                    .execute('migrate', { input: f.migration([f.mapping('A'), f.mapping('B')]) }),
            kind === 'missing' ? 'INVALID_ARGUMENT' : 'ASSIGNMENT_MISMATCH',
        );
        assertEmptyImport(f);
        expect(contents(directory)).toEqual(before);
    },
);

test('COMPLETED to HOLD_BLOCKED verifies a current same-repository workspace', () => {
    const f = setup();
    f.legacy({ A: { ...f.record('COMPLETED', f.two), commit: f.baseline } });
    f.service().execute('migrate', { input: f.migration([f.mapping('A')]) });
    expect(f.service().execute('show', { id: 'A' }).task.record).toMatchObject({
        status: 'BLOCKED',
        requiresReconciliation: true,
    });
    expect(f.service().execute('status').activeAssignments).toMatchObject([
        { taskId: 'A', workspace: fs.realpathSync(f.two) },
    ]);
});

test.each(['missing', 'foreign'])(
    'PRESERVE_COMPLETED retains %s historical workspace only as a closed assignment',
    (kind) => {
        const f = setup();
        const workspace =
            kind === 'missing' ? path.join(f.temporary, 'missing-worktree') : setup().one;
        f.legacy({ A: { ...f.record('COMPLETED', workspace), commit: f.baseline } });
        f.service().execute('migrate', {
            input: f.migration([f.mapping('A', 'PRESERVE_COMPLETED')]),
        });
        const shown = f.service().execute('show', { id: 'A' });
        expect(shown.task.record.legacyRecord.worktree).toBe(workspace);
        expect(shown.assignment.endedAt).toEqual(expect.any(String));
        expect(f.service().execute('status').activeAssignments).toEqual([]);
    },
);

test('IMPLEMENTED at baseline refuses phase preservation with full rollback; explicit HOLD_BLOCKED remains possible', () => {
    const f = setup();
    const directory = f.legacy({
        A: { ...f.record('COMPLETED'), commit: f.baseline },
        B: {
            ...f.record('IMPLEMENTED', f.two),
            candidate: f.baseline,
            evidence: 'Legacy text does not prove advancement',
        },
    });
    const before = contents(directory);
    expectCode(
        () =>
            f.service().execute('migrate', {
                input: f.migration([
                    f.mapping('A', 'PRESERVE_COMPLETED'),
                    f.mapping('B', 'PRESERVE_ACTIVE_PHASE'),
                ]),
            }),
        'INVALID_ARGUMENT',
    );
    assertEmptyImport(f);
    expect(contents(directory)).toEqual(before);
    f.service().execute('migrate', {
        input: f.migration([f.mapping('A', 'PRESERVE_COMPLETED'), f.mapping('B')]),
    });
    expect(f.service().execute('show', { id: 'B' }).task.record).toMatchObject({
        status: 'BLOCKED',
        candidateCommit: null,
        requiresReconciliation: true,
        legacyRecord: { candidate: f.baseline },
    });
});

test('IMPLEMENTED with a clean candidate strictly beyond baseline may preserve its legacy phase', () => {
    const f = setup();
    fs.mkdirSync(path.join(f.two, 'src/b'), { recursive: true });
    fs.writeFileSync(path.join(f.two, 'src/b/implementation.txt'), 'Fixture implementation\n');
    git(f.two, 'add', '.');
    git(f.two, 'commit', '-m', 'test: candidate advances beyond baseline');
    const candidate = git(f.two, 'rev-parse', 'HEAD');
    f.legacy({
        B: { ...f.record('IMPLEMENTED', f.two), candidate, evidence: 'Legacy attestation only' },
    });
    f.service().execute('migrate', {
        input: f.migration([f.mapping('B', 'PRESERVE_ACTIVE_PHASE')]),
    });
    expect(f.service().execute('show', { id: 'B' }).task.record).toMatchObject({
        status: 'IMPLEMENTED',
        candidateCommit: candidate,
        requiresReconciliation: true,
    });
});

test('completion dependencies validated topologically even if source order is reversed', () => {
    const f = setup({
        tasks: [task('A', ['a']), task('B', ['b'], ['A']), task('C', ['c'], ['B'])],
    });
    f.legacy({
        B: { ...f.record('COMPLETED'), commit: f.baseline },
        A: { ...f.record('COMPLETED'), commit: f.baseline },
    });
    const result = f.service().execute('migrate', {
        input: f.migration([
            f.mapping('B', 'PRESERVE_COMPLETED'),
            f.mapping('A', 'PRESERVE_COMPLETED'),
        ]),
    });
    expect(result.imported.map((r) => r.taskId)).toEqual(['A', 'B']);
    expect(f.service().execute('show', { id: 'B' }).task.record.validatedCommit).toBe(f.baseline);
    expect(f.service().execute('ready').tasks).toEqual([]); // legacy policy reconciliation still required
});

test.each(['IN_PROGRESS', 'IMPLEMENTED', 'IN_REVIEW', 'BLOCKED'])(
    'active %s defaults to explicitly mapped BLOCKED; extensions/raw evidence/history survive',
    (status) => {
        const f = setup();
        const extension = {
            paths: ['src/shared'],
            reason: 'Original explicit human approval',
            at: '2026-01-01T00:00:00.000Z',
            targetCommit: f.baseline,
        };
        const original = {
            ...f.record(status),
            candidate: f.baseline,
            review: 'not approval',
            reason: 'preserve me',
            scopeExtensions: [extension],
        };
        f.legacy({ A: original });
        const input = f.migration([f.mapping('A')]);
        f.service().execute('migrate', { input });
        const view = f.service().execute('show', { id: 'A' }).task;
        expect(view.record).toMatchObject({
            status: 'BLOCKED',
            scopeExtensions: [extension],
            legacyRecord: original,
            effectiveScope: ['src/a', 'src/shared'],
        });
        expect(
            f
                .service()
                .execute('ready')
                .tasks.map((t) => t.id),
        ).toEqual(['B']);
        expectCode(
            () => f.service(f.two).execute('reserve', { input: f.reserve('C') }),
            'SCOPE_CONFLICT',
        );
        const history = f.service().execute('history', { id: 'A' });
        expect(history.evidence[0].payload.record.scopeExtensions).toEqual([extension]);
    },
);

test.each(['IN_REVIEW', 'BLOCKED'])(
    'ambiguous %s cannot be inferred by PRESERVE_ACTIVE_PHASE or completion mapping',
    (status) => {
        const f = setup();
        f.legacy({ A: { ...f.record(status), review: 'APPROVED COMPLETED text is not proof' } });
        expectCode(
            () =>
                f.service().execute('migrate', {
                    input: f.migration([f.mapping('A', 'PRESERVE_ACTIVE_PHASE')]),
                }),
            'INVALID_ARGUMENT',
        );
        assertEmptyImport(f);
        expectCode(
            () =>
                f.service().execute('migrate', {
                    input: f.migration([f.mapping('A', 'PRESERVE_COMPLETED')]),
                }),
            'DEPENDENCIES_NOT_COMPLETED',
        );
        assertEmptyImport(f);
    },
);

test('reviewed unambiguous in-progress phase may be preserved, with legacy limitations visible', () => {
    const f = setup();
    f.legacy({ A: f.record() });
    f.service().execute('migrate', {
        input: f.migration([f.mapping('A', 'PRESERVE_ACTIVE_PHASE')]),
    });
    expect(f.service().execute('show', { id: 'A' }).task.record).toMatchObject({
        status: 'IN_PROGRESS',
        requiresReconciliation: true,
    });
});

test('released raw records and scope history consume revisions before new reservation', () => {
    const f = setup();
    const released = {
        id: 'A',
        record: {
            ...f.record(),
            scopeExtensions: [
                {
                    paths: ['prior/extension'],
                    reason: 'old human approval',
                    at: '2026-01-01T00:00:00.000Z',
                    targetCommit: f.baseline,
                },
            ],
        },
        reason: 'Human confirmed abandoned fixture safe',
    };
    const directory = f.legacy({}, [released]);
    const before = contents(directory);
    f.service().execute('migrate', { input: f.migration([]) });
    const reserved = f.service().execute('reserve', { input: f.reserve() });
    expect(reserved.revision).toBe(2);
    const history = f.service().execute('history', { id: 'A' });
    expect(history.transitions.map((entry) => entry.revision)).toEqual([1, 2]);
    expect(history.evidence[0].payload.release).toEqual(released);
    expect(contents(directory)).toEqual(before);
});

test.each(['missing', 'duplicate', 'unknown', 'digest', 'authorization'])(
    'unreviewed/inconsistent migration %s refuses atomically',
    (kind) => {
        const f = setup();
        const directory = f.legacy({ A: f.record() });
        const before = contents(directory);
        const input = f.migration([f.mapping('A')]);
        if (kind === 'missing') input.reconciliation = [];
        if (kind === 'duplicate') input.reconciliation.push(f.mapping('A'));
        if (kind === 'unknown') input.reconciliation[0].taskId = 'unknown';
        if (kind === 'digest') input.sourceDigest = '0'.repeat(64);
        if (kind === 'authorization') input.authorization.authorizedBy.role = 'COORDINATOR';
        expect(() => f.service().execute('migrate', { input })).toThrow();
        assertEmptyImport(f);
        expect(contents(directory)).toEqual(before);
    },
);

test.each(['state', 'history'])(
    'malformed legacy %s is reported read-only and cannot partially import',
    (kind) => {
        const f = setup();
        const directory = f.legacy({ A: f.record() });
        fs.writeFileSync(
            path.join(directory, kind === 'state' ? 'state.json' : 'released.jsonl'),
            '{broken',
        );
        const before = contents(f.paths.directory);
        const analysis = f.service().execute('migrate', { dryRun: true });
        expect(analysis.valid).toBe(false);
        expect(contents(f.paths.directory)).toEqual(before);
        expect(() =>
            f.service().execute('migrate', { input: f.migration([f.mapping('A')]) }),
        ).toThrow();
        assertEmptyImport(f);
        expect(contents(directory)).toEqual(
            Object.fromEntries(
                Object.entries(before).map(([key, value]) => [path.relative('legacy', key), value]),
            ),
        );
    },
);

test('stale legacy lock is reported and never removed; live v1.0 files outside namespace are never read or overwritten', () => {
    const f = setup();
    const directory = f.legacy({ A: f.record() });
    fs.mkdirSync(path.join(directory, 'lock'));
    const operational = path.join(f.paths.commonDirectory, 'restaurant-tasks', 'state.json');
    fs.writeFileSync(operational, 'not even valid JSON -- do not read');
    const analysis = f.service().execute('migrate', { dryRun: true });
    expect(analysis.valid).toBe(false);
    expect(analysis.diagnostics).toContainEqual({ code: 'LEGACY_LOCK_PRESENT', blocking: true });
    expect(() =>
        f.service().execute('migrate', { input: f.migration([f.mapping('A')]) }),
    ).toThrow();
    assertEmptyImport(f);
    expect(fs.existsSync(path.join(directory, 'lock'))).toBe(true);
    expect(fs.readFileSync(operational, 'utf8')).toBe('not even valid JSON -- do not read');
});

test('invalid completion ancestry and incomplete dependencies refuse preservation', () => {
    const f = setup();
    const orphan = git(
        f.repository,
        'commit-tree',
        git(f.repository, 'rev-parse', 'HEAD^{tree}'),
        '-m',
        'test: unrelated completion',
    );
    f.legacy({ A: { ...f.record('COMPLETED'), commit: orphan } });
    expect(f.service().execute('migrate', { dryRun: true }).diagnostics[0].problems).toContain(
        'COMPLETION_ANCESTRY_INVALID',
    );
    expectCode(
        () =>
            f
                .service()
                .execute('migrate', { input: f.migration([f.mapping('A', 'PRESERVE_COMPLETED')]) }),
        'DEPENDENCIES_NOT_COMPLETED',
    );
    assertEmptyImport(f);
    const g = setup();
    g.legacy({ D: { ...g.record('COMPLETED'), commit: g.baseline } });
    expectCode(
        () =>
            g
                .service()
                .execute('migrate', { input: g.migration([g.mapping('D', 'PRESERVE_COMPLETED')]) }),
        'DEPENDENCIES_NOT_COMPLETED',
    );
    assertEmptyImport(g);
});

test('overlapping migrated assignments roll back all records, evidence, history and receipt', () => {
    const f = setup();
    const directory = f.legacy({
        P: f.record('IN_PROGRESS', f.one),
        C: f.record('BLOCKED', f.two),
    });
    const before = contents(directory);
    expectCode(
        () =>
            f
                .service()
                .execute('migrate', { input: f.migration([f.mapping('P'), f.mapping('C')]) }),
        'SCOPE_CONFLICT',
    );
    assertEmptyImport(f);
    expect(contents(directory)).toEqual(before);
});

test('source changing during import or target changing before commit cannot partially initialize', () => {
    const f = setup();
    const directory = f.legacy({ A: f.record() });
    const input = f.migration([f.mapping('A')]);
    const service = f.service(f.one, {
        hooks: { beforeCommit: () => fs.appendFileSync(path.join(directory, 'state.json'), '\n') },
    });
    expectCode(() => service.execute('migrate', { input }), 'TARGET_CHANGED');
    assertEmptyImport(f);
});
