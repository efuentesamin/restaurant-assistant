# Refactor implementation

Define scope, motivation and behavior that must remain unchanged. Inspect callers, public exports, domain invariants, persistence and event contracts. Load refactor-implementation and review-architecture. Establish baseline tests before editing; add characterization tests where needed. Report existing failures separately.

Make small coherent changes preserving public behavior, data semantics, transaction boundaries and security. Do not mix feature changes, schema changes or public API redesign into a refactor without approval. Avoid broad renames or formatting unrelated files. Check dependency direction and remove dead code only when verified unused.

Run baseline and affected checks again. Review diff for accidental behavioral changes. Report before/after evidence, remaining risks and any proposed follow-up separately. Use normal task handoff if tracked.
