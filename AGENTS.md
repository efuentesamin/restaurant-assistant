# Restaurant Platform

Multi-tenant SaaS for restaurant ordering and WhatsApp conversational agents.

## Stack

- Nx, Bun workspaces, TypeScript (strict, ESM, project references).
- Backend: Bun runtime, Express 5, Zod, Pino, Socket.IO, Better Auth.
- Frontend: React 19, Vite, TanStack Router/Query, Tailwind CSS, shadcn/ui.
- Data: PostgreSQL 18, pg, Drizzle ORM/Kit, Redis, BullMQ, S3-compatible storage.
- AI and channels: LangGraph.js, PostgreSQL checkpointer, Meta WhatsApp Cloud API.
- Tooling: Oxlint, Oxfmt, tsc, Vitest, Supertest, Testing Library, Playwright, Testcontainers.
- Bun executes backend TypeScript directly; Vite bundles frontends. Node.js 24 is the tooling/fallback runtime.
- Use `docs/STACK.md` for stack details. Do not substitute technologies without approval.

## Commands

Inspect package.json, Nx targets and tool configs before running commands; the scaffold may evolve.

- Install: `bun install` (CI: `bun install --frozen-lockfile`).
- Inspect projects: `bunx nx show projects`; targets: `bunx nx show project <project>`.
- Dev: `bunx nx run <project>:dev` (or the configured serve target).
- Build: `bunx nx run-many -t build`.
- Test: `bunx nx run-many -t test`.
- Typecheck: `bunx nx run-many -t typecheck`.
- Lint: `bunx nx run-many -t lint`.
- Format check: `bunx oxfmt --check`.
- Focused test: `bunx nx run <project>:test`; use the target's supported file filter.
- Affected checks: `bunx nx affected -t lint typecheck test build` with the appropriate base/head.
- Use Vitest, not `bun test`. Report missing targets; do not silently replace tooling.

## Code Style

- Follow Oxlint/Oxfmt and existing conventions. Prefer const; use let only for reassignment.
- Prefer named exports; allow default exports required by framework/tooling conventions.
- React components are functional with hooks. Domain aggregates may use classes.
- Avoid `any`, unsafe casts and non-null assertions that bypass invariants.
- Validate untrusted HTTP, webhook, configuration and agent tool inputs with Zod.
- Use explicit constructor injection and composition roots; no service locator or DI container.
- Keep domain terminology consistent with the documented ubiquitous language.

## Error Handling

- Use typed domain/application errors; translate them at transport boundaries.
- Let errors propagate to centralized Express error middleware or worker failure handling.
- Catch only to recover, translate, compensate or clean up; never swallow failures.
- Log structured errors with correlation IDs; redact secrets and unnecessary PII.

## Architecture

- Modular monolith, DDD and logical CQRS; no event sourcing or premature microservices.
- `apps/`: core-api, worker, restaurant-portal, admin-portal and their e2e projects.
- `libs/`: domain-first packages, created incrementally; shared infrastructure only when needed.
- Domain depends on no framework, ORM, transport or other context's internals.
- Application orchestrates domain through ports; infrastructure implements ports.
- Apps compose modules; controllers, jobs, UI and AI tools contain no business invariants.
- Cross-context access uses public contracts and consumer-owned ports/adapters.
- Never import another context's internal repositories, entities or use cases.
- Payment/Fulfillment belong to Orders; Usage belongs to Billing.
- Enforce Nx module boundaries; never disable checks to make an import work.

## Persistence & Messaging

- One PostgreSQL database, schema per bounded context; no cross-context FK, JOIN or transaction.
- Use app-generated UUIDv7, bigint minor units for money, numeric for technical costs, timestamptz.
- Use explicit Unit of Work, AsyncLocalStorage, identity map and deferred writes.
- Nested local commands reuse the transaction; failure marks it rollback-only even if caught.
- Optimistic locking and READ COMMITTED by default; stronger locks/isolation only where justified.
- Derive trusted tenant scope; enforce authorization, repository scoping and fail-closed RLS.
- Aggregates record domain events; drain local handlers FIFO before commit.
- Persist integration events atomically in outbox; publish only after commit.
- Use durable fan-out, transactional inbox and semantic idempotency; no exactly-once assumption.
- No external HTTP, LLM or Redis calls inside business transactions.
- Use Drizzle Kit migrations and explicit SQL where needed; never push schema changes to production.

