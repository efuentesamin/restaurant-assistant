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
export function assertUnintegratedCandidate(git, baseline, candidate, target) {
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
    assertUnintegratedCandidate(git, record.baseline, record.candidateCommit, parents[0]);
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
