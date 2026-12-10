import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        name: '@project/worker-e2e',
        globals: true,
        environment: 'node',
        include: ['src/**/*.spec.ts'],
    },
});
