import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';
import { isolatedGitEnvironment } from './test-support/git-environment.mjs';

const hook = fileURLToPath(new URL('../../.githooks/pre-push', import.meta.url));
const repositoryHelper = pathToFileURL(
    fileURLToPath(new URL('./test-support/repository.mjs', import.meta.url)),
).href;

function git(cwd, ...args) {
    return execFileSync('git', ['-C', cwd, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: isolatedGitEnvironment({
            GIT_AUTHOR_NAME: 'Sacrificial Test',
            GIT_AUTHOR_EMAIL: 'sacrificial@example.invalid',
            GIT_COMMITTER_NAME: 'Sacrificial Test',
            GIT_COMMITTER_EMAIL: 'sacrificial@example.invalid',
        }),
    }).trim();
}

function metadataSnapshot(root, { excludeTrackingRefs = false } = {}) {
    const entries = [];
    function walk(directory) {
        for (const item of fs.readdirSync(directory, { withFileTypes: true })) {
            const filename = path.join(directory, item.name);
            if (item.isDirectory()) walk(filename);
            else {
                const relative = path.relative(root, filename);
                if (
                    excludeTrackingRefs &&
                    (relative.startsWith('refs/remotes/origin/') ||
                        relative.startsWith('logs/refs/remotes/origin/'))
                )
                    continue;
                entries.push([
                    relative,
                    createHash('sha256')
                        .update(
                            item.isSymbolicLink()
                                ? fs.readlinkSync(filename)
                                : fs.readFileSync(filename),
                        )
                        .digest('hex'),
                ]);
            }
        }
    }
    walk(root);
    return entries.toSorted(([a], [b]) => a.localeCompare(b));
}

test('real pre-push hook isolates Git environment while fixture Git creates a disposable worktree', () => {
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'restaurant-pre-push-isolation-'));
    try {
        const sentinel = path.join(temporary, 'sentinel');
        const sentinelLinked = path.join(temporary, 'sentinel-linked');
        const source = path.join(temporary, 'source');
        const sourceLinked = path.join(temporary, 'source-linked');
        const marker = path.join(temporary, 'validation-ran');
        const remote = path.join(temporary, 'remote.git');
        for (const directory of [sentinel, source, remote]) fs.mkdirSync(directory);
        git(sentinel, 'init', '-b', 'dev');
        fs.writeFileSync(path.join(sentinel, 'original.txt'), 'untouched sentinel\n');
        git(sentinel, 'add', '.');
        git(sentinel, 'commit', '-m', 'test: sentinel baseline');
        git(sentinel, 'worktree', 'add', '-b', 'sentinel-linked', sentinelLinked, 'dev');
        git(remote, 'init', '--bare', '-b', 'dev');
        git(source, 'init', '-b', 'dev');
        fs.writeFileSync(
            path.join(source, 'package.json'),
            JSON.stringify({
                private: true,
                scripts: { 'validate:push': `node validation.mjs ${sentinel} ${marker}` },
            }),
        );
        fs.writeFileSync(
            path.join(source, 'validation.mjs'),
            `import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { git } from ${JSON.stringify(repositoryHelper)};
const names = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).trim().split(/\\s+/);
for (const name of names) if (process.env[name] !== undefined) throw new Error('leaked Git environment: ' + name);
process.env.GIT_DIR = path.join(process.argv[2], '.git');
process.env.GIT_COMMON_DIR = process.env.GIT_DIR;
process.env.GIT_WORK_TREE = process.argv[2];
process.env.GIT_INDEX_FILE = path.join(process.env.GIT_DIR, 'index');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'restaurant-contaminated-fixture-'));
try {
  const repository = path.join(temporary, 'repository');
  fs.mkdirSync(repository);
  git(repository, 'init', '-b', 'dev');
  fs.writeFileSync(path.join(repository, 'fixture.txt'), 'disposable\\n');
  git(repository, 'add', '.');
  git(repository, 'commit', '-m', 'test: disposable baseline');
  git(repository, 'worktree', 'add', '-b', 'fixture-linked', path.join(temporary, 'linked'), 'dev');
  if (git(repository, 'rev-parse', '--show-toplevel') !== repository) throw new Error('Git escaped the fixture');
} finally { fs.rmSync(temporary, { recursive: true, force: true }); }
fs.writeFileSync(process.argv[3], 'fixture validation executed\\n');
`,
        );
        git(source, 'add', '.');
        git(source, 'commit', '-m', 'test: isolated push');
        git(source, 'remote', 'add', 'origin', remote);
        git(source, 'config', 'core.hooksPath', path.dirname(hook));
        git(source, 'worktree', 'add', '-b', 'fixture-feature', sourceLinked, 'dev');
        const sourceGit = path.join(source, '.git');
        const linkedGit = path.join(sourceGit, 'worktrees', 'source-linked');
        expect(git(sourceLinked, 'symbolic-ref', 'HEAD')).toBe('refs/heads/fixture-feature');
        // Prime both indexes before comparing bytes; status may refresh stat data.
        expect(git(source, 'status', '--porcelain')).toBe('');
        expect(git(sourceLinked, 'status', '--porcelain')).toBe('');
        expect(git(sentinel, 'status', '--porcelain')).toBe('');
        const originalSource = metadataSnapshot(sourceGit, { excludeTrackingRefs: true });
        const originalLinked = metadataSnapshot(linkedGit);
        const originalSentinel = metadataSnapshot(path.join(sentinel, '.git'));

        // Push from a linked worktree through the real hook to a local bare remote.
        git(sourceLinked, 'push', 'origin', 'fixture-feature');
        expect(fs.readFileSync(marker, 'utf8')).toBe('fixture validation executed\n');
        expect(git(remote, 'rev-parse', 'refs/heads/fixture-feature')).toBe(
            git(sourceLinked, 'rev-parse', 'HEAD'),
        );
        expect(metadataSnapshot(sourceGit, { excludeTrackingRefs: true })).toEqual(originalSource);
        expect(metadataSnapshot(linkedGit)).toEqual(originalLinked);
        expect(metadataSnapshot(path.join(sentinel, '.git'))).toEqual(originalSentinel);
        expect(git(sentinel, 'status', '--porcelain')).toBe('');
        expect(git(source, 'status', '--porcelain')).toBe('');
        expect(git(sourceLinked, 'status', '--porcelain')).toBe('');
    } finally {
        fs.rmSync(temporary, { recursive: true, force: true });
    }
});
