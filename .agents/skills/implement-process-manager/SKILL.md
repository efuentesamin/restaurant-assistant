---
name: implement-process-manager
description: Implement durable multi-context workflows and compensation. Use when the requested change matches this responsibility.
---

# Implement Process Manager

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- `docs/architecture/CROSS-CONTEXT-REVIEW.md` (relevant sections only).
- `docs/persistence/INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify durable states, business key and owner.
2. Persist operation identity before external step.
3. Invoke public APIs outside local transaction.
4. Record outcomes with version/fencing checks.
5. Reconcile ambiguous outcomes before compensation.
6. Schedule durable due work.

## Constraints

- No distributed transaction.
- No blind release of uncertain reservation.
- No external IO in local UoW.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test crash between effect and state update, duplicate wakeup and compensation.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
