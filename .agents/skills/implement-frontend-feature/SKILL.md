---
name: implement-frontend-feature
description: Implement React portal features with TanStack Router and Query. Use when the requested change matches this responsibility.
---

# Implement Frontend Feature

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/product/PRD.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Inspect existing routes and UI conventions.
2. Use typed API client and serializable DTOs.
3. Implement loading/error/empty/success states.
4. Scope query keys by tenant and resource.
5. Invalidate affected queries after mutation.
6. Test user interactions.

## Constraints

- No backend domain imports.
- No business authorization solely in UI.
- No optimistic irreversible state without reconciliation.
- Do not add UI dependencies without approval.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test loading, failure, success and tenant switch.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
