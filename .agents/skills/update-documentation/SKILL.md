---
name: update-documentation
description: Update affected docs and record implementation decisions. Use when the requested change matches this responsibility.
---

# Update Documentation

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/README.md` (relevant sections only).
- `docs/architecture/adr/README.md` (relevant sections only).
- `docs/domain/TRACEABILITY.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify affected approved references.
2. Distinguish implementation detail from design change.
3. Update only relevant sections.
4. Record unresolved discrepancies.
5. Link task and validation evidence.

## Constraints

- Do not rewrite approved rules to justify code.
- Do not mark tasks complete without evidence.
- Do not change ADR decisions without authorization.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Check links and consistency with code and approved contracts.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
