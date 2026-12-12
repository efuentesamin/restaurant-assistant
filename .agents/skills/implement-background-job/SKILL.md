---
name: implement-background-job
description: Implement BullMQ workers, durable retry and recovery. Use when the requested change matches this responsibility.
---

# Implement Background Job

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- `docs/persistence/INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Define logical operation and durable owner.
2. Validate job payload and resolve trusted scope.
3. Claim with lease/generation.
4. Execute idempotent work.
5. Classify transient/permanent/ambiguous failure.
6. Persist retry or dead letter and reconcile.

## Constraints

- 8 total attempts, base 5s exponential jitter for integration deliveries.
- Avoid independent retry loops.
- Redis is not durable business truth.
- No blind retry of ambiguous external effects.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test duplicate job, restart, lease expiry and exhaustion.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
