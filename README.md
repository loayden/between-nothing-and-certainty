# بين العدم واليقين

منصة معرفة إسلامية عربية تجمع:

- قارئ كتاب «بين العدم واليقين» كاملًا (٤٦٣ صفحة مستخرجة) مع البحث، الفهرس، العلامات المرجعية، التمييز، الإعدادات، واستئناف موضع القراءة.
- مكتبة أسئلة وأجوبة منشورة في ستة تصنيفات، مع بيان نوع كل إجابة وإحالتها إلى الفصول أو الملحق.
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

Playwright checks desktop and mobile reading, page gestures, the free PDF route, combined search, the question library, info pages and 404, the retrieval assistant, checkout validation, order persistence, and encrypted customer fields. Its synthetic test orders use a separate test file that global teardown removes.

## Platform structure

- `/` — الصفحة الرئيسية: حقل بحث ظاهر، تصنيفات مكتبة الأسئلة، أسئلة مميزة، استكشاف بحسب الموضوع، فصول مختارة، قسم الكتاب، دعوة للبحث، والتذييل.
- `/journey` — خريطة الرحلة والفصول والملاحق.
- `/questions` — مكتبة الأسئلة والأجوبة القابلة للبحث والتصفية.
- `/about`, `/mission`, `/methodology`, `/content-policy`, `/contact`, `/privacy`, `/terms`, `/copyright` — صفحات معلومات حقيقية مع مسار تنقل.
- `/checkout` و`/order-confirmation` — طلب النسخة الورقية.
- أي مسار غير معروف يعرض صفحة 404 مخصصة. التنقل يعمل عبر History API وpopstate مع تحديث عنوان الصفحة والوصف وcanonical.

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

Q&A content is defined in `src/content/questions.ts` and search logic in `src/content/search.ts`. Each editorial answer must keep its `answerType`, `chapterIds` and/or `sectionIds`, and evidence note accurate. Do not add Quranic verses, hadith, scholar quotes, or page citations that are not present in the manuscript.

## Assets, metadata and limitations

- Fonts (`Amiri`, `IBM Plex Sans Arabic`, `Noto Naskh Arabic`) are self-hosted via `@fontsource` packages. The favicon is an abstract gold/ivory emblem, not a single-letter monogram.
- SEO metadata lives in `index.html` and is updated at runtime per route in `src/App.tsx`. `public/robots.txt` and `public/sitemap.xml` include a placeholder origin (`between-nothing-and-certainty.example`); replace it with the real production domain before launch.
- The assistant is retrieval-only. Premium neural Arabic narration is also not implemented; the existing reader audio uses the browser's local SpeechSynthesis voice and clearly falls back/errors when no Arabic voice exists.
- Reading settings, bookmarks, highlights, history, and progress are stored in browser local storage. Order customer data is never stored there.
- There are no user accounts and no analytics/tracking configured.
