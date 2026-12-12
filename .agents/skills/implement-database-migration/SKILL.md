---
name: implement-database-migration
description: Create and validate context-owned database migrations. Use when the requested change matches this responsibility.
---

# Implement Database Migration

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/persistence/DATABASE-CONVENTIONS.md` (relevant sections only).
- `docs/persistence/PHYSICAL-DATABASE-DESIGN.md` (relevant sections only).
- `docs/persistence/V32-REVIEW.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Inspect existing migration history and schema.
2. Generate migration with configured Drizzle Kit target.
3. Review SQL and add explicit constraints as needed.
4. Apply to disposable database and verify repeat runner.
5. Check upgrade path and coordinate shared migration files.

## Constraints

- Never push schema to production.
- Never rewrite applied migration.
- No destructive change without approval.
- No cross-context FK.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Test fresh install and upgrade, constraints and migration rerun.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
