# Skill routing

Load only the relevant SKILL.md files. Examples are optional. Root AGENTS.md remains authoritative.

For a feature, start with implement-vertical-slice. For a review, start with review-implementation; for architectural checks use review-architecture. Select specialized skills by changed responsibility.

Before editing: identify task, inspect integrated prerequisites, check scope and overlapping work if known. If the future plan is absent, use the explicit user request and inspect actual code; never invent completion status. If blocked, report missing prerequisites and propose the next ready task without implementing it automatically. Worktree-local completion is not integrated completion. Do not edit shared task status or merge worktrees without the future workflow or explicit authorization.

- [implement-vertical-slice](skills/implement-vertical-slice/SKILL.md): Implement a complete feature or select the next implementation task.
- [create-domain-module](skills/create-domain-module/SKILL.md): Create the first real library or composition for a bounded context.
- [create-workspace-library](skills/create-workspace-library/SKILL.md): Create or modify an Nx workspace library and its exports.
- [implement-aggregate](skills/implement-aggregate/SKILL.md): Implement aggregate roots, entities, value objects and invariants.
- [implement-domain-service](skills/implement-domain-service/SKILL.md): Implement pure domain services and business policies.
- [implement-domain-event](skills/implement-domain-event/SKILL.md): Implement local domain events and transactional handlers.
- [implement-command](skills/implement-command/SKILL.md): Implement application commands, handlers and transactional authorization.
- [implement-query](skills/implement-query/SKILL.md): Implement queries, read models and scoped pagination.
- [implement-module-contract](skills/implement-module-contract/SKILL.md): Implement public module contracts and consumer-owned ports.
- [implement-process-manager](skills/implement-process-manager/SKILL.md): Implement durable multi-context workflows and compensation.
- [implement-database-schema](skills/implement-database-schema/SKILL.md): Implement Drizzle tables, constraints, indexes and RLS.
- [implement-repository](skills/implement-repository/SKILL.md): Implement aggregate repositories with identity map and deferred writes.
- [implement-database-migration](skills/implement-database-migration/SKILL.md): Create and validate context-owned database migrations.
- [implement-transactional-infrastructure](skills/implement-transactional-infrastructure/SKILL.md): Implement Unit of Work, ALS, identity map and concurrency controls.
- [implement-integration-event](skills/implement-integration-event/SKILL.md): Implement durable integration event publication and consumption.
- [implement-background-job](skills/implement-background-job/SKILL.md): Implement BullMQ workers, durable retry and recovery.
- [implement-external-adapter](skills/implement-external-adapter/SKILL.md): Implement external provider adapters and anti-corruption layers.
- [implement-agent-tool](skills/implement-agent-tool/SKILL.md): Implement LangGraph tools for conversational agent operations.
- [implement-http-endpoint](skills/implement-http-endpoint/SKILL.md): Implement Express routes, Zod validation and error mapping.
- [implement-authorization](skills/implement-authorization/SKILL.md): Implement role, tenant and resource authorization.
- [implement-frontend-feature](skills/implement-frontend-feature/SKILL.md): Implement React portal features with TanStack Router and Query.
- [implement-realtime-feature](skills/implement-realtime-feature/SKILL.md): Implement Socket.IO notifications and client recovery.
- [implement-tests](skills/implement-tests/SKILL.md): Implement focused Vitest, integration and Playwright tests.
- [review-architecture](skills/review-architecture/SKILL.md): Review dependency direction, context boundaries and infrastructure invariants.
- [review-implementation](skills/review-implementation/SKILL.md): Review feature correctness, security, tests and acceptance criteria.
- [refactor-implementation](skills/refactor-implementation/SKILL.md): Refactor existing code without changing approved behavior.
- [update-documentation](skills/update-documentation/SKILL.md): Update affected docs and record implementation decisions.

- [design-screen](skills/design-screen/SKILL.md): Design a portal screen or wireframe from approved product behavior.
- [extend-design-system](skills/extend-design-system/SKILL.md): Extend shared visual tokens, components and interaction patterns incrementally.
- [review-ui](skills/review-ui/SKILL.md): Review portal UI against approved references, accessibility and behavior.

For UI design use design-screen or extend-design-system; for visual review use review-ui. Additional personal skills are permitted.

## Harness v1.1 role preflight

Existing implementation, test, review, documentation and UI skills remain in force. Every selected role also follows `workflows/EXECUTION-PROTOCOL.md`. Skills cannot grant Git mutations, waive criteria, replace structured evidence, bypass independent review or clear legacy reconciliation gates. Use existing templates for reports derived from the same ExecutionResult; no alternative mutation API.
