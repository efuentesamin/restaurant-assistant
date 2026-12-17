# Screen: Restaurant Portal foundations

- **Portal / route:** Restaurant Portal; conceptual Inicio destination, not a route contract.
- **Task / product references:** UX-T01; [PRD §§2, 4, 8–10](../../../../product/PRD.md), [business rules](../../../../domain/BUSINESS-RULES.md).
- **Status:** APPROVED DESIGN REFERENCE; independent re-review pending.
- **Revision:** UX-T01 r2.1 (R1 focus correction).
- **Historical approval:** User message “Approve UX-T01 revision 2” — recorded 2026-12-17 (UTC), applies to original r2 only. Current and historical hashes are distinguished in [validation](../../../VALIDATION.md); separate approval of r2.1 is recorded below.
- **Revision-2.1 approval / date:** User confirmation in this conversation: “Perfecto. Actualiza el PR y registra el nuevo candidato, por favor” — recorded 2026-12-17 (UTC), in response to the explicit revision-2.1 approval request. Current HTML hashes are recorded in validation; files remain byte-for-byte unchanged from the presented correction.
- **Actors and scope:** Organization owners/admins, branch managers and operators, constrained by server-derived capabilities; branch operations, restaurant catalog/assistant, organization customers/billing.
- **Primary goal:** recognize portal identity and scope, find the correct work area, and understand feedback without inferring business success.

## Layout and navigation

[Standalone wireframe](wireframe.html); [full information architecture](../../../INFORMATION-ARCHITECTURE.md); [tokens](../../../DESIGN-SYSTEM.md); [patterns](../../../UI-PATTERNS.md).

Desktop: 248px sidebar with visual groups (no nested menus), scope header, title/entry link, three illustrative summaries, attention/supporting columns, state gallery and destination notes. Groups: Operación, Gestión, Configuración. At ≤900px: compact restaurant/branch header and Bandeja; bottom navigation for Inicio, Pedidos, Conversaciones and Más; Más drawer contains only Gestión/Configuración destinations, filtered by capability in production. Safe-area-aware bottom spacing and focus clearance prevent obstruction. Mobile hides the desktop sidebar, avoiding duplicate navigation. Scope disclosure is not a functioning tenant switcher.

Comfortable overview with compact attention-list spacing. 1200px is this overview's default, not a universal limit; future operational workspaces may use full available width. Lucide is the intended icon family, system fonts remain and shadcn/ui is the production foundation. No dependencies or components were added.

Primary entry: Ir a pedidos. All navigation targets are local architecture notes, not completed screens. The initial overview is a composition sample, not a dashboard metric contract.

## Interaction and states

Native links, scope/destination disclosures, a local native-dialog/vanilla-JS mobile drawer demonstration and seven radio-selected CSS-only state panels: loading, empty, error, permission denied, stale/reconnecting, pending mutation and capacity restriction. The initial shell also demonstrates informational, attention, error and positive semantic badges.

Prototype drawer supports open/close, native modal keyboard behavior, Escape, backdrop dismissal, focus restoration, destination-note focus and closing on desktop resize. R1 correction: navigation records a destination before closing; the asynchronous close handler applies final destination focus once, instead of restoring the opener afterward. Dismissal without a navigation destination still restores the opener. Tests must wait until close handling has settled and verify the next Tab, not assert transient pre-close focus. These are local browser interactions, not production navigation or shadcn validation. Production drawer keyboard, focus, dismissal, scope/capability changes, screen-reader and scroll-lock requirements are documented in [shared patterns](../../../UI-PATTERNS.md).

No business mutations, real-time updates, auth, support access, tenant switching or persistence. Disabled “Guardando” is a labeled static example, not an actual request. Production retries, confirmation and scoped cache reset remain later implementation responsibilities.

No order transitions are proposed. Payment and fulfillment stay separate. Organization customers and subscription must not appear branch-owned; catalog and assistant stay restaurant-owned. Human authority is not reset automatically.

## Data and accessibility

Synthetic names/counts/time only, Spanish initial locale. No customer PII, phone numbers, money/quota pricing assumptions, external assets or network calls.

Keyboard: skip link first; desktop sidebar precedes scope/main; mobile header precedes main and restaurant bottom navigation follows main. Open drawer moves focus to Close and native dialog contains Tab/Shift+Tab; Escape/Close/backdrop return focus to a visible opener; selecting a drawer destination focuses its architecture summary. Radio arrows select panels; Enter/Space controls native details. Production route focus and accessibility must be tested independently. Visible purple focus; labels accompany every status. System font, 16px body, ≥44px navigation/control targets, 320px reflow target. Text contrast pairs and browser evidence are recorded in [validation](../../../VALIDATION.md). No accessibility certification is implied.

## Acceptance

- Both identity and context are unambiguous.
- Navigation matches the shared IA proposal.
- Narrow and desktop layouts retain readable content and actions.
- Seven examples can be selected with keyboard and do not trigger requests.
- No production source files or dependencies changed.
- Historical user approval of UX-T01 r2 recorded on 2026-12-17 (UTC). User approval of corrected r2.1 references is recorded above; independent re-review is pending. The user authorized updating PR #2 and registering the new clean committed candidate.
- Retain all seven state variants/domain safeguards; follow shared toast/inline/error/stale/destructive/attention/inbox conventions. Operational attention remains persistent until resolved; notification sounds and detailed interactions remain deferred.

## Open decisions

Revision 2's visual direction, grouping, density/full-width guidance and feedback conventions remain unchanged. User approval of the corrected revision-2.1 reference and its new hash is recorded; no new visual or domain decisions are introduced. Independent re-review is still required. Existing labels/ownership are unchanged; the user has accepted the palette, accents, typography, spacing, geometry and accessibility direction. Detailed layout/CRUD and scope-selection flows belong to UX-T02; complex domain workflows require their later UX tasks. See the shared [review entry](../../../README.md).
