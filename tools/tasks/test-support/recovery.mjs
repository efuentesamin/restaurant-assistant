import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { finding } from './lifecycle.mjs';
import { git } from './repository.mjs';
import { humanInput, writeBundle, humanAction, safety } from './human.mjs';
import { sha256 } from '../execution-evidence.mjs';
import { expectedCommand } from '../validation-policy.mjs';
import { repairObligations } from '../human-controls.mjs';
export function executionEntry(attempt, evidenceId = randomUUID()) {
    return {
        evidenceId,
        specFile: attempt.executionSpecFile,
        resultFile: attempt.spec.result.path,
    };
}
export function failedValidation(f) {
    const attempt = f.prepare('INTEGRATION_VALIDATION', {
        decision: 'FAILED',
        findings: [finding('INTEGRATED-DEFECT')],
        resultPatch(result) {
            result.checks[0].outcome = 'FAILED';
            result.checks[0].exitCode = null;
            result.acceptanceCriteria[0].status = 'NOT_SATISFIED';
        },
    });
    const input = humanInput(f, 'block', {
        block: {
            reasonCode: 'INTEGRATION_VALIDATION_FAILED',
            description: 'Independent fixture validator found a functional defect',
            requiresHuman: true,
            resumeCondition: {
                type: 'REPAIR_RECORDED',
                description: 'A newly reviewed authorized repair must be registered',
                paths: [],
            },
            interventionId: null,
        },
        observedIntegration: null,
    });
    const entry = executionEntry(attempt),
        captured = writeBundle(f, input, { decide: false, executions: [entry] });
    return {
        attempt,
        input,
        entry,
        ...captured,
        apply: (options = {}) =>
            f
                .service(f.repository, options)
                .execute('block', { input, evidenceBundleFile: captured.file }),
    };
}
export function rewriteAttempt(attempt) {
    fs.writeFileSync(attempt.executionSpecFile, JSON.stringify(attempt.spec));
    attempt.result.specDigest = sha256(fs.readFileSync(attempt.executionSpecFile));
    fs.writeFileSync(attempt.spec.result.path, JSON.stringify(attempt.result));
}
export function repairAction(
    f,
    {
        implementationPatch,
        reviewPatch,
        repairPatch,
        bundlePatch,
        file = 'src/a/implementation.txt',
        content = randomUUID(),
        branch = 'fixture-repair',
        number = 23,
    } = {},
) {
    const before = f.view(),
        base = git(f.repository, 'rev-parse', 'dev'),
        workspace = path.join(f.temporary, branch);
    git(f.repository, 'worktree', 'add', '-b', branch, workspace, 'dev');
    fs.mkdirSync(path.dirname(path.join(workspace, file)), { recursive: true });
    fs.writeFileSync(path.join(workspace, file), content);
    git(workspace, 'add', '.');
    git(workspace, 'commit', '-m', 'test: human manual repair');
    const candidateCommit = git(workspace, 'rev-parse', 'HEAD');
    const pr = {
        repository: 'fixture/restaurant',
        number,
        headRef: branch,
        baseRef: 'dev',
        headCommit: candidateCommit,
        draft: true,
    };
    const files = git(f.repository, 'diff', '--no-renames', '--name-only', base, candidateCommit)
        .split('\n')
        .filter(Boolean)
        .toSorted();
    const implementation = f.prepare('IMPLEMENTATION', {
        snapshot: candidateCommit,
        producerId: 'repairer-' + number,
        pullRequest: pr,
        specPatch(spec) {
            spec.repository.baselineCommit = base;
            spec.repository.branchRef = 'refs/heads/' + branch;
            spec.workspace.path = workspace;
            spec.workspace.expectedHead = base;
            spec.authorization.createDraftPullRequest = true;
        },
        resultPatch(result) {
            result.output.changedPaths = files;
            for (const check of result.checks) {
                check.workingDirectory = workspace;
                const definition =
                    before.assignment.definition.policy.resolved.requirements.implementation.find(
                        (item) => item.id === check.id,
                    );
                check.command = expectedCommand(definition.command, base, candidateCommit);
            }
        },
    });
    const implementationEntry = executionEntry(implementation);
    const review = f.prepare('REVIEW', {
        snapshot: candidateCommit,
        findings: repairObligations(before.task.record).map((old) =>
            Object.assign({}, old, { status: 'RESOLVED', waiverId: null }),
        ),
        specPatch(spec) {
            spec.repository.baselineCommit = base;
            spec.repository.branchRef = 'refs/heads/' + branch;
            spec.inputs = {
                candidateCommit,
                implementationEvidenceId: implementationEntry.evidenceId,
                previousFindings: repairObligations(before.task.record),
                waivers: [],
            };
        },
        resultPatch(result) {
            for (const check of result.checks) {
                const definition =
                    before.assignment.definition.policy.resolved.requirements.review.find(
                        (item) => item.id === check.id,
                    );
                check.command = expectedCommand(definition.command, base, candidateCommit);
            }
        },
    });
    implementationPatch?.(implementation);
    rewriteAttempt(implementation);
    reviewPatch?.(review);
    rewriteAttempt(review);
    const reviewEntry = executionEntry(review);
    git(
        f.repository,
        'merge',
        '--no-ff',
        branch,
        '-m',
        'test: independent reviewed human repair merge',
    );
    const integration = {
        method: 'MERGE_COMMIT',
        mergeCommit: git(f.repository, 'rev-parse', 'HEAD'),
        targetRef: 'refs/heads/dev',
        pullRequestNumber: number,
        mergedAt: '2026-01-01T01:00:00.000Z',
        humanAuthorization: {
            interventionId: null,
            authorizedBy: { role: 'HUMAN', id: 'fixture-human' },
            authorizedAt: '2026-01-01T00:59:00.000Z',
            reason: 'Synthetic manual repair merge authorization',
        },
    };
    const repair = {
        candidateCommit,
        integration,
        reviewEvidenceId: reviewEntry.evidenceId,
        changedPaths: files,
    };
    repairPatch?.(repair);
    const inventory = safety(f);
    inventory.pullRequests.forEach((item) => {
        item.state = 'MERGED';
    });
    const { draft: _draft, ...identity } = pr;
    inventory.pullRequests.push({ ...identity, state: 'MERGED' });
    const action = humanAction(
        f,
        'record-repair',
        { repairs: [repair] },
        {
            type: 'INTEGRATION_FAILURE',
            executions: [implementationEntry, reviewEntry],
            safety: inventory,
            mutate: bundlePatch,
        },
    );
    return { ...action, implementation, review, repair, workspace };
}
