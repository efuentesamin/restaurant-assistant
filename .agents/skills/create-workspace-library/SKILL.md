---
name: create-workspace-library
description: Create or modify an Nx workspace library and its exports. Use when the requested change matches this responsibility.
---

# Create Workspace Library

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/architecture/ENGINEERING-GUIDELINES.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Inspect workspace globs and installed Nx generators.
2. Choose scope and layer tags from existing conventions.
3. Create package and TypeScript references.
4. Expose minimal public entry point.
5. Inspect Nx inferred targets and run checks.

## Constraints

- No new bundler or dependency without approval.
- No deep imports or app-to-app imports.
- Do not assume generator flags or target names.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Verify discovery, typecheck and boundary fixtures.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
