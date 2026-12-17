# UX-T01 — Portal foundations · revision 2

**APPROVED — UX-T01 revision 2.** User message in this conversation: “Approve UX-T01 revision 2” — recorded 2026-12-17 (UTC). These are review references, not production UI. Open either HTML file directly; no server, assets, credentials, dependencies or network access required.

## Review path

1. Open [Restaurant Portal](restaurant-portal/screens/foundations/wireframe.html).
2. Open [Admin Portal](admin-portal/screens/foundations/wireframe.html).
3. Review [navigation and scope](INFORMATION-ARCHITECTURE.md), then [visual tokens](DESIGN-SYSTEM.md) and [shared patterns](UI-PATTERNS.md).
4. Resize to 390px and 1440px. On mobile open **Más** (restaurant) or **Menú** (admin); try Tab/Shift+Tab, Escape, close, backdrop dismissal and destination selection. Inspect state examples and scope disclosure.

## Revision 2 change boundary

Visual groups add no nested menus. Mobile controls replace—not duplicate—the sidebar at ≤900px. A small inline vanilla-JS demonstration uses a native dialog; its tested behavior is not evidence for a future shadcn implementation. Density examples do not define detailed feature screens. [Validation evidence](VALIDATION.md) separates implemented prototype interactions from deferred production behavior.

All names, counts and timestamps are synthetic. Navigation links lead to labeled architecture notes in the same file, not implemented screens. State selectors are review controls, not business actions.

## Approved scope

User approval covers **UX-T01 revision 2**, specifically:

- Grouped desktop navigation with unchanged destinations and scope semantics.
- Restaurant mobile context/notifications header, bottom navigation and **Más** drawer; admin compact header and navigation drawer.
- Comfortable/compact density conventions and full-width operational workspace allowance.
- Shared feedback and persistent operational attention conventions.

The user accepted the light palette, portal accents, semantic colors, typography, spacing, geometry and accessibility direction in their revision-1 review. Lucide is the intended icon family, system fonts remain, and shadcn/ui remains the production foundation. No dependencies were installed. Brand and feedback tokens remain independent.

Exact references are the two wireframes and accompanying specs at revision 2, identified by the SHA-256 hashes in [validation evidence](VALIDATION.md). Final approval: User message in this conversation: “Approve UX-T01 revision 2” — recorded 2026-12-17 (UTC). Later material changes require renewed approval.

The HTML files are preserved byte-for-byte as reviewed, including their original draft/pending-approval captions. This approval record and the specs supersede those frozen presentation captions; keeping the files unchanged preserves the approved hashes.

## Scope and handoff

Task: [UX-T01](../implementation/tasks/UX/UX-T01.md). Product authority: [PRD §§2, 4, 8–10](../product/PRD.md) and [consolidated business rules](../domain/BUSINESS-RULES.md), which override older proposals.

Only information architecture and initial foundations are proposed. No React, API, route contracts, role matrix, real-time implementation, business transitions or new dependencies. UX-T02 owns detailed reusable layouts/CRUD; UX-T03–05 own operations, conversations and agent flows. Route names here are conceptual destinations, not public contracts.

Backend work is independent. Approval alone does not integrate this task or unlock dependent tasks. After approving revision 2, the user separately authorized committing, publishing a PR to `dev` and registering the next task state. The user also approved a single-PR `size:exception`: each standalone wireframe exceeds the usual 400-line budget and cannot be split without breaking the reviewed artifact. No merge or integration is authorized.
