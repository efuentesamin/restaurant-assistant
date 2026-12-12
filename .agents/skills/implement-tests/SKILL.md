---
name: implement-tests
description: Implement focused Vitest, integration and Playwright tests. Use when the requested change matches this responsibility.
---

# Implement Tests

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/ENGINEERING-GUIDELINES.md` (relevant sections only).
- `docs/planning/POCs-restaurant-platform.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Map acceptance criteria to test cases.
2. Use pure unit tests for domain rules.
3. Use real PG/Redis for transaction and concurrency guarantees.
4. Use Supertest and Testing Library for adapters.
5. Run configured Nx targets without cache when verifying new behavior.

## Constraints

- Use Vitest not bun:test.
- Do not mock away RLS or transaction semantics.
- POC projects remain external.
- No production data.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Report exact commands, outcomes and blocked checks.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
