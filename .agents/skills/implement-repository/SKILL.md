---
name: implement-repository
description: Implement aggregate repositories with identity map and deferred writes. Use when the requested change matches this responsibility.
---

# Implement Repository

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PERSISTENCE-ARCHITECTURE.md` (relevant sections only).
- `docs/persistence/DATABASE-CONVENTIONS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Define domain-facing repository port.
2. Use current context transaction client.
3. Check identity map before loading.
4. Rehydrate aggregate and register changes explicitly.
5. Flush with expected version and tenant scope.
6. Translate conflicts.

## Constraints

- No automatic flush on reads.
- No pool query inside UoW.
- No cross-context repository.
- No partial aggregate reconstruction that breaks invariants.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test identity equality, rollback, stale version and tenant isolation.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
