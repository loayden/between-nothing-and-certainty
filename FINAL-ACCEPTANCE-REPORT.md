# Final Acceptance Report — Between Nothing and Certainty

Date: 2027-01-01 · Scope: full production-readiness pass over the reader, search,
miracles library, doubts library, assistant, offline/PWA, checkout/orders, SEO,
CI, and tests. Three categories: **A** completed and verified, **B** completed but
requires human/editorial approval, **C** still requires manual action.

Verification summary (this pass): `npx tsc --noEmit` clean · Playwright dev-server
suite **118 passed, 2 skipped** (intentional mobile-only skips on the desktop
project) · production-preview specs (offline + integrity) **12 passed** ·
`npm run build` passes · `npm audit --omit=dev --audit-level=critical`: 0
vulnerabilities · `npm run manuscript:audit` regenerated (see B1).

---

## A. COMPLETED AND VERIFIED

### Platform and reader
- Complete 463-page book in the reader: 70 chapters, 8 stages, page/continuous
  modes, bookmarks, highlights, resume, font/theme/line-height/width settings,
  source-page viewer, chapter media, Arabic TTS with local-voice fallback.
- Horizontal page turning in the owner's convention: swipe or trackpad-scroll
  **right = next page, left = previous** (58px touch threshold with direction
  dominance; trackpad deltas accumulate per gesture at a 60px threshold).
  Directional slide/fade animation on every turn; vertical scrolling untouched.
- Reader mobile toolbar rebuilt as progressive disclosure: always-visible
  frosted-glass progress pill (left), assistant button (center), «أدوات» button
  (right) opening a labeled tile panel (index, search, reading mode, reading
  tools, offline tile). Back-to-top button removed.
- Warm beige/ivory/antique-gold identity completed across home, journey,
  questions, miracles, info, checkout, and confirmation surfaces; reader night
  theme intentionally retained. Tablet (781–1120px) progress now carries the
  same glass pill styling; low-contrast gold text raised to ≥4.5:1 in the
  audited spots (question links, map topics, checkout labels).

### Miracles and doubts libraries
- «معجزات القرآن»: 29 chapter-backed topics (chapters 40–66; chapter 59 split
  into moon/dawn/water) with per-topic pages loading the chapter's manuscript
  text, its Quranic passages, related topics, and reader links. Searchable and
  filterable; counts and routes regression-tested.
- «الرد على الشبهات»: 254 sourced answers, each resolvable at `/questions/:id`
  (legacy `?focus=` links preserved), with source/appendix links, related
  questions, saved/read state, and respectfully worded, disclaimer-carrying
  answers for intrusive thoughts.

### Search and assistant
- Combined normalized Arabic search (diacritic/hamza/taa-marbuta normalization,
  clitic variants, 1-edit fuzzy tolerance) across questions and manuscript.
- Assistant remains a **free deterministic retrieval system** (not generative):
  improved with prefix/suffix stemming variants, synonym groups
  (إلحاد/ملحد, شك/شكوك, وسواس/وسوسة, وجود/يوجد…), a substring-match length
  guard against unrelated hits, and title-match ranking boost. It answers only
  from published platform content, shows sources, suggests follow-ups, and says
  so explicitly when sources are insufficient. Offline, when the manuscript is
  unavailable and not downloaded, it now says so instead of presenting a generic
  failure (`KnowledgeAssistant` catch branch).

### Offline reading and PWA (verified end-to-end)
- Service worker (`public/sw.js`): app-shell precache, cache-first for hashed
  assets/fonts/photos/manuscript chunks, network-first navigations with
  cached-shell → `/offline.html` fallback, old-cache cleanup, range-request
  bypass (PDF viewer unaffected), and a content `SITE_VERSION`.
- Download flow («القراءة بدون إنترنت», home + reader tile): executes every
  manuscript chunk loader, caches chapter photos and fonts, records per-chunk
  completion in localStorage so interrupted downloads resume without
  re-fetching, checks the worker version and invalidates stale skip-records
  after updates, requests persistent storage (`navigator.storage.persist()`),
  and shows live progress plus stored size. Removal deletes the book cache.
- Optional full-PDF caching (21MB) offered separately in the ready state;
  the default payload excluding the PDF is ~9MB.
- Install experience: `beforeinstallprompt` capture with a custom glass banner,
  iOS Safari instructions, standalone detection, and a 30-day dismissal memory.
- Web app manifest with generated 192/512 PNG icons (incl. maskable).
- Verified in `tests/offline-reading.spec.ts` on **both** the dev server and a
  production preview build: download → disconnect (`setOffline`) → reload boots
  from cache → chapters/pages navigate → offline search returns results →
  bookmark saved offline persists → reconnect clears the offline status.

### SEO, server, and CI
- Production server now rewrites the placeholder origin in `sitemap.xml` /
  `robots.txt` to the actual request origin (see C1 for static hosting).
- Orders API (encrypted storage, idempotency, rate limiting, origin checks,
  delivery pricing) covered by new automated tests in
  `tests/server-orders.spec.ts` against the real server process.
- Content-integrity tests (`tests/content-integrity.spec.ts`) pin the chapter
  map (70 chapters, contiguous except documented gaps at chapters 3/59/67
  covered by front/back matter), miracle catalog resolution, question-bank
  reference resolution (254 unique, all chapter/category refs valid), and
  media coverage.
