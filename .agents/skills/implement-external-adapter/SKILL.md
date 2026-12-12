---
name: implement-external-adapter
description: Implement external provider adapters and anti-corruption layers. Use when the requested change matches this responsibility.
---

# Implement External Adapter

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/ENGINEERING-GUIDELINES.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- `docs/integration/MESSAGING-INFRASTRUCTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Define consumer port and provider mapping.
2. Validate external responses.
3. Apply timeouts and redact logs.
4. Classify ambiguous outcomes.
5. Persist operation identity where effects are durable.
6. Test with fake provider and contract fixtures.

## Constraints

- No provider calls inside business transaction.
- No private WhatsApp APIs.
- No credentials in source.
- Do not invent provider idempotency support.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test timeout, malformed response, rejection and unknown outcome.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
