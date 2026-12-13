---
name: review-ui
description: Review portal UI against approved references, accessibility and behavior.
---
# Review Ui

## Required context

Root AGENTS.md, task specification, `.agents/workflows/UI-DESIGN.md`, `.agents/FRONTEND-GUARDRAILS.md`, relevant product rules and existing UI. Missing visual references block only affected UI work.

## Procedure

Read the task, approved screen specification or pattern, and FRONTEND-GUARDRAILS.md. Inspect the diff and run the configured app if possible. Compare screenshots at representative desktop and narrow widths; test keyboard navigation, focus, labels, loading, empty, error and permission states. Check tenant switch, stale data and mutation reconciliation when applicable. Report findings by severity with file or screenshot evidence and exact checks. Distinguish visual review from functional and security validation. Do not claim browser checks passed if unavailable; do not silently approve deviations.

## Completion criteria

Deliver the requested artifact or review with evidence, unresolved decisions and validation results. Follow the task lifecycle; local work is not integrated completion. Read `examples/pattern.md` only when useful.