- GitHub Actions workflow (`.github/workflows/ci.yml`): typecheck, build,
  critical-audit gate, full Playwright suite on push/PR, plus a separate
  production-preview job running the offline + integrity specs. First run
  executes with this push.
- Playwright can now target a production preview build (`PLAYWRIGHT_PREVIEW=1`)
  in addition to the dev server.

### Manuscript repairs (evidence-based, automated)
- 367 mechanical repairs applied to `src/content/manuscript.json` and the
  regenerated page chunks, each recorded in `MANUSCRIPT-FIX-LEDGER.md` with
  same-page evidence from an independent pypdf extraction: word joins broken
  by justification spacing (e.g. الفيز ياء ← الفيزياء on pages with same-page
  evidence) and known broken forms (اعرتاض/االعرتاض → اعتراض/الاعتراض,
  أكرب → أكبر) where the corrected form appears on the same PDF page.
  Quranic pages were excluded from automated repair (see B1).
- Audit tooling upgraded: misleading `split_word` detector removed; report now
  carries broken-form and Latin-mixture findings, extraction-divergence pages
  (diacritic-insensitive similarity < 0.85), protected Quranic pages, and the
  repair count. Remaining flagged matches: **131**
  (66 broken-form detector hits,+
  45 Latin-mixture hits, mostly vocalization variants and footnote artifacts;
  see B1).

---

## B. COMPLETED BUT REQUIRES HUMAN/EDITORIAL APPROVAL

- **B1 — Manuscript/Quranic verification.** The 367 repairs are extraction
  evidence only (two independent extractors of the same PDF text layer
  agreeing); they are not a visual proofread. 189 pages containing Quranic
  passages were deliberately untouched and still require verification against
  the printed page / authoritative mushaf. 131 flagged matches remain
  (including legitimate vocalized forms the detector cannot distinguish) and
  341 pages are listed as extraction-divergence spot-check candidates.
  Workflow for future updates: `scripts/extract_manuscript.py` (regenerate) →
  `python3 scripts/fix_manuscript.py` (evidenced repairs + ledger) →
  `npm run manuscript:audit` (report) → human page review of protected pages.
- **B2 — Scholarly/editorial sign-off.** All 254 Q&A entries and 29 miracle
  topics are source-linked and tested for reference resolution, but their
  wording has not received scholarly approval. Miracle claims are presented as
  the book's discussion (chapter-level), not independently verified science;
  claim-level verification is future editorial work.
- **B3 — Public WhatsApp number.** `+201144999221` is published from
  `src/content/site.ts` in three places: the contact info page, order
  follow-up messages, and the question-submission deep link. Configuration was
  preserved unchanged; explicit owner confirmation that this number may be
  public is required before launch.

---

## C. STILL REQUIRES MANUAL ACTION

- **C1 — Production domain.** No real domain was found anywhere in repository
  configuration, deployment files, or metadata (searched configs, README,
  server code). Per instructions none was invented: static hosting still
  serves the placeholder origin in `sitemap.xml`/`robots.txt`. The production
  Node server mitigates this by rewriting the placeholder to the request
  origin at runtime, but a real domain (and HTTPS) must be configured by the
  owner, and the static files updated if not using that server.
- **C2 — Production environment.** Set a stable `ORDER_DATA_KEY` secret,
  `DELIVERY_FEES_EGP`, and `ORDERS_DB_PATH` on the deployed server; the demo
  key in test configuration must never reach production.
- **C3 — Formal accessibility and device evaluation.** Automated checks pass
  (labels, focus, keyboard, reduced motion, overflow at 320–1920px), but no
  WCAG certification or real-device testing (physical phones, iOS Safari PWA
  cache eviction behavior) has been performed.
- **C4 — First CI run.** The new GitHub Actions workflow triggers on this
  push; its first green/red run should be observed in the Actions tab.
- **C5 — Optional follow-ups.** Range-serving cached PDF inside the SW for a
  fully offline source viewer; `beforeinstallprompt` is Chromium-only (iOS
  uses instructions); browser storage eviction can still clear offline data
  on rarely-visited installed PWAs despite the persist request.

---

## Verification log (this pass)

| Check | Result |
|---|---|
| `npm run manuscript:audit` | completes; 131 remaining flagged matches, 189 protected Quranic pages |
| Evidence repairs | 367 applied (`MANUSCRIPT-FIX-LEDGER.md`), 0 artifacts in spot checks (no doubled punctuation) |
| `npx tsc --noEmit` | clean |
| Playwright full suite (dev server) | **118 passed, 2 skipped** (intentional mobile-only skips) |
| Playwright preview build (offline + integrity) | **12 passed** |
| `npm run build` | passes; `dist` contains `sw.js`, `site.webmanifest`, icons, `offline.html` |
| `npm audit --omit=dev --audit-level=critical` | 0 vulnerabilities |
| Offline end-to-end (both servers) | download → offline reload → navigation, chapter change, search, bookmark persistence — all pass |
| Visual spot checks | tablet progress glass computed styles; warm checkout/confirmation tokens; hero glass controls — verified at 340/900/1280px |

Explicitly **not** claimed: scholarly approval of content, visual proofreading
of Quranic passages, a production domain, formal accessibility certification,
or generative-AI capability (the assistant is deterministic retrieval by design).
