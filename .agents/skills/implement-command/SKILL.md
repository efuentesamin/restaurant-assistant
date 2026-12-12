---
name: implement-command
description: Implement application commands, handlers and transactional authorization. Use when the requested change matches this responsibility.
---

# Implement Command

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/COMMANDS.md` (relevant sections only).
- `docs/architecture/PERSISTENCE-ARCHITECTURE.md` (relevant sections only).
- `docs/domain/BUSINESS-RULES.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Validate command input and trusted execution scope.
2. Authorize operation and resolve idempotency where needed.
3. Load aggregate in local UoW and invoke behavior.
4. Register explicit changes.
5. Return result after commit.

## Constraints

- No cross-context transaction.
- Nested failure marks rollback-only.
- No external IO in transaction.
- Do not duplicate invariants in handler.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test authorization, rollback, duplicate requests and conflict.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
