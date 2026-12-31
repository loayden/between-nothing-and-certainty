# بين العدم واليقين

An Arabic digital book with free online reading, free access to the supplied original PDF, and an optional cash-on-delivery order for the printed edition.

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
```

Playwright checks desktop and mobile reading, page gestures, the free PDF route, checkout validation, order persistence, and encrypted customer fields. Its synthetic test orders use a separate test file that global teardown removes.

## Production server

Build, provide a persistent data volume, and set a stable encryption key before starting:

```sh
npm run build
export ORDER_DATA_KEY="$(openssl rand -base64 32)"
npm start
```

Keep the generated key in your deployment secret manager and back it up securely. Losing it makes stored customer details unreadable. Mount `.data/` on durable, access-restricted storage; the built-in order store is designed for one Node server instance with a local persistent volume.

Delivery fees are optional. If they are not configured, the site records the book subtotal and tells the customer that delivery will be confirmed before dispatch. To use actual configured fees, set `DELIVERY_FEES_EGP` to a JSON object whose keys exactly match the Arabic governorate names in checkout, for example `{"القاهرة":REAL_FEE}` after replacing `REAL_FEE` with the seller's actual amount. There is no default fee.

Orders are available only on the server. There is no public order-list or order-detail API. Customer and delivery fields are encrypted at rest; the browser confirmation contains only the non-sensitive order summary. To inspect one order on the server:

```sh
npm run orders:show -- BA-YYYYMMDD-XXXXXX
```

In production, pass the same `ORDER_DATA_KEY` and `ORDERS_DB_PATH` environment values used by the server to this command. Order records and keys are stored with owner-only filesystem permissions. Serve the production server behind HTTPS.

## Manuscript content

The extracted page text lives in `src/content/manuscript.json`; the site loads generated 20-page files from `src/content/page-chunks/` as needed. To regenerate both from the original manuscript:

```sh
python3 -m pip install -r requirements-extract.txt
python3 scripts/extract_manuscript.py /path/to/quran_science_book.pdf
```

The current supplied PDF has 463 extracted physical pages. The updated version adds pages 460–462 under “ملحقات إضافية: الإيمان، الكون، والعلم”; original-page viewing and the download use the same PDF served from `public/downloads/`.

Run the conservative integrity audit with:

```sh
npm run manuscript:audit
```

The audit reports suspicious extraction patterns without rewriting the manuscript. Quranic passages and uncertain Arabic text remain flagged for authoritative human verification.

Reading settings, bookmarks, highlights, history, and progress are stored in the current browser's local storage. Customer information is never stored there. The project has no account service or AI API configured, so the optional AI companion is not included.
