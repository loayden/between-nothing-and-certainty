import { createDecipheriv } from "node:crypto"
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"

const orderNumber = process.argv[2]
if (!orderNumber || !/^BA-\d{8}-[A-F0-9]{6}$/u.test(orderNumber)) {
  process.stderr.write("Usage: npm run orders:show -- BA-YYYYMMDD-XXXXXX\n")
  process.exitCode = 2
} else {
  try {
    const databasePath = process.env.ORDERS_DB_PATH ? resolve(process.env.ORDERS_DB_PATH) : resolve(".data/orders.json")
    const key = process.env.ORDER_DATA_KEY
      ? Buffer.from(process.env.ORDER_DATA_KEY, "base64")
      : Buffer.from((await readFile(resolve(".data/order-data.key"), "utf8")).trim(), "base64")
    if (key.length !== 32) throw new Error("ORDER_DATA_KEY must decode to 32 bytes")
    const orders = JSON.parse(await readFile(databasePath, "utf8"))
    const order = orders.find((entry) => entry.public.orderNumber === orderNumber)
    if (!order) throw new Error("Order not found")
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(order.customer.iv, "base64"))
    decipher.setAuthTag(Buffer.from(order.customer.tag, "base64"))
    const customer = JSON.parse(Buffer.concat([
      decipher.update(Buffer.from(order.customer.data, "base64")),
      decipher.final(),
    ]).toString("utf8"))
    process.stdout.write(`${JSON.stringify({ ...order.public, customer }, null, 2)}\n`)
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "Could not read order"}\n`)
    process.exitCode = 1
  }
}
