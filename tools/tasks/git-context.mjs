import { spawnSync } from 'node:child_process';
import { canonicalJson } from './storage.mjs';
import { resolvePolicy } from './validation-policy.mjs';
import {
    parse,
    parseJson,
    policySchema,
    registrySchema,
    normalizeScopes,
    relativePath,
    reject,
    assertUnambiguousPaths,
} from './contracts.mjs';

export const REGISTRY_PATH = 'docs/implementation/tasks.json';
export const POLICY_PATH = 'docs/implementation/harness-v1.1/validation-policy.json';

export function gitContext(cwd) {
    const result = (...args) => {
        const response = spawnSync('git', ['-C', cwd, '--literal-pathspecs', ...args], {
            encoding: 'utf8',
            timeout: 10_000,
        });
        if (response.error || response.signal)
            reject(
                'GIT_ERROR',
                'Git invocation failed',
                { args, reason: response.error?.message ?? response.signal },
                3,
            );
        return response;
    };
    const run = (...args) => {
        const response = result(...args);
        if (response.status !== 0)
            reject(
                'GIT_ERROR',
                'Git command failed',
                { args, stderr: response.stderr, status: response.status },
                3,
            );
        return response.stdout;
    };
    const hashLength = run('rev-parse', '--show-object-format').trim() === 'sha256' ? 64 : 40;
    const verifySha = (value) => {
        if (
            typeof value !== 'string' ||
            value.length !== hashLength ||
            !new RegExp(`^[a-f0-9]{${hashLength}}$`).test(value)
        )
            reject('INVALID_ARGUMENT', 'Noncanonical Git object ID', {}, 2);
        return value;
    };
    const ancestor = (a, b) => {
        verifySha(a);
        verifySha(b);
        const response = result('merge-base', '--is-ancestor', a, b);
        if (response.status === 0) return true;
        if (response.status === 1) return false;
        reject('GIT_ERROR', 'Cannot verify Git ancestry', { a, b, stderr: response.stderr }, 3);
    };
    const validateRef = (ref, target = false) => {
        if (
            typeof ref !== 'string' ||
            !(target ? /^refs\/heads\// : /^refs\/(heads|remotes)\//).test(ref)
        )
            reject('INVALID_ARGUMENT', 'Expected an explicit target/observation ref', { ref }, 2);
        if (result('check-ref-format', ref).status !== 0)
            reject('INVALID_ARGUMENT', 'Invalid Git ref', { ref }, 2);
        return ref;
    };
    const commit = (ref) => verifySha(run('rev-parse', '--verify', `${ref}^{commit}`).trim());
    const blob = (target, file, optional = false) => {
        parse(relativePath, file, 'INVALID_REGISTRY');
        const entry = run('ls-tree', '-z', target, '--', file).split('\0').filter(Boolean);
        if (!entry.length && optional) return null;
        if (
            entry.length !== 1 ||
            (!entry[0].startsWith('100644 blob ') && !entry[0].startsWith('100755 blob '))
        )
            reject('INVALID_REGISTRY', 'Missing or non-regular target file', { file });
        const [, objectId] = entry[0].split('\t')[0].match(/blob ([a-f0-9]+)$/) ?? [];
        if (!objectId) reject('INVALID_REGISTRY', 'Invalid blob entry', { file });
        return { path: file, objectId, content: run('cat-file', 'blob', objectId) };
    };
    const branch = () => {
        const response = result('symbolic-ref', '-q', 'HEAD');
        if (response.status === 1) return null;
        if (response.status !== 0)
            reject('GIT_ERROR', 'Cannot inspect worktree branch', { stderr: response.stderr }, 3);
        return response.stdout.trim();
    };
    return { run, result, commit, blob, ancestor, validateRef, verifySha, branch };
}

export function readRegistry(git, targetCommit) {
    const source = git.blob(targetCommit, REGISTRY_PATH);
    const registry = parse(
        registrySchema,
        parseJson(source.content, 'INVALID_REGISTRY'),
        'INVALID_REGISTRY',
    );
    const byId = new Map(),
        specContents = new Map();
    const casePaths = [];
    const checkCase = (file) => casePaths.push(file);
    for (const task of registry.tasks) {
        if (byId.has(task.id)) reject('INVALID_REGISTRY', 'Duplicate task ID', { id: task.id });
        if (new Set(task.dependencies).size !== task.dependencies.length)
            reject('INVALID_REGISTRY', 'Duplicate dependency', { id: task.id });
        task.scope = normalizeScopes(task.scope);
        task.dependencies = task.dependencies.toSorted();
        task.scope.forEach(checkCase);
        const spec = task.spec ? git.blob(targetCommit, `docs/implementation/${task.spec}`) : null;
        if (spec) {
            checkCase(spec.path);
            specContents.set(task.id, spec.content);
        }
        byId.set(task.id, {
            ...task,
            specIdentity: spec ? { path: spec.path, objectId: spec.objectId } : null,
        });
    }
    assertUnambiguousPaths(casePaths);
    const visited = new Set(),
        visiting = new Set();
    function visit(id) {
        if (visiting.has(id)) reject('INVALID_REGISTRY', 'Dependency cycle', { id });
        if (visited.has(id)) return;
        const task = byId.get(id);
        if (!task) reject('INVALID_REGISTRY', 'Unknown dependency', { id });
        visiting.add(id);
        task.dependencies.forEach(visit);
        visiting.delete(id);
        visited.add(id);
    }
    for (const id of byId.keys()) visit(id);
    const policyBlob = git.blob(targetCommit, POLICY_PATH, true);
    const policy = policyBlob
        ? parse(policySchema, parseJson(policyBlob.content, 'INVALID_REGISTRY'), 'INVALID_REGISTRY')
        : null;
    if (policy) {
        for (const [id, mapping] of Object.entries(policy.tasks)) {
            if (!byId.has(id)) reject('INVALID_REGISTRY', 'Policy maps unknown task', { id });
            for (const profile of mapping.profiles)
                if (!Object.hasOwn(policy.profiles, profile))
                    reject('INVALID_REGISTRY', 'Policy references unknown profile', {
                        id,
                        profile,
                    });
        }
    }
    function freezeDefinition(id) {
        const task = byId.get(id);
        const closure = new Map();
        function collect(key) {
            if (closure.has(key)) return;
            const item = byId.get(key);
            closure.set(key, item);
            item.dependencies.forEach(collect);
        }
        collect(id);
        const mapping = policy && Object.hasOwn(policy.tasks, id) ? policy.tasks[id] : null;
        const resolved = resolvePolicy(policy, task, specContents.get(task.id));
        const policyIdentity =
            mapping && resolved
                ? {
                      path: POLICY_PATH,
                      mapping,
                      resolved,
                      pullRequestRepository: policy.pullRequestRepository ?? null,
                      profiles: Object.fromEntries(
                          mapping.profiles.toSorted().map((key) => [key, policy.profiles[key]]),
                      ),
                  }
                : null;
        return {
            task,
            dependencyGraph: [...closure.values()].toSorted((a, b) => a.id.localeCompare(b.id)),
            policy: policyIdentity,
        };
    }
    return {
        byId,
        tasks: [...byId.values()].toSorted(
            (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
        ),
        registryIdentity: { path: REGISTRY_PATH, objectId: source.objectId },
        policyIdentity: policyBlob ? { path: POLICY_PATH, objectId: policyBlob.objectId } : null,
        freezeDefinition,
    };
}

export function assertFrozen(registry, assignment) {
    const frozen = JSON.parse(assignment.definition_json);
    if (
        !registry.byId.has(assignment.task_id) ||
        canonicalJson(registry.freezeDefinition(assignment.task_id)) !==
            canonicalJson(frozen.definition)
    )
        reject('INVALID_REGISTRY', 'Active assignment definition changed on target', {
            taskId: assignment.task_id,
            assignmentId: assignment.assignment_id,
        });
}
