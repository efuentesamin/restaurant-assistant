import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { canonicalJson } from './storage.mjs';
import { gitContext, readRegistry } from './git-context.mjs';
import {
    legacyStateSchema,
    legacyReleaseSchema,
    parse,
    parseJson,
    reject,
    TaskError,
    assertUnambiguousPaths,
} from './contracts.mjs';
import {
    appendTransition,
    effectiveLegacyScope,
    persistProjection,
    setMetadata,
    stateSnapshot,
    assignmentConflict,
} from './task-state.mjs';

export function isolatedPath(paths, destination) {
    const absolute = path.resolve(destination);
    if (!absolute.startsWith(paths.directory + path.sep))
        reject('INVALID_ARGUMENT', 'Path escapes development namespace', {}, 2);
    let current = absolute;
    while (!fs.existsSync(current)) {
        if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
            reject('STORAGE_ERROR', 'Dangling storage symlink refused', {}, 3);
        current = path.dirname(current);
    }
    if (fs.realpathSync(current) !== current)
        reject('STORAGE_ERROR', 'Storage symlink redirection refused', {}, 3);
    return absolute;
}
export function legacySources(paths) {
    const directory =
        paths.legacySourceDirectory ?? isolatedPath(paths, path.join(paths.directory, 'legacy'));
    const read = (name) => {
        const source = isolatedPath(paths, path.join(directory, name));
        return fs.existsSync(source) ? fs.readFileSync(source) : null;
    };
    const state = read('state.json'),
        released = read('released.jsonl');
    const sourceDigest = createHash('sha256')
        .update(
            canonicalJson({
                state: state?.toString('base64') ?? null,
                released: released?.toString('base64') ?? null,
            }),
        )
        .digest('hex');
    return {
        state,
        released,
        sourceDigest,
        lockPresent: fs.existsSync(path.join(directory, 'lock')),
    };
}
export function analyzeMigration(paths, git, refs = {}) {
    const sources = legacySources(paths);
    const diagnostics = [];
    let state = null,
        released = [],
        registry = null,
        targetCommit = null;
    try {
        if (!sources.state) reject('MIGRATION_REQUIRED', 'No isolated legacy state.json supplied');
        state = parse(
            legacyStateSchema,
            parseJson(sources.state.toString('utf8'), 'INVALID_REGISTRY'),
            'INVALID_REGISTRY',
        );
        released = sources.released
            ? sources.released
                  .toString('utf8')
                  .split('\n')
                  .filter((line) => line.trim())
                  .map((line) =>
                      parse(
                          legacyReleaseSchema,
                          parseJson(line, 'INVALID_REGISTRY'),
                          'INVALID_REGISTRY',
                      ),
                  )
            : [];
        const targetRef = refs.targetRef ?? state.target;
        const observationRef = refs.observationRef ?? targetRef;
        git.validateRef(targetRef, true);
        git.validateRef(observationRef);
        if (state.target !== targetRef)
            reject('TARGET_CHANGED', 'Migration target differs from legacy target');
        targetCommit = git.commit(observationRef);
        registry = readRegistry(git, targetCommit);
        const completedMemo = new Map();
        function legacyCompleted(id) {
            if (completedMemo.has(id)) return completedMemo.get(id);
            const record = Object.hasOwn(state.records, id) ? state.records[id] : null;
            const definition = registry.byId.get(id);
            const valid = !!(
                record?.status === 'COMPLETED' &&
                record.commit &&
                definition &&
                git.ancestor(record.commit, targetCommit) &&
                definition.dependencies.every(legacyCompleted)
            );
            completedMemo.set(id, valid);
            return valid;
        }
        for (const [id, record] of Object.entries(state.records)) {
            if (!registry.byId.has(id))
                reject('INVALID_REGISTRY', 'Unknown legacy recorded task', { id });
            effectiveLegacyScope(registry.byId.get(id), record);
            const problems = [];
            if (!record.evidence) problems.push('MISSING_LEGACY_EVIDENCE');
            if (!registry.freezeDefinition(id).policy) problems.push('MISSING_POLICY_MAPPING');
            if (
                record.status === 'COMPLETED' &&
                (!record.commit || !git.ancestor(record.commit, targetCommit))
            )
                problems.push('COMPLETION_ANCESTRY_INVALID');
            if (
                record.status === 'COMPLETED' &&
                !registry.byId.get(id).dependencies.every(legacyCompleted)
            )
                problems.push('COMPLETION_DEPENDENCIES_INVALID');
            if (!git.ancestor(record.baseline, targetCommit))
                problems.push('BASELINE_NOT_ON_TARGET');
            if (record.status !== 'COMPLETED') {
                problems.push('ACTIVE_ASSIGNMENT_REQUIRES_MAPPING');
                const baselineRegistry = readRegistry(git, record.baseline);
                const original = baselineRegistry.byId.has(id)
                    ? baselineRegistry.freezeDefinition(id)
                    : null;
                const current = registry.freezeDefinition(id);
                if (
                    !original ||
                    canonicalJson({ task: original.task, graph: original.dependencyGraph }) !==
                        canonicalJson({ task: current.task, graph: current.dependencyGraph })
                )
                    problems.push('ACTIVE_DEFINITION_CHANGED');
            }
            diagnostics.push({
                taskId: id,
                legacyStatus: record.status,
                problems,
                scopeExtensions: record.scopeExtensions ?? [],
            });
        }
        assertUnambiguousPaths([
            ...registry.tasks.flatMap((task) => task.scope),
            ...Object.entries(state.records)
                .filter(([, record]) => record.status !== 'COMPLETED')
                .flatMap(([id, record]) => effectiveLegacyScope(registry.byId.get(id), record)),
        ]);
        for (const entry of released)
            if (!registry.byId.has(entry.id))
                reject('INVALID_REGISTRY', 'Unknown legacy released task', { id: entry.id });
        if (sources.lockPresent) diagnostics.push({ code: 'LEGACY_LOCK_PRESENT', blocking: true });
        const worktrees = git
            .run('worktree', 'list', '--porcelain', '-z')
            .split('\0\0')
            .filter(Boolean)
            .map((entry) =>
                entry
                    .split('\0')
                    .find((s) => s.startsWith('worktree '))
                    ?.slice(9),
            );
        return {
            sources,
            state,
            released,
            registry,
            targetCommit,
            targetRef,
            observationRef,
            report: {
                sourceDigest: sources.sourceDigest,
                targetRef,
                observationRef,
                targetCommit,
                diagnostics,
                linkedWorktrees: worktrees,
                openPullRequests: 'NOT_VERIFIED_REQUIRES_HUMAN_RECONCILIATION',
                requiresOfflineHumanAuthorization: true,
                destinationDatabaseExists: fs.existsSync(paths.databasePath),
                initializedStateOverwriteAllowed: false,
                valid:
                    !sources.lockPresent &&
                    !diagnostics.some((item) =>
                        item.problems?.includes('ACTIVE_DEFINITION_CHANGED'),
                    ),
                records: Object.keys(state.records).length,
                releasedRecords: released.length,
            },
        };
    } catch (error) {
        if (
            !(error instanceof TaskError) ||
            error.code === 'GIT_ERROR' ||
            error.code === 'STORAGE_ERROR'
        )
            throw error;
        return {
            sources,
            report: {
                sourceDigest: sources.sourceDigest,
                valid: false,
                diagnostics: [
                    ...diagnostics,
                    { code: error.code, message: error.message, details: error.details },
                ],
                requiresOfflineHumanAuthorization: true,
            },
        };
    }
}

