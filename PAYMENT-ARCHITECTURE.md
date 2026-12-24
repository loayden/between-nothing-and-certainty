# Printed-book order flow

## Business model

Online reading and the original PDF are free, without an account. The only paid product is the printed book, priced at 999 EGP per copy. Checkout uses cash on delivery.

## Current implementation

- `POST /api/orders` validates the delivery form, fixes the unit price on the server, calculates a configured delivery fee when available, generates a unique order number, and atomically saves the order.
- Full name, phone numbers, email, and delivery address are encrypted with AES-256-GCM before they reach the order file. There is no public order lookup or list endpoint.
- `GET /api/shipping-fees` returns only configured public delivery amounts. An absent governorate fee remains pending and is confirmed with the customer before dispatch.
- The browser displays confirmation only after a successful `201` response from the order service. A failed write leaves the form in an error state.
- `npm run orders:show -- BA-YYYYMMDD-XXXXXX` decrypts one order on the server for fulfillment. The command is not exposed over HTTP.
- The server uses `.data/orders.json` by default, or `ORDERS_DB_PATH` when configured. Production requires a stable `ORDER_DATA_KEY` containing a base64-encoded 32-byte key.

## Operations and limits

Use HTTPS in front of the Node server, keep `.data/` on an access-restricted durable volume, and keep the encryption key in a deployment secret manager with a secure backup. The built-in file store supports a single server instance. A multi-instance or higher-volume deployment should move the same server-side encryption and validation boundary to a managed database with durable transactions.

No online payment provider is configured. COD is the implemented payment method. The free PDF is intentionally public and is not tied to order or payment state.
