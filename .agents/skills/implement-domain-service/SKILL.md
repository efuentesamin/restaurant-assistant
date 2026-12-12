---
name: implement-domain-service
description: Implement pure domain services and business policies. Use when the requested change matches this responsibility.
---

# Implement Domain Service

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/BUSINESS-RULES.md` (relevant sections only).
- `docs/domain/DOMAIN-MODEL.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify rule that does not naturally belong to one entity.
2. Define explicit value inputs and result.
3. Keep policy deterministic.
4. Test boundary conditions.

## Constraints

- Do not move aggregate invariants into generic services.
- No repository or external calls.
- No floating-point money.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test thresholds, invalid inputs and rounding.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
