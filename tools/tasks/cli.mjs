// Install ONLY during separately authorized coordinated cutover.
const args = process.argv.slice(2);
const { runDevelopmentCli, runOperationalCli } = await import('./development-cli.mjs');
if (args.some((arg) => arg === '--development' || arg.startsWith('--development=')))
    await runDevelopmentCli(args);
else await runOperationalCli(args);
