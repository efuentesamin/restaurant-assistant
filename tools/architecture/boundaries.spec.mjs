import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { check, contexts } from './check.mjs';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const nxPackage = require.resolve('nx/package.json');
const nxBinary = path.resolve(path.dirname(nxPackage), require(nxPackage).bin.nx);
const configuration = JSON.parse(readFileSync(path.join(repository, '.oxlintrc.json'), 'utf8'));
const projects = [
    ['orders-domain', 'libs/orders/domain', ['scope:orders', 'type:domain']],
    ['orders-application', 'libs/orders/application', ['scope:orders', 'type:application']],
    [
        'orders-infrastructure',
        'libs/orders/infrastructure',
        ['scope:orders', 'type:infrastructure'],
    ],
    ['orders-composition', 'libs/orders/composition', ['scope:orders', 'type:composition']],
    ['catalog-domain', 'libs/catalog/domain', ['scope:catalog', 'type:domain']],
    ['catalog-public-api', 'libs/catalog/public-api', ['scope:catalog', 'type:public-api']],
    ['shared-kernel', 'libs/shared/kernel', ['scope:shared', 'type:shared']],
    ['shared-persistence', 'libs/shared/persistence', ['scope:shared', 'type:shared']],
    ['core-api', 'apps/core-api', []],
    ['worker', 'apps/worker', []],
];
let workspace;

function json(relative, value) {
    const destination = path.join(workspace, relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, JSON.stringify(value));
}

function source(name, code) {
    const project = projects.find(([id]) => id === name);
    if (!project) throw new Error(`Unknown fixture project: ${name}`);
    writeFileSync(path.join(workspace, project[1], 'index.ts'), code);
}

function nx(args) {
    const result = spawnSync(process.execPath, [nxBinary, ...args], {
        cwd: workspace,
        encoding: 'utf8',
        timeout: 45_000,
        env: {
            ...process.env,
            NX_DAEMON: 'false',
            NX_ISOLATE_PLUGINS: 'false',
            NX_WORKSPACE_DATA_DIRECTORY: path.join(workspace, '.nx/workspace-data'),
            NX_CACHE_DIRECTORY: path.join(workspace, '.nx/cache'),
        },
    });
    if (result.error) throw result.error;
    return { status: result.status, output: result.stdout + result.stderr };
}

beforeAll(() => {
    // Disposable workspace: no fixture packages or forbidden imports enter product code.
    workspace = mkdtempSync(path.join(tmpdir(), 'restaurant-boundaries-'));
    symlinkSync(path.join(repository, 'node_modules'), path.join(workspace, 'node_modules'), 'dir');
    const nxConfiguration = JSON.parse(readFileSync(path.join(repository, 'nx.json'), 'utf8'));
    json('nx.json', {
        analytics: false,
        plugins: nxConfiguration.plugins.filter((plugin) => plugin.plugin === '@nx/oxlint'),
    });
    json('.oxlintrc.json', configuration);
    const manifest = JSON.parse(readFileSync(path.join(repository, 'package.json'), 'utf8'));
    json('package.json', {
        name: manifest.name,
        private: true,
        workspaces: ['apps/*', 'libs/*/*'],
        dependencies: manifest.dependencies,
        devDependencies: manifest.devDependencies,
    });
    writeFileSync(
        path.join(workspace, 'bun.lock'),
        readFileSync(path.join(repository, 'bun.lock')),
    );
    json('tsconfig.base.json', {
        compilerOptions: {
            baseUrl: '.',
            paths: Object.fromEntries(
                projects.map(([name, root]) => [
                    `@restaurant-platform/${name}`,
                    [`${root}/index.ts`],
                ]),
            ),
        },
    });
    for (const [name, root, tags] of projects) {
        json(`${root}/package.json`, {
            name: `@restaurant-platform/${name}`,
            exports: './index.ts',
            nx: { tags, projectType: root.startsWith('apps/') ? 'application' : 'library' },
        });
        source(name, 'export const value = 1;\n');
    }
    const result = nx(['graph', '--print']);
    expect(result.status, result.output).toBe(0);
    const graph = JSON.parse(result.output).graph;
    for (const [name] of projects)
        expect(graph.nodes[`@restaurant-platform/${name}`]).toBeDefined();
});

afterAll(() => {
    if (workspace) rmSync(workspace, { recursive: true, force: true });
});

test('every documented context has intersecting scope and layer constraints', () => {
    const constraints = configuration.rules['@nx/enforce-module-boundaries'][1].depConstraints;
    for (const context of contexts) {
        expect(constraints).toContainEqual({
            sourceTag: `scope:${context}`,
            onlyDependOnLibsWithTags: [`scope:${context}`, 'scope:shared', 'type:public-api'],
        });
        expect(constraints).toContainEqual({
            allSourceTags: [
                `scope:${context}`,
                '/^type:(domain|application|public-api|composition)$/',
            ],
            onlyDependOnLibsWithTags: [`scope:${context}`, 'scope:shared'],
        });
    }
});

test.each([
    ['local application to domain', 'orders-application', 'orders-domain', true],
    ['consumer adapter to provider contract', 'orders-infrastructure', 'catalog-public-api', true],
    ['domain to pure kernel', 'orders-domain', 'shared-kernel', true],
    ['composition to infrastructure', 'orders-composition', 'orders-infrastructure', true],
    ['cross-context internals', 'orders-infrastructure', 'catalog-domain', false],
    ['domain to infrastructure', 'orders-domain', 'orders-infrastructure', false],
    ['application to another context contract', 'orders-application', 'catalog-public-api', false],
    ['composition to another context contract', 'orders-composition', 'catalog-public-api', false],
    ['shared to business context', 'shared-persistence', 'orders-domain', false],
    ['app to app', 'core-api', 'worker', false],
])('%s through actual Nx/Oxlint', (_description, from, to, permitted) => {
    source(
        from,
        `import { value } from '@restaurant-platform/${to}';\nexport const importedValue = value;\n`,
    );
    try {
        const result = nx([
            'run',
            `@restaurant-platform/${from}:lint`,
            '--skip-nx-cache',
            '--output-style=static',
        ]);
        expect(result.status, result.output).toBe(permitted ? 0 : 1);
        if (!permitted) {
            expect(result.output).toContain('@nx(enforce-module-boundaries)');
            expect(result.output).not.toMatch(
                /Failed to (?:load|resolve)|Cannot find module|Unable to resolve/,
            );
        }
        expect(check(workspace).length === 0).toBe(permitted);
    } finally {
        source(from, 'export const value = 1;\n');
    }
});

test('standalone checker supplies shared-layer precision absent from canonical Nx tags', () => {
    source('orders-domain', "export { value } from '@restaurant-platform/shared-persistence';\n");
    try {
        expect(check(workspace)).toContainEqual(
            expect.stringContaining(
                'Forbidden dependency libs/orders/domain -> libs/shared/persistence',
            ),
        );
    } finally {
        source('orders-domain', 'export const value = 1;\n');
    }
});