## Testing

In integration tests, prefer faker doubles when possible over moking methods.

## Documentation

Read only the documents relevant to the task, not the entire docs tree.

- Route tasks through `.agents/WORKFLOWS.md`; load matching skills via `.agents/SKILLS.md`.
- Follow `.agents/GUARDRAILS.md`; never weaken checks to pass a task.
- For agent setup and smoke checks, see `.agents/AGENT-INTEGRATION.md`.

| Task                        | Required reference                                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Business behavior           | `docs/domain/contexts/<context>.md`, relevant `docs/product/PRD.md` sections                                                  |
| Module boundaries/contracts | `docs/architecture/CONTEXT-MAP.md`, `docs/domain/MODULE-CONTRACTS.md`                                                         |
| Persistence                 | `docs/persistence/DATABASE-CONVENTIONS.md`, `docs/persistence/contexts/<context>.md`, relevant `V32-REVIEW.md` in persistence |
| Transactions                | `docs/architecture/PERSISTENCE-ARCHITECTURE.md`                                                                               |
| Events/jobs                 | `docs/integration/MESSAGING-INFRASTRUCTURE.md`, relevant `docs/domain/INTEGRATION-EVENTS.md` sections                         |
| Shared foundations          | `docs/architecture/ENGINEERING-GUIDELINES.md`, `docs/persistence/INFRASTRUCTURE.md`                                           |

Use `docs/README.md` to locate additional references and relevant ADRs.
Approved decisions override older proposals. Physical design examples are not validated DDL.
If references conflict or a material decision is missing, report it and ask before proceeding.

## Boundaries

- Implement only the requested vertical slice; do not scaffold unrelated modules or empty layers.
- POCs live outside this repository; do not add experimental projects or copy POC code blindly.
- Do not change dependencies, toolchain, public contracts, security or business rules without approval.
- No NestJS, n8n, Supabase, private WhatsApp APIs or direct LLM database access.
- Do not configure external services, production infrastructure or credentials.
- Never commit secrets, edit generated artifacts manually or weaken tests/security to pass checks.
- Preserve unrelated user changes; no destructive commands or broad refactors without approval.

## Definition of Done

- Add focused tests for changed behavior, invariants and relevant failure/isolation cases.
- Run affected lint, typecheck, tests and build where targets exist; verify architecture boundaries.
- Report changed files, validation results, blockers and unexecuted checks. Never claim unrun tests passed.
- Update affected contracts/docs when behavior changes; do not rewrite unrelated documentation.

## Git

- Do not push or merge unless requested.
- Preserve the working tree; never reset or revert unrelated changes.
- When requested, use Conventional Commits: feat:, fix:, refactor:, test:, docs:, chore:.
- In this repo, new feature and low priority bug fixes branches should be created from dev. Hot fixes branches can be created from main.

## Implementation plan

- For next-task requests follow `.agents/workflows/NEXT-TASK.md` and `docs/implementation/COORDINATION.md`.
- Reserve through the shared CLI; do not treat local implementation as integrated completion.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

## Task coordination API 1.1

The coordinated cutover replaces only task coordination, not the stack, architecture, security, Git authority or product rules above. Follow `.agents/workflows/EXECUTION-PROTOCOL.md` and `docs/implementation/COORDINATION.md`. Use the single installed `node tools/tasks/cli.mjs` entrypoint with structured API 1.1 payloads. Manual execution needs no Orca or orchestrator. No text-evidence mutations, checklist edits, implicit initialization, automatic approval/merge or automatic cleanup. Scheduling remains frozen until the operator completes the reviewed migration and legacy reconciliation runbook.
