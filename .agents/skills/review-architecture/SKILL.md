---
name: review-architecture
description: Review dependency direction, context boundaries and infrastructure invariants. Use when the requested change matches this responsibility.
---

# Review Architecture

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/CONTEXT-MAP.md` (relevant sections only).
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/architecture/PERSISTENCE-ARCHITECTURE.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Inspect changed files and Nx graph.
2. Check layer and context imports including deep paths.
3. Check SQL ownership and transaction scope.
4. Check composition and public exports.
5. Run actual boundary fixtures.

## Constraints

- Do not disable lint or weaken boundaries.
- Do not assume tags alone enforce all rules.
- Review without edits unless requested.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Report severity, file/line, violated rule and suggested correction.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
