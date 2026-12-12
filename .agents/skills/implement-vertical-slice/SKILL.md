---
name: implement-vertical-slice
description: Implement a complete feature or select the next implementation task. Use when the requested change matches this responsibility.
---

# Implement Vertical Slice

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/product/PRD.md` (relevant sections only).
- `docs/architecture/CONTEXT-MAP.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Resolve task ID and acceptance criteria.
2. Check dependency completion against integrated code and task records.
3. Select only relevant skills and inspect existing patterns.
4. Implement smallest end-to-end behavior including composition.
5. Run focused tests and review implementation.

## Constraints

- Do not implement missing prerequisites silently.
- Do not claim another worktree is integrated.
- Do not mark task done until required checks pass.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Trace every acceptance criterion to code and test.
- Report blocked dependencies and remaining checks.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
