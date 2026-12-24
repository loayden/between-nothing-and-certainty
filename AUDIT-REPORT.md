# Content Integrity, Functionality, and Visual Audit

**Date:** 24 December 2026  
**Project:** بين العدم واليقين

## Current implementation update

The purchase and PDF-access statements later in this report describe the earlier audit snapshot. The current product makes the online book and original PDF free, and offers only the physical edition for 999 EGP through a persistent cash-on-delivery order service. Customer and delivery fields are encrypted at rest; the public API cannot read orders. The updated checkout, PDF route, mobile gestures, and responsive flow are covered by the current Playwright suite. The production build includes the authorized original PDF in `dist/downloads/`.

## Overall condition

The reading application builds and its main reading flows work in desktop and mobile Chromium. The page/chapter navigation map covers all eight stages and 70 chapter entries. The original PDF is kept outside the public build; a local development route supports the source-page viewer.

The extracted Arabic text is not a diplomatic transcript. The source PDF text layer contains spacing, joining, and character-order defects, including in Quranic passages. The app identifies the text as extracted. In local development, the corresponding scanned source page can be opened. The source PDF is not available from production until a secure access backend is configured. Because the full manuscript was not checked word by word against all 459 page images, this audit does **not** certify every verse, quotation, reference, table, or paragraph as textually exact.

## Manuscript integrity

### Verified structure and source

- The supplied PDF was 21,099,642 bytes with SHA-256 `92ffa2c2ecff10c353d95ed3b14c1c587333c0189f399cd518e97b2dd1901ac7`. It now resides at ignored `private/manuscript.pdf`; it is not in `public/` or the production `dist/` output.
- The PDF has 459 physical pages. The extracted page records cover pages 1–459 with no missing or repeated page numbers.
- `src/content/manuscript.json` and all 23 generated page chunks contain the same page numbers and text. The chunks hold 20 pages each, except the final 19-page chunk.
- The table of contents on PDF pages 10–14 was reviewed against the app’s 70 chapter entries, title strings, start pages, and stage assignments.
- All eight stages are present, in order. Chapter counts are **3, 5, 6, 8, 7, 8, 22, 11** (70 total).
- The page map includes the stage openers, chapter ranges, stage seven supplements, stage eight appendix and conclusion, and back matter through printed page 458.
- Chapter three now ends at page 31. Page 32 is the stage two opener, so it no longer leaks into chapter three.
- The stage subtitles shown in the map now use the corresponding manuscript opener wording. Stage seven and eight chapter groups and subject labels are visible in the journey and reader navigation.

### Extraction limitations found

- Nine physical pages have no extracted text: **1, 15, 31, 65, 127, 181, 235, 325, and 459**. The extraction audit identified these pages but did not classify each one visually as a blank, spacer, cover, or other page.
- Arabic extraction defects remain in source text. Verified examples include broken word spacing such as `الفيز ياء`, merged/doubled letters such as `واالختيار`, and scattered diacritics or letter order in the extracted Quranic passages. These are visible in the reading screenshots and in the extracted page JSON.
- The search normalization now handles the `واال` pattern that prevented a query for `الاختيار لك` from finding the final-chunk passage. This changes search matching only; it does not rewrite displayed manuscript text.
- The extracted text contains 518 opening and 518 closing Quranic verse delimiters. Balanced delimiters are a structural check, **not** a word-for-word verse verification.
- Chapter titles and page starts were checked against the contents pages. Some display titles normalize extraction artifacts and diacritics for readability; exact punctuation and every diacritic were not certified against page images.
- Hadith wording, Quranic wording and references, bibliography entries, tables, and all paragraph boundaries were not individually collated against the scanned page images. The local development source-page viewer can render the original page. Production source-page access is unavailable until a secure service is deployed.

## Chapter and page map

| Stage | Chapters | Stage opener | Main chapter pages |
| --- | ---: | ---: | ---: |
| 01 السؤال | 1–3 | 16 | 17–31 |
| 02 الإلحاد على ميزان العقل | 4–8 | 32 | 33–65 |
| 03 الخالق | 9–14 | 66 | 67–95 |
| 04 الرسالة | 15–22 | 96 | 97–127 |
| 05 الإسلام: النبي والكتاب | 23–29 | 128 | 129–181 |
| 06 الإسلام: الإنسان والغاية | 30–37 | 182 | 183–229 |
| 07 آيات في الآفاق والأنفس | 38–59 | 230 | 231–322 |
| 08 العدد والبيان والغيب والتشريع | 60–67 | 400 | 401–432 |

Stage seven supplements are mapped to pages 323–399. Stage eight appendices are mapped to 433–441, the conclusion opener to 442, and chapters 68–70 to 443–452. The glossary, index, and author note map to 453–458.

## Reading and interaction checks

The final Playwright run passed **24/24 checks**, split across desktop Chromium at 1440×960 and mobile-sized Chromium at 390×844. The suite covered:

