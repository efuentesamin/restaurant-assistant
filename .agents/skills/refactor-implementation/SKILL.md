---
name: refactor-implementation
description: Refactor existing code without changing approved behavior. Use when the requested change matches this responsibility.
---

# Refactor Implementation

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/ENGINEERING-GUIDELINES.md` (relevant sections only).
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify scope and existing behavior.
2. Run baseline tests.
3. Make small structural changes.
4. Preserve contracts and transactional semantics.
5. Run affected checks and compare behavior.

## Constraints

- No unrelated cleanup.
- No new dependency or contract change without approval.
- No migration rewrite.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Verify unchanged behavior and report baseline failures.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
