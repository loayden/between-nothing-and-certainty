import { expect, test } from "@playwright/test"
import { spawn, type ChildProcess } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtemp, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

let server: ChildProcess
let baseUrl: string
let dbPath: string

const validPayload = {
  fullName: "اختبار طلب كامل",
  phone: "01012345678",
  email: "",
  governorate: "القاهرة",
  city: "القاهرة",
  area: "مدينة نصر",
  street: "شارع النصر",
  building: "12",
  apartment: "",
  instructions: "",
  quantity: 2,
}

test.beforeAll(async () => {
  const dir = await mkdtemp(join(tmpdir(), "bnc-orders-"))
  dbPath = join(dir, "orders.json")
  server = spawn("node", ["server/index.mjs"], {
    env: {
      ...process.env,
      PORT: "0",
      ORDER_DATA_KEY: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      ORDERS_DB_PATH: dbPath,
      DELIVERY_FEES_EGP: JSON.stringify({ "القاهرة": 60 }),
    },
    stdio: ["ignore", "pipe", "ignore"],
  })
  const port = await new Promise<number>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start in time")), 15_000)
    server.stdout?.on("data", (chunk: Buffer) => {
      const match = String(chunk).match(/listening on (\d+)/)
      if (match) {
        clearTimeout(timer)
        resolve(Number(match[1]))
      }
    })
    server.once("exit", () => { clearTimeout(timer); reject(new Error("server exited early")) })
  })
  baseUrl = `http://127.0.0.1:${port}`
  await expect.poll(async () => {
    try {
      const response = await fetch(`${baseUrl}/api/shipping-fees`)
      return response.status
    } catch {
      return 0
    }
  }, { timeout: 15_000 }).toBe(200)
})

test.afterAll(() => {
  server?.kill("SIGTERM")
})

test("creates a priced order, stores customer data encrypted, and is idempotent", async () => {
  const headers = { "content-type": "application/json", "idempotency-key": randomUUID() }
  const response = await fetch(`${baseUrl}/api/orders`, { method: "POST", headers, body: JSON.stringify(validPayload) })
  expect(response.status).toBe(201)
  const body = await response.json() as Record<string, unknown>
  expect(String(body.orderNumber)).toMatch(/^BA-\d{8}-[0-9A-F]{6}$/)
  expect(body.subtotalEgp).toBe(1998)
  expect(body.deliveryFeeEgp).toBe(60)
  expect(body.totalEgp).toBe(2058)
  expect(body.paymentMethod).toBe("cash_on_delivery")

  const repeat = await fetch(`${baseUrl}/api/orders`, { method: "POST", headers, body: JSON.stringify(validPayload) })
  expect(repeat.status).toBe(201)
  const repeatBody = await repeat.json() as Record<string, unknown>
  expect(repeatBody.orderNumber).toBe(body.orderNumber)

  const stored = JSON.parse(await readFile(dbPath, "utf8")) as Array<{ customer: Record<string, unknown> }>
  expect(stored).toHaveLength(1)
  expect(stored[0].customer.algorithm).toBe("aes-256-gcm")
  expect(stored[0].customer.data).toBeTruthy()
  expect(stored[0].customer.fullName).toBeUndefined()
})

test("rejects invalid phone, quantity and missing idempotency key", async () => {
  const headers = { "content-type": "application/json", "idempotency-key": randomUUID() }
  const badPhone = await fetch(`${baseUrl}/api/orders`, { method: "POST", headers, body: JSON.stringify({ ...validPayload, phone: "123" }) })
  expect(badPhone.status).toBe(400)
  const badQuantity = await fetch(`${baseUrl}/api/orders`, { method: "POST", headers: { ...headers, "idempotency-key": randomUUID() }, body: JSON.stringify({ ...validPayload, quantity: 0 }) })
  expect(badQuantity.status).toBe(400)
  const missingKey = await fetch(`${baseUrl}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(validPayload) })
  expect(missingKey.status).toBe(400)
})

test("serves shipping fees and rejects cross-origin writes", async () => {
  const fees = await fetch(`${baseUrl}/api/shipping-fees`)
  expect(fees.status).toBe(200)
  expect(await fees.json()).toEqual({ "القاهرة": 60 })

  const crossOrigin = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": randomUUID(), origin: "https://evil.example" },
    body: JSON.stringify(validPayload),
  })
  expect(crossOrigin.status).toBe(403)
})

test("rewrites the placeholder SEO origin to the request origin", async () => {
  const { existsSync } = await import("node:fs")
  test.skip(!existsSync("dist/sitemap.xml"), "production build required")
  const sitemap = await fetch(`${baseUrl}/sitemap.xml`)
  expect(sitemap.status).toBe(200)
  const text = await sitemap.text()
  expect(text).toContain(`<loc>${baseUrl}/</loc>`)
  expect(text).not.toContain("between-nothing-and-certainty.example")
  const robots = await fetch(`${baseUrl}/robots.txt`)
  expect(robots.status).toBe(200)
  expect(await robots.text()).toContain(`Sitemap: ${baseUrl}/sitemap.xml`)
})

test("returns 404 for missing static files", async () => {
  const missing = await fetch(`${baseUrl}/no-such-file.txt`)
  expect(missing.status).toBe(404)
})
