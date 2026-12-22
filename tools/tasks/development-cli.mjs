import fs from 'node:fs';
import { failure, inputs, parseJson, reject, success } from './contracts.mjs';
import { CAPABILITIES, taskService } from './task-service.mjs';
import { lifecycleCommands, resultCommands } from './execution-contracts.mjs';

export function parseArguments(args, { storageMode = 'development' } = {}) {
    const flags = new Map(),
        positional = [];
    const booleans = new Set(['--json', '--dry-run']);
    const valued = new Set([
        '--development',
        '--input',
        '--execution-spec',
        '--evidence-bundle',
        '--legacy-audit',
        '--api-version',
        '--target-ref',
        '--observation-ref',
    ]);
    for (let i = 0; i < args.length; i++) {
        const token = args[i];
        if (!token.startsWith('--')) {
            positional.push(token);
            continue;
        }
        if (!booleans.has(token) && !valued.has(token))
            reject('INVALID_ARGUMENT', 'Unknown flag', { token }, 2);
        if (flags.has(token)) reject('INVALID_ARGUMENT', 'Duplicate flag', { token }, 2);
        if (booleans.has(token)) flags.set(token, true);
        else {
            const value = args[++i];
            if (!value || value.startsWith('--'))
                reject('INVALID_ARGUMENT', 'Flag requires a value', { token }, 2);
            flags.set(token, value);
        }
    }
    const [command = 'status', id] = positional;
    if (!CAPABILITIES.includes(command))
        reject('INVALID_ARGUMENT', 'Unknown or unimplemented command', { command }, 2);
    if (flags.has('--api-version') && flags.get('--api-version') !== '1.1')
        reject('UNSUPPORTED_VERSION', 'Only API 1.1 is supported', {}, 2);
    if (storageMode === 'development' && !flags.has('--development'))
        reject('INVALID_ARGUMENT', 'Explicit development namespace required', {}, 2);
    if (storageMode === 'operational' && flags.has('--development'))
        reject('INVALID_ARGUMENT', 'Cannot mix operational and development storage', {}, 2);
    const idCommand = [
        'show',
        'history',
        'reserve',
        'reconcile-legacy-completion',
        ...lifecycleCommands,
    ].includes(command);
    if (positional.length > (idCommand ? 2 : 1) || (idCommand && !id))
        reject('INVALID_ARGUMENT', 'Unexpected or missing positional argument', {}, 2);
    const dryRun = flags.has('--dry-run');
    if (dryRun && command !== 'migrate')
        reject('INVALID_ARGUMENT', '--dry-run is only supported by migrate', {}, 2);
    if ((flags.has('--target-ref') || flags.has('--observation-ref')) && !dryRun)
        reject('INVALID_ARGUMENT', 'Ref flags are only supported by migration analysis', {}, 2);
    const mutation = Object.hasOwn(inputs, command) && !dryRun;
    if (mutation !== flags.has('--input'))
        reject(
            'INVALID_ARGUMENT',
            mutation ? 'Mutation requires --input FILE|-' : 'Query does not accept --input',
            {},
            2,
        );
    if (flags.has('--execution-spec') !== resultCommands.includes(command))
        reject(
            'INVALID_ARGUMENT',
            resultCommands.includes(command)
                ? 'Result mutation requires --execution-spec FILE'
                : 'Command does not accept --execution-spec',
            {},
            2,
        );
    if (flags.has('--legacy-audit') !== (command === 'reconcile-legacy-completion'))
        reject(
            'INVALID_ARGUMENT',
            command === 'reconcile-legacy-completion'
                ? 'Legacy reconciliation requires --legacy-audit FILE'
                : 'Command does not accept --legacy-audit',
            {},
            2,
        );
    return {
        legacyAuditFile: flags.get('--legacy-audit'),
        executionSpecFile: flags.get('--execution-spec'),
        evidenceBundleFile: flags.get('--evidence-bundle'),
        command,
        id,
        dryRun,
        namespace: flags.get('--development'),
        inputFile: flags.get('--input'),
        targetRef: flags.get('--target-ref'),
        observationRef: flags.get('--observation-ref'),
        json: flags.has('--json'),
    };
}

export async function runDevelopmentCli(args = process.argv.slice(2)) {
    return runTaskCli(args, 'development');
}
// Only the staged cutover entrypoint calls this. The installed CLI still defaults to legacy v1.
export async function runOperationalCli(args = process.argv.slice(2)) {
    return runTaskCli(args, 'operational');
}
async function runTaskCli(args, storageMode) {
    let command = args[0] && !args[0].startsWith('--') ? args[0] : 'unknown';
    const json = args.includes('--json');
    let envelope,
        exitCode = 0;
    try {
        const invocation = parseArguments(args, { storageMode });
        command = invocation.command;
        let input;
        if (invocation.inputFile) {
            // Never consume stdin implicitly. Reading a file is not a second validation path.
            const source = fs.readFileSync(
                invocation.inputFile === '-' ? 0 : invocation.inputFile,
                'utf8',
            );
            input = parseJson(source);
            if (!input || typeof input !== 'object' || Array.isArray(input))
                reject('INVALID_ARGUMENT', 'Input must be an object', {}, 2);
            if (
                (Object.hasOwn(input, 'command') && input.command !== command) ||
                (invocation.id && Object.hasOwn(input, 'taskId') && input.taskId !== invocation.id)
            )
                reject('INVALID_ARGUMENT', 'Conflicting command/taskId in argv and payload', {}, 2);
            input = { ...input, command, ...(invocation.id ? { taskId: invocation.id } : {}) };
        }
        const service = taskService({
            cwd: process.cwd(),
            namespace: invocation.namespace,
            storageMode,
        });
        envelope = success(command, service.execute(command, { ...invocation, input }));
    } catch (error) {
        ({ envelope, exitCode } = failure(command, error));
    }
    if (json) process.stdout.write(JSON.stringify(envelope) + '\n');
    else
        process.stdout.write(
            `${command}: ${JSON.stringify(envelope.ok ? envelope.data : envelope.error, null, 2)}\n`,
        );
    process.exitCode = exitCode;
}
