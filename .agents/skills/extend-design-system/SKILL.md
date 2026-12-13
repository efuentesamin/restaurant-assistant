---
name: extend-design-system
description: Extend shared visual tokens, components and interaction patterns incrementally.
---
# Extend Design System

## Required context

Root AGENTS.md, task specification, `.agents/workflows/UI-DESIGN.md`, `.agents/FRONTEND-GUARDRAILS.md`, relevant product rules and existing UI. Missing visual references block only affected UI work.

## Procedure

Inspect existing tokens, shadcn components and portal conventions. Reuse an existing pattern first. Specify only the missing token or pattern using UI-PATTERN.md. Keep semantic tokens independent of business state names; map states explicitly. Describe variants, focus, keyboard, responsive behavior and errors. Request approval for new visual direction or material changes; compatible local details may be recorded autonomously. Implement shared components only in an authorized implementation task; no speculative component library or new dependency.

## Completion criteria

Deliver the requested artifact or review with evidence, unresolved decisions and validation results. Follow the task lifecycle; local work is not integrated completion. Read `examples/pattern.md` only when useful.
