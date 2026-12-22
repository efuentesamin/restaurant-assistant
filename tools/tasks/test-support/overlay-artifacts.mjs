import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../execution-evidence.mjs';

// Review-artifact generator only: no task mutation, activation, Git write or DB access.
// Returns bytes; callers explicitly decide whether to compare or save the artifacts.
export function overlayArtifacts(root = fileURLToPath(new URL('../../../', import.meta.url))) {
    const base = 'docs/implementation/harness-v1.1/prepared-overlay';
    const files = [];
    function walk(directory) {
        for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
            const name = path.posix.join(directory, entry.name);
            if (entry.isDirectory()) walk(name);
            else if (entry.isFile()) files.push(name);
            else throw new Error('Overlay cannot contain symlinks or special files');
        }
    }
    walk(base);
    let patch = '';
    const entries = files.toSorted().map((source) => {
        const destination = source.slice(base.length + 1),
            previous = path.join(root, destination),
            exists = fs.existsSync(previous);
        const result = spawnSync(
            'diff',
            [
                '-u',
                '--label',
                exists ? 'a/' + destination : '/dev/null',
                '--label',
                'b/' + destination,
                exists ? previous : '/dev/null',
                path.join(root, source),
            ],
            { encoding: 'utf8' },
        );
        if (![0, 1].includes(result.status))
            throw new Error(result.stderr || 'Cannot generate overlay diff');
        if (result.status === 1)
            patch +=
                `diff --git a/${destination} b/${destination}\n` +
                (exists ? '' : 'new file mode 100644\n') +
                result.stdout;
        return {
            source,
            destination,
            previousDigest: exists ? sha256(fs.readFileSync(previous)) : null,
            preparedDigest: sha256(fs.readFileSync(path.join(root, source))),
        };
    });
    return {
        patch,
        manifest:
            JSON.stringify(
                {
                    schemaVersion: 1,
                    status: 'INACTIVE_PENDING_REVIEW_AND_CUTOVER_AUTHORIZATION',
                    baseCommit: '7a67c45fe80f331dd12d09fd5743be714033fa13',
                    entries,
                },
                null,
                4,
            ) + '\n',
    };
}
