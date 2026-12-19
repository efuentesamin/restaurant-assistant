import { canonicalJson } from './storage.mjs';
import { assertFrozen } from './git-context.mjs';
import {
    normalizeScopes,
    overlaps,
    reject,
    parse,
    parseJson,
    projectionSchema,
    assertUnambiguousPaths,
} from './contracts.mjs';

export const metadata = (db) =>
    Object.fromEntries(
        db
            .prepare('SELECT key, value FROM metadata')
            .all()
            .map((row) => [row.key, row.value]),
    );
export const setMetadata = (db, key, value) =>
    db
        .prepare(
            'INSERT INTO metadata VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        )
        .run(key, String(value));
export function stateSnapshot(db, registry, git, targetCommit) {
    const rows = db.prepare('SELECT * FROM tasks').all();
    const tasks = new Map(
        rows.map((row) => [
            row.task_id,
            {
                ...parse(
                    projectionSchema,
                    parseJson(row.projection_json, 'STORAGE_ERROR'),
                    'STORAGE_ERROR',
                ),
                id: row.task_id,
                revision: row.revision,
            },
        ]),
    );
    const active = db.prepare('SELECT * FROM assignments WHERE ended_at IS NULL').all();
    const allAssignments = db.prepare('SELECT * FROM assignments').all();
    const diagnostics = [];
    for (const [id, task] of tasks) {
        if (!registry.byId.has(id))
            reject('INVALID_REGISTRY', 'Registry removed a recorded task', { id });
        const historyRevision = db
            .prepare('SELECT max(revision) AS revision FROM transitions WHERE task_id = ?')
            .get(id).revision;
        if (historyRevision !== task.revision)
            reject('STORAGE_ERROR', 'Projection/history revision mismatch', { id }, 3);
        const assignment = allAssignments.find((a) => a.assignment_id === task.assignmentId);
        if (!assignment || assignment.task_id !== id)
            reject('STORAGE_ERROR', 'Projection/assignment identity mismatch', { id }, 3);
        if (
            task.status !== 'COMPLETED' &&
            task.status !== 'RELEASED' &&
            assignment.ended_at !== null
        )
            reject('STORAGE_ERROR', 'Active task has ended assignment', { id }, 3);
        if (
            (task.status === 'COMPLETED' || task.status === 'RELEASED') &&
            assignment.ended_at === null
        )
            reject('STORAGE_ERROR', 'Inactive task has active assignment', { id }, 3);
        if (
            task.status === 'COMPLETED' &&
            (!task.validatedCommit || !git.ancestor(task.validatedCommit, targetCommit))
        )
            diagnostics.push({
                code: 'DEPENDENCY_INVALIDATED',
                taskId: id,
                reason: 'Legacy/completed commit is not an ancestor of target',
            });
        if (task.requiresReconciliation)
            diagnostics.push({ code: 'LEGACY_RECONCILIATION_REQUIRED', taskId: id });
    }
    for (const assignment of active) {
        assertFrozen(registry, assignment);
        const projection = tasks.get(assignment.task_id);
        if (projection) {
            const frozen = JSON.parse(assignment.definition_json);
            const effective = effectiveLegacyScope(frozen.definition.task, projection);
            if (canonicalJson(effective) !== canonicalJson(projection.effectiveScope))
                reject(
                    'STORAGE_ERROR',
                    'Projection scope differs from frozen scope/extensions',
                    { taskId: assignment.task_id },
                    3,
                );
        }
        if (!projection || projection.assignmentId !== assignment.assignment_id)
            reject(
                'STORAGE_ERROR',
                'Orphan active assignment',
                { assignmentId: assignment.assignment_id },
                3,
            );
    }
    assertUnambiguousPaths([
        ...registry.tasks.flatMap((task) => task.scope),
        ...active.flatMap((assignment) => tasks.get(assignment.task_id).effectiveScope),
    ]);
    for (let i = 0; i < active.length; i++)
        for (let j = i + 1; j < active.length; j++) {
            const a = tasks.get(active[i].task_id),
                b = tasks.get(active[j].task_id);
            if (a.effectiveScope.some((p) => b.effectiveScope.some((q) => overlaps(p, q))))
                reject('SCOPE_CONFLICT', 'Persisted assignments overlap', { tasks: [a.id, b.id] });
        }
    const completionMemo = new Map();
    const done = (id) => {
        if (completionMemo.has(id)) return completionMemo.get(id);
        const task = tasks.get(id);
        const completed = !!(
            task?.status === 'COMPLETED' &&
            !task.requiresReconciliation &&
            task.validatedCommit &&
            git.ancestor(task.validatedCommit, targetCommit) &&
            registry.byId.get(id).dependencies.every(done)
        );
        completionMemo.set(id, completed);
        return completed;
    };
    const summaries = registry.tasks.map((definition) => {
        const task = tasks.get(definition.id);
        const reasons = [];
        if (!definition.spec)
            reasons.push({ code: 'TASK_NOT_REFINED', reason: 'No task specification' });
        if (!registry.freezeDefinition(definition.id).policy)
            reasons.push({
                code: 'TASK_NOT_REFINED',
                reason: 'No approved validation-policy mapping',
            });
        if (task && task.status !== 'RELEASED')
            reasons.push({ code: 'ALREADY_ASSIGNED', status: task.status });
        const dependencies = definition.dependencies.filter((id) => !done(id));
        if (dependencies.length)
            reasons.push({ code: 'DEPENDENCIES_NOT_COMPLETED', taskIds: dependencies });
        const conflicts = active.filter(
            (a) =>
                a.task_id !== definition.id &&
                definition.scope.some((p) =>
                    tasks.get(a.task_id).effectiveScope.some((q) => overlaps(p, q)),
                ),
        );
        if (conflicts.length)
            reasons.push({ code: 'SCOPE_CONFLICT', taskIds: conflicts.map((a) => a.task_id) });
        return {
            ...definition,
            status:
                task && task.status !== 'RELEASED'
                    ? task.status
                    : reasons.length
                      ? 'PENDING'
                      : 'READY',
            revision: task?.revision ?? 0,
            eligible: reasons.length === 0,
            ineligibilityReasons: reasons,
            effectiveScope:
                task && task.status !== 'RELEASED' ? task.effectiveScope : definition.scope,
            record: task ?? null,
        };
    });
    return { tasks, active, summaries, diagnostics };
}

export function assertAssignmentRevision(db, taskId, assignmentId, expectedRevision) {
    const row = db.prepare('SELECT * FROM tasks WHERE task_id = ?').get(taskId);
    if (!row) reject('TASK_NOT_FOUND', 'No persisted task', { taskId });
    if (JSON.parse(row.projection_json).assignmentId !== assignmentId)
        reject('ASSIGNMENT_MISMATCH', 'Obsolete assignment', { taskId });
    if (row.revision !== expectedRevision)
        reject('REVISION_CONFLICT', 'Obsolete revision', {
            taskId,
            expectedRevision,
            actualRevision: row.revision,
        });
    return row;
}

export function assignmentConflict(db, error, taskId, workspace) {
    if (error.errcode === 2067 || error.errcode === 1555) {
        if (
            db
                .prepare(
                    'SELECT assignment_id FROM assignments WHERE task_id = ? AND ended_at IS NULL',
                )
                .get(taskId)
        )
            reject('ALREADY_ASSIGNED', 'Task already has an active assignment', { taskId });
        if (
            db
                .prepare(
                    'SELECT assignment_id FROM assignments WHERE workspace = ? AND ended_at IS NULL',
                )
                .get(workspace)
        )
            reject('WORKTREE_BUSY', 'Workspace already has an active assignment', { workspace });
    }
    throw error;
}

export function persistProjection(db, id, revision, projection) {
    const existing = db.prepare('SELECT revision FROM tasks WHERE task_id = ?').get(id);
    if (existing)
        db.prepare('UPDATE tasks SET revision = ?, projection_json = ? WHERE task_id = ?').run(
            revision,
            canonicalJson(projection),
            id,
        );
    else
        db.prepare('INSERT INTO tasks VALUES (?, ?, ?)').run(
            id,
            revision,
            canonicalJson(projection),
        );
}
export function appendTransition(db, { taskId, assignmentId, revision, operation, payload, at }) {
    db.prepare(
        'INSERT INTO transitions (task_id, assignment_id, revision, operation, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(taskId, assignmentId, revision, operation, canonicalJson(payload), at);
}
export function effectiveLegacyScope(definition, record) {
    return normalizeScopes([
        ...definition.scope,
        ...(record.scopeExtensions ?? []).flatMap((extension) => extension.paths),
    ]);
}
