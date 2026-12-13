# UI design workflow

1. Identify the task and its actual design dependencies. Backend and API tasks must not depend on visual approval. A UI task depends only on its own required design and functional prerequisites.
2. Read relevant product rules and existing portal patterns. Classify: routine CRUD using approved pattern (no separate wireframe); new interaction or complex operational screen (screen spec and wireframe). When uncertain about material UX, ask.
3. Store approved references under `docs/design/` only as needed: `UI-PATTERNS.md`, `DESIGN-SYSTEM.md`, `<portal>/screens/<screen>/SPEC.md` and `wireframe.html`. Do not create empty folders or speculative screens.
4. Use standalone HTML/CSS with optional local vanilla JS for interaction demonstrations. No external assets, network calls, real credentials or customer data. Include relevant states and responsive behavior. Wireframes are not production code.
5. Present the draft for explicit approval when introducing a new visual direction or complex interaction. Routine use of an approved pattern needs no new approval. Record approval reference, date and revision in the spec; do not self-approve. Changes to material approved design require renewed approval.
6. Link the approved artifact or pattern from the frontend task. Implement only after required dependencies are integrated under the task lifecycle. Use existing React, Tailwind, shadcn and TanStack conventions.
7. Review actual UI with review-ui and configured tests. Record discrepancies, evidence and blocked checks. No mandatory screenshot baseline suite until a real need arises.

If design is pending, report the affected UI task as blocked and let NEXT-TASK select eligible independent work. Do not block the entire phase or silently implement a different task.
