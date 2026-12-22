import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fixture, git } from './repository.mjs';
import { gitContext } from '../git-context.mjs';
import { sha256, publishExecutionResult } from '../execution-evidence.mjs';
import { specRequirements, specCriteria, expectedCommand } from '../validation-policy.mjs';

export const human = { role: 'HUMAN', id: 'fixture-human' };
export const coordinator = { role: 'COORDINATOR', id: 'fixture-coordinator' };
export function lifecycleFixture(options) {
    const f = options?.fixture ?? fixture(options);
    const taskId = options?.taskId ?? 'A';
    const mode = options?.mode ?? 'MANUAL';
    if (!options?.skipInit) f.service().execute('init', { input: f.init });
    f.service().execute('reserve', { input: f.reserve(taskId, `reserve-${taskId}`, mode) });
    const view = () => f.service().execute('show', { id: taskId });
    const mutate = (
        command,
        extra = {},
        cwd = f.repository,
        actor = mode === 'ORCHESTRATED' ? coordinator : human,
    ) => {
        const shown = view();
        const input = {
            command,
            taskId,
            requestId: randomUUID(),
            assignmentId: shown.task.record.assignmentId,
            expectedRevision: shown.task.revision,
            actor,
            ...extra,
        };
        return f.service(cwd).execute(command, { input });
    };
    const commit = (file = 'src/a/implementation.txt', content = randomUUID()) => {
        fs.mkdirSync(path.dirname(path.join(f.one, file)), { recursive: true });
        fs.writeFileSync(path.join(f.one, file), content);
        git(f.one, 'add', '.');
        git(f.one, 'commit', '-m', 'test: scoped candidate');
        return git(f.one, 'rev-parse', 'HEAD');
    };
    const prepare = (
        type,
        { findings = [], decision, snapshot, producerId, pullRequest, specPatch, resultPatch } = {},
    ) => {
        const shown = view(),
            record = shown.task.record,
            frozen = shown.assignment,
            own = ['IMPLEMENTATION', 'CORRECTION'].includes(type);
        const actualSnapshot =
            snapshot ??
            (type === 'INTEGRATION_VALIDATION'
                ? (record.repairCommits?.at(-1) ?? record.integration.mergeCommit)
                : own
                  ? git(f.one, 'rev-parse', 'HEAD')
                  : record.candidateCommit);
        const cwd = own ? f.one : (options?.reviewWorkspace ?? f.two);
        if (!own) git(cwd, 'checkout', '--detach', actualSnapshot);
        const phase = own
            ? 'implementation'
            : type === 'REVIEW'
              ? 'review'
              : 'integrationValidation';
        const resolved = frozen.definition.policy.resolved;
        const directory = path.join(f.temporary, 'attempts', randomUUID());
        fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
        const executionSpecFile = path.join(directory, 'spec.json');
        const spec = {
            schemaVersion: 1,
            executionId: randomUUID(),
            attemptId: randomUUID(),
            type,
            mode,
            task: {
                id: taskId,
                assignmentId: record.assignmentId,
                expectedRevision: shown.task.revision,
                registryCommit: frozen.baseline,
                specPath: frozen.definition.task.specIdentity.path,
                specDigest: sha256(
                    gitContext(f.repository).blob(
                        frozen.baseline,
                        frozen.definition.task.specIdentity.path,
                    ).content,
                ),
                criteria: specCriteria(resolved, phase),
            },
            repository: {
                targetRef: frozen.targetRef,
                baselineCommit: record.baseline,
                branchRef: record.branch,
            },
            workspace: {
                path: cwd,
                expectedHead: own
                    ? (record.predecessorCandidate ?? record.baseline)
                    : actualSnapshot,
            },
            scope: { allowedPaths: record.effectiveScope },
            authorization: {
                modifyFiles: own,
                createCommits: own,
                pushAssignedBranch: own && mode === 'ORCHESTRATED',
                createDraftPullRequest:
                    type === 'IMPLEMENTATION' && mode === 'ORCHESTRATED' && !record.pullRequest,
                updateDraftPullRequest: own && mode === 'ORCHESTRATED',
                mergePullRequest: false,
                extendScope: false,
                forcePush: false,
                modifyTarget: false,
                approvePullRequest: false,
                markReady: false,
            },
            validation: {
                policyCommit: frozen.baseline,
                policyDigest: sha256(
                    gitContext(f.repository).blob(frozen.baseline, frozen.policyIdentity.path)
                        .content,
                ),
                requirements: specRequirements(resolved, phase),
            },
            result: { schemaVersion: 1, path: path.join(directory, 'result.json') },
            inputs:
                type === 'IMPLEMENTATION'
                    ? {}
                    : type === 'CORRECTION'
                      ? {
                            candidateCommit: record.predecessorCandidate,
                            reviewEvidenceId: record.reviewEvidenceId,
                            correctionRound: record.correctionRound,
                            requiredFindingIds: record.requiredFindingIds,
                            findings: record.findings,
                            pullRequest: record.pullRequest,
                        }
                      : type === 'REVIEW'
                        ? {
                              candidateCommit: record.candidateCommit,
                              implementationEvidenceId: record.implementationEvidenceId,
                              previousFindings: record.findings ?? [],
                              waivers: record.waivers ?? [],
                          }
                        : {
                              candidateCommit: record.candidateCommit,
                              mergeCommit: record.integration.mergeCommit,
                              validationCommit: actualSnapshot,
                              integrationBaseCommit: record.integrationBaseCommit,
                              repairCommits: record.repairCommits ?? [],
                              implementationEvidenceId: record.implementationEvidenceId,
                              reviewEvidenceId: record.reviewEvidenceId,
                          },
            recovery: null,
        };
        const role = {
            IMPLEMENTATION: 'IMPLEMENTER',
            CORRECTION: 'CORRECTOR',
            REVIEW: 'REVIEWER',
            INTEGRATION_VALIDATION: 'VALIDATOR',
        }[type];
        const pr =
            pullRequest === undefined
                ? own && mode === 'ORCHESTRATED'
                    ? {
                          repository: 'fixture/restaurant',
                          number: record.pullRequest?.number ?? 17,
                          headRef: 'fixture-one',
                          baseRef: 'dev',
                          headCommit: actualSnapshot,
                          draft: true,
                      }
                    : null
                : pullRequest;
        const result = {
            schemaVersion: 1,
            executionId: spec.executionId,
            attemptId: spec.attemptId,
            type,
            taskId,
            assignmentId: record.assignmentId,
            expectedRevision: shown.task.revision,
            specDigest: '',
            producedBy: { role, id: producerId ?? role.toLowerCase() },
            outcome: 'SUCCEEDED',
            summary: 'Synthetic fixture result, not product evidence',
            startedAt: '2026-01-01T00:00:00.000Z',
            finishedAt: '2026-01-01T00:00:01.000Z',
            checks: resolved.requirements[phase].map((check) => ({
                id: check.id,
                command: expectedCommand(
                    check.command,
                    type === 'INTEGRATION_VALIDATION'
                        ? record.integrationBaseCommit
                        : record.baseline,
                    actualSnapshot,
                ),
                workingDirectory: cwd,
                commit: actualSnapshot,
                outcome: 'PASSED',
                exitCode: check.command === null ? null : 0,
                durationMs: 1,
                summary: 'Synthetic assessment',
                artifactRefs: [],
                trust: 'ATTESTED',
            })),
            acceptanceCriteria: resolved.criteria.map((criterion) => ({
                criterionId: criterion.id,
                status: 'SATISFIED',
                summary: 'Fixture criterion assessment',
                implementationRefs: [],
                testRefs: [],
                checkRefs: resolved.requirements[phase].map((check) => check.id),
            })),
            partialEffects: {
                workspaceModified: own,
                commitsCreated: own ? [actualSnapshot] : [],
                remoteBranchPublished: own && mode === 'ORCHESTRATED',
                pullRequest: pr,
                knownPaths: [],
            },
            output: own
                ? {
                      candidateCommit: actualSnapshot,
                      changedPaths: git(
                          f.one,
                          'diff',
                          '--no-renames',
                          '--name-only',
                          record.baseline,
                          actualSnapshot,
                      )
                          .split('\n')
                          .filter(Boolean)
                          .toSorted(),
                      pullRequest: pr,
                      resolvedFindings: (record.requiredFindingIds ?? []).map((findingId) => ({
                          findingId,
                          disposition: 'ADDRESSED',
                          reason: 'Corrector report, not authoritative closure',
                          references: ['fixture-code'],
                      })),
                      knownLimitations: [],
                      visualArtifacts: [],
                  }
                : type === 'REVIEW'
                  ? {
                        candidateCommit: actualSnapshot,
                        decision: decision ?? 'APPROVED',
                        findings,
                        residualRisks: [],
                    }
                  : {
                        candidateCommit: record.candidateCommit,
                        mergeCommit: record.integration.mergeCommit,
                        validatedCommit: actualSnapshot,
                        decision: decision ?? 'PASSED',
                        integrationFindings: findings,
                        residualRisks: [],
                    },
            failure: null,
            block: null,
            decisionRequest: null,
        };
        specPatch?.(spec);
        fs.writeFileSync(executionSpecFile, JSON.stringify(spec), { mode: 0o600 });
        result.specDigest = sha256(fs.readFileSync(executionSpecFile));
        resultPatch?.(result);
        fs.writeFileSync(spec.result.path, JSON.stringify(result), { mode: 0o600 });
        const command = own
            ? 'implemented'
            : type === 'REVIEW'
              ? result.output.decision === 'APPROVED'
                  ? 'approve-review'
                  : 'request-changes'
              : 'complete';
        const input = {
            command,
            taskId,
            requestId: randomUUID(),
            assignmentId: record.assignmentId,
            expectedRevision: shown.task.revision,
            actor: mode === 'ORCHESTRATED' ? coordinator : result.producedBy,
            result,
        };
        return {
            spec,
            result,
            executionSpecFile,
            input,
            cwd: own ? f.one : mode === 'ORCHESTRATED' ? f.repository : cwd,
            directory,
        };
    };
    const accept = (attempt, serviceOptions = {}) =>
        f.service(attempt.cwd, serviceOptions).execute(attempt.input.command, {
            input: attempt.input,
            executionSpecFile: attempt.executionSpecFile,
        });
    const implement = () => {
        commit();
        return accept(prepare('IMPLEMENTATION'));
    };
    const review = (reviewOptions) => {
        mutate('start-review', { candidateCommit: view().task.record.candidateCommit });
        return accept(prepare('REVIEW', reviewOptions));
    };
    const merge = (register = true) => {
        git(
            f.repository,
            'merge',
            '--no-ff',
            'fixture-one',
            '-m',
            'test: human-authorized fixture merge',
        );
        const mergeCommit = git(f.repository, 'rev-parse', 'HEAD');
        const integration = {
            method: 'MERGE_COMMIT',
            mergeCommit,
            targetRef: 'refs/heads/dev',
            pullRequestNumber: view().task.record.pullRequest?.number ?? null,
            mergedAt: '2026-01-01T01:00:00.000Z',
            humanAuthorization: {
                interventionId: null,
                authorizedBy: { ...human },
                authorizedAt: '2026-01-01T00:59:00.000Z',
                reason: 'Synthetic human authorization for disposable fixture only',
            },
        };
        if (register)
            mutate('integrated', {
                candidateCommit: view().task.record.candidateCommit,
                integration,
            });
        return integration;
    };
    return {
        ...f,
        mode,
        view,
        mutate,
        commit,
        prepare,
        accept,
        implement,
        review,
        merge,
        publishExecutionResult,
    };
}
export function finding(id = 'F1', severity = 'HIGH', status = 'OPEN') {
    return {
        id,
        severity,
        category: 'CORRECTNESS',
        location: { path: 'src/a/implementation.txt', line: 1 },
        description: 'Fixture defect',
        evidence: 'Fixture reproduction',
        impact: 'Fixture incorrect behavior',
        requiredAction: 'Correct fixture behavior',
        verification: 'Independent fixture assessment',
        status,
        supersededBy: null,
        waiverId: null,
    };
}