- Opening, reader entry, real chapter navigation, previous/next, and chapter three’s corrected page boundary.
- Search into the final manuscript chunk, result navigation, Arabic extraction normalization, and explicit no-results feedback.
- Bookmark and highlight creation, persistence after refresh, and removal; font size and theme persistence; reading history and resume progress.
- Horizontal page navigation using RTL keyboard arrows and touch swipes; source viewer synchronization from chapter 23 to page 131, then pages 132 and 131.
- Purchase section and dialog at 999 EGP, explicit unavailable-payment state, disabled checkout, and no PDF at its former public URL.
- Keyboard focus cycling and Escape close in the source dialog.
- Chunk-load failure and successful retry; blocked browser storage; and an unavailable source-PDF fallback that does not link to a public manuscript file.
- Horizontal overflow at 360, 375, 390, 430, 768, 1024, 1440, and 1920 pixels.

`npm run build` passed. `npm audit` reported zero vulnerabilities.

## Visual and accessibility review

The desktop and mobile opening preserve the restrained dark, forest, and gold identity, with a clear Arabic question and primary action. The journey is a connected vertical map rather than a card grid; stage seven and eight include editorial group labels. The reader keeps a wide Arabic text column, distinct chapter hierarchy, theme/font controls, chapter progress, bookmarks, and page-turn controls. Quranic blocks have a separate visual treatment, and the local scan viewer was inspected with original PDF page 131 rendered. The purchase section includes a compressed cover image and a 999 EGP offer.

RTL and Arabic document language are set. Reduced-motion preferences are honored in CSS. Search and source dialogs have keyboard focus cycling, Escape close, and focus return. A screen-reader and formal WCAG contrast audit were not performed.

Screenshots captured and inspected in `output/playwright/`:

- [Desktop opening](output/playwright/01-opening-desktop.png) and [mobile opening](output/playwright/02-opening-mobile.png)
- [Desktop journey map](output/playwright/03-journey-desktop.png), [mobile journey map](output/playwright/03-journey-mobile.png), [expanded stage seven on mobile](output/playwright/04-journey-mobile-stage7.png), and [expanded stage seven on desktop](output/playwright/05-stage7-expanded.png)
- [Chapter introduction and reading](output/playwright/06-chapter-reading-desktop.png) and [mobile reading](output/playwright/09-mobile-reading-390.png)
- [Quranic passage](output/playwright/07-quran-reading-desktop.png), [search results](output/playwright/08-search-results-desktop.png), [original PDF page 131](output/playwright/10-original-pdf-page-131.png), and [purchase section](output/playwright/11-purchase-desktop.png)

## Performance and engineering findings

- Manuscript pages load from 20-page JSON chunks. Opening a chapter loads the chunk or chunks covering that chapter. Search loads the full extracted text on demand; the PDF is not part of initial page loading.
- The current build emits a 286.52 KB entry JavaScript file (88.48 KB gzip) and 54.39 KB CSS (11.65 KB gzip). The PDF.js application chunk is 135.47 KB gzip and is deferred until the source viewer opens. Individual page chunks are 10.54–31.70 KB gzip.
- The opening image is about 489 KB. The purchase cover image is about 116 KB. The original PDF is about 21.1 MB and is excluded from production output.
- The local Vite-only source route supports PDF byte ranges and `no-store` caching. A local production preview returned HTML, not a PDF, for both the former public PDF path and the development-only source route; source-viewer controls were hidden. Deployment hosting was not available to verify cache headers, CDN configuration, or Core Web Vitals.
- The title, Arabic RTL metadata, and description are present. A deployed canonical URL and social preview metadata were not added because no production domain was provided.

## Confirmed fixes

1. Corrected chapter three’s end page so stage two’s opener is not included.
2. Replaced inaccurate stage subtitle copy with manuscript opener wording.
3. Added stage seven/eight thematic groups and chapter subject labels.
4. Fixed Arabic search matching for a doubled alif after the conjunction waw; verified on chapter 69 in the last chunk.
5. Added reliable loading states and retry paths for manuscript chunks and safer local-storage handling.
6. Fixed highlight removal and persistence behavior, resume timing, and PDF render cancellation/resizing.
7. Added dialog focus cycling and focus restoration; verified Escape close.
8. Clarified that reading text is extracted and linked it to the scanned original page.
9. Added the favicon and removed its console 404.
10. Added page-by-page reader navigation with RTL arrow keys, touch swipes, progress persistence, resume position, and a running chapter title.
11. Moved the source PDF out of public assets, added a development-only range route, and added a private-PDF payment architecture note.
12. Added the 999 EGP purchase surface with checkout explicitly disabled until a real provider and backend are configured.

## Remaining limitations

1. Exact Arabic transcription still needs a page-by-page human collation or a separately quality-controlled transcription. The present extraction must not be treated as authoritative for fine-grained wording.
2. Production checkout, payment verification, and secure buyer download are not implemented because no provider account, credentials, backend, or database are configured. The purchase button is disabled; the recommended Paymob flow is documented in `PAYMENT-ARCHITECTURE.md`.
3. Stage atmosphere colors and the journey map are implemented, but bespoke scientific visualizations and full scroll-driven cinematic transitions are not present across the eight stages. Decorative motion does not serve as scientific evidence.
4. The optional manuscript-grounded AI companion is not implemented, as requested for a separate phase.
5. Production hosting, real-device performance, formal accessibility testing, and exhaustive verse/reference/table verification remain outside this local audit.
