# Implementation plan

`tasks.json` is the versioned DAG. Runtime state is shared locally via Git common directory; use the CLI, never edit local checkboxes. Phases are grouping only. Unrefined tasks (null spec) are not eligible. Refine and split future milestones before reservation, with user agreement on material decisions.

- [ ] F01-T01 — Validate scaffold and boundaries (refined); dependencies: none
- [ ] F01-T02 — Shared kernel (refined); dependencies: F01-T01
- [ ] F01-T03 — Command and query dispatch (refined); dependencies: F01-T02
- [ ] F01-T04 — PostgreSQL foundation (refined); dependencies: F01-T01
- [ ] F01-T05 — Unit of Work and identity map (refined); dependencies: F01-T02, F01-T03, F01-T04
- [ ] F01-T06 — Trusted execution scope and RLS (refined); dependencies: F01-T05
- [ ] F01-T07 — Local domain event pipeline (refined); dependencies: F01-T05
- [ ] F01-T08 — Durable outbox and inbox (refined); dependencies: F01-T06, F01-T07
- [ ] F01-T09 — Durable delivery and worker foundation (refined); dependencies: F01-T08
- [ ] F01-T10 — HTTP and composition foundation (refined); dependencies: F01-T03, F01-T06
- [ ] UX-T01 — Portal information architecture and visual foundations (refined); dependencies: none
- [ ] UX-T02 — Reusable layouts and CRUD wireframes (milestone; refine later); dependencies: UX-T01
- [ ] F02-T01 — Identity and Better Auth integration (milestone; refine later); dependencies: F01-T06, F01-T10
- [ ] F02-T02 — Tenancy membership and activation (milestone; refine later); dependencies: F02-T01, F01-T08
- [ ] F02-T03 — Portal login and organization selection (milestone; refine later); dependencies: F02-T02, UX-T02
- [ ] F03-T01 — Restaurants and locations (milestone; refine later); dependencies: F02-T02
- [ ] F03-T02 — Catalog and availability (milestone; refine later); dependencies: F03-T01
- [ ] F03-T03 — Catalog CSV import (milestone; refine later); dependencies: F03-T02, F01-T09
- [ ] F03-T04 — Restaurant and catalog UI (milestone; refine later); dependencies: F03-T02, F02-T03, UX-T02
- [ ] F04-T01 — Customers and consent (milestone; refine later); dependencies: F02-T02
- [ ] F04-T02 — Billing plans subscriptions and usage reservations (milestone; refine later); dependencies: F02-T02, F01-T08
- [ ] F04-T03 — Cart quotation and confirmation (milestone; refine later); dependencies: F03-T02, F04-T01
- [ ] F04-T04 — Order placement and quota settlement (milestone; refine later); dependencies: F04-T03, F04-T02, F01-T09
- [ ] F04-T05 — Acceptance revisions payment fulfillment (milestone; refine later); dependencies: F04-T04
- [ ] UX-T03 — Order operations wireframes (milestone; refine later); dependencies: UX-T02
- [ ] F04-T06 — Manual order and operations UI (milestone; refine later); dependencies: F04-T05, UX-T03, F02-T03
- [ ] F05-T01 — WhatsApp connections and messaging (milestone; refine later); dependencies: F03-T01, F01-T09
- [ ] F05-T02 — Conversations and human authority (milestone; refine later); dependencies: F05-T01, F04-T01
- [ ] UX-T04 — Conversation workspace wireframe (milestone; refine later); dependencies: UX-T02
- [ ] F05-T03 — Conversation workspace UI (milestone; refine later); dependencies: F05-T02, UX-T04, F02-T03
- [ ] F06-T01 — Agent configuration FAQ and execution (milestone; refine later); dependencies: F05-T02, F04-T05, F04-T02
- [ ] F06-T02 — Agent tools and isolated playground (milestone; refine later); dependencies: F06-T01
- [ ] UX-T05 — Agent configuration and playground wireframes (milestone; refine later); dependencies: UX-T02
- [ ] F06-T03 — Agent portal UI (milestone; refine later); dependencies: F06-T02, UX-T05, F02-T03
- [ ] F07-T01 — Notifications and inbox (milestone; refine later); dependencies: F05-T02, F04-T05, F01-T09
- [ ] F07-T02 — Analytics facts and CSV exports (milestone; refine later); dependencies: F06-T02, F04-T05, F01-T09
- [ ] F07-T03 — Administration billing and reporting UI (milestone; refine later); dependencies: F07-T02, F07-T01, F04-T02, F02-T03, UX-T02
- [ ] F08-T01 — MVP end-to-end validation (milestone; refine later); dependencies: F03-T03, F03-T04, F04-T06, F05-T03, F06-T03, F07-T03

The checklist above is an initial roadmap, not live status. Use `node tools/tasks/cli.mjs status` for current state.
