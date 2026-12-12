---
name: implement-realtime-feature
description: Implement Socket.IO notifications and client recovery. Use when the requested change matches this responsibility.
---

# Implement Realtime Feature

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/contexts/notifications.md` (relevant sections only).
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify durable source and signal payload.
2. Authenticate socket and authorize room membership.
3. Emit after commit.
4. Invalidate or refetch client data.
5. Reauthorize on scope change and reconnect.

## Constraints

- Socket is signal not source of truth.
- No sensitive broadcast.
- No trusting client room names.
- No precommit emit.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test reconnect, missed signals and unauthorized room.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
