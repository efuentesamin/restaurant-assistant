import { defineConfig } from 'vitest/config';

export default defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../../node_modules/.vite/libs/shared/kernel',
    test: {
        name: '@project/shared-kernel',
        watch: false,
        environment: 'node',
        include: ['src/**/*.spec.ts'],
        passWithNoTests: false,
        coverage: { provider: 'v8', reportsDirectory: './test-output/vitest/coverage' },
    },
});
