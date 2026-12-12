---
name: implement-http-endpoint
description: Implement Express routes, Zod validation and error mapping. Use when the requested change matches this responsibility.
---

# Implement Http Endpoint

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/domain/COMMANDS.md` (relevant sections only).
- `docs/domain/QUERIES.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Inspect route conventions and auth middleware.
2. Validate params/body/query.
3. Derive trusted scope.
4. Invoke application API.
5. Map result to serializable response.
6. Delegate errors to central middleware.

## Constraints

- No business rules in controllers.
- No tenant trust from body.
- Preserve raw webhook bytes for signature verification.
- No leaking internal errors.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test status codes, validation, authorization and response contract.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
