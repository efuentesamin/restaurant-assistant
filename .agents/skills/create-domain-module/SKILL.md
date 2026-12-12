---
name: create-domain-module
description: Create the first real library or composition for a bounded context. Use when the requested change matches this responsibility.
---

# Create Domain Module

## Required context

- Follow root `AGENTS.md`; inspect existing code and configured targets.
- Read the task specification and dependency status if the implementation plan exists.
- For a bounded context, read the relevant sections of `docs/domain/contexts/<context>.md`; for physical changes also read `docs/persistence/contexts/<context>.md`.
- `docs/architecture/PROJECT-STRUCTURE.md` (relevant sections only).
- `docs/architecture/CONTEXT-MAP.md` (relevant sections only).
- `docs/domain/MODULE-CONTRACTS.md` (relevant sections only).
- If a required source is absent or conflicts with an approved decision, report the gap; stop only the affected work.

## Procedure

1. Identify approved context and first behavior.
2. Create only needed layer projects using create-workspace-library.
3. Define public DTOs and consumer ports.
4. Wire dependencies in composition root.
5. Test allowed and forbidden imports.

## Constraints

- No empty layers or speculative contexts.
- No cross-context internal imports or database access.
- Do not export aggregates through public API.
- Keep changes within the authorized task. Missing prerequisites are blockers, not permission to expand scope.
- Examples are illustrative, not approved APIs or production-ready code. Prefer established repository patterns.

## Example

Read `examples/pattern.md` only if a concrete pattern is needed.

## Completion criteria

- Check Nx graph and actual boundary enforcement.
- Verify composition with a focused test.
- Run relevant configured checks; report failures and unexecuted checks.
- Record minor implementation choices; request approval for material changes.
- Do not mark a task complete until its acceptance criteria and integration requirements are satisfied.
