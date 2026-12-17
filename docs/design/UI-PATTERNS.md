# Shared shell and feedback patterns

- **Purpose:** minimal common foundations for both portals, not a production component catalog.
- **Status:** APPROVED DESIGN REFERENCE · UX-T01 r2.1; independent re-review pending.
- **Revision-2.1 approval:** User confirmation in this conversation: “Perfecto. Actualiza el PR y registra el nuevo candidato, por favor” — recorded 2026-12-17 (UTC), in response to the explicit revision-2.1 approval request.
- **Historical approval:** User message “Approve UX-T01 revision 2” — recorded 2026-12-17 (UTC). Applies to revision 2 only; see the [review record](README.md#approved-scope).
- **Existing components:** none beyond Nx welcome scaffolds.

## Shell

Anatomy: skip link, portal identity, labeled navigation, scope disclosure, main title, content cards and footer revision. Current destination uses aria-current. Admin states “Administración de plataforma”; restaurant shows organization, restaurant and branch.

Navigation links in these artifacts jump to architecture notes. A scope disclosure explains current scope without pretending to switch tenant or elevate access. Do not use it as an implemented organization picker. Desktop uses flat visual navigation groups; visibility remains capability-driven.

At ≤900px, restaurant uses a compact restaurant/branch header with Bandeja, bottom navigation (Inicio, Pedidos, Conversaciones, Más) and a Más drawer for the other authorized destinations only. Admin uses a compact platform/scope header and Menú drawer. Hide the desktop navigation rather than exposing duplicate controls. Bottom navigation includes safe-area-aware document padding and focus/anchor clearance. Its illustrative attention counts are persistent until resolution, not auto-expiring toast badges.

Desktop keyboard order: skip → sidebar → scope → utility → main. Mobile order: skip → header controls/context → main → restaurant bottom navigation. Native details use Enter/Space; radios use Tab then arrow keys. No positive tabindex or shortcut. Native modal dialog temporarily contains keyboard interaction; its close control is initially focused.

## Drawer contract: prototype versus production

The standalone files implement a small **native dialog + local vanilla JS** demonstration: trigger, labeled dialog, close control, browser-native Escape, explicit local Tab/Shift+Tab wrapping, backdrop dismissal, restoration to visible opener, destination selection/close/focus, scrollable content and close on return to desktop. Drawer links store the destination before requesting close. Only the queued `close` handler then expands that architecture note, focuses its summary and scrolls it into view; it must not subsequently restore opener focus. The destination intent is cleared before applying final focus, so later Escape/Close/backdrop dismissals restore the opener instead. Check settled focus after the asynchronous close event and verify that the next Tab continues from the destination—not from Más/Menú. The prototype inventory is synthetic; none of this is authorization or route implementation.

Production must use the approved shadcn/ui foundation and satisfy these requirements independently:

- Trigger is a named button with dialog relationship; the modal has a stable accessible name, close label, correct modal semantics and background inertness. Do not expose offscreen duplicate navigation to assistive technology.
- Move focus inside on open, contain Tab/Shift+Tab without trapping the user permanently, and support Escape, explicit close and safe backdrop dismissal. Do not require swiping or pointer use.
- Restore focus to the opener on dismissal, or a meaningful visible fallback if scope/capabilities/responsive layout removed it. On navigation, close and move focus to the new page heading/main, not back to an obsolete trigger.
- Keep the selected destination indicated, preserve explicit scope, filter each destination by capabilities, omit empty groups and handle permission changes while open. No client-only authorization.
- Allow long-menu scrolling, safe areas, zoom and virtual keyboards without hiding close controls or focused items. Lock background scroll while a modal is open; reset cleanly on route/breakpoint changes.
- Validate keyboard, touch, screen-reader announcements, focus order/restoration, reduced motion and all target browsers against the actual production component. Prototype Chromium checks are not proof of future shadcn behavior. Touch, screen readers, robust mobile scroll locking and production route-focus management remain unvalidated here.

## Feedback variants

| Variant             | Example and expected production behavior                                                      | Prototype                          |
| ------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------- |
| Ready               | Synthetic summary with explicit scope                                                         | Initial shell                      |
| Loading             | Preserve scope, clear previous scoped content, indicate loading                               | State panel                        |
| Empty               | Explain absence; offer only authorized next steps                                             | State panel                        |
| Error               | No false success; retain safe context and offer explicit retry                                | State panel; retry not implemented |
| Permission denied   | Do not render protected details; show safe return path                                        | State panel + link                 |
| Stale/reconnecting  | Show last update; do not imply live freshness; reconcile before mutation                      | State panel                        |
| Pending mutation    | Show action in progress; prevent duplicate submission; success only after server confirmation | State panel, disabled example      |
| Capacity restricted | Explain capability restriction without blocking existing-order closure                        | State panel                        |

The state review section explicitly identifies its controls as review-only; its radios only select examples. Panels use CSS and contain no network, persistence or simulated business writes. The separate drawer demonstration uses local JS only. Disabled controls are accompanied by visible explanation. A real retry, live region, server authorization and mutation reconciliation must be tested in production tasks.

Capacity limits, manual grace and security suspension must remain distinct. No grace duration, threshold or quota unit is approved by these samples. Never automatically reactivate a human-controlled conversation on renewal.

## Shared feedback and operational attention

| Event / condition                       | Convention                                                                          | Prototype vs deferred production behavior                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Confirmed mutation success              | Transient toast after server confirmation                                           | Convention only; no success mutation or timed toast is simulated                                                         |
| Field validation                        | Inline feedback adjacent to the field, associated with its control                  | Convention only; no detailed form or validation logic added                                                              |
| Recoverable error                       | Contextual message and explicit retry                                               | Error panel describes retry; actual retry and recovery remain unimplemented                                              |
| Stale data / connectivity loss          | Persistent banner or contextual indicator while the issue persists                  | Stale panel includes a persistent visual example, last update and reconciliation warning; no live connectivity           |
| Destructive action                      | Confirmation proportionate to consequence, with clear outcome and safe cancellation | Convention only; domain-specific actions/confirmation interactions deferred                                              |
| New order / request for human attention | Persistent operational indicators until resolved                                    | Existing attention list and restaurant navigation counts illustrate persistence; no resolution/dedup/live event behavior |
| Business notification                   | Persistent notification inbox                                                       | Restaurant Bandeja entry; detailed inbox interactions deferred                                                           |

Operational attention must never rely exclusively on transient toasts. Do not auto-dismiss unresolved work because a toast expired, an inbox message was read, or a navigation destination was visited. Do not conflate business notifications with operational queues. Sound, detailed notification interactions and production implementation belong to their respective tasks. Toast semantics/duration, assistive announcements and live updates require future implementation testing; no invented alert thresholds or business transitions.

## Acceptance and non-usage

Check both HTML files at desktop and narrow widths, Tab/Shift+Tab, radio arrows, details controls, visible focus, skip link and text contrast. Error and permission states must not leak another scope's data. The gallery is a review tool, not a proposed end-user settings screen.

Do not reuse this shell reference as approval for complex CRUD, order state transitions, support access, conversation authority or playground writes. Those need their own functional specifications and relevant future UX references.
