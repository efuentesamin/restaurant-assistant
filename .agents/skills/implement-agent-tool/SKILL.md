---
name: implement-agent-tool
description: Implement LangGraph tools for conversational agent operations. Use when the requested change matches this responsibility.
---

# Implement Agent Tool

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/domain/contexts/agents.md` (relevant sections only).
- `docs/domain/contexts/conversations.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Define narrow tool schema and trusted execution context.
2. Map input to application command/query.
3. Check operation-specific authority and stable operation ID.
4. Return minimal structured result.
5. Keep playground writes isolated.
6. Test replay and handoff.

## Constraints

- No direct DB or invented confirmation.
- No model-supplied tenant or authority.
- Checkpoint is not domain truth.
- No real side effects in playground.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test invalid input, replay, stale authority and sandbox isolation.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
