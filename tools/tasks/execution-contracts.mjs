import fs from 'node:fs';
import { z } from 'zod';

// Compile the checked-in approved wire schemas, including conditional/allOf rules
// which must not be silently discarded. This deliberately supports only their
// vocabulary; unknown keywords/references fail during startup, not open at runtime.
const names = [
    'common',
    'cli',
    'execution-spec',
    'execution-result',
    'human-intervention',
    'evidence-bundle',
    'legacy-completion-audit',
];
const documents = Object.fromEntries(
    names.map((name) => [
        name + '.schema.json',
        JSON.parse(
            fs.readFileSync(new URL(`./schemas/${name}.schema.json`, import.meta.url), 'utf8'),
        ),
    ]),
);
const allowed = new Set([
    '$schema',
    '$id',
    '$defs',
    'title',
    'description',
    '$ref',
    'type',
    'properties',
    'required',
    'additionalProperties',
    'items',
    'minItems',
    'minimum',
    'minLength',
    'pattern',
    'format',
    'const',
    'enum',
    'allOf',
    'anyOf',
    'oneOf',
    'not',
    'if',
    'then',
]);
const cache = new WeakMap();
export function compileWireSchema(schema, file = 'cli.schema.json') {
    if (cache.has(schema)) return cache.get(schema);
    for (const key of Object.keys(schema))
        if (!allowed.has(key)) throw new Error(`Unsupported wire-schema keyword: ${key}`);
    if (schema.$ref) {
        const [name, pointer] = schema.$ref.split('#');
        const document = documents[name || file];
        if (!document) throw new Error('Unknown wire-schema document');
        const referred = pointer
            ? pointer
                  .split('/')
                  .slice(1)
                  .reduce(
                      (value, key) => value?.[key.replaceAll('~1', '/').replaceAll('~0', '~')],
                      document,
                  )
            : document;
        if (!referred) throw new Error('Unknown wire-schema reference');
        const result = compileWireSchema(referred, name || file);
        cache.set(schema, result);
        return result;
    }
    let base = z.unknown();
    if (schema.type === 'string') {
        base = z.string();
        if (schema.minLength !== undefined) base = base.min(schema.minLength);
        if (schema.pattern) base = base.regex(new RegExp(schema.pattern));
        if (schema.format) {
            if (schema.format !== 'date-time') throw new Error('Unsupported wire-schema format');
            base = base.refine(
                (value) => z.iso.datetime({ offset: true }).safeParse(value).success,
            );
        }
    } else if (schema.type === 'integer' || schema.type === 'number') {
        base = z.number();
        if (schema.type === 'integer') base = base.int();
        if (schema.minimum !== undefined) base = base.min(schema.minimum);
    } else if (schema.type === 'boolean') base = z.boolean();
    else if (schema.type === 'null') base = z.null();
    else if (schema.type && !['object', 'array'].includes(schema.type))
        throw new Error('Unsupported wire-schema type');
    const conditions = [];
    if (schema.type === 'object' || schema.properties || schema.required) {
        const shape = Object.fromEntries(
            Object.entries(schema.properties ?? {}).map(([key, value]) => [
                key,
                (schema.required ?? []).includes(key)
                    ? compileWireSchema(value, file)
                    : compileWireSchema(value, file).optional(),
            ]),
        );
        if ((schema.required ?? []).some((key) => !Object.hasOwn(shape, key)))
            throw new Error('Unsupported required-only schema');
        const object =
            schema.additionalProperties === false ? z.strictObject(shape) : z.looseObject(shape);
        conditions.push((value) =>
            schema.type === 'object' ||
            (value !== null && typeof value === 'object' && !Array.isArray(value))
                ? object.safeParse(value).success
                : true,
        );
    }
    if (schema.type === 'array') {
        base = z.array(compileWireSchema(schema.items ?? {}, file));
        if (schema.minItems !== undefined) base = base.min(schema.minItems);
    }
    if (Object.hasOwn(schema, 'const')) conditions.push((value) => value === schema.const);
    if (schema.enum) conditions.push((value) => schema.enum.includes(value));
    if (schema.allOf) {
        const parts = schema.allOf.map((part) => compileWireSchema(part, file));
        conditions.push((value) => parts.every((part) => part.safeParse(value).success));
    }
    for (const keyword of ['anyOf', 'oneOf'])
        if (schema[keyword]) {
            const parts = schema[keyword].map((part) => compileWireSchema(part, file));
            conditions.push((value) => {
                const count = parts.filter((part) => part.safeParse(value).success).length;
                return keyword === 'oneOf' ? count === 1 : count > 0;
            });
        }
    if (schema.not) {
        const negative = compileWireSchema(schema.not, file);
        conditions.push((value) => !negative.safeParse(value).success);
    }
    if (schema.if) {
        const when = compileWireSchema(schema.if, file),
            then = compileWireSchema(schema.then ?? {}, file);
        conditions.push((value) => !when.safeParse(value).success || then.safeParse(value).success);
    }
    const result = base.superRefine((value, context) => {
        if (!conditions.every((condition) => condition(value)))
            context.addIssue({ code: 'custom', message: 'Approved wire-schema constraint failed' });
    });
    cache.set(schema, result);
    return result;
}
export const executionSpecSchema = compileWireSchema(
    documents['execution-spec.schema.json'],
    'execution-spec.schema.json',
);
export const executionResultSchema = compileWireSchema(
    documents['execution-result.schema.json'],
    'execution-result.schema.json',
);
export const lifecycleCommands = [
    'implemented',
    'start-review',
    'request-changes',
    'approve-review',
    'resume',
    'invalidate-review',
    'integrated',
    'complete',
    'block',
    'extend-scope',
    'waive-finding',
    'approve-design',
    'request-human-changes',
    'release',
    'record-repair',
    'reconcile-revert',
];
export const resultCommands = ['implemented', 'request-changes', 'approve-review', 'complete'];
export const lifecycleInputs = Object.fromEntries(
    documents['cli.schema.json'].oneOf
        .filter((entry) => lifecycleCommands.includes(entry.properties?.command?.const))
        .map((entry) => [entry.properties.command.const, compileWireSchema(entry)]),
);
export const humanInterventionSchema = compileWireSchema(
    documents['human-intervention.schema.json'],
    'human-intervention.schema.json',
);
export const evidenceBundleSchema = compileWireSchema(
    documents['evidence-bundle.schema.json'],
    'evidence-bundle.schema.json',
);
export const legacyCompletionAuditSchema = compileWireSchema(
    documents['legacy-completion-audit.schema.json'],
    'legacy-completion-audit.schema.json',
);
export const legacyCompletionAuditMutationSchema = compileWireSchema(
    documents['legacy-completion-audit.schema.json'].$defs.mutation,
    'legacy-completion-audit.schema.json',
);
export const legacyCompletionAuditCheckReportSchema = compileWireSchema(
    documents['legacy-completion-audit.schema.json'].$defs.checkReport,
    'legacy-completion-audit.schema.json',
);
export const wireDocuments = documents;
