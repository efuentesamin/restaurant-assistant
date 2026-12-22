import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fixture, git } from './repository.mjs';
import { lifecycleFixture } from './lifecycle.mjs';
import { TaskError } from '../contracts.mjs';
import { isolatedGitEnvironment } from './git-environment.mjs';

export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const activationBaseCommit = '5d8a8500f53cfb13e1f8aa1dc8cd980a156b0544';
export function basePreimage(destination) {
    return spawnSync(
        'git',
        ['-C', repositoryRoot, 'show', `${activationBaseCommit}:${destination}`],
        {
            encoding: 'utf8',
            env: isolatedGitEnvironment(),
        },
    );
}
export const releaseRoot = path.join(repositoryRoot, 'docs/implementation/harness-v1.1');
export const manual = fs.readFileSync(path.join(releaseRoot, 'MANUAL.md'), 'utf8');
export const manifest = JSON.parse(
    fs.readFileSync(path.join(releaseRoot, 'overlay-manifest.json'), 'utf8'),
);
export const traces = [];
export function snippet(id) {
    const match = manual.match(
        new RegExp(
            `<!-- harness-snippet: ${id} -->\\n\x60\x60\x60js\\n([\\s\\S]*?)\\n\x60\x60\x60`,
        ),
    );
    if (!match) throw new Error(`Missing documented snippet ${id}`);
    return match[1];
}
export function nodeSnippet(cwd, id, variables) {
    return spawnSync(process.execPath, ['--input-type=module', '-e', snippet(id)], {
        cwd,
        encoding: 'utf8',
        timeout: 15000,
        env: { ...process.env, ...variables },
    });
}
function dependencies(cwd) {
    const destination = path.join(cwd, 'node_modules');
    if (!fs.existsSync(destination))
        fs.symlinkSync(path.join(repositoryRoot, 'node_modules'), destination, 'dir');
}
export function cliService({ cwd, storageMode = 'operational', namespace }) {
    dependencies(cwd);
    return {
        execute(command, options = {}) {
            let example = options.example ?? command;
            if (command === 'migrate' && options.dryRun) example = 'migrate-dry-run';
            if (command === 'resume' && !options.evidenceBundleFile) example = 'resume-correction';
            if (command === 'block' && options.evidenceBundleFile) example = 'block-evidence';
            if (command === 'invalidate-review' && options.evidenceBundleFile)
                example = 'invalidate-review-blocked';
            const match = manual.match(
                new RegExp(
                    `<!-- harness-command: ${example} -->\\n\x60\x60\x60sh\\n([^\\n]+)\\n\x60\x60\x60`,
                ),
            );
            if (!match) throw new Error(`Missing documented command ${example}`);
            const common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
            const inputs = path.join(path.dirname(common), '..', 'cli-inputs');
            fs.mkdirSync(inputs, { recursive: true, mode: 0o700 });
            const inputFile = path.join(inputs, randomUUID() + '.json');
            if (options.input)
                fs.writeFileSync(inputFile, JSON.stringify(options.input), { mode: 0o600 });
            const variables = {
                TASK: options.id ?? options.input?.taskId,
                INPUT: inputFile,
                SPEC: options.executionSpecFile,
                BUNDLE: options.evidenceBundleFile,
                AUDIT: options.legacyAuditFile,
            };
            const tokens = match[1]
                .split(' ')
                .slice(1)
                .map((token) => {
                    const variable = token.match(/^"\$([A-Z]+)"$/);
                    if (!variable) return token;
                    if (!variables[variable[1]])
                        throw new Error(`Missing ${variable[1]} for ${example}`);
                    return variables[variable[1]];
                });
            if (storageMode === 'development') tokens.push('--development', namespace);
            for (const [flag, value] of [
                ['--target-ref', options.targetRef],
                ['--observation-ref', options.observationRef],
            ])
                if (value) tokens.push(flag, value);
            const result = spawnSync(process.execPath, tokens, {
                cwd,
                encoding: 'utf8',
                timeout: 15000,
            });
            if (result.error) throw result.error;
            if (result.signal) throw new Error(`CLI terminated by ${result.signal}`);
            const lines = result.stdout.trim().split('\n');
            if (lines.length !== 1) throw new Error(`Not a single JSON envelope: ${result.stdout}`);
            const envelope = JSON.parse(lines[0]);
            if (
                envelope.apiVersion !== '1.1' ||
                envelope.command !== command ||
                envelope.ok !== (result.status === 0)
            )
                throw new Error('Inconsistent CLI envelope/version/exit');
            traces.push({ command, example, cwd, args: tokens, status: result.status, envelope });
            if (!envelope.ok)
                throw new TaskError(
                    envelope.error.code,
                    envelope.error.message,
                    envelope.error.details,
                    result.status,
                );
            return envelope.data;
        },
    };
}
export function preparedRepository(options = {}) {
    const files = { '.gitignore': 'node_modules\n.nx\n', ...options.files };
    // Real runtime sources, schemas, pinned merged-target preimages, then the reviewed patch.
    for (const entry of fs.readdirSync(path.join(repositoryRoot, 'tools/tasks'))) {
        if (entry.endsWith('.mjs') && !entry.endsWith('.spec.mjs'))
            files['tools/tasks/' + entry] = fs.readFileSync(
                path.join(repositoryRoot, 'tools/tasks', entry),
                'utf8',
            );
    }
    for (const entry of fs.readdirSync(path.join(repositoryRoot, 'tools/tasks/schemas')))
        files['tools/tasks/schemas/' + entry] = fs.readFileSync(
            path.join(repositoryRoot, 'tools/tasks/schemas', entry),
            'utf8',
        );
    for (const entry of manifest.entries)
        if (entry.previousDigest !== null) {
            const preimage = basePreimage(entry.destination);
            if (preimage.status !== 0)
                throw new Error(`Missing merged-target preimage: ${entry.destination}`);
            files[entry.destination] = preimage.stdout;
        }
    files['tools/tasks/storage-schema.sql'] = fs.readFileSync(
        path.join(repositoryRoot, 'tools/tasks/storage-schema.sql'),
        'utf8',
    );
    files['docs/implementation/harness-v1.1/MANUAL.md'] = manual;
    return fixture({
        ...options,
        files,
        storageMode: 'operational',
        serviceFactory: cliService,
        prepareRepository(repository) {
            for (const args of [['apply', '--check'], ['apply']])
                git(repository, ...args, path.join(releaseRoot, 'cutover.patch'));
            const remote = path.join(path.dirname(repository), 'remote.git');
            git(repository, 'init', '--bare', remote);
            git(repository, 'remote', 'add', 'origin', remote);
        },
    });
}
export function preparedLifecycle(options = {}) {
    const raw = preparedRepository(options);
    git(raw.repository, 'push', 'origin', 'dev');
    const reviewWorkspace = path.join(raw.temporary, 'independent-review');
    git(raw.repository, 'worktree', 'add', '--detach', reviewWorkspace, raw.baseline);
    const f = lifecycleFixture({ ...options, fixture: raw, reviewWorkspace });
    return { ...f, raw, reviewWorkspace };
}
