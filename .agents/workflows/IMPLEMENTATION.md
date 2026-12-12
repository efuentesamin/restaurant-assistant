# Implement a task

## Before editing
Read root AGENTS.md, task mini-PRD, lifecycle and relevant docs. Use implement-vertical-slice and select specialist skills via SKILLS.md. Inspect git status, current branch, configured targets and existing code. Preserve unrelated changes. Verify assignment and dependency evidence for planned work; explicit unplanned tasks still require actual prerequisites. Identify write scope and shared files. Stop affected work if a material decision or dependency is missing.

## Execute
Create a concise working plan mapping acceptance criteria to changes and tests; no approval gate for routine implementation. Implement the smallest complete slice, including composition and public contracts where specified. Add tests for invariants, failure paths, authorization and concurrency when relevant. Do not scaffold future modules, copy POCs blindly or change dependencies without approval. Keep external effects outside business transactions. Record minor decisions. If scope changes materially, stop and request authorization using DECISION-REQUEST.

## Validate and hand off
Run focused tests and configured affected checks; invoke review-implementation and review-architecture. Map each acceptance criterion to evidence. Fix in-scope findings and rerun affected checks. Use VALIDATION-REPORT and HANDOFF templates. Only mark IMPLEMENTED if required local checks pass; never mark COMPLETED here. Do not commit or merge unless authorized. Stop after this task unless the user explicitly requests another.
