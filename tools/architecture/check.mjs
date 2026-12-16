import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ts = require('typescript');
export const contexts = new Set(
    'identity tenancy restaurants catalog customers orders channels conversations agents billing notifications analytics'.split(
        ' ',
    ),
);
const layers = new Set(['domain', 'application', 'infrastructure', 'public-api', 'composition']);
const shared = new Set(['kernel', 'application', 'messaging', 'persistence', 'infrastructure']);
const ignored = new Set([
    'node_modules',
    'dist',
    'coverage',
    '.git',
    '.nx',
    '.agents',
    'agents',
    'build',
]);
function walk(dir) {
    return fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap((e) =>
            e.isDirectory()
                ? ignored.has(e.name)
                    ? []
                    : walk(path.join(dir, e.name))
                : e.isFile()
                  ? [path.join(dir, e.name)]
                  : [],
        );
}
export function classify(rel) {
    const [base, scope, layer] = rel.split('/');
    if (base === 'apps' && scope)
        return {
            key: `apps/${scope}`,
            scope,
            layer: 'app',
            frontend: /portal|website|extension/.test(scope),
            e2e: scope.endsWith('-e2e'),
        };
    if (base === 'libs' && contexts.has(scope) && layers.has(layer))
        return { key: `libs/${scope}/${layer}`, scope, layer };
    if (base === 'libs' && scope === 'shared' && shared.has(layer))
        return { key: `libs/shared/${layer}`, scope, layer };
    if (base === 'libs' && ['ui', 'api-client'].includes(scope))
        return { key: `libs/${scope}`, scope, layer: scope };
    return null;
}
export function allowed(a, b) {
    if (a.key === b.key) return true;
    if (b.layer === 'app') return false;
    if (a.layer === 'app')
        return a.frontend
            ? ['public-api', 'ui', 'api-client'].includes(b.layer) || b.key === 'libs/shared/kernel'
            : !['ui', 'api-client'].includes(b.layer);
    if (a.scope === 'shared')
        return (
            b.scope === 'shared' &&
            (a.layer === 'kernel'
                ? false
                : a.layer === 'application'
                  ? b.layer === 'kernel'
                  : ['kernel', 'application'].includes(b.layer))
        );
    if (['ui', 'api-client'].includes(a.layer))
        return (
            ['ui', 'api-client', 'public-api'].includes(b.layer) || b.key === 'libs/shared/kernel'
        );
    if (b.scope === 'shared')
        return a.layer === 'domain' || a.layer === 'public-api'
            ? b.layer === 'kernel'
            : a.layer === 'application'
              ? ['kernel', 'application'].includes(b.layer)
              : true;
    if (a.scope !== b.scope) return a.layer === 'infrastructure' && b.layer === 'public-api';
    return (
        {
            domain: [],
            application: ['domain', 'public-api'],
            infrastructure: ['domain', 'application', 'public-api'],
            'public-api': [],
            composition: ['domain', 'application', 'infrastructure', 'public-api'],
        }[a.layer]?.includes(b.layer) ?? false
    );
}
export function check(root) {
    const errors = [],
        edges = new Map(),
        projects = new Map(),
        packages = new Map();
    const report = (f, m) => errors.push(`${f}: ${m}`);
    const rel = (f) => path.relative(root, f).split(path.sep).join('/');
    const files = ['apps', 'libs'].flatMap((d) =>
        fs.existsSync(path.join(root, d)) ? walk(path.join(root, d)) : [],
    );
    for (const f of files.filter((file) => path.basename(file) === 'package.json')) {
        const r = rel(f),
            p = classify(r);
        if (!p) {
            report(r, 'Unclassified workspace package');
            continue;
        }
        if (path.posix.dirname(r) !== p.key) {
            report(r, 'Unexpected nested package');
            continue;
        }
        const pkg = JSON.parse(fs.readFileSync(f, 'utf8'));
        const pj = path.join(path.dirname(f), 'project.json');
        const tags = new Set([
            ...(pkg.nx?.tags ?? []),
            ...(fs.existsSync(pj) ? (JSON.parse(fs.readFileSync(pj, 'utf8')).tags ?? []) : []),
        ]);
        if (
            p.layer !== 'app' &&
            (!tags.has(`scope:${p.scope}`) ||
                !tags.has(`type:${p.scope === 'shared' ? 'shared' : p.layer}`))
        )
            report(r, 'Missing canonical scope/type tags');
        if (!pkg.name) report(r, 'Missing package name');
        else if (packages.has(pkg.name)) report(r, 'Duplicate package name');
        else packages.set(pkg.name, p);
        projects.set(p.key, p);
    }
    const config = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.base.json');
    const options = config
        ? ts.parseJsonConfigFileContent(
              ts.readConfigFile(config, ts.sys.readFile).config,
              ts.sys,
              root,
          ).options
        : {};
    function edge(a, b, r) {
        if (!allowed(a, b)) report(r, `Forbidden dependency ${a.key} -> ${b.key}`);
        if (a.key !== b.key) {
            if (!edges.has(a.key)) edges.set(a.key, new Set());
            edges.get(a.key).add(b.key);
        }
    }
    for (const f of files.filter((file) => /\.[cm]?[jt]sx?$/.test(file))) {
        const r = rel(f),
            a = classify(r);
        if (!a) {
            report(r, 'Unclassified source');
            continue;
        }
        if (!projects.has(a.key)) report(r, 'Missing project package.json');
        const source = ts.createSourceFile(
            f,
            fs.readFileSync(f, 'utf8'),
            ts.ScriptTarget.Latest,
            true,
        );
        const pure =
            a.layer === 'domain' || a.layer === 'public-api' || a.key === 'libs/shared/kernel';
        const restricted =
            /^(?:node:|bun(?::|$)|pg(?:\/|$)|drizzle-orm(?:\/|$)|express(?:\/|$)|bullmq(?:\/|$)|ioredis(?:\/|$)|redis(?:\/|$)|@langchain\/|langchain(?:\/|$)|socket\.io(?:-client)?(?:\/|$)|react(?:-dom)?(?:\/|$)|better-auth(?:\/|$)|@aws-sdk\/|zod(?:\/|$))/;
        function inspect(s) {
            if (pure && restricted.test(s)) report(r, `Forbidden pure-layer import ${s}`);
            if (
                a.layer === 'application' &&
                /^(pg|drizzle-orm|express|bullmq|ioredis|redis|better-auth|socket\.io)(\/|$)|^@langchain\//.test(
                    s,
                )
            )
                report(r, `Transport/persistence import in application: ${s}`);
            const name = s.startsWith('@') ? s.split('/').slice(0, 2).join('/') : s.split('/')[0];
            let b = packages.get(name);
            if (b && s !== name) report(r, `Deep workspace import ${s}`);
            if (!b) {
                const resolved = ts.resolveModuleName(s, f, options, ts.sys).resolvedModule
                    ?.resolvedFileName;
                if (resolved) b = classify(rel(resolved));
                if (!b && s.startsWith('.')) b = classify(rel(path.resolve(path.dirname(f), s)));
                if (b && b.key !== a.key)
                    report(r, `Use public package entry point instead of ${s}`);
            }
            if (b) edge(a, b, r);
            else if (s.startsWith('@restaurant-platform/'))
                report(r, `Unknown workspace package ${s}`);
        }
        function visit(n) {
            let s;
            if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) s = n.moduleSpecifier;
            else if (
                ts.isImportEqualsDeclaration(n) &&
                ts.isExternalModuleReference(n.moduleReference)
            )
                s = n.moduleReference.expression;
            else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument))
                s = n.argument.literal;
            else if (
                ts.isCallExpression(n) &&
                (n.expression.kind === ts.SyntaxKind.ImportKeyword ||
                    (ts.isIdentifier(n.expression) && n.expression.text === 'require'))
            ) {
                s = n.arguments[0];
                if (!s || !ts.isStringLiteralLike(s))
                    report(r, 'Nonliteral import/require requires explicit review');
            }
            if (s && ts.isStringLiteralLike(s)) inspect(s.text);
            ts.forEachChild(n, visit);
        }
        visit(source);
    }
    const done = new Set(),
        active = new Set();
    function dfs(k, trail) {
        if (active.has(k)) {
            report(k, `Cycle: ${[...trail, k].join(' -> ')}`);
            return;
        }
        if (done.has(k)) return;
        active.add(k);
        for (const b of edges.get(k) ?? []) dfs(b, [...trail, k]);
        active.delete(k);
        done.add(k);
    }
    for (const k of edges.keys()) dfs(k, []);
    for (const d of ['poc', 'pocs', 'proof-of-concept'])
        if (fs.existsSync(path.join(root, d))) report(d, 'POCs belong outside product repository');
    return [...new Set(errors)].toSorted();
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const errors = check(path.resolve(process.argv[2] ?? '.'));
    for (const e of errors) console.error(e);
    console.log(`Architecture: ${errors.length} violation(s)`);
    process.exitCode = errors.length ? 1 : 0;
}
