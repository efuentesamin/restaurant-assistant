import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const root = process.cwd();
const errors = [];
const required = [
    'AGENTS.md',
    'docs/STACK.md',
    '.agents/SKILLS.md',
    '.agents/WORKFLOWS.md',
    '.agents/GUARDRAILS.md',
    '.agents/AGENT-INTEGRATION.md',
    'tools/architecture/check.mjs',
    'tools/architecture/check.test.mjs',
];
for (const path of required) if (!existsSync(join(root, path))) errors.push(`Missing ${path}`);
const skills = join(root, '.agents/skills');
const index = join(root, '.agents/SKILLS.md');
let count = 0;
if (existsSync(skills) && existsSync(index)) {
    const expected = [
        ...readFileSync(index, 'utf8').matchAll(/\]\(skills\/([^/]+)\/SKILL\.md\)/g),
    ].map((m) => m[1]);
    if (
        [
            'implement-vertical-slice',
            'create-domain-module',
            'create-workspace-library',
            'implement-aggregate',
            'implement-domain-service',
            'implement-domain-event',
            'implement-command',
            'implement-query',
            'implement-module-contract',
            'implement-process-manager',
            'implement-database-schema',
            'implement-repository',
            'implement-database-migration',
            'implement-transactional-infrastructure',
            'implement-integration-event',
            'implement-background-job',
            'implement-external-adapter',
            'implement-agent-tool',
            'implement-http-endpoint',
            'implement-authorization',
            'implement-frontend-feature',
            'implement-realtime-feature',
            'implement-tests',
            'review-architecture',
            'review-implementation',
            'refactor-implementation',
            'update-documentation',
            'design-screen',
            'extend-design-system',
            'review-ui',
        ].some((name) => !expected.includes(name)) ||
        new Set(expected).size !== expected.length
    )
        errors.push('Incomplete or duplicate skill index');
    for (const name of expected) {
        const path = join(skills, name, 'SKILL.md');
        if (!existsSync(path)) {
            errors.push(`Missing ${path}`);
            continue;
        }
        const text = readFileSync(path, 'utf8');
        const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        if (
            !front ||
            !front[1].split(/\r?\n/).includes(`name: ${name}`) ||
            !/^description:\s*\S/m.test(front[1])
        )
            errors.push(`Invalid basic frontmatter: ${name}`);
        count++;
    }
} else errors.push('Missing canonical skill directory or index');
if (existsSync(join(root, 'AGENTS.md'))) {
    const text = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    if (text.trimEnd().split(/\r?\n/).length > 160) errors.push('AGENTS.md exceeds 160 lines');
    for (const path of required.filter((p) => p.startsWith('.agents/')))
        if (!text.includes(path)) errors.push(`AGENTS.md does not route to ${path}`);
}
for (const name of [
    'NEXT-TASK',
    'IMPLEMENTATION',
    'BUGFIX',
    'REFACTORING',
    'REVIEW',
    'PARALLEL-WORK',
    'INTEGRATION',
    'TASK-LIFECYCLE',
    'UI-DESIGN',
])
    if (!existsSync(join(root, '.agents/workflows', name + '.md')))
        errors.push(`Missing workflow ${name}`);
for (const path of [
    '.agents/FRONTEND-GUARDRAILS.md',
    '.agents/templates/SCREEN-SPEC.md',
    '.agents/templates/UI-PATTERN.md',
])
    if (!existsSync(join(root, path))) errors.push(`Missing ${path}`);
if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else
    console.log(
        `PASS: ${count} indexed skills and required harness paths. Native agent discovery NOT tested.`,
    );
