# UX-T01 — validation evidence and R1 correction

**Current revision 2.1: local correction validated; user approval recorded; independent re-review pending.** See [R1 correction](#r1-correction--revision-21). The sections below preserve revision-2 history; their immediate-focus validation was insufficient and is explicitly superseded below.

**Historical revision 2: local checks exited successfully; user approval recorded.** User message in this conversation: “Approve UX-T01 revision 2” — recorded 2026-12-17 (UTC). Approved reference hashes below were rechecked unchanged when recording approval. This is visual-reference validation, not production functional/security validation or accessibility certification.

## Reference identity

Reserved and original validation baseline: `90cd73b251010c91abe061f68219a4d718d012a4`; target remains `refs/heads/dev` (shared CLI reported target head `65f94d540dc15959243f47e6df01e1255a4c3c7b` when resuming). Reservation owner: `pi`; worktree: `feat-ui-foundations`; original assignment retained. UX-T01 has no dependencies. Only `docs/design/` was changed. At design approval, no commit, checkout/rebase, production change or integration had been performed; subsequent candidate publication authorization is recorded below. Backend implementation remains independent of design approval.

Historically approved revision-2 SHA-256 hashes after Oxfmt formatting (current r2.1 hashes are recorded in the correction section):

| Reference            | SHA-256                                                            |
| -------------------- | ------------------------------------------------------------------ |
| Restaurant wireframe | `80e97e9739ee3d1fe19f534355c4347abba35ff7448e8a745d3204732b2d778d` |
| Admin wireframe      | `8c6b440a2446baf82eecf99f9138ff99df9cf162baa30100c4ee1951da6b2c1b` |

## Commands and results

| Revision-2 command                                                                                                                   | Exit / result                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `node tools/tasks/cli.mjs status`                                                                                                    | 0; original UX-T01 assignment retained, initially BLOCKED                 |
| `node tools/tasks/cli.mjs resume UX-T01 "User requested limited revision 2; preserve assignment, scope and pending final approval."` | 0; resumed original assignment                                            |
| `bunx oxfmt docs/design`                                                                                                             | 0; formatted revised references                                           |
| `bunx oxfmt --check docs/design`                                                                                                     | 0; all references formatted                                               |
| `node /tmp/ux-t01-r2-check.cjs` (initial)                                                                                            | 1; found native-dialog Tab boundary could leave document focus            |
| `node /tmp/ux-t01-r2-check.cjs` (after fix, repeated after final HTML change)                                                        | 0; explicit local Tab/Shift+Tab wrap added; all prototype assertions pass |
| `node tools/architecture/check.mjs`                                                                                                  | 0; zero violations                                                        |
| `bunx nx show projects --affected --untracked --json`                                                                                | 0; `[]`, no affected Nx projects                                          |
| `git diff --check`                                                                                                                   | 0; does not inspect untracked content; Oxfmt covers the new references    |
| `sha256sum docs/design/*/screens/foundations/wireframe.html`                                                                         | 0; revision-2 hashes recorded above                                       |

Revision 1's successful reservation, Nx project/target inspection and prototype checks remain historical context, not claimed reruns of revision 2.

The temporary browser script (`/tmp/ux-t01-r2-check.cjs`) and JSON output (`/tmp/ux-t01-r2-results.json`) are session evidence, not installed test infrastructure. Production lint/typecheck/Vitest/build/E2E targets exist for the portals but were not run: no production or Nx project inputs changed and the affected project set is empty. No docs/design-specific Nx target exists. Browser validation was performed directly against the standalone files because the configured E2E targets exercise the scaffold apps, not these references.

## Browser checks

Local headless Chromium **153.0.8010.12**, using the existing executable under `~/.cache/ms-playwright/chromium_headless_shell-1243/`. Each file loaded via `file://`, no server or external design service.

- Both portals checked at **1440, 1024, 901, 900, 768, 390 and 320px**, each with 1000px viewport height, including both sides of the responsive breakpoint.
- Seven retained state panels selected at every width: **98 panel/viewport checks**. Exactly one panel visible; no page overflow. Domain safeguards remain unchanged.
- Eight desktop destinations per portal and all fragment targets verified. Restaurant drawer has five remaining destinations (no duplication of bottom destinations); admin drawer has all eight. Desktop sidebar is hidden on mobile and mobile triggers/navigation are hidden on desktop.
- Visible navigation links, buttons, radio labels and summary controls measured at least 44px high. Drawer horizontal overflow checked at every narrow width.
- Keyboard assertions at 390px: first Tab reaches skip link; Enter focuses main; scope disclosure opens/closes with Enter/Space; radio arrows select the panel; focused radio has a solid 3px outline.
- Native-dialog prototype assertions: keyboard open focuses Close; 12 forward and 12 backward Tab steps remain inside; Escape, Close and backdrop dismissal restore opener focus; selecting a destination closes the drawer, expands its architecture note and focuses its summary; resize to desktop closes the dialog. Short **390×480px** viewport verifies dialog bounds and scrolling the last focused menu item into view.
- Restaurant footer and a focused state control remain above the fixed bar at every tested narrow width; reserved bottom padding exceeds bar height. Safe-area CSS is included, but device-specific inset/virtual-keyboard behavior is not validated by desktop emulation.
- No page errors or external resource requests. Each file contains one inline local drawer script; no external scripts/assets, forms, images or frames.
- Desktop screenshots at 1440px and closed/open mobile screenshots at 390px captured and visually inspected: grouped sidebar, compact scope header, bottom navigation/remaining-destination drawer for restaurant, platform drawer for admin, single-column reflow and no observed clipping. This is agent review, not final user approval.

Screenshots live in this chat's non-versioned `ORCA_CHAT_SCRATCH_DIR`, named `ux-t01-r2-<portal>-1440.png`, `ux-t01-r2-<portal>-390.png` and `ux-t01-r2-<portal>-drawer-390.png`. They are supporting evidence, not dependencies of either self-contained file. The chat review gallery embeds these captures; it does not replace the exact standalone HTML references.

## Contrast calculations

Calculated WCAG relative luminance for the specified opaque sRGB pairs:

| Pair                                                        | Ratio                          |
| ----------------------------------------------------------- | ------------------------------ |
| Main text / white                                           | 14.89:1                        |
| Muted text / white; canvas                                  | 6.28:1; 5.79:1                 |
| White / restaurant; admin button                            | 7.23:1; 8.38:1                 |
| Success; warning; danger; information text / own background | 6.47:1; 6.57:1; 6.84:1; 7.51:1 |
| Focus ring / white; canvas                                  | 7.11:1; 6.55:1                 |
| Control boundary / white; canvas                            | 3.94:1; 3.63:1                 |

All tested text pairs exceed 4.5:1; tested focus/control boundaries exceed 3:1. Decorative card borders are not control outlines.

## Remaining gates and limitations

- Historical user approval of **UX-T01 revision 2** is recorded in [the approval record](README.md#approved-scope). External review subsequently required R1 correction; current r2.1 hashes differ, have separate user approval below and still require independent re-review.
- No screen-reader, Safari/Firefox, touch-device, forced-colors or real browser-zoom testing was performed. Viewport reflow was checked; it is not a claim of equivalent zoom testing.
- No real permission, tenant switching, server mutation, subscription restriction or real-time recovery behavior exists here. State copy illustrates requirements only.
- Production shadcn drawer focus, routing, capability updates, screen-reader behavior and mobile scroll locking require independent tests. Prototype native-dialog/JS checks do not validate unimplemented production behavior.
- Toast success timing, field validation, retry, destructive confirmations, actual attention resolution and inbox interactions are documented conventions, not implemented behaviors. Notification sounds remain deferred.
- No production component tests or API/security claims are made.
- Task remains assigned; the design-approval blocker is resolved. The user has separately authorized a commit, PR and next-state registration; candidate identity and live state are recorded by the shared task CLI after committing. Only an authorized integration owner can record completion after target validation. Approval does not unblock dependents before integration.

## Approval-record validation

On 2026-12-17 (UTC), `sha256sum docs/design/*/screens/foundations/wireframe.html` returned the same two hashes recorded above. Only Markdown approval metadata was updated; browser/responsive/keyboard/contrast checks were not rerun because the tested HTML/CSS/JS references are byte-for-byte unchanged. Formatting was rechecked for `docs/design/`. No production tests are claimed by this administrative update.

## Candidate publication authorization and revalidation

The user subsequently authorized committing, creating a PR and advancing UX-T01, and explicitly accepted a single-PR `size:exception`. The cohesive delivery consists of the approved documentation and two self-contained wireframes; each HTML reference alone exceeds the 400-line review budget. No compression or artifact splitting was used to evade the budget. No merge is authorized.

Before committing, reran `node /tmp/ux-t01-r2-check.cjs`, `bunx oxfmt --check docs/design`, `node tools/architecture/check.mjs`, `bunx nx show projects --affected --untracked --json` and the SHA-256 command: all exit 0; browser checks pass, architecture has zero violations, affected projects remain `[]`, and both approved hashes are unchanged. Browser results include 98 state/viewport combinations plus drawer keyboard/responsive behavior and contrast calculations. Production targets remain unexecuted for the documented docs-only reason. Candidate registration requires a clean committed worktree; actual commit, PR and status will be reported in the handoff and shared task state, not inferred from this document.

## R1 correction — revision 2.1

**Local correction validated; explicit reference approval recorded; independent re-review pending.** The task was resumed under its original assignment. Candidate `89f1697` is the old reviewed candidate. The user has authorized a corrected commit, updating PR #2 and registering the new candidate; live candidate identity is recorded by the shared task CLI and PR after committing.

### Reproduction and cause

Reproduced the external review's four settled-focus failures using its unchanged session script: both portals, pointer selection and keyboard Enter at 390×1000. After 200ms, the destination note was expanded but focus was on Más/Menú; admin had scrolled back to the header. The new versioned regression checker also failed against the original HTML on the first settled-focus assertion.

The previous local harness checked focus immediately after navigation, before the queued dialog `close` event restored the opener. Its successful exit did **not** establish settled destination focus; the revision-2 focus assertion above is superseded by this correction evidence. Other revision-2 layout/state results remain historical.

### Correction and exact references

Only the final focus sequence and revision captions changed in both HTML files; palette, markup/layout, destinations, domain safeguards and intended interaction are unchanged. A destination is recorded before close. The queued close handler clears that intent and chooses one final path: destination expansion/focus/scroll for navigation, or visible-opener focus for dismissal. No deferred handler overwrites the destination afterward.

Current approved revision-2.1 SHA-256 hashes:

| Reference                 | SHA-256                                                            |
| ------------------------- | ------------------------------------------------------------------ |
| Restaurant wireframe r2.1 | `21ced3ca551bea10ae896e8e02484c2ac055799691133ad69be3f85c070f4e7b` |
| Admin wireframe r2.1      | `164fd5f8742d42ebfb86080601cf6e1b3187748867b5e1a32ea7ecd3ed6fb961` |

The earlier hash table identifies **historically approved r2**, not these corrected files. Separate revision-2.1 approval: User confirmation in this conversation: “Perfecto. Actualiza el PR y registra el nuevo candidato, por favor” — recorded 2026-12-17 (UTC), in response to the explicit revision-2.1 approval request. No previous approval evidence has been overwritten or reused. The HTML bytes remain unchanged from the presented correction; approval metadata in the specs/README supersedes the frozen pre-approval captions.

### Regression and validation

The versioned `docs/design/check-drawer-focus.mjs` uses existing Playwright and Node assertions directly against the standalone files. Default command: `node docs/design/check-drawer-focus.mjs`. For the already-installed browser used here:

```sh
UX_T01_CHROMIUM_EXECUTABLE=/home/efuentesamin/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell node docs/design/check-drawer-focus.mjs
```

No browser downloads, dependencies, external services, production components or new Nx project/test infrastructure were added.

| Check                                                                                                             | Before correction                                                                    | After correction                                                                                |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `node /tmp/ux-t01-independent-review.cjs` (reviewer's unchanged session script, rerun locally)                    | Exit 1; four settled-focus failures; 98 state checks                                 | Exit 0; zero failures; 98 state checks                                                          |
| Versioned focus checker (command above)                                                                           | Exit 1; settled destination focus fails                                              | Exit 0; 78 navigation and 18 dismissal checks                                                   |
| `node /tmp/ux-t01-r21-check.cjs`                                                                                  | Not applicable; copy of broader local harness strengthened to wait for settled focus | Exit 0; 98 state/viewport combinations plus responsive, keyboard, clearance and contrast checks |
| `bunx oxfmt --check docs/design`                                                                                  | Not a behavioral check                                                               | Exit 0                                                                                          |
| `node tools/architecture/check.mjs`                                                                               | Not a behavioral check                                                               | Exit 0; zero violations                                                                         |
| `bunx nx show projects --affected --uncommitted --untracked --json`                                               | Not a behavioral check                                                               | Exit 1; flags are mutually exclusive; rerun separately below                                    |
| `bunx nx show projects --affected --uncommitted --json` and `bunx nx show projects --affected --untracked --json` | Not a behavioral check                                                               | Both exit 0; each returns `[]`                                                                  |
| `git diff --check`                                                                                                | Not a behavioral check                                                               | Exit 0                                                                                          |
| `sha256sum docs/design/*/screens/foundations/wireframe.html`                                                      | Original hashes above                                                                | Exit 0; current hashes above                                                                    |

Chromium 153.0.8010.12. The focused checker tests **every drawer destination** in both portals by pointer and keyboard Enter at 390×1000, 320×1000 and 390×480. It waits for close and then 200ms before checking destination expansion/focus, then verifies the next Tab follows the destination's document order (or, for the last admin destination, does not restart at the opener). Escape/Close/backdrop restoration is tested after navigation **without a page reload**, catching stale destination intent. No page errors or external requests.

The broader harness retains widths 320, 390, 768, 900, 901, 1024 and 1440px, 98 state/viewport checks, modal Tab containment, resize closure, bottom-bar clearance and the original contrast calculations. This is local regression evidence, **not a new independent review** and not production shadcn/security validation.

Corrected screenshots are session-local `ORCA_CHAT_SCRATCH_DIR/ux-t01-r21-<portal>-1440.png`, `...-390.png` and `...-drawer-390.png`; desktop and narrow captures were visually inspected. Only revision captions differ visually; no direction/layout change was intended. Existing screen-reader, physical-device, cross-browser and production-interaction limitations remain.

### Handoff

Only relevant UX-T01 artifacts changed. Scope/tenant semantics and backend independence remain intact. Production lint/typecheck/Vitest/build/E2E were not run because no Nx project is affected; standalone-reference browser checks are the applicable local behavioral validation. Approval of the corrected references and authorization to update the PR/register the candidate are now recorded. Register the authorized clean committed candidate after local checks, then obtain independent re-review before integration. Do not transfer the old candidate's review or mark the task completed.
