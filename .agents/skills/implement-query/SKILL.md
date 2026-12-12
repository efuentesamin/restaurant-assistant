---
name: implement-query
description: Implement queries, read models and scoped pagination. Use when the requested change matches this responsibility.
---

# Implement Query

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/QUERIES.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- `docs/persistence/DATABASE-CONVENTIONS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Define DTO and filters from contract.
2. Authorize tenant and resource scope.
3. Use local read transaction with RLS.
4. Select explicit fields and stable pagination.
5. Serialize bigint and timestamps.

## Constraints

- No cross-schema joins.
- No domain mutation.
- No unbounded listing or PII leakage.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test tenant isolation, pagination and empty results.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
