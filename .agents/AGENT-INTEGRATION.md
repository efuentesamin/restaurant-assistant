# Agent integration

Use the root AGENTS.md and .agents/skills as the canonical shared resources. Start each agent from the root of its own worktree. Do not duplicate skills or replace the agent system prompt. Keep model, provider, credentials and permissions in personal configuration. Trust only reviewed repositories; instructions are not a sandbox.

## Codex

Run `codex --version`, then `codex` from the repository root. Repo-local `.agents/skills` is the shared skill location. Use `/skills` if supported by your version, or explicitly request `$implement-vertical-slice`. Start a fresh session after changing instructions. Check for user-level or nested AGENTS.md overrides; do not silently remove them. Keep existing sandbox and approval policies; no unrestricted execution is required.

## Pi

Run `pi --version`, then `pi` from the root. Recent Pi versions discover `.agents/skills` in trusted projects. Use `/skill:implement-vertical-slice` for explicit invocation. If discovery fails, check trust and skill settings first. For older versions, merge `{"skills":["../.agents/skills"]}` into `.pi/settings.json`, preserving existing entries, then restart. Do not add this fallback if native discovery works. Do not duplicate skills under `.pi/skills`. Do not disable context files or skills.

## Read-only smoke test (both agents)

1. Run `node tools/harness/check.mjs` from the root. Fix installation errors first.
2. In a fresh agent session, send: `Read-only harness smoke test. Identify the root instructions and workflow for "Continue with the next task". Load implement-vertical-slice and review-architecture, report their actual paths and one constraint from each. Identify the architecture command and explain when a task becomes COMPLETED. Do not edit files, reserve tasks, run implementation or change Git state.`
3. Expect `.agents/workflows/NEXT-TASK.md`, the two canonical SKILL.md paths, `bun run architecture:check` (or direct Node command), and completion only after integrated validation. Inspect actual read/tool traces; a plausible answer alone is insufficient.
4. Verify native skill discovery separately using the explicit invocation UI in a fresh session; ask for read-only explanation, not implementation. Confirm no duplicate names or missing skill warnings. Record version and PASS/FAIL/BLOCKED for each agent.
5. Run `git status --short` before and after; verify no unexpected changes. Run the architecture checker separately after dependencies are installed. Do not claim behavioral checks passed based on this smoke test.

## Worktrees

Commit the reviewed harness through your normal authorized Git workflow before creating worktrees. Each worktree must contain its own tracked copy of the canonical files at the correct revision. Start agents in separate roots; do not point them at a different worktree's skills. Isolate test services. Use the installed Task CLI API 1.1 for exclusive reservation and functional transitions in both execution modes; read docs/implementation/COORDINATION.md and the execution protocol. Never infer completion from another worktree.

## References

- https://developers.openai.com/blog/skills-agents-sdk
- https://github.com/earendil-works/pi/issues/2603
- https://github.com/earendil-works/pi (consult docs matching installed version)
