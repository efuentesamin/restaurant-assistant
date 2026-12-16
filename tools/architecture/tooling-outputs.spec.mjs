import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const repository = fileURLToPath(new URL('../../', import.meta.url));

function compilerOptions(configPath) {
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    expect(config.error).toBeUndefined();
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath));
    expect(parsed.errors).toEqual([]);
    return parsed.options;
}

function contains(directory, file) {
    const relative = path.relative(directory, file);
    return (
        relative === '' ||
        (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
    );
}

test.each(['core-api', 'worker'])('%s isolates typecheck outputs from the runtime build', (app) => {
    const root = path.join(repository, 'apps', app);
    const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    const build = manifest.nx.targets.build.options;
    const runtimeOutput = path.resolve(repository, build.outputPath);
    const application = compilerOptions(path.join(root, 'tsconfig.app.json'));
    const buildOptions = compilerOptions(path.resolve(repository, build.tsConfig));
    const tests = compilerOptions(path.join(root, 'tsconfig.spec.json'));

    expect(build.skipTypeCheck).not.toBe(true);
    expect(application.outDir).toBe(path.join(root, 'out-tsc/app'));
    expect(application.tsBuildInfoFile).toBe(
        path.join(application.outDir, 'tsconfig.app.tsbuildinfo'),
    );
    expect(buildOptions.outDir).toBe(runtimeOutput);
    expect(buildOptions.tsBuildInfoFile).toBe(
        path.join(runtimeOutput, 'tsconfig.build.tsbuildinfo'),
    );
    for (const output of [application.outDir, application.tsBuildInfoFile, tests.outDir]) {
        expect(contains(runtimeOutput, output)).toBe(false);
        expect(contains(output, runtimeOutput)).toBe(false);
    }
});
