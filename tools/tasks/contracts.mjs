import { z } from 'zod';
import path from 'node:path';
import { StorageError } from './storage.mjs';
import { lifecycleInputs, legacyCompletionAuditMutationSchema } from './execution-contracts.mjs';

export class TaskError extends StorageError {
    constructor(code, message, details = {}, exitCode) {
        super(code, message);
        this.name = 'TaskError';
        this.code = code;
        this.details = details;
        this.exitCode =
            exitCode ??
            (['INVALID_ARGUMENT', 'UNSUPPORTED_VERSION'].includes(code)
                ? 2
                : ['STORAGE_ERROR', 'STORAGE_BUSY', 'GIT_ERROR'].includes(code)
                  ? 3
                  : 1);
        this.retryable = code === 'STORAGE_BUSY';
    }
}
export const reject = (code, message, details, exitCode) => {
    throw new TaskError(code, message, details, exitCode);
};
export const text = z.string().min(1);
export const sha = z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/);
export const relativePath = text.refine(
    (s) =>
        !s.startsWith('/') &&
        !/^[A-Za-z]:/.test(s) &&
        !s.includes('\\') &&
        !Array.from(s).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) &&
        s.split('/').every((p) => p && p !== '.' && p !== '..' && p.toLowerCase() !== '.git'),
    'Expected canonical repository-relative POSIX path',
);
export const authorization = z.strictObject({
    interventionId: text.nullable(),
    authorizedBy: z.strictObject({ role: z.literal('HUMAN'), id: text }),
    authorizedAt: z.iso.datetime(),
    reason: text,
});
// z.record omits __proto__; IDs are opaque, so validate each own entry without
// dropping that legitimate key or silently changing preserved legacy records.
function recordOf(valueSchema) {
    return z.unknown().superRefine((value, context) => {
        if (
            !value ||
            typeof value !== 'object' ||
            Array.isArray(value) ||
            ![Object.prototype, null].includes(Object.getPrototypeOf(value))
        ) {
            context.addIssue({ code: 'custom', message: 'Expected a JSON record' });
            return;
        }
        for (const [key, entry] of Object.entries(value)) {
            if (!text.safeParse(key).success || !valueSchema.safeParse(entry).success)
                context.addIssue({ code: 'custom', path: [key], message: 'Invalid record entry' });
        }
    });
}
const refs = { targetRef: text, observationRef: text };
export const inputs = {
    ...lifecycleInputs,
    'reconcile-legacy-completion': legacyCompletionAuditMutationSchema,
    init: z.strictObject({ command: z.literal('init'), requestId: text, ...refs }),
    reserve: z.strictObject({
        command: z.literal('reserve'),
        requestId: text,
        taskId: text,
        owner: text,
        mode: z.enum(['MANUAL', 'ORCHESTRATED']),
        targetCommit: sha,
    }),
    migrate: z.strictObject({
        command: z.literal('migrate'),
        requestId: text,
        ...refs,
        sourceDigest: z.string().regex(/^[a-f0-9]{64}$/),
        authorization,
        reconciliation: z.array(
            z.strictObject({
                taskId: text,
                decision: z.enum(['PRESERVE_COMPLETED', 'HOLD_BLOCKED', 'PRESERVE_ACTIVE_PHASE']),
                reason: text,
                evidenceRefs: z.array(text),
            }),
        ),
    }),
};
export const registrySchema = z.strictObject({
    version: z.literal(1),
    tasks: z.array(
        z.strictObject({
            id: text,
            title: text,
            dependencies: z.array(text),
            scope: z.array(relativePath).min(1),
            priority: z.number().int().nonnegative(),
            spec: relativePath.nullable(),
        }),
    ),
});
// Development policy mapping, deliberately not installed for any product task.
// Profile selection, check catalogs and criterion anchors are target-pinned; no inference from candidate claims.
const checks = z.strictObject({
    implementation: z.array(text).min(1),
    review: z.array(text).min(1),
    integrationValidation: z.array(text).min(1),
});
export const policySchema = z.strictObject({
    schemaVersion: z.literal(1),
    status: z.literal('APPROVED'),
    pullRequestRepository: z
        .string()
        .regex(/^[^/\s]+\/[^/\s]+$/)
        .optional(),
    profiles: recordOf(checks),
    tasks: recordOf(
        z.strictObject({
            profiles: z.array(text).min(1),
            visualApprovalRequired: z.boolean(),
            additionalChecks: z
                .strictObject({
                    implementation: z.array(text),
                    review: z.array(text),
                    integrationValidation: z.array(text),
                })
                .optional(),
        }),
    ),
    checks: recordOf(
        z.strictObject({
            id: text,
            required: z.boolean(),
            commandKind: z.enum(['EXECUTABLE', 'ASSESSMENT']),
            command: text.nullable(),
            allowNotApplicable: z.boolean(),
            applicabilityProofRule: text.nullable(),
            applicabilityContext: z.strictObject({ project: text, target: text }).optional(),
            description: text,
        }),
    ).optional(),
    specDigests: recordOf(z.string().regex(/^[a-f0-9]{64}$/)).optional(),
    criteria: recordOf(
        z
            .array(
                z.strictObject({
                    id: text,
                    description: text,
                    required: z.boolean(),
                    reference: text,
                    requiredPhases: z
                        .array(z.enum(['implementation', 'review', 'integrationValidation']))
                        .min(1)
                        .optional(),
                }),
            )
            .min(1),
    ).optional(),
});
export const legacyRecordSchema = z
    .object({
        status: z.enum(['COMPLETED', 'IN_PROGRESS', 'IMPLEMENTED', 'IN_REVIEW', 'BLOCKED']),
        worktree: text.refine(
            (value) => path.isAbsolute(value),
            'Expected absolute legacy worktree path',
        ),
        baseline: sha,
        owner: text,
        at: z.iso.datetime(),
        commit: sha.optional(),
        candidate: sha.optional(),
        evidence: text.optional(),
        review: text.optional(),
        scopeExtensions: z
            .array(
                z.strictObject({
                    paths: z.array(relativePath).min(1),
                    reason: text,
                    at: z.iso.datetime(),
                    targetCommit: sha,
                }),
            )
            .optional(),
    })
    .passthrough(); // Retain all original v1 fields; never infer approval from text.
