# بين العدم واليقين

منصة معرفة إسلامية عربية تجمع:

- قارئ كتاب «بين العدم واليقين» كاملًا (٤٦٣ صفحة مستخرجة) مع البحث، الفهرس، العلامات المرجعية، التمييز، الإعدادات، واستئناف موضع القراءة، وتجربة قراءة موبايلية طبيعية رأسيًا مع تمرير أفقي بين الصفحات.
- مكتبة أسئلة وأجوبة منشورة في ستة تصنيفات تحفظ التصنيفات الأصلية، تضم ٢٥٤ سؤالًا مستقلًا (٣٤ سؤالًا أساسيًا + ٢٢٠ سؤالًا في بنك الأسئلة) مع ١٣ موضوعًا فرعيًا للتصفية، وبحث واقتراحات، ومحفوظات، وتقدّم قراءة، وأسئلة ذات صلة، ونسخ/مشاركة، وإضافة سؤال محليًا.
- طبقة استكشاف ومعرفة شخصية: بطاقة اكتشاف يومية، ٨ بطاقات معرفة قابلة للمشاركة، ٤ مسارات تعلّم، خريطة معرفة من ٨ محطات، لوحة تقدّم شخصية في `/journey`، ومحفوظات موحّدة للأسئلة والبطاقات.
- مساعد مصادر يستند إلى المنشور داخل المنصة فقط (بحث واسترجاع، وليس نموذجًا توليديًا).
- صفحات تعريفية وسياسات ومسارات تنقل و404 مخصصة وبيانات SEO وملفات robots/sitemap.

## Run locally

```sh
npm install
npm run dev
```

The development server creates `.data/order-data.key` for local AES-256-GCM encryption and writes orders to `.data/orders.json`. Both stay outside the source tree and are ignored by Git.

## Build and verify

```sh
npm run build
npm test
npm run manuscript:audit
```

Playwright checks desktop and mobile reading, page gestures, the free PDF route, combined search, the 254-question library (search suggestions, filters, topics, views, bookmarks, read progress, related navigation, deep links, load-more and local submission), daily discovery and knowledge cards, learning paths, knowledge map, journey dashboard, the retrieval assistant, info pages and 404, checkout validation, order persistence, and encrypted customer fields. It also audits Lucide icon consistency, accessible names, skip-link keyboard navigation, reduced motion, and horizontal overflow from 320px to 1920px. Synthetic test orders use a separate test file that global teardown removes.

## Platform structure

- `/` — الصفحة الرئيسية: هيرو يشرح المنصة وما يكتشفه الزائر ولماذا يكمل ومن أين يبدأ، حقل بحث ظاهر، بطاقة اكتشاف يومية، تصنيفات مكتبة الأسئلة، أسئلة مميزة، مسارات تعلّم، استكشاف بحسب الموضوع، بطاقات معرفة، خريطة معرفة، فصول مختارة، قسم الكتاب، دعوة للبحث، والتذييل. يدعم الرابط `/?card=<id>` إبراز بطاقة معرفة مشتركة والتمرير إليها.
- `/journey` — خريطة الرحلة والفصول والملاحق ولوحة التقدّم الشخصية (إنجاز الفصول، أيام الحضور المتواصلة، العلامات، الأسئلة المحفوظة/المقروءة، البطاقات المحفوظة، والتمييزات).
- `/questions` — مكتبة الأسئلة والأجوبة القابلة للبحث والتصفية، مع روابط عميقة `?q=` للبحث و`?focus=<id>` لفتح سؤال و`?view=featured|popular|recent|saved|mine` لعرض محدد.
- `/about`, `/mission`, `/methodology`, `/content-policy`, `/contact`, `/privacy`, `/terms`, `/copyright` — صفحات معلومات حقيقية مع مسار تنقل.
- `/checkout` و`/order-confirmation` — طلب النسخة الورقية.
- أي مسار غير معروف يعرض صفحة 404 مخصصة. التنقل يعمل عبر History API وpopstate مع تحديث عنوان الصفحة والوصف وcanonical.

## Discovery and personal learning layer