function verifyWorkspace(paths, workspace) {
    if (!path.isAbsolute(workspace) || !fs.existsSync(workspace))
        reject(
            'INVALID_ARGUMENT',
            'Active legacy workspace needs human reconciliation',
            { workspace },
            2,
        );
    const canonical = fs.realpathSync(workspace);
    const git = gitContext(canonical);
    if (
        fs.realpathSync(
            git.run('rev-parse', '--path-format=absolute', '--git-common-dir').trim(),
        ) !== paths.commonDirectory
    )
        reject('ASSIGNMENT_MISMATCH', 'Legacy workspace belongs to a different repository');
    return {
        workspace: fs.realpathSync(git.run('rev-parse', '--show-toplevel').trim()),
        branch: git.branch(),
        head: git.commit('HEAD'),
        dirty: !!git.run('status', '--porcelain=v1', '-z', '--untracked-files=all'),
    };
}
function backupSources(paths, sources) {
    const directory = isolatedPath(paths, path.join(paths.directory, 'backups', randomUUID()));
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
    for (const [name, bytes] of [
        ['state.json', sources.state],
        ['released.jsonl', sources.released],
    ])
        if (bytes) {
            const file = path.join(directory, name);
            const fd = fs.openSync(file, 'wx', 0o600);
            try {
                fs.writeFileSync(fd, bytes);
                fs.fsyncSync(fd);
            } finally {
                fs.closeSync(fd);
            }
        }
    const fd = fs.openSync(directory, 'r');
    try {
        fs.fsyncSync(fd);
    } finally {
        fs.closeSync(fd);
    }
    return directory;
}
export function importMigration(db, paths, git, input, analysis) {
    if (!analysis.report.valid)
        reject('INVALID_REGISTRY', 'Legacy migration analysis has unresolved structural problems', {
            report: analysis.report,
        });
    if (input.sourceDigest !== analysis.sources.sourceDigest)
        reject('TARGET_CHANGED', 'Legacy source digest changed');
    if (analysis.sources.lockPresent)
        reject('MIGRATION_REQUIRED', 'Legacy lock must be reconciled by a human');
    const mappings = new Map(input.reconciliation.map((mapping) => [mapping.taskId, mapping]));
    if (
        mappings.size !== input.reconciliation.length ||
        mappings.size !== Object.keys(analysis.state.records).length ||
        [...mappings.keys()].some((id) => !Object.hasOwn(analysis.state.records, id))
    )
        reject(
            'INVALID_ARGUMENT',
            'Provide exactly one reviewed mapping for every legacy record',
            {},
            2,
        );
    const at = new Date().toISOString();
    const imported = [];
    // Released records remain raw audit evidence, and consume revisions/identities too.
    const released = analysis.released.map((entry) => ({
        id: entry.id,
        record: entry.record,
        release: entry,
    }));
    const current = [],
        visited = new Set();
    function order(id) {
        if (visited.has(id)) return;
        visited.add(id);
        analysis.registry.byId.get(id).dependencies.forEach(order);
        if (Object.hasOwn(analysis.state.records, id))
            current.push({ id, record: analysis.state.records[id], mapping: mappings.get(id) });
    }
    for (const id of Object.keys(analysis.state.records)) order(id);
    for (const item of [...released, ...current]) {
        const { id, record, mapping, release } = item;
        const definition = analysis.registry.freezeDefinition(id);
        const revision =
            (db.prepare('SELECT revision FROM tasks WHERE task_id = ?').get(id)?.revision ?? 0) + 1;
        const assignmentId = randomUUID();
        let status = release
            ? 'RELEASED'
            : mapping.decision === 'PRESERVE_COMPLETED'
              ? 'COMPLETED'
              : 'BLOCKED';
        let workspace,
            head = null,
            dirty = false,
            branch = null;
        if (status === 'RELEASED' || status === 'COMPLETED') {
            // Historical paths may no longer exist; preserve them as historical facts only.
            workspace = fs.existsSync(record.worktree)
                ? fs.realpathSync(record.worktree)
                : path.resolve(record.worktree);
        } else ({ workspace, branch, head, dirty } = verifyWorkspace(paths, record.worktree));
        const validCompletion =
            record.status === 'COMPLETED' &&
            record.commit &&
            git.ancestor(record.commit, analysis.targetCommit);
        const dependenciesValid = definition.task.dependencies.every((dependency) => {
            const previous = JSON.parse(
                db.prepare('SELECT projection_json FROM tasks WHERE task_id = ?').get(dependency)
                    ?.projection_json ?? 'null',
            );
            return (
                previous?.status === 'COMPLETED' &&
                previous.validatedCommit &&
                git.ancestor(previous.validatedCommit, analysis.targetCommit)
            );
        });
        if (!release && mapping.decision === 'PRESERVE_COMPLETED') {
            if (!validCompletion || !dependenciesValid)
                reject('DEPENDENCIES_NOT_COMPLETED', 'Cannot preserve invalid legacy completion', {
                    id,
                });
        } else if (!release && mapping.decision === 'PRESERVE_ACTIVE_PHASE') {
            // Ambiguous review/block states need a later, explicit lifecycle reconciliation.
            if (
                !['IN_PROGRESS', 'IMPLEMENTED'].includes(record.status) ||
                !record.owner ||
                !branch ||
                branch === input.targetRef ||
                branch === input.observationRef ||
                !head ||
                !git.ancestor(record.baseline, head) ||
                !definition.policy ||
                !dependenciesValid ||
                (record.status === 'IMPLEMENTED' &&
                    (!record.candidate ||
                        record.candidate === record.baseline ||
                        record.candidate !== head ||
                        dirty ||
                        !record.evidence ||
                        !git.ancestor(record.baseline, record.candidate)))
            )
                reject(
                    'INVALID_ARGUMENT',
                    'Legacy phase is ambiguous; use HOLD_BLOCKED',
                    { id },
                    2,
                );
            status = record.status;
        }
        const projection = {
            status,
            assignmentId,
            owner: record.owner,
            mode: 'MANUAL',
            baseline: record.baseline,
            branch,
            effectiveScope: effectiveLegacyScope(definition.task, record),
            scopeExtensions: record.scopeExtensions ?? [],
            legacyRecord: record,
            legacyRelease: release ?? null,
            reconciliation: mapping ?? null,
            attestation: 'LEGACY_ATTESTATION',
            requiresReconciliation: !release,
            validatedCommit: validCompletion ? record.commit : null,
            candidateCommit: status === 'IMPLEMENTED' ? record.candidate : null,
            block:
                status === 'BLOCKED'
                    ? {
                          reasonCode: 'MANUAL_INTERVENTION_REQUIRED',
                          description: 'Legacy facts require human reconciliation',
                          requiresHuman: true,
                          resumeCondition: {
                              type: 'LEGACY_RECONCILIATION',
                              description:
                                  'Human reconciles preserved v1 facts and policy evidence',
                              paths: effectiveLegacyScope(definition.task, record),
                          },
                          interventionId: input.authorization.interventionId,
                      }
                    : null,
        };
        persistProjection(db, id, revision, projection);
        try {
            db.prepare('INSERT INTO assignments VALUES (?, ?, ?, ?, ?, ?, ?)').run(
                assignmentId,
                id,
                workspace,
                'MANUAL',
                canonicalJson({
                    definition,
                    registryIdentity: analysis.registry.registryIdentity,
                    policyIdentity: analysis.registry.policyIdentity,
                    baseline: record.baseline,
                    branch,
                }),
                at,
                ['COMPLETED', 'RELEASED'].includes(status) ? at : null,
            );
        } catch (error) {
            assignmentConflict(db, error, id, workspace);
        }
        const evidenceId = randomUUID();
        const payload = canonicalJson({
            kind: 'LEGACY_ATTESTATION',
            record,
            release: release ?? null,
            mapping: mapping ?? null,
            authorization: input.authorization,
        });
        db.prepare('INSERT INTO evidence VALUES (?, ?, ?, ?, ?)').run(
            evidenceId,
            assignmentId,
            payload,
            createHash('sha256').update(payload).digest('hex'),
            at,
        );
        appendTransition(db, {
            taskId: id,
            assignmentId,
            revision,
            operation: 'migrate',
            payload: { evidenceRefs: [evidenceId], legacy: true },
            at,
        });
        imported.push({ taskId: id, assignmentId, revision, status });
    }
    stateSnapshot(db, analysis.registry, git, analysis.targetCommit);
    const backupDirectory = backupSources(paths, analysis.sources);
    setMetadata(db, 'targetRef', input.targetRef);
    setMetadata(db, 'observationRef', input.observationRef);
    setMetadata(db, 'observedTargetCommit', analysis.targetCommit);
    setMetadata(db, 'migrationSourceDigest', input.sourceDigest);
    setMetadata(db, 'migrationReport', canonicalJson(analysis.report));
    setMetadata(db, 'apiVersion', '1.1');
    setMetadata(db, 'initialized', 'true');
    return { imported, sourceDigest: input.sourceDigest, backupDirectory, report: analysis.report };
}
