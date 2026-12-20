import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { human, coordinator } from './lifecycle.mjs';
import { mutationReference } from '../human-evidence.mjs';
import { git } from './repository.mjs';

export function humanInput(f, command, extra = {}) {
    const shown = f.view();
    return {
        command,
        taskId: 'A',
        requestId: randomUUID(),
        assignmentId: shown.task.record.assignmentId,
        expectedRevision: shown.task.revision,
        actor: f.mode === 'ORCHESTRATED' ? coordinator : human,
        ...extra,
    };
}
export function writeBundle(
    f,
    input,
    {
        type = 'UNEXPECTED_CHANGE',
        executions = [],
        repairDesignApprovals = [],
        safety: safetyEvidence = null,
        restoration = null,
        decide = true,
        mutate,
    } = {},
) {
    const auth = input.authorization ?? input.resolution;
    const record = f.view().task.record;
    const context = {
        taskId: input.taskId,
        assignmentId: input.assignmentId,
        taskRevision: input.expectedRevision,
        candidateCommit: record.candidateCommit ?? record.predecessorCandidate ?? null,
        executionId: record.block?.executionContext?.executionId ?? null,
        attemptId: record.block?.executionContext?.attemptId ?? null,
    };
    const decision = decide
        ? {
              schemaVersion: 1,
              interventionId: auth.interventionId,
              revision: 1,
              status: 'DECIDED',
              context: structuredClone(context),
              request: {
                  type,
                  summary: 'Synthetic fixture human decision',
                  description: 'Synthetic fixture only',
                  impact: 'Fixture progression',
                  requestedPaths: input.paths ?? [],
                  alternatives: [],
                  recommendation: null,
                  references: [mutationReference(input)],
              },
              createdAt: auth.authorizedAt,
              resolution: {
                  decision: input.command,
                  reason: auth.reason,
                  authorizedPaths: input.paths ?? [],
                  authorizedFindingIds: input.findingId ? [input.findingId] : [],
                  authorization: structuredClone(auth),
                  context: structuredClone(context),
                  expectedInterventionRevision: 1,
              },
          }
        : null;
    const bundle = {
        schemaVersion: 1,
        mutation: structuredClone(input),
        decision,
        executions,
        repairDesignApprovals,
        safety: safetyEvidence,
        restoration,
    };
    mutate?.(bundle);
    const file = path.join(f.temporary, randomUUID() + '-bundle.json');
    fs.writeFileSync(file, JSON.stringify(bundle), { mode: 0o600 });
    return { file, bundle };
}
export function authorization() {
    return {
        interventionId: randomUUID(),
        authorizedBy: { role: 'HUMAN', id: 'fixture-human' },
        authorizedAt: new Date().toISOString(),
        reason: 'Explicit synthetic fixture authorization',
    };
}
export function humanAction(f, command, extra, options = {}) {
    const input = humanInput(f, command, {
        authorization: authorization(),
        reason: 'Synthetic fixture action',
        ...extra,
    });
    const captured = writeBundle(f, input, options);
    return {
        input,
        ...captured,
        apply: (serviceOptions = {}) =>
            f
                .service(f.repository, serviceOptions)
                .execute(command, { input, evidenceBundleFile: captured.file }),
    };
}
export function block(f, reasonCode = 'MANUAL_INTERVENTION_REQUIRED', extra = {}) {
    const input = humanInput(f, 'block', {
        block: {
            reasonCode,
            description: 'Synthetic functional blocker',
            requiresHuman: true,
            resumeCondition: {
                type: 'HUMAN_RESOLVED',
                description: 'Explicit fixture resolution',
                paths: [],
            },
            interventionId: null,
        },
        observedIntegration: null,
        ...extra,
    });
    return f.service().execute('block', { input });
}
export function resume(f, options = {}) {
    const input = humanInput(f, 'resume', {
        reason: 'Synthetic resolution',
        resolution: authorization(),
    });
    const captured = writeBundle(f, input, options);
    return {
        input,
        ...captured,
        apply: (serviceOptions = {}) =>
            f
                .service(f.repository, serviceOptions)
                .execute('resume', { input, evidenceBundleFile: captured.file }),
    };
}
export function safety(f, overrides = {}) {
    const record = f.view().task.record;
    return {
        workers: 'CONFIRMED_STOPPED',
        source: 'Synthetic manual complete inventory',
        evidenceRefs: ['fixture-stop-proof'],
        sourceHead: git(f.one, 'rev-parse', 'HEAD'),
        sourceBranch: record.branch,
        prInventoryComplete: true,
        pullRequests: record.pullRequest
            ? [{ ...record.pullRequest, state: 'CLOSED' }].map(
                  ({ draft: _draft, ...entry }) => entry,
              )
            : [],
        ...overrides,
    };
}
export const safeRelease = {
    workersCannotInterfere: true,
    effectsReconciled: true,
    openPullRequestsResolved: true,
    noPendingIntegration: true,
    summary: 'Synthetic complete disposition, not actual provider verification',
};
export function durableState(f) {
    const store = f.store();
    try {
        return store.read((db) =>
            Object.fromEntries(
                ['tasks', 'assignments', 'evidence', 'transitions', 'requests'].map((table) => [
                    table,
                    db.prepare(`SELECT * FROM ${table}`).all(),
                ]),
            ),
        );
    } finally {
        store.close();
    }
}