export const projectionSchema = z
    .object({
        status: z.enum([
            'IN_PROGRESS',
            'IMPLEMENTED',
            'IN_REVIEW',
            'CHANGES_REQUESTED',
            'REVIEW_APPROVED',
            'INTEGRATED',
            'BLOCKED',
            'COMPLETED',
            'RELEASED',
        ]),
        assignmentId: text,
        owner: text,
        mode: z.enum(['MANUAL', 'ORCHESTRATED']),
        baseline: sha,
        branch: text.nullable(),
        effectiveScope: z.array(relativePath).min(1),
        scopeExtensions: z.array(z.unknown()),
        requiresReconciliation: z.boolean(),
        validatedCommit: sha.nullable().optional(),
    })
    .passthrough();
export const legacyStateSchema = z.strictObject({
    target: text,
    records: recordOf(legacyRecordSchema),
});
export const legacyReleaseSchema = z.strictObject({
    id: text,
    record: legacyRecordSchema,
    reason: text,
});

export function parse(schema, value, code = 'INVALID_ARGUMENT') {
    const result = schema.safeParse(value);
    if (!result.success)
        reject(
            code,
            'Input validation failed',
            { issues: result.error.issues },
            code === 'INVALID_ARGUMENT' ? 2 : code === 'STORAGE_ERROR' ? 3 : 1,
        );
    // These schemas validate only (no coercions/defaults/transforms). Preserve the
    // original JSON, including all legacy passthrough fields and opaque keys.
    return value;
}
export function parseJson(source, code = 'INVALID_ARGUMENT') {
    try {
        return JSON.parse(source);
    } catch (error) {
        reject(
            code,
            'Malformed JSON',
            { reason: error.message },
            code === 'INVALID_ARGUMENT' ? 2 : code === 'STORAGE_ERROR' ? 3 : 1,
        );
    }
}
export function normalizeScopes(scopes) {
    return [
        ...new Set(scopes.map((scope) => parse(relativePath, scope, 'INVALID_REGISTRY'))),
    ].toSorted();
}
export function assertUnambiguousPaths(paths) {
    const prefixes = new Map();
    for (const file of paths) {
        const parts = file.split('/');
        for (let i = 1; i <= parts.length; i++) {
            const prefix = parts.slice(0, i).join('/'),
                folded = prefix.toLowerCase();
            if (prefixes.has(folded) && prefixes.get(folded) !== prefix)
                reject('INVALID_REGISTRY', 'Ambiguous scope casing', {
                    paths: [prefixes.get(folded), prefix],
                });
            prefixes.set(folded, prefix);
        }
    }
}
export const overlaps = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
export const success = (command, data) => ({ apiVersion: '1.1', ok: true, command, data });
export function failure(command, error) {
    const code = error instanceof StorageError ? error.code : 'STORAGE_ERROR';
    const operational = ['STORAGE_ERROR', 'STORAGE_BUSY', 'GIT_ERROR'].includes(code);
    return {
        envelope: {
            apiVersion: '1.1',
            ok: false,
            command,
            error: {
                code,
                message: error instanceof Error ? error.message : 'Unexpected failure',
                retryable: code === 'STORAGE_BUSY',
                details: error?.details ?? {},
            },
        },
        exitCode:
            error?.exitCode ??
            (operational
                ? 3
                : code === 'INVALID_ARGUMENT' || code === 'UNSUPPORTED_VERSION'
                  ? 2
                  : 1),
    };
}
