# Frontend and UI/UX Audit

**Date:** 2027-01-01  
**Scope:** Existing Arabic RTL website, desktop and narrow-mobile visual review, route inventory, accessible names, responsive layouts, principal discovery/reading/search/checkout journeys. This is a practical code-and-browser audit, not a user study or WCAG certification.

## Executive assessment

The site has a recognizable editorial direction rather than a generic template: restrained forest/ink backgrounds, warm gold accents, Arabic display typography, source-oriented content, and a contrasting warm checkout surface. The central product journeys are clear and working. The main weakness found in this pass was that persistent helper and filter controls occupied too much space or were too small for comfortable mobile use. Those issues were corrected and covered with regression checks.

This does **not** justify calling the entire experience “world-class” or finished. A formal accessibility review, screen-reader sessions, physical-device testing, and performance measurement in production are still outstanding. Some intentionally secondary metadata and footer text remains small.

## Pages and states inspected

Direct browser review at narrow mobile (340 CSS px) and desktop (1440 × 960) covered:

- Home/discovery: hero, search, question entry, daily discovery, paths, knowledge map, chapter and book calls to action, footer.
- Reading journey: dashboard, progress, paths, stage list, and book access.
- Question library: intro, progress, category/topic/view filters, question list.
- All information routes: `/about`, `/mission`, `/contact`, `/content-policy`, `/methodology`, `/privacy`, `/terms`, `/copyright`.
- `/checkout` and the custom not-found route.

Browser automation additionally exercises expanded answers and source links, question submission and persistence, search and deep links, reader/settings/source-page/modal flows, mobile menu, checkout validation and order behavior, and the mobile reader gestures. No real order was submitted during the visual review.

## Findings and changes made

### Fixed: persistent assistant obscured mobile content

The full “Ask the platform” pill sat over question progress, reader/checkout content, and other page copy. It is now a **48 × 48 px icon control on narrow layouts**, with its Arabic accessible name retained, and the assistant panel accounts for device safe-area insets. Desktop retains the labeled pill.

### Fixed: question filters were undersized and visually faint

Question category counts were 8 px; topic controls were 9.5 px and 32–38 px tall. That reduced readability and made mobile filtering fiddly. Category, view, and topic controls now use 11 px labels, stronger contrast, and 44 px minimum height. Small-screen Playwright checks verify the interactive target heights at 320 px.

### Follow-up refinement: navigation and reader controls

- The mobile navigation drawer now has a clear title, icon-led primary destinations, a distinct quick-access group, a visible current-page state, safe-area-aware sizing, and a constrained scroll region. Its duplicate close icon was removed; the remaining close action is inside the dialog.
- Opening the drawer now locks background scrolling, keeps keyboard focus within the dialog, hides the assistant launcher behind the modal, and restores focus/scroll behavior when closed.
- The shared mobile menu trigger is a 44 px target and respects top safe-area insets.
- In the reader, the sticky mobile action row now moves below the revealed header instead of being hidden behind it. The helper launcher also moves below that header while it is visible.
- Reader progress is 10 px instead of shrinking to 7 px on narrow phones, has a visible progress track, and keeps its accessible progressbar value.

### Existing strengths retained

- Arabic RTL identity and the existing typography, dark editorial discovery experience, and warmer print-oriented checkout.
- Reader, PDF access, Q&A library, question sources, local progress, assistant disclosure, and order flow.
- Reduced-motion handling, keyboard skip link, named controls, responsive navigation, and horizontally scrollable mobile filter rails.

## Responsive and functional verification

- Viewports covered by the automated layout suite: **320, 360, 390, 768, 1024, 1440, and 1920 px**.
- Route inventory: **13 routes/states** in the browser sweep; no horizontal overflow was observed at the inspected 340 px or 1440 px browser widths.
- The updated assistant was measured at 48 × 48 px on the 320 px mobile test viewport, and the open panel remained within viewport bounds.
- Question category, view, and topic targets are checked at mobile widths for a minimum 44 px height.
- Mobile drawer tests verify dialog labeling, active destination, single close action, background scroll lock, focus wrapping/restoration, and assistant suppression. Reader tests verify toolbar placement beneath the expanded navigation and readable progress at narrow widths.
- Full Playwright suite after the changes: **92 passed, 2 intentional desktop skips** (94 executions).
- `npx tsc --noEmit` and `npm run build`: passed. Build output has no Vite oversized-chunk warning.

## Remaining issues and limitations

1. **Small secondary text remains.** Some footer, provenance, answer metadata, and compact navigation labels are intentionally below 12 px. The question filters were improved, but the full site still needs a contrast-and-legibility pass at common zoom levels.
2. **The assistant is still a floating control.** The smaller control takes much less space, but can still sit over low-page content in rare layouts; contextual hiding/scroll-aware placement could improve this further without removing access.
3. **Checkout is a deliberate visual shift.** Its warm paper palette is coherent with the printed product, but the transition from the dark platform is strong and should be user-tested.
4. No formal WCAG audit, screen-reader session, user research, device-lab validation, production Lighthouse/Web Vitals run, or browser/device matrix beyond Chromium automation was performed.
5. This audit does not validate scholarly correctness or manuscript transcription; those are separately documented editorial review blockers.

## Acceptance

The implemented refinements are regression-tested and the primary flows remain intact. The site is improved, but this audit is **not a claim that every visual imperfection is fixed** or that the frontend meets a certified accessibility or “world-class” standard.
