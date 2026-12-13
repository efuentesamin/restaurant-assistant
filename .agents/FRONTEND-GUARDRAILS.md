# Frontend guardrails

Apply only to relevant frontend changes. Root AGENTS.md and GUARDRAILS.md remain authoritative.

- Use existing semantic tokens, shadcn components and approved patterns; no new dependencies without approval. Avoid hard-coded repeated colors and arbitrary duplicate components.
- Respect portal and tenant scope; no backend domain imports or client-only authorization. Query keys and invalidation must preserve scope; prevent previous-tenant data flashing on switch.
- Use semantic HTML, accessible names, visible focus, keyboard operability, dialog focus restoration and text alternatives to color-only status. Target WCAG 2.2 AA where applicable; manual checks are not certification.
- Support narrow and desktop layouts as specified; check overflow, readable text and action availability. Use locale-aware formatting and existing i18n conventions; do not select a new library.
- Handle loading, empty, errors, pending mutations, permission denial and stale/realtime recovery as applicable. Never infer business success from optimistic UI alone.
- Use existing Vitest/Testing Library and Playwright targets. Test meaningful interactions, error recovery and relevant tenant isolation. Capture actual screenshots for complex UI review if browser available. Do not introduce visual snapshot infrastructure by default.
- Report exact viewport, browser, commands, results and unexecuted checks. Missing required evidence blocks completion. Visual fidelity is a review gate, not a claim of automatic enforcement.

Backend-only tasks do not require UI artifacts, screenshot checks or visual approval.