- **Hero and navigation:** the opening screen states the platform identity, what visitors can discover, why to continue, and three clear entry points (free journey, full PDF, questions). Desktop and mobile navigation expose the same destinations with `aria-current` on the active route and a Lucide `Menu`/`X` mobile trigger.
- **Daily discovery:** `getDailyDiscovery` deterministically selects one knowledge card and one curated question per calendar day. Cards can be saved locally, copied with a share link (`/?card=...`), or used to open the linked chapter/question.
- **Knowledge cards, paths and map:** `src/content/discovery.ts` is the editorial source for 8 knowledge cards tied to real chapters, 4 learning paths, 8 stage map nodes, daily selection, share text and streak helpers. All links point to actual chapters/topics in the book; editorial copy does not invent Quranic verses, hadith, or citations.
- **Question library:** 254 unique questions (34 base + 220 bank) across the six preserved categories, with 13 topic filters outside `.question-categories` so legacy category-count selectors remain stable (6 cards, 7 filter buttons). Library features: Arabic-normalized search with suggestions, category/topic/view filters, 36-item pages with load-more, expandable answers with evidence notes and chapter/appendix sources, copy/share, bookmark, read progress, related/follow-up suggestions, and a local question submission form with validation, local persistence, removal, and a prefilled WhatsApp handoff link.
- **Persistence and privacy:** saved questions (`between-saved-questions-v1`), read questions (`between-read-questions-v1`), saved discoveries (`between-saved-discoveries-v1`), visit days (`between-visit-days-v1`) and submitted questions (`between-submitted-questions-v1`) live only in this browser's `localStorage`; there are no accounts, server-side profiles, analytics, or cross-device sync.
- **Question submission boundary:** submitting a question saves it in the browser and offers a WhatsApp message link; there is no server-side question ingestion, moderation queue, or public posting endpoint in this version.
- **Mobile and input ergonomics:** pages scroll normally vertically; horizontally scrollable knowledge rails use native `overflow-x` with `overscroll-behavior-x: contain` and internal scroll only, without hijacking vertical scroll. The reader keeps vertical natural scroll with `touch-action: pan-y pinch-zoom`, horizontal swipe for page turns, a swipe hint, mobile progress, sticky bottom page navigation, back-to-top after scrolling, larger touch targets, and a reduced-motion media query that disables non-essential transitions/animations.
- **Distraction-free reader:** the global navigation is fixed out of the reading flow and starts hidden; scrolling down keeps it tucked away, scrolling up reveals it, and a small top-edge handle restores it on demand. The book contents use the available width, with the chapter index opening as an overlay drawer. Reading settings (font size, theme, page/continuous mode, line spacing, width, bookmark, audio) live in a collapsed on-demand tray. The mobile action strip uses clearly named controls, an accessible chapter-progress indicator, and compact icon-only controls on the narrowest phones. The source assistant becomes a small Lucide icon in a corner while in the reader, with a 40px mobile touch target and a compact panel. Horizontal swipes/trackpad gestures turn pages; vertical touch/wheel movement is left to natural scrolling so it does not interrupt reading or text selection.
- **Icons and accessibility:** all interface icons come from `lucide-react` with one optical stroke weight (`1.65`), decorative icons are `aria-hidden`, icon-only buttons have Arabic `aria-label`s, one `h1` renders per route, and a skip link (`تخطَّ إلى المحتوى`) moves keyboard focus to `#main-content`. Counts and progress values render in Arabic-Indic digits; streak day counts use Arabic singular/dual/plural forms.
- **Competitor scan:** direct HTTP inspection of public homepages (Quran.com, IslamQA Arabic, Alukah, Yaqeen Institute) informed the feature mix: Quran.com's read/listen/reading-goal/topic patterns, IslamQA's categorized searchable answers and editorial labels, Alukah's library/PDF emphasis, and Yaqeen's learning-path/topic/reflection framing. The hosted web-search API was unavailable in this environment (HTTP 402), so this was a limited public-page scan, not a full product teardown. The resulting priorities were: source-linked answers, discovery cards/paths/map, dashboard, share links and a strong mobile reader; accounts, social feeds, and gamified leaderboards were deliberately avoided.

## Search and knowledge assistant

The combined search dialog searches both the published Q&A library (normalized Arabic matching) and the extracted manuscript. Question results open `/questions` with the matching card expanded; manuscript results open the exact chapter/section and page.

The floating assistant (`src/components/KnowledgeAssistant.tsx`) is a **client-side retrieval assistant**, not a generative LLM or RAG service. It:

- searches published answers and the manuscript text locally in the browser;
- returns a published answer with its chapter and appendix section sources when a matching question is found;
- otherwise lists matching manuscript passages by page, or replies with the exact insufficient-information sentence;
- supports conversation history during the page session, copying answers, related follow-up suggestions, source links, Escape close and focus return.

