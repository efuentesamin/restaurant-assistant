---
name: implement-aggregate
description: Implement aggregate roots, entities, value objects and invariants. Use when the requested change matches this responsibility.
---

# Implement Aggregate

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/DOMAIN-MODEL.md` (relevant sections only).
- `docs/domain/BUSINESS-RULES.md` (relevant sections only).
- `docs/domain/STATE-MACHINES.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Read target context rules and transitions.
2. Identify aggregate boundary and identity.
3. Implement creation and rehydration separately.
4. Enforce invariants in behavior methods and record events.
5. Test invalid transitions and event emission.

## Constraints

- No ORM or external IO.
- No public state setters.
- Rehydration must not emit creation events.
- Use bigint for money and injected business clock.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test valid and invalid transitions and rehydration.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
