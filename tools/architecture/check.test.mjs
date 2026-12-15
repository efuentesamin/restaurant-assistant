import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check } from './check.mjs';
function fixture(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'architecture-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    return {
        root,
        add(scope, layer, code) {
            const dir = path.join(root, 'libs', scope, layer);
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(
                path.join(dir, 'package.json'),
                JSON.stringify({
                    name: `@restaurant-platform/${scope}-${layer}`,
                    nx: {
                        tags: [`scope:${scope}`, `type:${scope === 'shared' ? 'shared' : layer}`],
                    },
                }),
            );
            fs.writeFileSync(path.join(dir, 'index.ts'), code);
        },
    };
}
test('empty scaffold passes', (t) => {
    const f = fixture(t);
    assert.deepEqual(check(f.root), []);
});
test('local domain and consumer adapter public contract allowed', (t) => {
    const f = fixture(t);
    f.add('orders', 'domain', 'export const x=1');
    f.add('orders', 'application', "import '@restaurant-platform/orders-domain'");
    f.add('catalog', 'public-api', 'export interface Quote {}');
    f.add('orders', 'infrastructure', "import '@restaurant-platform/catalog-public-api'");
    assert.deepEqual(check(f.root), []);
});
test('cross-context internals and pure layer database imports rejected', (t) => {
    const f = fixture(t);
    f.add('catalog', 'domain', 'export const x=1');
    f.add(
        'orders',
        'domain',
        "import 'pg'; import type {X} from '@restaurant-platform/catalog-domain';",
    );
    assert.equal(check(f.root).length, 2);
});
test('deep imports, relative bypass and dynamic imports rejected', (t) => {
    const f = fixture(t);
    f.add('catalog', 'public-api', 'export const x=1');
    f.add(
        'orders',
        'infrastructure',
        "export * from '@restaurant-platform/catalog-public-api/internal'; import '../../catalog/public-api/index'; import(variable);",
    );
    assert.equal(check(f.root).length, 3);
});
test('cycles rejected', (t) => {
    const f = fixture(t);
    f.add('orders', 'domain', "import '@restaurant-platform/orders-application'");
    f.add('orders', 'application', "import '@restaurant-platform/orders-domain'");
    assert.ok(check(f.root).some((x) => x.includes('Cycle:')));
});
test('missing tags rejected', (t) => {
    const f = fixture(t);
    f.add('orders', 'domain', '');
    fs.writeFileSync(path.join(f.root, 'libs/orders/domain/package.json'), '{"name":"orders"}');
    assert.ok(check(f.root).some((x) => x.includes('tags')));
});
