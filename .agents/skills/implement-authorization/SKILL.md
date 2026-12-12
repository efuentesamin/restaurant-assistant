---
name: implement-authorization
description: Implement role, tenant and resource authorization. Use when the requested change matches this responsibility.
---

# Implement Authorization

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/contexts/identity.md` (relevant sections only).
- `docs/domain/contexts/tenancy.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Resolve authenticated actor and active membership.
2. Check permission and resource scope.
3. Keep platform authorization separate.
4. Pass trusted execution context to repository and UoW.
5. Revalidate on sensitive delayed operations.

## Constraints

- Deny by default.
- No admin flag RLS bypass.
- No client-supplied role trust.
- No relying on UI for authorization.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test cross-tenant, cross-branch, revoked membership and platform roles.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
