import { canonicalJson } from './storage.mjs';
import { createHash } from 'node:crypto';
import { reject } from './contracts.mjs';

export const phases = ['implementation', 'review', 'integrationValidation'];
export function resolvePolicy(policy, task, specContent) {
    const mapping = policy && Object.hasOwn(policy.tasks, task.id) ? policy.tasks[task.id] : null;
    if (
        !mapping ||
        !specContent ||
        !policy.checks ||
        !policy.criteria ||
        !Object.hasOwn(policy.criteria, task.id)
    )
        return null;
    if (
        !policy.specDigests ||
        !Object.hasOwn(policy.specDigests, task.id) ||
        policy.specDigests[task.id] !== createHash('sha256').update(specContent).digest('hex')
    )
        return null;
    const criteria = policy.criteria[task.id];
    if (
        new Set(criteria.map((criterion) => criterion.id)).size !== criteria.length ||
        !criteria.some((criterion) => criterion.required)
    )
        reject('INVALID_REGISTRY', 'Missing/duplicated required criterion identities', {
            taskId: task.id,
        });
    for (const criterion of criteria)
        if (
            criterion.requiredPhases &&
            (!criterion.required ||
                new Set(criterion.requiredPhases).size !== criterion.requiredPhases.length)
        )
            reject('INVALID_REGISTRY', 'Contradictory/duplicated criterion phase requirements');
    if (
        phases.some(
            (phase) =>
                !criteria.some(
                    (criterion) =>
                        criterion.required &&
                        (!criterion.requiredPhases || criterion.requiredPhases.includes(phase)),
                ),
        )
    )
        reject('INVALID_REGISTRY', 'Every phase requires mandatory criteria');
    for (const criterion of criteria)
        if (!specContent?.includes(criterion.reference))
            reject('INVALID_REGISTRY', 'Criterion reference not in pinned task specification', {
                taskId: task.id,
                criterionId: criterion.id,
            });
    const requirements = Object.fromEntries(
        phases.map((phase) => {
            const ids = [
                ...mapping.profiles.flatMap((profile) => policy.profiles[profile][phase]),
                ...(mapping.additionalChecks?.[phase] ?? []),
            ];
            const entries = [...new Set(ids)].toSorted().map((id) => {
                if (!Object.hasOwn(policy.checks, id))
                    reject('INVALID_REGISTRY', 'Unknown validation check', { id });
                const check = policy.checks[id];
                if (
                    check.id !== id ||
                    (check.applicabilityProofRule === 'NO_CONFIGURED_TARGET' &&
                        !check.applicabilityContext) ||
                    (check.applicabilityContext &&
                        check.applicabilityProofRule !== 'NO_CONFIGURED_TARGET') ||
                    (check.commandKind === 'EXECUTABLE') !== (check.command !== null) ||
                    (!check.allowNotApplicable && check.applicabilityProofRule !== null) ||
                    (check.allowNotApplicable &&
                        !['NO_AFFECTED_PROJECTS', 'NO_CONFIGURED_TARGET'].includes(
                            check.applicabilityProofRule,
                        ))
                )
                    reject('INVALID_REGISTRY', 'Invalid/unsupported check definition', { id });
                return check;
            });
            if (!entries.some((check) => check.required))
                reject('INVALID_REGISTRY', 'Every phase requires mandatory checks', { phase });
            return [phase, entries];
        }),
    );
    return { criteria, requirements };
}
export function specCriteria(resolved, phase) {
    return resolved.criteria.map(({ reference: _reference, requiredPhases, ...criterion }) => ({
        ...criterion,
        required: criterion.required && (!requiredPhases || requiredPhases.includes(phase)),
    }));
}
export function specRequirements(resolved, phase) {
    return resolved.requirements[phase].map(
        ({ command: _command, applicabilityContext: _context, ...requirement }) => requirement,
    );
}
export function expectedCommand(template, baseline, commit) {
    return template === null
        ? null
        : template.replaceAll('{baseline}', baseline).replaceAll('{commit}', commit);
}
export const equalJson = (a, b) => canonicalJson(a) === canonicalJson(b);
