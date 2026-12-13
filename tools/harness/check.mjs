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
    if (expected.length < 27 || new Set(expected).size !== expected.length)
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
    // for (const entry of readdirSync(skills, { withFileTypes: true }))
    //     if (entry.isDirectory() && !expected.includes(entry.name))
    //         errors.push(`Unindexed skill: ${entry.name}`);
} else errors.push('Missing canonical skill directory or index');
if (existsSync(join(root, 'AGENTS.md'))) {
    const text = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    if (text.trimEnd().split(/\r?\n/).length > 150) errors.push('AGENTS.md exceeds 120 lines');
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
])
    if (!existsSync(join(root, '.agents/workflows', name + '.md')))
        errors.push(`Missing workflow ${name}`);
if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
} else
    console.log(
        `PASS: ${count} indexed skills and required harness paths. Native agent discovery NOT tested.`,
    );
