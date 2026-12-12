---
name: implement-transactional-infrastructure
description: Implement Unit of Work, ALS, identity map and concurrency controls. Use when the requested change matches this responsibility.
---

# Implement Transactional Infrastructure

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PERSISTENCE-ARCHITECTURE.md` (relevant sections only).
- `docs/persistence/INFRASTRUCTURE.md` (relevant sections only).
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Acquire one context client and begin local transaction.
2. Set trusted scope transaction-locally.
3. Run ALS context with identity map and explicit changes.
4. Reuse nested local transaction and mark rollbackOnly on failure.
5. Drain events then flush and persist outbox/audit.
6. Commit or rollback and release client.

## Constraints

- Reject cross-context nested transaction.
- No external IO.
- No commit when rollbackOnly.
- No leaked tenant settings.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test concurrent ALS isolation, caught nested failure and commit/rollback.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
