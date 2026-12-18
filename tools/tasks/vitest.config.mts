import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        include: ['tools/tasks/storage.spec.mjs'],
        testTimeout: 15_000,
        hookTimeout: 15_000,
    },
});
