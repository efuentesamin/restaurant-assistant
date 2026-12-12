---
name: review-implementation
description: Review feature correctness, security, tests and acceptance criteria. Use when the requested change matches this responsibility.
---

# Review Implementation

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/ENGINEERING-GUIDELINES.md` (relevant sections only).
- `docs/domain/BUSINESS-RULES.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Compare diff to task and acceptance criteria.
2. Invoke review-architecture for relevant changes.
3. Inspect failure, concurrency and authorization paths.
4. Check tests and actual execution results.
5. Report findings ordered by severity.

## Constraints

- Do not silently fix during review.
- Do not claim unrun checks passed.
- Do not approve missing required dependencies.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Report reproducible findings and residual risk.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
