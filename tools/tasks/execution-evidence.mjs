import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { canonicalJson } from './storage.mjs';
import { parse, parseJson, reject, relativePath } from './contracts.mjs';
import { executionSpecSchema, executionResultSchema } from './execution-contracts.mjs';
import {
    equalJson,
    expectedCommand,
    specRequirements,
    specCriteria,
} from './validation-policy.mjs';
import { workspaceGit, clean, checkScope } from './lifecycle-git.mjs';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const invalid = (message, details = {}) => reject('INVALID_EVIDENCE', message, details);
export function readRegular(file) {
    const absolute = path.resolve(file);
    if (
        !fs.existsSync(absolute) ||
        fs.realpathSync(absolute) !== absolute ||
        !fs.lstatSync(absolute).isFile()
    )
        invalid('Missing/non-regular or symlinked evidence file', { file: absolute });
    const bytes = fs.readFileSync(absolute);
    return { path: absolute, digest: sha256(bytes), bytesBase64: bytes.toString('base64') };
}
export function outsideWorktrees(file, git) {
    const worktrees = git
        .run('worktree', 'list', '--porcelain', '-z')
        .split('\0')
        .filter((entry) => entry.startsWith('worktree '))
        .map((entry) => fs.realpathSync(entry.slice(9)));
    if (worktrees.some((root) => file === root || file.startsWith(root + path.sep)))
        invalid('Execution files/artifacts must be outside source worktrees');
}
function unique(entries, key, label) {
    if (new Set(entries.map((entry) => entry[key])).size !== entries.length)
        invalid(`Duplicated ${label} identity`);
}
export function captureExecution({
    db,
    input,
    executionSpecFile,
    assignment,
    record,
    frozen,
    paths,
    git,
    phase,
}) {
    if (!executionSpecFile) invalid('--execution-spec FILE is required');
    const source = readRegular(executionSpecFile);
    outsideWorktrees(source.path, git);
    const spec = parse(
        executionSpecSchema,
        parseJson(Buffer.from(source.bytesBase64, 'base64').toString('utf8'), 'INVALID_EVIDENCE'),
        'INVALID_EVIDENCE',
    );
    const result = parse(executionResultSchema, input.result, 'INVALID_EVIDENCE');
    const policy = frozen.definition.policy;
    if (!policy?.resolved) invalid('No trusted, fully resolved pinned policy');
    if (
        source.digest !== result.specDigest ||
        spec.executionId !== result.executionId ||
        spec.attemptId !== result.attemptId ||
        spec.type !== result.type ||
        spec.mode !== assignment.mode ||
        spec.task.id !== input.taskId ||
        result.taskId !== input.taskId ||
        spec.task.assignmentId !== input.assignmentId ||
        result.assignmentId !== input.assignmentId ||
        spec.task.expectedRevision !== input.expectedRevision ||
        result.expectedRevision !== input.expectedRevision
    )
        invalid('Execution/spec/result identity, digest, mode or revision mismatch');
    if (
        db
            .prepare(
                "SELECT evidence_id FROM evidence WHERE json_extract(payload_json, '$.result.executionId') = ? OR json_extract(payload_json, '$.result.attemptId') = ?",
            )
            .get(result.executionId, result.attemptId)
    )
        invalid(
            'Execution or attempt already accepted; a new logical stage requires a new execution',
        );
    const snapshot =
        result.type === 'IMPLEMENTATION' || result.type === 'CORRECTION'
            ? result.output.candidateCommit
            : result.type === 'REVIEW'
              ? result.output.candidateCommit
              : result.output.validatedCommit;
    if (
        !path.isAbsolute(spec.workspace.path) ||
        !fs.existsSync(spec.workspace.path) ||
        fs.realpathSync(spec.workspace.path) !== spec.workspace.path ||
        !path.isAbsolute(spec.result.path)
    )
        invalid('Execution workspace/result paths must be canonical absolute paths');
    const producerWorkspace = spec.workspace.path;
    const snapshotGit = workspaceGit(producerWorkspace, paths);
    const ownWorkspace = result.type === 'IMPLEMENTATION' || result.type === 'CORRECTION';
    if (
        ownWorkspace
            ? producerWorkspace !== assignment.workspace
            : producerWorkspace === assignment.workspace
    )
        invalid('Role has the wrong assigned/independent workspace');
    if (
        ownWorkspace
            ? spec.workspace.expectedHead !== (record.predecessorCandidate ?? record.baseline)
            : spec.workspace.expectedHead !== snapshot
    )
        invalid('Incorrect execution start snapshot');
    if (snapshotGit.commit('HEAD') !== snapshot)
        reject('CANDIDATE_MISMATCH', 'Execution snapshot HEAD differs from reported commit');
    clean(snapshotGit);
    if (!ownWorkspace && snapshotGit.branch() === record.branch)
        invalid('Independent snapshot cannot use implementation branch');
    const specBlob = git.blob(frozen.baseline, frozen.definition.task.specIdentity.path);
    const policyBlob = git.blob(frozen.baseline, policy.path);
    if (
        spec.task.registryCommit !== frozen.baseline ||
        spec.task.specPath !== specBlob.path ||
        spec.task.specDigest !== sha256(specBlob.content) ||
        spec.validation.policyCommit !== frozen.baseline ||
        spec.validation.policyDigest !== sha256(policyBlob.content) ||
        !equalJson(spec.task.criteria, specCriteria(policy.resolved, phase)) ||
        !equalJson(spec.validation.requirements, specRequirements(policy.resolved, phase)) ||
        !equalJson(spec.scope.allowedPaths, record.effectiveScope) ||
        spec.repository.targetRef !== frozen.targetRef ||
        spec.repository.baselineCommit !== record.baseline ||
        spec.repository.branchRef !== record.branch
    )
        invalid('Spec differs from frozen task, scope, branch or trusted policy requirements');
    if (spec.authorization.createDraftPullRequest && result.type !== 'IMPLEMENTATION')
        invalid('Only implementation may create draft PR');
    if (ownWorkspace && (!spec.authorization.modifyFiles || !spec.authorization.createCommits))
        invalid('Manual/agent Git permission must be explicit');
    if (
        result.partialEffects.workspaceModified === null ||
        result.partialEffects.remoteBranchPublished === null
    )
        invalid('Successful lifecycle requires known partial effects');
    if (ownWorkspace) {
        checkScope(result.partialEffects.knownPaths, record.effectiveScope);
        for (const commit of result.partialEffects.commitsCreated)
            if (
                !snapshotGit.ancestor(record.baseline, commit) ||
                !snapshotGit.ancestor(commit, snapshot)
            )
                invalid('Reported commit effects do not belong to this candidate');
    }
    if (
        (!ownWorkspace &&
            (result.partialEffects.workspaceModified !== false ||
                result.partialEffects.commitsCreated.length ||
                result.partialEffects.knownPaths.length ||
                result.partialEffects.remoteBranchPublished !== false ||
                result.partialEffects.pullRequest !== null)) ||
        (result.partialEffects.remoteBranchPublished === true &&
            !spec.authorization.pushAssignedBranch)
    )
        invalid('Partial effects contradict role authorizations');
    if (spec.recovery !== null)
        invalid(
            'Recovery requires separately verified effects; not admitted by this lifecycle handler',
        );
    if (Date.parse(result.finishedAt) < Date.parse(result.startedAt))
        invalid('Execution time order is invalid');
    const published = readRegular(spec.result.path);
    outsideWorktrees(published.path, git);
    const publishedResult = parseJson(
        Buffer.from(published.bytesBase64, 'base64').toString('utf8'),
        'INVALID_EVIDENCE',
    );
    if (!equalJson(publishedResult, result)) invalid('Inline result differs from published result');
    const root = path.dirname(published.path),
        artifacts = [];
    const artifactRefs = [
        ...result.checks.flatMap((check) => check.artifactRefs),
        ...(result.output.visualArtifacts ?? []),
    ];
    for (const ref of [...new Set(artifactRefs)].toSorted()) {
        parse(relativePath, ref, 'INVALID_EVIDENCE');
        const file = path.resolve(root, ref);
        if (!file.startsWith(root + path.sep)) invalid('Artifact escapes attempt root');
        const artifact = readRegular(file);
        outsideWorktrees(artifact.path, git);
        artifacts.push({ ref, ...artifact });
    }
    unique(result.checks, 'id', 'check');
    unique(result.acceptanceCriteria, 'criterionId', 'criterion');
    const requirements = policy.resolved.requirements[phase];
    const positive =
        !['REVIEW', 'INTEGRATION_VALIDATION'].includes(result.type) ||
        ['APPROVED', 'PASSED'].includes(result.output.decision);
    const checkBase =
        result.type === 'INTEGRATION_VALIDATION' ? record.integrationBaseCommit : record.baseline;
    for (const check of result.checks) {
        const requirement = requirements.find((entry) => entry.id === check.id);
        if (
            !requirement ||
            check.commit !== snapshot ||
            check.workingDirectory !== producerWorkspace ||
            check.command !== expectedCommand(requirement.command, checkBase, snapshot)
        )
            invalid('Unknown check or incorrect command/SHA/cwd', { checkId: check.id });
        if (check.trust === 'ARTIFACT_BACKED' && !check.artifactRefs.length)
            invalid('Artifact-backed claim has no artifact');
        if (check.outcome === 'NOT_APPLICABLE') {
            if (!requirement.allowNotApplicable || !check.artifactRefs.length)
                invalid('Applicability exemption not authorized');
            const proofs = artifacts
                .filter((artifact) => check.artifactRefs.includes(artifact.ref))
                .map((artifact) =>
                    parseJson(
                        Buffer.from(artifact.bytesBase64, 'base64').toString('utf8'),
                        'INVALID_EVIDENCE',
                    ),
                );
            const valid = proofs.some(
                (proof) =>
                    proof.schemaVersion === 1 &&
                    proof.rule === requirement.applicabilityProofRule &&
                    proof.commit === snapshot &&
                    proof.baseline === checkBase &&
                    proof.checkId === check.id &&
                    proof.exitCode === 0 &&
                    (proof.rule === 'NO_AFFECTED_PROJECTS'
                        ? equalJson(proof.projects, []) &&
                          proof.command ===
                              `bunx nx show projects --affected --base=${checkBase} --head=${snapshot} --json`
                        : proof.project === requirement.applicabilityContext?.project &&
                          proof.target === requirement.applicabilityContext?.target &&
                          Array.isArray(proof.configuredTargets) &&
                          proof.configuredTargets.every((target) => typeof target === 'string') &&
                          !proof.configuredTargets.includes(proof.target) &&
                          proof.command === `bunx nx show project ${proof.project} --json`),
            );
            if (!valid) invalid('Missing/invalid applicability proof');
        }
    }
    for (const requirement of requirements)
        if (
            requirement.required &&
            !result.checks.some(
                (check) =>
                    check.id === requirement.id &&
                    (!positive || ['PASSED', 'NOT_APPLICABLE'].includes(check.outcome)),
            )
        )
            invalid('Mandatory check omitted, failed or skipped', { checkId: requirement.id });
    for (const criterion of result.acceptanceCriteria) {
        const trusted = policy.resolved.criteria.find(
            (entry) => entry.id === criterion.criterionId,
        );
        if (
            !trusted ||
            criterion.checkRefs.some((id) => !result.checks.some((check) => check.id === id))
        )
            invalid('Unknown criterion/check reference');
        for (const ref of [...criterion.implementationRefs, ...criterion.testRefs]) {
            parse(relativePath, ref, 'INVALID_EVIDENCE');
            if (!git.blob(snapshot, ref, true)) git.blob(record.baseline, ref);
        }
        if (
            criterion.status === 'SATISFIED' &&
            criterion.checkRefs.some(
                (id) =>
                    !['PASSED', 'NOT_APPLICABLE'].includes(
                        result.checks.find((check) => check.id === id).outcome,
                    ),
            )
        )
            invalid('Satisfied criterion references a failed/skipped check');
        if (
            criterion.status === 'SATISFIED' &&
            !(
                criterion.implementationRefs.length +
                criterion.testRefs.length +
                criterion.checkRefs.length
            )
        )
            invalid('Satisfied criterion has no evidence references');
    }
    for (const criterion of specCriteria(policy.resolved, phase))
        if (
            criterion.required &&
            !result.acceptanceCriteria.some(
                (entry) =>
                    entry.criterionId === criterion.id &&
                    (!positive || entry.status === 'SATISFIED'),
            )
        )
            invalid('Required criterion missing or unsatisfied', { criterionId: criterion.id });
    const files = [source, published, ...artifacts];
    const recheck = () => {
        workspaceGit(producerWorkspace, paths);
        for (const file of files)
            if (readRegular(file.path).digest !== file.digest)
                invalid('Evidence changed before commit');
        if (snapshotGit.commit('HEAD') !== snapshot)
            reject('CANDIDATE_MISMATCH', 'Execution snapshot moved');
        clean(snapshotGit);
    };
    return {
        spec,
        result,
        snapshot,
        producerWorkspace,
        recheck,
        archive: {
            kind: 'EXECUTION',
            spec,
            result,
            source,
            published,
            artifacts,
            verification: 'SCHEMA_GIT_ARTIFACTS_VALIDATED_NOT_REEXECUTED',
        },
    };
}

