import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { preparedRepository } from './preparation.mjs';
import { git, task } from './repository.mjs';
import { gitContext } from '../git-context.mjs';
import { sha256 } from '../execution-evidence.mjs';
import { expectedCommand, specCriteria } from '../validation-policy.mjs';

const reviewAt = '2026-01-01T00:02:00.000Z';
const validationAt = '2026-01-01T00:03:00.000Z';
export function legacyReconciliationFixture({ visualAncestorScope = false } = {}) {
    const f = preparedRepository({
        files: visualAncestorScope
            ? { 'docs/design/reference.html/only-this/historical.txt': 'historical scoped file' }
            : {},
        tasks: [
            task('A', ['src/a']),
            task('B', ['src/b'], ['A']),
            task('D', ['src/d'], ['B']),
            task('UX-T01', [
                visualAncestorScope ? 'docs/design/reference.html/only-this' : 'docs/design',
            ]),
            ...(visualAncestorScope ? [task('V', ['src/v'], ['UX-T01'])] : []),
        ],
        policy: (p) => {
            p.tasks['UX-T01'].visualApprovalRequired = true;
            p.criteria['UX-T01'] = [
                {
                    id: 'UX-T01.AC-01',
                    description: 'Fixture UX review criterion',
                    required: true,
                    reference: 'Fixture specification',
                },
                {
                    id: 'UX-T01.AC-VISUAL',
                    description: 'Fixture visual criterion required at integration validation',
                    required: true,
                    requiredPhases: ['integrationValidation'],
                    reference: 'Fixture specification',
                },
            ];
            p.checks['fixture.test'] = {
                id: 'fixture.test',
                required: true,
                commandKind: 'EXECUTABLE',
                command: 'node --test --test-reporter=tap tests/audit.test.mjs',
                allowNotApplicable: false,
                applicabilityProofRule: null,
                description: 'Actual disposable current-target test, not product policy evidence',
            };
            for (const phase of ['implementation', 'review', 'integrationValidation'])
                p.profiles.FIXTURE[phase].push('fixture.test');
            return p;
        },
    });
    fs.mkdirSync(path.join(f.repository, 'src/a'), { recursive: true });
    fs.mkdirSync(path.join(f.repository, 'tests'), { recursive: true });
    fs.mkdirSync(path.join(f.repository, 'docs/design'), { recursive: true });
    if (visualAncestorScope)
        fs.rmSync(path.join(f.repository, 'docs/design/reference.html'), { recursive: true });
    fs.writeFileSync(path.join(f.repository, 'src/a/fixture.txt'), 'validated effect');
    fs.writeFileSync(
        path.join(f.repository, 'docs/design/reference.html'),
        '<main>Approved fixture reference</main>',
    );
    fs.writeFileSync(
        path.join(f.repository, 'tests/audit.test.mjs'),
        "import{test}from'node:test';import{strict as assert}from'node:assert';import fs from'node:fs';test('current target fixture effect',()=>assert.equal(fs.readFileSync('src/a/fixture.txt','utf8'),'validated effect'));\n",
    );
    git(f.repository, 'add', '.');
    git(f.repository, 'commit', '-m', 'test: current target evidence for legacy audit');
    const target = git(f.repository, 'rev-parse', 'HEAD');
    const reviewer = path.join(f.temporary, 'reviewer'),
        validator = path.join(f.temporary, 'validator');
    git(f.repository, 'worktree', 'add', '--detach', reviewer, target);
    git(f.repository, 'worktree', 'add', '--detach', validator, target);
    const old = (cwd, owner) => ({
        ...f.record('COMPLETED', cwd),
        owner,
        candidate: f.baseline,
        commit: f.baseline,
        evidence: 'Historical prose, not current check evidence',
        review: 'Historical unknown',
    });
    const legacy = f.legacy(
        {
            A: old(f.one, 'legacy-A'),
            B: old(f.two, 'legacy-B'),
            'UX-T01': old(f.repository, 'legacy-UX'),
        },
        [{ id: 'D', record: f.record('IN_PROGRESS', f.one), reason: 'Previously released' }],
    );
    const sources = {
        state: fs.readFileSync(path.join(legacy, 'state.json')),
        released: fs.readFileSync(path.join(legacy, 'released.jsonl')),
    };
    const dry = f.service().execute('migrate', { dryRun: true });
    if (!dry.valid) throw new Error('Disposable migration fixture is invalid');
    const migration = f.migration(
        ['A', 'B', 'UX-T01'].map((id) => f.mapping(id, 'PRESERVE_COMPLETED')),
    );
    const receipt = f.service().execute('migrate', { input: migration });
    return { ...f, target, reviewer, validator, sources, migration, receipt };
}
export function auditAction(f, id, options = {}) {
    const service = f.service(),
        shown = service.execute('show', { id }),
        record = shown.task.record,
        target = git(f.repository, 'rev-parse', 'HEAD'),
        current = gitContext(f.repository),
        definition = shown.assignment.definition,
        resolved = definition.policy.resolved,
        history = service.execute('history', { id }),
        imported = history.evidence.find((entry) => entry.payload.kind === 'LEGACY_ATTESTATION');
    const input = {
        command: 'reconcile-legacy-completion',
        taskId: id,
        requestId: randomUUID(),
        assignmentId: record.assignmentId,
        expectedRevision: shown.task.revision,
        actor: { role: 'HUMAN', id: 'fixture-auditor' },
        validatedCommit: target,
        authorization: {
            interventionId: randomUUID(),
            authorizedBy: { role: 'HUMAN', id: 'fixture-auditor' },
            authorizedAt: '2026-01-01T00:05:00.000Z',
            reason: 'Explicit reviewed current-target fixture audit, not historical proof',
        },
    };
    const dir = path.join(f.temporary, 'audit-' + randomUUID());
    fs.mkdirSync(dir);
    const base = current.run('rev-list', '--first-parent', '--max-parents=0', target).trim();
    const authority = {
        registryPath: 'docs/implementation/tasks.json',
        registryObjectId: current.blob(target, 'docs/implementation/tasks.json').objectId,
        specPath: definition.task.specIdentity.path,
        specDigest: sha256(current.blob(target, definition.task.specIdentity.path).content),
        policyPath: definition.policy.path,
        policyDigest: sha256(current.blob(target, definition.policy.path).content),
    };
    function stage(phase, workspace, producedBy, finishedAt) {
        const checks = resolved.requirements[phase].map((requirement) => {
            const command = expectedCommand(requirement.command, base, target),
                index = randomUUID();
            const outputPath = path.join(dir, `output-${index}.txt`),
                reportPath = path.join(dir, `check-${index}.json`);
            let output = null;
            if (command !== null) {
                const response = spawnSync('sh', ['-c', command], {
                    cwd: workspace,
                    encoding: 'utf8',
                    timeout: 15000,
                });
                if (response.status !== 0)
                    throw new Error(`Real fixture test failed: ${response.stderr}`);
                // The actual TAP output is retained in the machine-readable fixture report.
                // This is cooperative evidence, not a check executor or provider authentication.
                const raw = response.stdout;
                if (!/^# pass 1$/m.test(raw) || !/^# fail 0$/m.test(raw))
                    throw new Error('Fixture test did not run a real passing test');
                fs.writeFileSync(
                    outputPath,
                    JSON.stringify({
                        success: true,
                        numPassedTests: 1,
                        numFailedTests: 0,
                        numPendingTests: 0,
                        testResults: [
                            {
                                status: 'passed',
                                assertionResults: [
                                    { status: 'passed', title: 'current target fixture effect' },
                                ],
                            },
                        ],
                        rawOutput: raw,
                    }),
                );
                output = { path: outputPath, digest: sha256(fs.readFileSync(outputPath)) };
            }
            const summary = `Independent ${phase} on exact current target: ${requirement.id}`;
            fs.writeFileSync(
                reportPath,
                JSON.stringify({
                    schemaVersion: 1,
                    phase,
                    checkId: requirement.id,
                    snapshot: target,
                    comparisonBase: base,
                    workingDirectory: workspace,
                    command,
                    exitCode: command === null ? null : 0,
                    outcome: 'PASSED',
                    summary,
                }),
            );
            return {
                id: requirement.id,
                command,
                outcome: 'PASSED',
                exitCode: command === null ? null : 0,
                report: { path: reportPath, digest: sha256(fs.readFileSync(reportPath)) },
                output,
                summary,
            };
        });
        return {
            producedBy,
            workspace,
            decision: phase === 'review' ? 'APPROVED' : 'PASSED',
            finishedAt,
            checks,
            criteria: specCriteria(resolved, phase).map((criterion) => ({
                id: criterion.id,
                status: criterion.required ? 'SATISFIED' : 'NOT_VERIFIED',
                checkRefs: criterion.required ? checks.map((check) => check.id) : [],
                summary: `Synthetic fixture assessment of ${criterion.id}`,
            })),
        };
    }
    const audit = {
        schemaVersion: 1,
        mutation: structuredClone(input),
        repository: {
            commonDirectory: f.paths.commonDirectory,
            targetRef: 'refs/heads/dev',
            observationRef: 'refs/heads/dev',
            targetCommit: target,
            comparisonBase: base,
        },
        imported: {
            evidenceId: imported.evidenceId,
            digest: imported.digest,
            originalValidatedCommit: record.validatedCommit,
            candidateCommit: record.legacyRecord.candidate ?? null,
        },
        authority,
        review: stage('review', f.reviewer, 'fixture-independent-reviewer', reviewAt),
        validation: stage(
            'integrationValidation',
            f.validator,
            'fixture-independent-validator',
            validationAt,
        ),
        visualApproval:
            id === 'UX-T01'
                ? {
                      interventionId: randomUUID(),
                      authorizedBy: { role: 'HUMAN', id: 'fixture-visual-human' },
                      authorizedAt: '2026-01-01T00:02:30.000Z',
                      reason: 'Exact current target fixture visual reference approved',
                      referencePath: 'docs/design/reference.html',
                      objectId: current.blob(target, 'docs/design/reference.html').objectId,
                  }
                : null,
        independence: {
            confirmedBy: { role: 'HUMAN', id: input.actor.id },
            summary: 'Explicit synthetic human confirmation, not external identity authentication',
            evidenceRefs: ['fixture-independent-current-target-reports'],
        },
    };
    options.mutate?.({ input, audit });
    const file = path.join(dir, 'legacy-audit.json');
    fs.writeFileSync(file, JSON.stringify(audit));
    return {
        input,
        audit,
        file,
        directory: dir,
        apply: (cwd = f.repository) =>
            f.service(cwd).execute('reconcile-legacy-completion', { input, legacyAuditFile: file }),
    };
}
