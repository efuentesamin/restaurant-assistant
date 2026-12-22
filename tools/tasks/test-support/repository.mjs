import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { taskStoragePaths, openTaskStore } from '../storage.mjs';
import { taskService } from '../task-service.mjs';
import { isolatedGitEnvironment } from './git-environment.mjs';

export const cli = fileURLToPath(new URL('../cli.mjs', import.meta.url));
export const namespace = 'h11-02-tests';
export function git(cwd, ...args) {
    return execFileSync('git', ['-C', cwd, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: isolatedGitEnvironment({
            GIT_AUTHOR_NAME: 'Harness Test',
            GIT_AUTHOR_EMAIL: 'harness@example.invalid',
            GIT_COMMITTER_NAME: 'Harness Test',
            GIT_COMMITTER_EMAIL: 'harness@example.invalid',
        }),
    }).trim();
}
export function task(id, scope, dependencies = [], priority = 1) {
    return { id, title: id, dependencies, scope, priority, spec: `tasks/F/${id}.md` };
}
function mapping(taskId, decision = 'HOLD_BLOCKED') {
    return { taskId, decision, reason: 'Human-reviewed fixture mapping', evidenceRefs: [] };
}
export function fixture({
    tasks = [
        task('A', ['src/a'], [], 1),
        task('B', ['src/b'], [], 2),
        task('P', ['src/shared'], [], 3),
        task('C', ['src/shared/child'], [], 4),
        task('D', ['src/d'], ['A'], 5),
        { ...task('U', ['src/u'], [], 6), spec: null },
    ],
    policy = true,
    files = {},
    storageMode = 'development',
    serviceFactory = taskService,
    prepareRepository,
} = {}) {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'restaurant-h11-02-'));
    const repository = path.join(temporary, 'repository');
    const one = path.join(temporary, 'one'),
        two = path.join(temporary, 'two');
    fs.mkdirSync(repository);
    const json = (file, value) => {
        const destination = path.join(repository, file);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.writeFileSync(destination, JSON.stringify(value, null, 2));
    };
    git(repository, 'init', '-b', 'dev');
    json('docs/implementation/tasks.json', { version: 1, tasks });
    for (const item of tasks)
        if (item.spec) {
            const file = path.join(repository, 'docs/implementation', item.spec);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.writeFileSync(file, `# ${item.id}\nFixture specification\n`);
        }
    if (policy) {
        const document = {
            schemaVersion: 1,
            status: 'APPROVED',
            pullRequestRepository: 'fixture/restaurant',
            profiles: {
                FIXTURE: {
                    implementation: ['fixture-test'],
                    review: ['fixture-review'],
                    integrationValidation: ['fixture-integrated-test'],
                },
            },
            checks: Object.fromEntries(
                ['fixture-test', 'fixture-review', 'fixture-integrated-test'].map((id) => [
                    id,
                    {
                        id,
                        required: true,
                        commandKind: 'ASSESSMENT',
                        command: null,
                        allowNotApplicable: false,
                        applicabilityProofRule: null,
                        description: 'Synthetic fixture assessment, not product validation',
                    },
                ]),
            ),
            specDigests: Object.fromEntries(
                tasks
                    .filter((item) => item.spec)
                    .map((item) => [
                        item.id,
                        createHash('sha256')
                            .update(
                                fs.readFileSync(
                                    path.join(repository, 'docs/implementation', item.spec),
                                ),
                            )
                            .digest('hex'),
                    ]),
            ),
            criteria: Object.fromEntries(
                tasks.map((item) => [
                    item.id,
                    [
                        {
                            id: 'fixture-criterion',
                            description: 'Fixture specification',
                            required: true,
                            reference: 'Fixture specification',
                        },
                    ],
                ]),
            ),
            tasks: Object.fromEntries(
                tasks.map((item) => [
                    item.id,
                    { profiles: ['FIXTURE'], visualApprovalRequired: false },
                ]),
            ),
        };
        json(
            'docs/implementation/harness-v1.1/validation-policy.json',
            typeof policy === 'function' ? policy(document) : document,
        );
    }
    for (const [file, content] of Object.entries(files)) {
        const destination = path.join(repository, file);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.writeFileSync(destination, content);
    }
    try {
        prepareRepository?.(repository);
    } catch (error) {
        fs.rmSync(temporary, { recursive: true, force: true });
        throw error;
    }
    git(repository, 'add', '.');
    git(repository, 'commit', '-m', 'test: disposable target baseline');
    git(repository, 'worktree', 'add', '-b', 'fixture-one', one, 'dev');
    git(repository, 'worktree', 'add', '-b', 'fixture-two', two, 'dev');
    const baseline = git(repository, 'rev-parse', 'HEAD');
    const paths = taskStoragePaths({ cwd: repository, namespace, storageMode });
    const service = (cwd = one, options = {}) =>
        serviceFactory({ cwd, namespace, storageMode, ...options });
    const init = {
        command: 'init',
        requestId: 'init',
        targetRef: 'refs/heads/dev',
        observationRef: 'refs/heads/dev',
    };
    const reserve = (id = 'A', requestId = `reserve-${id}`, mode = 'MANUAL') => ({
        command: 'reserve',
        requestId,
        taskId: id,
        owner: 'fixture-owner',
        mode,
        targetCommit: baseline,
    });
    const invoke = (cwd, args, input, development = true) => {
        const response = spawnSync(
            process.execPath,
            [cli, ...args, ...(development ? ['--development', namespace, '--json'] : [])],
            {
                cwd,
                encoding: 'utf8',
                timeout: 10_000,
                input:
                    input === undefined
                        ? undefined
                        : typeof input === 'string'
                          ? input
                          : JSON.stringify(input),
            },
        );
        if (response.error) throw response.error;
        return { ...response, envelope: development ? JSON.parse(response.stdout) : null };
    };
    const store = (cwd = one) => openTaskStore({ cwd, namespace, storageMode });
    const legacy = (records, released = []) => {
        const directory =
            storageMode === 'operational' ? paths.directory : path.join(paths.directory, 'legacy');
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(
            path.join(directory, 'state.json'),
            JSON.stringify({ target: 'refs/heads/dev', records }),
        );
        if (released.length)
            fs.writeFileSync(
                path.join(directory, 'released.jsonl'),
                released.map((entry) => JSON.stringify(entry)).join('\n') + '\n',
            );
        return directory;
    };
    const record = (status = 'IN_PROGRESS', cwd = one) => ({
        status,
        worktree: cwd,
        owner: 'legacy-owner',
        baseline,
        at: '2026-01-01T00:00:00.000Z',
    });
    const migration = (reconciliation) => ({
        command: 'migrate',
        requestId: 'migration',
        targetRef: 'refs/heads/dev',
        observationRef: 'refs/heads/dev',
        sourceDigest: service().execute('migrate', { dryRun: true }).sourceDigest,
        authorization: {
            interventionId: null,
            authorizedBy: { role: 'HUMAN', id: 'fixture-human' },
            authorizedAt: '2026-01-01T00:00:00.000Z',
            reason: 'Fixture participants offline; worktrees and PR facts reviewed',
        },
        reconciliation,
    });
    return {
        temporary,
        repository,
        one,
        two,
        baseline,
        paths,
        tasks,
        json,
        service,
        init,
        reserve,
        invoke,
        store,
        legacy,
        record,
        mapping,
        migration,
        cleanup: () => fs.rmSync(temporary, { recursive: true, force: true }),
    };
}