No user question is sent to an external AI service, and no API key or model is configured. A true generative AI experience is intentionally **not** claimed: it would require a backend, a model provider, credentials, an embedding/index pipeline, rate limiting, and an operating budget that are not available in this version.

## Production server

Build, provide a persistent data volume, and set a stable encryption key before starting:

```sh
npm run build
export ORDER_DATA_KEY="$(openssl rand -base64 32)"
npm start
```

Keep the generated key in your deployment secret manager and back it up securely. Losing it makes stored customer details unreadable. Mount `.data/` on durable, access-restricted storage; the built-in order store is designed for one Node server instance with a local persistent volume. The server serves `dist/index.html` as the SPA fallback for non-file routes.

Delivery fees are optional. If they are not configured, the site records the book subtotal and tells the customer that delivery will be confirmed before dispatch. To use actual configured fees, set `DELIVERY_FEES_EGP` to a JSON object whose keys exactly match the Arabic governorate names in checkout, for example `{"القاهرة":REAL_FEE}` after replacing `REAL_FEE` with the seller's actual amount. There is no default fee.

Orders are available only on the server. There is no public order-list or order-detail API. Customer and delivery fields are encrypted at rest; the browser confirmation contains only the non-sensitive order summary. To inspect one order on the server:

```sh
npm run orders:show -- BA-YYYYMMDD-XXXXXX
```

In production, pass the same `ORDER_DATA_KEY` and `ORDERS_DB_PATH` environment values used by the server to this command. Order records and keys are stored with owner-only filesystem permissions. Serve the production server behind HTTPS.

## Manuscript and Q&A content

The extracted page text lives in `src/content/manuscript.json`; the site loads generated 20-page files from `src/content/page-chunks/` as needed. To regenerate both from the original manuscript:

```sh
python3 -m pip install -r requirements-extract.txt
python3 scripts/extract_manuscript.py /path/to/quran_science_book.pdf
```

The current supplied PDF has 463 extracted physical pages. Pages 460–463 contain the appendix material «ملحقات إضافية: الإيمان، الكون، والعلم» used by several Q&A entries. Original-page viewing and the PDF download use the same PDF served from `public/downloads/`.

Run the conservative integrity audit with:

```sh
npm run manuscript:audit
```

The audit reports suspicious extraction patterns without rewriting the manuscript. Quranic and uncertain Arabic text remains flagged for authoritative human verification; the site does not invent religious quotations to fill gaps.

Q&A content is defined in `src/content/questions.ts` (34 base records) and `src/content/question-bank.ts` (220 rows merged and deduplicated by normalized question text, for 254 unique questions). Each bank row lists its category, question, editorial answer/pointer, chapter numbers and optional section ids/featured flag. Bank rows use `topic-guide` or `appendix-summary` answer types with evidence notes distinguishing editorial pointers from verbatim manuscript text; 15 rows map to the appendix `new-appendix` (pages 460–463). Search logic lives in `src/content/search.ts`. Each editorial answer must keep its `answerType`, `chapterIds` and/or `sectionIds`, and evidence note accurate. Do not add Quranic verses, hadith, scholar quotes, or page citations that are not present in the manuscript.

## Assets, metadata and limitations

- Fonts (`Amiri`, `IBM Plex Sans Arabic`, `Noto Naskh Arabic`) are self-hosted via `@fontsource` packages. The favicon is an abstract gold/ivory emblem, not a single-letter monogram.
- SEO metadata lives in `index.html` and is updated at runtime per route in `src/App.tsx`. `public/robots.txt` and `public/sitemap.xml` include a placeholder origin (`between-nothing-and-certainty.example`); replace it with the real production domain before launch.
- The assistant is retrieval-only lexical search; no semantic embedding index, vector store, generative RAG endpoint, model provider, or rate-limited inference service exists. Premium neural Arabic narration is also not implemented; the existing reader audio uses the browser's local SpeechSynthesis voice and clearly falls back/errors when no Arabic voice exists.
- Reading settings, bookmarks, highlights, history, progress, saved discoveries, read-question marks, visit days, and locally submitted questions are stored in browser local storage. Order customer data is never stored there.
- The interface and content are Arabic-first only; English UI/localization has not been implemented. No new interactive scientific timeline or new educational illustrations were added in this phase; discovery cards reuse the existing licensed chapter photographs.
- There are no user accounts, server-side personalization, cross-device sync, analytics, or tracking configured. Public launch still requires replacing the placeholder sitemap/robots origin, confirming the public WhatsApp number, setting production `ORDER_DATA_KEY` and `.data/` storage, and completing editorial/manuscript review.
