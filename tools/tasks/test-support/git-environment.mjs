import { execFileSync } from 'node:child_process';

const repositoryScopedVariables = execFileSync('git', ['rev-parse', '--local-env-vars'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
})
    .trim()
    .split(/\s+/);

// Git hooks export repository-local variables that override `git -C` in fixtures.
export function isolatedGitEnvironment(additions = {}) {
    const environment = { ...process.env, ...additions };
    for (const variable of repositoryScopedVariables) delete environment[variable];
    return environment;
}
