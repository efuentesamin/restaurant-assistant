import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { taskStoragePaths, openTaskStore, canonicalJson } from './storage.mjs';
import { gitContext, readRegistry } from './git-context.mjs';
import { inputs, parse, reject, normalizeScopes } from './contracts.mjs';
import {
    metadata,
    setMetadata,
    stateSnapshot,
    persistProjection,
    appendTransition,
    assignmentConflict,
} from './task-state.mjs';
import { analyzeMigration, legacySources, importMigration } from './migration.mjs';
import { lifecycleCommands, resultCommands } from './execution-contracts.mjs';
import { applyLifecycle } from './lifecycle.mjs';
import { lineage } from './lifecycle-git.mjs';
import { humanCommands } from './human-controls.mjs';
import { verifyBundleReplay } from './human-evidence.mjs';
import { reconcileLegacyCompletion, verifyLegacyAuditReplay } from './legacy-reconciliation.mjs';

export const CAPABILITIES = [
    ...lifecycleCommands,
    'reconcile-legacy-completion',
    'info',
    'status',
    'show',
    'next',
    'ready',
    'history',
    'validate',
    'init',
    'reserve',
    'migrate',
];

export function taskService({
    cwd,
    namespace,
    storageMode = 'development',
    hooks = {},
    busyTimeoutMs = 1000,
}) {
    const paths = taskStoragePaths({ cwd, namespace, storageMode });
    const cliVersion = storageMode === 'development' ? '1.1-development' : '1.1';
    const git = gitContext(paths.workspace);
    const open = (readOnly = false) =>
        openTaskStore({ cwd, namespace, storageMode, readOnly, busyTimeoutMs });
    function migrationRequired(meta = {}) {
        const source = legacySources(paths);
        if (meta.migrationSourceDigest)
            return source.lockPresent || source.sourceDigest !== meta.migrationSourceDigest;
        return !!(source.state || source.released || source.lockPresent);
    }
    function initialized(meta) {
        if (meta.initialized !== 'true')
            reject(
                migrationRequired(meta) ? 'MIGRATION_REQUIRED' : 'NOT_INITIALIZED',
                `Explicit ${storageMode} init or reviewed migration required`,
            );
        if (meta.apiVersion !== '1.1')
            reject('UNSUPPORTED_VERSION', 'Database has no supported API version');
        if (migrationRequired(meta))
            reject(
                'MIGRATION_REQUIRED',
                'Legacy inputs/lock changed outside the reviewed initialization; reconcile offline',
            );
    }
    function observe(meta) {
        git.validateRef(meta.targetRef, true);
        git.validateRef(meta.observationRef);
        const targetCommit = git.commit(meta.observationRef);
        if (
            meta.observedTargetCommit &&
            (!git.ancestor(meta.observedTargetCommit, targetCommit) ||
                !lineage(git, targetCommit).includes(meta.observedTargetCommit))
        )
            reject('TARGET_HISTORY_CHANGED', 'Observed target history is no longer compatible', {
                previous: meta.observedTargetCommit,
                targetCommit,
            });
        return targetCommit;
    }
    function targetGuard(ref, targetCommit, requestId) {
        const check = (committed) => {
            let actual;
            try {
                actual = git.commit(ref);
            } catch (error) {
                reject(
                    'GIT_ERROR',
                    'Cannot recheck observed target; reconcile the request outcome',
                    { committed, requestId, targetCommit, reason: error.message },
                    3,
                );
            }
            if (actual !== targetCommit)
                reject(
                    'TARGET_CHANGED',
                    'Observed target moved during operation; reconcile before further work',
                    { targetCommit, actual, committed, requestId },
                );
        };
        return {
            beforeCommit: () => {
                hooks.beforeCommit?.();
                check(false);
            },
            afterCommit: () => {
                hooks.afterCommit?.();
                check(true);
            },
        };
    }
    function query(command, id) {
        const exists = fs.existsSync(paths.databasePath);
        if (!exists) {
            if (command !== 'info') initialized({});
            return {
                cliVersion,
                apiVersion: '1.1',
                stateSchemaVersion: null,
                initialized: false,
                migrationRequired: migrationRequired(),
                capabilities: CAPABILITIES,
                targetRef: null,
                observationRef: null,
            };
        }
        const store = open(true);
        let snapshot, checkpoint;
        try {
            snapshot = store.read((db) => {
                const meta = metadata(db);
                if (meta.initialized === 'true' && meta.apiVersion !== '1.1')
                    reject('UNSUPPORTED_VERSION', 'Database has no supported API version');
                if (command === 'info')
                    return {
                        cliVersion,
                        apiVersion: '1.1',
                        stateSchemaVersion: Number(meta.schemaVersion),
                        initialized: meta.initialized === 'true',
                        migrationRequired: migrationRequired(meta),
                        capabilities: CAPABILITIES,
                        targetRef: meta.targetRef ?? null,
                        observationRef: meta.observationRef ?? null,
                    };
                initialized(meta);
                const targetCommit = observe(meta);
                const registry = readRegistry(git, targetCommit);
                const state = stateSnapshot(db, registry, git, targetCommit);
                const target = {
                    targetRef: meta.targetRef,
                    observationRef: meta.observationRef,
                    targetCommit,
                };
                let data;
                if (command === 'status')
                    data = {
                        ...target,
                        tasks: state.summaries,
                        activeAssignments: state.active.map((a) => ({
                            assignmentId: a.assignment_id,
                            taskId: a.task_id,
                            workspace: a.workspace,
                            mode: a.mode,
                        })),
                        diagnostics: state.diagnostics,
                        localWorktree: {
                            workspace: paths.workspace,
                            assigned: state.active.some((a) => a.workspace === paths.workspace),
                        },
                    };
                if (command === 'ready')
                    data = { ...target, tasks: state.summaries.filter((task) => task.eligible) };
                if (command === 'next')
                    data = {
                        ...target,
                        task: state.summaries.find((task) => task.eligible) ?? null,
                    };
                if (command === 'show' || command === 'history') {
                    const task = state.summaries.find((item) => item.id === id);
                    if (!task) reject('TASK_NOT_FOUND', 'Task not in registry', { id });
                    const assignment = task.record
                        ? db
                              .prepare('SELECT * FROM assignments WHERE assignment_id = ?')
                              .get(task.record.assignmentId)
                        : null;
                    data =
                        command === 'show'
                            ? {
                                  ...target,
                                  task,
                                  assignment: assignment
                                      ? {
                                            assignmentId: assignment.assignment_id,
                                            taskId: assignment.task_id,
                                            workspace: assignment.workspace,
                                            mode: assignment.mode,
                                            createdAt: assignment.created_at,
                                            endedAt: assignment.ended_at,
                                            ...JSON.parse(assignment.definition_json),
                                        }
                                      : null,
                              }
                            : {
                                  ...target,
                                  taskId: id,
                                  transitions: db
                                      .prepare(
                                          'SELECT * FROM transitions WHERE task_id = ? ORDER BY sequence',
                                      )
                                      .all(id)
                                      .map((row) =>
                                          Object.assign(JSON.parse(row.payload_json), {
                                              sequence: row.sequence,
                                              assignmentId: row.assignment_id,
                                              revision: row.revision,
                                              operation: row.operation,
                                              at: row.created_at,
                                          }),
                                      ),
                                  evidence: db
                                      .prepare(
                                          'SELECT e.* FROM evidence e JOIN assignments a ON a.assignment_id = e.assignment_id WHERE a.task_id = ? ORDER BY e.rowid',
                                      )
                                      .all(id)
                                      .map((row) => ({
                                          evidenceId: row.evidence_id,
                                          assignmentId: row.assignment_id,
                                          digest: row.digest,
                                          payload: JSON.parse(row.payload_json),
                                          at: row.created_at,
                                      })),
                              };
                }
                if (command === 'validate') {
                    if (state.diagnostics.length)
                        reject('INVALID_REGISTRY', 'State requires reconciliation', {
                            diagnostics: state.diagnostics,
                        });
                    data = { ...target, valid: true, diagnostics: [] };
                }
                hooks.beforeQueryReturn?.();
                if (git.commit(meta.observationRef) !== targetCommit)
                    reject('TARGET_CHANGED', 'Observed target moved during query', {
                        targetCommit,
                    });
                if (meta.observedTargetCommit !== targetCommit)
                    checkpoint = {
                        targetCommit,
                        targetRef: meta.targetRef,
                        observationRef: meta.observationRef,
                    };
                return data;
            });
        } finally {
            store.close();
        }
        if (checkpoint) {
            // The result above is a single read snapshot. Ratchet only the accepted
            // Git observation separately, without changing any task projection.
            // This prevents a later query from silently accepting a target rewind.
            const writer = open();
            try {
                const guard = targetGuard(checkpoint.observationRef, checkpoint.targetCommit, null);
                writer.write((db) => {
                    const current = metadata(db);
                    if (
                        current.targetRef !== checkpoint.targetRef ||
                        current.observationRef !== checkpoint.observationRef ||
                        observe(current) !== checkpoint.targetCommit
                    )
                        reject(
                            'TARGET_CHANGED',
                            'Target/configuration changed before observation checkpoint',
                        );
                    setMetadata(db, 'observedTargetCommit', checkpoint.targetCommit);
                }, guard);
            } finally {
                writer.close();
            }
        }
        return snapshot;
    }
    function mutate(input, executionSpecFile, evidenceBundleFile, legacyAuditFile) {
        if (
            (storageMode === 'operational' || input.command === 'reserve') &&
            !['init', 'migrate'].includes(input.command) &&
            !fs.existsSync(paths.databasePath)
        )
            initialized({});
        const store = open();
        let guard = {};
        try {
            return store.applyRequest(
                { requestId: input.requestId, operation: input.command, payload: input },
                (db) => {
                    const meta = metadata(db);
                    if (input.command === 'init' || input.command === 'migrate') {
                        if (
                            meta.initialized === 'true' ||
                            db.prepare('SELECT count(*) AS count FROM tasks').get().count
                        )
                            reject(
                                'ALREADY_INITIALIZED',
                                'Refusing to overwrite initialized or populated state',
                            );
                        git.validateRef(input.targetRef, true);
                        git.validateRef(input.observationRef);
                        const targetCommit = observe(input);
                        const registry = readRegistry(git, targetCommit);
                        guard = targetGuard(input.observationRef, targetCommit, input.requestId);
                        if (input.command === 'migrate') {
                            const analysis = analyzeMigration(paths, git, input);
                            const originalBeforeCommit = guard.beforeCommit;
                            guard.beforeCommit = () => {
                                originalBeforeCommit();
                                if (legacySources(paths).sourceDigest !== input.sourceDigest)
                                    reject('TARGET_CHANGED', 'Legacy source changed during import');
                                if (legacySources(paths).lockPresent)
                                    reject(
                                        'MIGRATION_REQUIRED',
                                        'Legacy lock appeared during import',
                                    );
                            };
                            return importMigration(db, paths, git, input, analysis);
                        }
                        if (migrationRequired())
                            reject(
                                'MIGRATION_REQUIRED',
                                'Refusing fresh initialization over legacy inputs',
                            );
                        const beforeInitCommit = guard.beforeCommit;
                        guard.beforeCommit = () => {
                            beforeInitCommit();
                            initialized(metadata(db));
                        };
                        setMetadata(db, 'targetRef', input.targetRef);
                        setMetadata(db, 'observationRef', input.observationRef);
                        setMetadata(db, 'observedTargetCommit', targetCommit);
                        setMetadata(db, 'apiVersion', '1.1');
                        setMetadata(db, 'initialized', 'true');
                        return {
                            initialized: true,
                            targetRef: input.targetRef,
                            observationRef: input.observationRef,
                            targetCommit,
                            registryIdentity: registry.registryIdentity,
                            policyIdentity: registry.policyIdentity,
                        };
                    }
                    initialized(meta);
                    const targetCommit = observe(meta);
                    if (input.command === 'reconcile-legacy-completion') {
                        const registry = readRegistry(git, targetCommit),
                            state = stateSnapshot(db, registry, git, targetCommit);
                        const outcome = reconcileLegacyCompletion({
                            db,
                            input,
                            auditFile: legacyAuditFile,
                            git,
                            paths,
                            meta,
                            targetCommit,
                            registry,
                            state,
                        });
                        setMetadata(db, 'observedTargetCommit', targetCommit);
                        guard = targetGuard(meta.observationRef, targetCommit, input.requestId);
                        const before = guard.beforeCommit,
                            after = guard.afterCommit;
                        guard.beforeCommit = () => {
                            before();
                            initialized(metadata(db));
                            outcome.recheck();
                        };
                        guard.afterCommit = () => {
                            after();
                            try {
                                outcome.recheck();
                            } catch (error) {
                                reject(
                                    error.code ?? 'STORAGE_ERROR',
                                    error.message,
                                    {
                                        ...error.details,
                                        committed: true,
                                        requestId: input.requestId,
                                    },
                                    error.exitCode ?? 3,
                                );
                            }
                        };
                        return outcome.response;
                    }
                    if (lifecycleCommands.includes(input.command)) {
                        const registry = readRegistry(git, targetCommit);
                        const state = stateSnapshot(db, registry, git, targetCommit);
                        const outcome = applyLifecycle({
                            db,
                            input,
                            executionSpecFile,
                            evidenceBundleFile,
                            paths,
                            git,
                            meta,
                            targetCommit,
                            state,
                        });
                        setMetadata(db, 'observedTargetCommit', targetCommit);
                        guard = targetGuard(meta.observationRef, targetCommit, input.requestId);
                        const before = guard.beforeCommit;
                        guard.beforeCommit = () => {
                            before();
                            initialized(metadata(db));
                            outcome.recheck();
                        };
                        const after = guard.afterCommit;
                        guard.afterCommit = () => {
                            after();
                            try {
                                outcome.recheck();
                            } catch (error) {
                                reject(
                                    error.code ?? 'STORAGE_ERROR',
                                    error.message,
                                    {
                                        ...error.details,
                                        committed: true,
                                        requestId: input.requestId,
                                    },
                                    error.exitCode ?? 3,
                                );
                            }
                        };
                        return outcome.response;
                    }
                    git.verifySha(input.targetCommit);
                    if (input.targetCommit !== targetCommit)
                        reject('TARGET_CHANGED', 'Reservation target snapshot is stale', {
                            targetCommit,
                        });
                    const registry = readRegistry(git, targetCommit);
                    const state = stateSnapshot(db, registry, git, targetCommit);
                    const task = state.summaries.find((item) => item.id === input.taskId);
                    if (!task)
                        reject('TASK_NOT_FOUND', 'Task not in registry', { taskId: input.taskId });
                    if (!task.eligible) {
                        const first = task.ineligibilityReasons[0];
                        reject(first.code, 'Task is not globally eligible', {
                            reasons: task.ineligibilityReasons,
                        });
                    }
                    if (state.active.some((a) => a.workspace === paths.workspace))
                        reject('WORKTREE_BUSY', 'Caller worktree already has an assignment');
                    const branch = git.branch();
                    if (
                        !branch ||
                        branch === meta.targetRef ||
                        branch === meta.observationRef ||
                        git.commit('HEAD') !== targetCommit
                    )
                        reject(
                            'INVALID_BASELINE',
                            'Reserve from a non-target branch at the exact observed target',
                        );
                    if (git.run('status', '--porcelain=v1', '-z', '--untracked-files=all'))
                        reject('WORKTREE_DIRTY', 'Tracked or untracked worktree changes present');
                    const assignmentId = randomUUID(),
                        revision = task.revision + 1,
                        at = new Date().toISOString();
                    const definition = registry.freezeDefinition(input.taskId);
                    if (input.mode === 'ORCHESTRATED' && !definition.policy?.pullRequestRepository)
                        reject(
                            'TASK_NOT_REFINED',
                            'Orchestrated work requires a trusted pinned PR repository',
                        );
                    const projection = {
                        status: 'IN_PROGRESS',
                        assignmentId,
                        owner: input.owner,
                        mode: input.mode,
                        baseline: targetCommit,
                        branch,
                        effectiveScope: normalizeScopes(definition.task.scope),
                        scopeExtensions: [],
                        requiresReconciliation: false,
                    };
                    persistProjection(db, input.taskId, revision, projection);
                    try {
                        db.prepare('INSERT INTO assignments VALUES (?, ?, ?, ?, ?, ?, NULL)').run(
                            assignmentId,
                            input.taskId,
                            paths.workspace,
                            input.mode,
                            canonicalJson({
                                definition,
                                registryIdentity: registry.registryIdentity,
                                policyIdentity: registry.policyIdentity,
                                baseline: targetCommit,
                                branch,
                                targetRef: meta.targetRef,
                            }),
                            at,
                        );
                    } catch (error) {
                        // Constraints remain a final safety net; scheduling checks run under the same writer lock.
                        assignmentConflict(db, error, input.taskId, paths.workspace);
                    }
                    appendTransition(db, {
                        taskId: input.taskId,
                        assignmentId,
                        revision,
                        operation: 'reserve',
                        payload: { owner: input.owner, mode: input.mode, baseline: targetCommit },
                        at,
                    });
                    setMetadata(db, 'observedTargetCommit', targetCommit);
                    guard = targetGuard(meta.observationRef, targetCommit, input.requestId);
                    const originalBeforeCommit = guard.beforeCommit;
                    guard.beforeCommit = () => {
                        originalBeforeCommit();
                        initialized(metadata(db));
                        if (
                            git.branch() !== branch ||
                            git.commit('HEAD') !== targetCommit ||
                            git.run('status', '--porcelain=v1', '-z', '--untracked-files=all')
                        )
                            reject(
                                'INVALID_BASELINE',
                                'Assigned worktree changed during reservation',
                            );
                    };
                    return {
                        taskId: input.taskId,
                        assignmentId,
                        revision,
                        status: 'IN_PROGRESS',
                        baseline: targetCommit,
                        workspace: paths.workspace,
                        branch,
                        owner: input.owner,
                        mode: input.mode,
                        definition,
                        registryIdentity: registry.registryIdentity,
                        policyIdentity: registry.policyIdentity,
                    };
                },
                {
                    verifyReplay: (db, receipt) => {
                        if (input.command === 'reconcile-legacy-completion')
                            verifyLegacyAuditReplay(db, receipt, legacyAuditFile);
                        else verifyBundleReplay(db, receipt, evidenceBundleFile);
                    },
                    beforeCommit: () => guard.beforeCommit?.(),
                    afterCommit: () => guard.afterCommit?.(),
                },
            );
        } finally {
            store.close();
        }
    }
    return {
        paths,
        execute(
            command,
            {
                input,
                id,
                dryRun = false,
                targetRef,
                observationRef,
                executionSpecFile,
                evidenceBundleFile,
                legacyAuditFile,
            } = {},
        ) {
            if (!CAPABILITIES.includes(command))
                reject('INVALID_ARGUMENT', 'Unknown or unimplemented command', { command }, 2);
            if (command === 'migrate' && dryRun)
                return analyzeMigration(paths, git, { targetRef, observationRef }).report;
            if (evidenceBundleFile && ![...humanCommands, 'resume'].includes(command))
                reject('INVALID_ARGUMENT', 'This command does not accept --evidence-bundle', {}, 2);
            if (legacyAuditFile && command !== 'reconcile-legacy-completion')
                reject(
                    'INVALID_ARGUMENT',
                    '--legacy-audit is only valid for legacy reconciliation',
                    {},
                    2,
                );
            if (executionSpecFile && !resultCommands.includes(command))
                reject(
                    'INVALID_ARGUMENT',
                    '--execution-spec is only valid for result-consuming mutations',
                    {},
                    2,
                );
            if (Object.hasOwn(inputs, command))
                return mutate(
                    parse(inputs[command], input),
                    executionSpecFile,
                    evidenceBundleFile,
                    legacyAuditFile,
                );
            return query(command, id);
        },
    };
}
