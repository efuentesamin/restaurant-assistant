---
name: implement-domain-event
description: Implement local domain events and transactional handlers. Use when the requested change matches this responsibility.
---

# Implement Domain Event

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/DOMAIN-EVENTS.md` (relevant sections only).
- `docs/architecture/PERSISTENCE-ARCHITECTURE.md` (relevant sections only).
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify domain fact and aggregate recording point.
2. Register local handlers explicitly.
3. Drain FIFO until empty including newly emitted events.
4. Propagate handler failure and roll back.
5. Map selected facts to integration events.

## Constraints

- No external IO or cross-context transaction.
- Do not dispatch before successful domain mutation.
- No parallel handler execution.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test cascading order and rollback on handler failure.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
