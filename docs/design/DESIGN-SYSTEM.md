# Initial visual foundations

**APPROVED · UX-T01 r2 · 2026-12-17 (UTC).** Approval evidence: [user approval record](README.md#approved-scope). The user's revision-1 review accepted the palette, accents, semantic colors, typography, spacing, geometry and accessibility direction. Canonical visual examples: both standalone wireframes. No existing design tokens or component system were present beyond Nx scaffold styles.

## Direction

A calm, utilitarian light workspace: dark ink, off-white canvas, white surfaces, thin boundaries and restrained accent. Operational information comes before decoration. Restaurant uses deep green; admin uses deep blue and an explicit platform label. No external fonts, imagery, gradients or dark-mode proposal.

| Token                       | Proposal           | Use                                        |
| --------------------------- | ------------------ | ------------------------------------------ |
| canvas / surface            | #f4f6f5 / #ffffff  | Page / cards                               |
| ink / muted                 | #172b26 / #52645e  | Primary / supporting text                  |
| boundary / control-boundary | #d7dfda / #74847c  | Decorative dividers / interactive outlines |
| restaurant accent           | #176344            | Primary identity, selected destination     |
| admin accent                | #214f82            | Separate platform identity                 |
| focus                       | #7139b5            | 3px outline, 3px offset                    |
| success                     | #176344 on #eaf5ee | Positive status                            |
| warning                     | #765000 on #fff4d6 | Needs attention, stale data                |
| danger                      | #a02424 on #fff0ee | Error/blocked state                        |
| information                 | #214f82 on #edf3fb | Informational state                        |

Brand tokens (`accent`, `accent-soft`, overridden per portal) and semantic feedback tokens (`success`, `warning`, `danger`, `info` and backgrounds) are separate values, never aliases of each other—even where the initial hex values coincide. Changing brand must not recolor success/information; changing feedback must not rebrand navigation.

Semantic feedback tokens are independent of domain state names. “Requiere atención” is not an Order status. Do not map these samples to domain enums or infer paid/completed from a green badge. Every state has a text label.

## Type, rhythm and geometry

System sans-serif (system-ui, Segoe UI, sans-serif), body 16px/1.5. Metadata 14px minimum; eyebrow 12px, short uppercase only. Titles 28–36px with compact line height. Tabular numerals for counts. No font download.

Spacing scale: 4, 8, 12, 16, 24, 32, 48px. Card/control radii: 12/8px. Desktop sidebar 248px; 1200px is a default content maximum for suitable screens (such as this overview), not a universal limit. Operational queues and conversation workspaces may use full available width (`workspace-wide` illustration hook), retaining readable local sections. Main padding 32px, narrow 16px. Thin borders, no floating card shadows. Interactive target minimum 44px high; inline prose links are not the primary navigation target.

## Density and component direction

| Pattern     | Intended use                                                     | Rhythm                                                                    |
| ----------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Comfortable | Dashboards, configuration, general forms                         | 24px card padding desktop, 20px narrow; 16px list-row padding             |
| Compact     | Operational queues, conversations, lists, data-intensive screens | 12px list-row padding; reduce gaps/whitespace before reducing readability |

Both wireframes keep the overview comfortable and demonstrate compact spacing only in the existing attention list. Neither pattern reduces body text, focus visibility, or the ≥44px minimum control/touch target; narrow layouts prioritize safe touch targets over information density. Detailed fields, queues and conversations remain deferred.

**Lucide** is the intended icon family; icons must support text labels and accessible names, not replace them. These text-first self-contained references do not load an icon package. Retain system fonts. **shadcn/ui** remains the approved production component foundation; later tasks map tokens and interactions to it. No dependency installation or component-library construction is part of UX-T01.

## Accessibility and responsive behavior

Target WCAG 2.2 AA, not a certification. Text pairs are checked by contrast calculation in validation; control outlines use the stronger control-boundary. A skip link and strong focus ring support keyboard use. Native links, details and radios preserve browser keyboard semantics. No motion or color-only feedback. The inline native-dialog demonstration uses browser modal focus plus a small local Tab/Shift+Tab wrap; inactive responsive navigation is hidden with display:none. This does not validate future production components.

At ≤900px the sidebar is hidden. Restaurant uses a compact context/notifications header, bottom navigation and a Más drawer for remaining destinations; admin uses a compact platform/scope header and Menú drawer. Cards stack and headings wrap. Fixed restaurant navigation reserves safe-area-aware clearance so content and focused targets are not obscured. At 320px content must remain readable without horizontal page scrolling. Browser zoom should trigger the same reflow. Focused controls must remain visible.

## Deferred

Dark theme, logo, charts, notification sounds, detailed notification interactions, rich tables, CRUD fields, consequence-specific confirmation dialogs and production Tailwind/shadcn mappings belong to later authorized tasks. Lucide selection is decided; installation and implementation are deferred. These are approved design references, not implemented production contracts. Component-library construction and production mapping require a separate authorized implementation task.
