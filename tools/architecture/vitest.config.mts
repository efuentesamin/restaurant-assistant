import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        include: [
            'tools/architecture/boundaries.spec.mjs',
            'tools/architecture/tooling-outputs.spec.mjs',
        ],
        testTimeout: 60_000,
        hookTimeout: 60_000,
    },
});