// Provider-neutral producer helper. A single exclusive publisher owns this path;
// stale claims/partial files are preserved for explicit reconciliation, not retried.
export function publishExecutionResult(file, result) {
    parse(executionResultSchema, result, 'INVALID_EVIDENCE');
    const absolute = path.resolve(file),
        directory = path.dirname(absolute);
    if (fs.realpathSync(directory) !== directory) invalid('Artifact directory uses symlinks');
    const claim = absolute + '.publish-lock',
        temporary = absolute + '.' + randomUUID() + '.tmp';
    const lock = fs.openSync(claim, 'wx', 0o600);
    try {
        if (fs.existsSync(absolute)) invalid('Result publication is immutable');
        const fd = fs.openSync(temporary, 'wx', 0o600);
        try {
            fs.writeFileSync(fd, canonicalJson(result));
            fs.fsyncSync(fd);
        } finally {
            fs.closeSync(fd);
        }
        // Linking a fully fsynced same-directory file publishes atomically without
        // rename's overwrite race, even if an unexpected writer ignores the claim.
        fs.linkSync(temporary, absolute);
        fs.unlinkSync(temporary);
        const parent = fs.openSync(directory, 'r');
        try {
            fs.fsyncSync(parent);
        } finally {
            fs.closeSync(parent);
        }
    } finally {
        fs.closeSync(lock);
        fs.unlinkSync(claim);
    }
    return sha256(fs.readFileSync(absolute));
}
