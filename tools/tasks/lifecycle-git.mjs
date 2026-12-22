import fs from 'node:fs';
import { gitContext } from './git-context.mjs';
import { parse, relativePath, reject, overlaps } from './contracts.mjs';

export function workspaceGit(workspace, paths) {
    if (!fs.existsSync(workspace) || fs.realpathSync(workspace) !== workspace)
        reject('ASSIGNMENT_MISMATCH', 'Workspace identity is unresolved');
    const git = gitContext(workspace);
    if (
        fs.realpathSync(
            git.run('rev-parse', '--path-format=absolute', '--git-common-dir').trim(),
        ) !== paths.commonDirectory ||
        fs.realpathSync(git.run('rev-parse', '--show-toplevel').trim()) !== workspace
    )
        reject('ASSIGNMENT_MISMATCH', 'Workspace belongs to another repository or is not its root');
    return git;
}
export function clean(git) {
    if (git.run('status', '--porcelain=v1', '-z', '--untracked-files=all'))
        reject('WORKTREE_DIRTY', 'Snapshot has tracked or unexpected untracked changes');
}
export function candidateSnapshot(assignment, record, paths, expected = record.candidateCommit) {
    const git = workspaceGit(assignment.workspace, paths);
    if (git.branch() !== record.branch) reject('ASSIGNMENT_MISMATCH', 'Assigned branch changed');
    if (git.commit('HEAD') !== expected)
        reject('CANDIDATE_MISMATCH', 'Assigned HEAD is not the exact candidate', { expected });
    clean(git);
    return git;
}
export function changedPaths(git, from, to) {
    git.verifySha(from);
    git.verifySha(to);
    return git
        .run('diff', '--no-renames', '--name-only', '-z', from, to, '--')
        .split('\0')
        .filter(Boolean)
        .map((file) => {
            if (file.includes('\ufffd')) reject('SCOPE_VIOLATION', 'Ambiguous filename encoding');
            return parse(relativePath, file, 'SCOPE_VIOLATION');
        })
        .toSorted();
}
export function checkScope(files, scope) {
    const outside = files.filter(
        (file) => !scope.some((allowed) => file === allowed || file.startsWith(allowed + '/')),
    );
    if (outside.length)
        reject(
            'SCOPE_VIOLATION',
            'Changes escape effective scope (rename source and destination checked)',
            { paths: outside },
        );
}
export function lineage(git, target) {
    return git.run('rev-list', '--first-parent', target).trim().split('\n');
}
export function assertUnintegratedCandidate(git, baseline, candidate, target, scope) {
    // First-parent commits are the assigned branch's own progression. Target
    // history imported through a merge's second parent is not an implementation.
    const own = git
        .run('rev-list', '--first-parent', candidate, `^${baseline}`)
        .trim()
        .split('\n')
        .filter(Boolean);
    const incorporated = new Set(
        git.run('rev-list', target, `^${baseline}`).trim().split('\n').filter(Boolean),
    );
    const observed = own.find((commit) => incorporated.has(commit));
    if (git.ancestor(candidate, target) || observed)
        reject(
            'INTEGRATION_NOT_VERIFIED',
            'Implementation history already incorporated into target requires human reconciliation',
            { candidateCommit: candidate, incorporatedCommit: observed ?? candidate },
        );
    // Different commit identities are not evidence of absence: squash/cherry-pick
    // can preserve the work without preserving its source commits. Inspect history,
    // not just the net target tip (later edits/reverts must not hide incorporation).
    if (!incorporated.size) return;
    // Reachable side-parent snapshots also matter: an ours merge can hide their
    // equivalent effects from the target first-parent tree without erasing history.
    const targets = [...incorporated];
    const touched = new Set(targets.flatMap((commit) => changedPaths(git, baseline, commit)));
    const prefixes = own.map((commit) => ({
        commit,
        paths: changedPaths(git, baseline, commit).filter((file) =>
            scope.some((allowed) => overlaps(file, allowed)),
        ),
    }));
    const overlapping = prefixes.filter(({ paths }) =>
        paths.some((file) => [...touched].some((other) => overlaps(file, other))),
    );
    const equivalent = new Set(
        git
            .run(
                'rev-list',
                '--left-right',
                '--cherry-mark',
                '--no-merges',
                `${target}...${candidate}`,
                `^${baseline}`,
            )
            .trim()
            .split('\n')
            .filter((line) => line.startsWith('='))
            .map((line) => line.slice(1)),
    );
    const patch = own.find((commit) => equivalent.has(commit));
    if (patch)
        reject(
            'INTEGRATION_NOT_VERIFIED',
            'Patch-equivalent source work observed in target history requires reconciliation',
            {
                candidateCommit: candidate,
                sourceCommit: patch,
                incorporationKind: 'PATCH_EQUIVALENCE',
            },
        );
    if (!overlapping.length) return;
    for (const prefix of overlapping) {
        const tree = git.run('ls-tree', '-r', '-z', prefix.commit, '--', ...prefix.paths);
        for (const commit of targets)
            if (git.run('ls-tree', '-r', '-z', commit, '--', ...prefix.paths) === tree)
                reject(
                    'INTEGRATION_NOT_VERIFIED',
                    'Equivalent scoped source effects observed in target history require reconciliation',
                    {
                        candidateCommit: candidate,
                        sourceCommit: prefix.commit,
                        observedTargetCommit: commit,
                        incorporationKind: 'SCOPED_TREE_EQUIVALENCE',
                    },
                );
    }
    // Overlapping rewrites/composite patches may not have a canonical equivalence.
    // Do not mistake an inconclusive comparison for proof that releasing is safe.
    reject(
        'INTEGRATION_NOT_VERIFIED',
        'Unreconciled target changes overlap source effects; absence of incorporation is not established',
        { candidateCommit: candidate, incorporationKind: 'UNRECONCILED_PATH_OVERLAP' },
    );
}
export function verifyIntegration(git, record, integration, meta, target) {
    if (integration.targetRef !== meta.targetRef)
        reject('INTEGRATION_NOT_VERIFIED', 'Wrong logical integration target');
    git.verifySha(integration.mergeCommit);
    const parents = git
        .run('rev-list', '--parents', '-n', '1', integration.mergeCommit)
        .trim()
        .split(' ')
        .slice(1);
    const chain = lineage(git, target),
        index = chain.indexOf(integration.mergeCommit);
    if (
        parents.length !== 2 ||
        parents[1] !== record.candidateCommit ||
        index < 0 ||
        chain[index + 1] !== parents[0] ||
        !git.ancestor(record.baseline, parents[0])
    )
        reject(
            'INTEGRATION_NOT_VERIFIED',
            'Expected exact candidate as second parent of a two-parent merge on target first-parent history',
        );
    // The ordinary merge may introduce the implementation, but its first parent
    // must not already contain an earlier, unrecorded integration of that work.
    assertUnintegratedCandidate(
        git,
        record.baseline,
        record.candidateCommit,
        parents[0],
        record.effectiveScope,
    );
    checkScope(changedPaths(git, parents[0], integration.mergeCommit), record.effectiveScope);
    return parents[0];
}
export function validateD08(git, merge, validated, target, scope) {
    const chain = lineage(git, target),
        mergeIndex = chain.indexOf(merge),
        index = chain.indexOf(validated);
    if (mergeIndex < 0 || index < 0 || index > mergeIndex)
        reject(
            'VALIDATION_STALE',
            'Validation snapshot is not an integrated first-parent ancestor of target',
        );
    // Inspect each first-parent edge, never a net diff: a reverted touch is still a touch.
    for (let i = 0; i < index; i++) {
        const touched = changedPaths(git, chain[i + 1], chain[i]);
        if (touched.some((file) => scope.some((allowed) => overlaps(file, allowed))))
            reject('VALIDATION_STALE', 'Target touched effective scope after validation', {
                commit: chain[i],
            });
    }
}
