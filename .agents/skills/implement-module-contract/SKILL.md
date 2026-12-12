---
name: implement-module-contract
description: Implement public module contracts and consumer-owned ports. Use when the requested change matches this responsibility.
---

# Implement Module Contract

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- `docs/architecture/CONTEXT-MAP.md` (relevant sections only).
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify provider operation and allowed dependency.
2. Define serializable public DTO.
3. Define consumer-owned port.
4. Map in consumer infrastructure adapter.
5. Wire in composition and test mapping.

## Constraints

- No entity or repository exports.
- No provider internals.
- No cross-context transaction or new dependency cycle.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test DTO mapping and forbidden imports.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
