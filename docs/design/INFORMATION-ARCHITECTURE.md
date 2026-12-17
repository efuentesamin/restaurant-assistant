# Portal navigation proposal

**APPROVED · UX-T01 r2 · 2026-12-17 (UTC).** Approval evidence: [user approval record](README.md#approved-scope). Spanish labels reflect the initial Colombian market. Navigation is task-oriented rather than a map of bounded contexts. This does not establish permissions or API contracts.

## Restaurant Portal

Audience: organization owners/admins, branch managers and operators. Show only destinations permitted by server-derived capabilities; never treat hidden navigation as authorization.

| Destination    | Contents and ownership                                                              | Visible scope                                     |
| -------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
| Inicio         | Operational entry point, attention summaries, setup guidance                        | Selected organization, restaurant and branch      |
| Pedidos        | Queue, manual creation, detail and history; payment and fulfillment remain separate | Branch                                            |
| Conversaciones | Customer messages, human authority, related cart/order                              | Branch/connection                                 |
| Catálogo       | Restaurant catalog, CSV; branch availability explicitly labeled                     | Restaurant catalog / selected branch availability |
| Clientes       | Basic directory, authorized data and history                                        | Organization, not just selected branch            |
| Asistente      | Configuration, FAQ, draft/publication history, isolated playground                  | Restaurant with branch context                    |
| Reportes       | Operational and commercial metrics; authorized CSV exports                          | Explicit filters within allowed scope             |
| Ajustes        | Grouped configuration below                                                         | Label each subsection's owning scope              |

Visual sidebar groups (Spanish labels, no nested menus): **Operación** — Inicio, Pedidos, Conversaciones; **Gestión** — Catálogo, Clientes, Asistente, Reportes; **Configuración** — Ajustes. These headings change no functional ownership.

Ajustes groups **Organización y equipo** (members, branch scope), **Restaurantes y sucursales** (brand/acceptance vs branch address/hours/pause/coverage/payment methods), **Canales** (one WhatsApp number per branch), **Suscripción y consumo** (organization-wide quotas and manual SaaS payment information) and **Notificaciones** (preferences/inheritance). Product payments live in Pedidos, not SaaS billing.

A persistent **Bandeja** utility links to internal notifications; it is not a third operational queue. Account identity and sign-out are future shell utilities, not demonstrated auth interactions.

For a single-branch business, the same scope summary is compact, not removed. Scope switching details belong to UX-T02/F02-T03: clear old data before loading new authorized scope; never flash another tenant's cached content. Organization-scoped destinations explicitly override the branch implication of the shell.

## Admin Portal

Audience: separately authorized SaaS administrators. Platform scope is visually distinct; there is no impersonation shortcut or open customer conversation feed.

| Destination            | Contents                                                                                   | Scope / constraint                                       |
| ---------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| Inicio                 | Platform summary and links to work requiring attention                                     | Platform                                                 |
| Organizaciones         | Registration review, activation/suspension and membership context                          | Explicit organization detail; no new transition rules    |
| Restaurantes           | Restaurant/branch structure                                                                | Explicit organization attribution                        |
| Canales                | Connection eligibility/status and diagnostics                                              | Organization + branch; never show credentials            |
| Planes y suscripciones | Immutable plan versions, subscriptions, obligations and manually recorded partial payments | Organization subscriptions                               |
| Consumo y costos       | Quotas, usage attribution and provider costs; CSV                                          | Costs remain admin-only; distinguish estimated/reported  |
| Diagnóstico de agentes | Configuration diagnostics and isolated playground                                          | Explicit restaurant/branch; no commercial writes         |
| Soporte y auditoría    | Controlled exceptional support and audit trail                                             | Explicit authorized scope/reason, no broad impersonation |

Visual sidebar/drawer groups: **Inicio** as a standalone entry; **Gestión comercial** — Organizaciones, Restaurantes, Planes y suscripciones, Consumo y costos; **Operación de plataforma** — Canales, Diagnóstico de agentes, Soporte y auditoría. No new destinations or nested menus. Both portals' destination visibility remains driven by current authorized capabilities; do not render empty group headings. The synthetic prototype shows a permitted inventory, not a role matrix.

Restaurant activation and Meta eligibility remain separate concepts. A subscription limitation is not a generic security suspension. No automatic charging, payment gateway, support-access mechanism or RBAC matrix is invented here.

## Shell hierarchy and boundaries

Desktop: navigation → scope/header → title and primary entry points → attention summary → supporting information → foundation/state review.

Narrow (≤900px): **Restaurant** uses a compact header with restaurant/branch context and one Bandeja notification entry, plus fixed bottom navigation for Inicio, Pedidos, Conversaciones and Más. Más opens a drawer containing only the remaining authorized destinations, grouped as Gestión and Configuración; it does not repeat the three bottom destinations. **Admin** uses a compact header with explicit platform identity/authorized scope and a Menú drawer containing all grouped destinations. Neither mobile pattern displays the desktop sidebar. No hover-only or drag-only controls.

Bottom navigation reserves content padding, safe-area spacing and focus/anchor scroll clearance. Drawer content scrolls independently; dismissing restores focus, selecting a destination closes it and moves to the destination. Production keyboard/focus/dismissal requirements are in [UI-PATTERNS](UI-PATTERNS.md). These prototypes do not authorize or switch scope.

Each wireframe includes the full destination inventory as linked architecture notes, not speculative detailed screens. The overview is a shell composition reference, not an approved dashboard KPI contract.

## Approved decisions

The user's revision-1 review retains the eight destination labels, ownership and authorization constraints and accepts the shared light visual direction. The user explicitly approved revision 2's specified visual grouping and replacement mobile navigation on 2026-12-17 (UTC). Spanish “Asistente” remains user-facing; “Diagnóstico de agentes” signals platform administration.

Pending product decisions (granular RBAC, quota values, eligibility, retention) are not resolved by visual approval. Counts and timestamps are illustrative, not promised alert thresholds or SLA.
