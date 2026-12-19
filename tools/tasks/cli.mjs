// v1 remains the default until coordinated cutover. No SQLite import on this path.
if (
    process.argv.slice(2).some((arg) => arg === '--development' || arg.startsWith('--development='))
) {
    const { runDevelopmentCli } = await import('./development-cli.mjs');
    await runDevelopmentCli();
} else {
    await import('./legacy-cli.mjs');
}
