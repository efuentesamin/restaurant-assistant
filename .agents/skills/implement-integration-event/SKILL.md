---
name: implement-integration-event
description: Implement durable integration event publication and consumption. Use when the requested change matches this responsibility.
---

# Implement Integration Event

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- `docs/domain/INTEGRATION-EVENTS.md` (relevant sections only).
- `docs/persistence/INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Map approved fact to versioned envelope.
2. Persist outbox and subscriber deliveries atomically.
3. Claim deliveries then enqueue outside transaction.
4. Insert inbox atomically with consumer effect.
5. ACK producer after consumer commit.
6. Reconcile unacknowledged deliveries.

## Constraints

- No exactly-once promise.
- No Redis IO in business transaction.
- No global ordering assumption.
- Use eventType without version suffix and separate eventVersion.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test duplicate delivery, crash before ACK and Redis loss.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
