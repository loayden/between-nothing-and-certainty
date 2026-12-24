import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto"
import { mkdir, open, readFile, rename, writeFile, chmod } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { loadLocalEnvironment } from "./env.mjs"

const PRODUCT_TITLE = "بين العدم واليقين — النسخة الورقية"
const UNIT_PRICE_EGP = 999
const MAX_BODY_BYTES = 16_384
const requestCounts = new Map()

export async function createOrdersHandler({ development = false, dataDirectory = resolve(process.cwd(), ".data") } = {}) {
  await loadLocalEnvironment()
  const key = await getEncryptionKey(development, dataDirectory)
  const deliveryFees = readDeliveryFees()
  const ordersPath = process.env.ORDERS_DB_PATH
    ? resolve(process.env.ORDERS_DB_PATH)
    : resolve(dataDirectory, "orders.json")
  let writeQueue = Promise.resolve()

  return async function handleOrdersRequest(request, response) {
    const pathname = request.url?.split("?", 1)[0]
    if (pathname === "/api/shipping-fees") {
      if (request.method !== "GET") {
        response.writeHead(405, { Allow: "GET", "Cache-Control": "no-store" })
        response.end(JSON.stringify({ error: "method_not_allowed" }))
      } else {
        response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" })
        response.end(JSON.stringify(deliveryFees))
      }
      return true
    }
    if (pathname !== "/api/orders") return false
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST", "Cache-Control": "no-store" })
      response.end(JSON.stringify({ error: "method_not_allowed" }))
      return true
    }
    if (!isSameOrigin(request)) {
      response.writeHead(403, { "Cache-Control": "no-store" })
      response.end(JSON.stringify({ error: "origin_not_allowed" }))
      return true
    }
    if (!allowRequest(request.socket.remoteAddress ?? "unknown")) {
      response.writeHead(429, { "Cache-Control": "no-store", "Retry-After": "60" })
      response.end(JSON.stringify({ error: "too_many_requests" }))
      return true
    }
    const idempotencyKey = String(request.headers["idempotency-key"] ?? "")
    if (!/^[a-f0-9-]{36}$/iu.test(idempotencyKey)) {
      response.writeHead(400, { "Cache-Control": "no-store" })
      response.end(JSON.stringify({ error: "invalid_request", message: "أعد المحاولة لإرسال الطلب." }))
      return true
    }
    try {
      const payload = await readJson(request)
      const customer = validateCustomer(payload)
      const quantity = Number(payload.quantity)
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        throw new InputError("اختر عددًا من نسخة واحدة إلى 10 نسخ.")
      }
      const deliveryFee = Object.hasOwn(deliveryFees, customer.governorate) ? deliveryFees[customer.governorate] : null
      const subtotal = UNIT_PRICE_EGP * quantity
      const total = deliveryFee === null ? null : subtotal + deliveryFee
      const idempotencyHash = createHash("sha256").update(idempotencyKey).digest("hex")

      const result = await enqueue(async () => {
        const currentOrders = await readOrders(ordersPath)
        const prior = currentOrders.find((order) => order.idempotencyHash === idempotencyHash)
        if (prior) return prior.public
        let orderNumber
        do {
          orderNumber = `BA-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`
        } while (currentOrders.some((order) => order.public.orderNumber === orderNumber))
        const createdAt = new Date().toISOString()
        const publicOrder = {
          orderNumber,
          productTitle: PRODUCT_TITLE,
          quantity,
          unitPriceEgp: UNIT_PRICE_EGP,
          subtotalEgp: subtotal,
          deliveryFeeEgp: deliveryFee,
          totalEgp: total,
          deliveryFeePending: deliveryFee === null,
          paymentMethod: "cash_on_delivery",
          createdAt,
        }
        const record = {
          id: randomUUID(),
          idempotencyHash,
          createdAt,
          public: publicOrder,
          customer: encryptJson(customer, key),
        }
        currentOrders.push(record)
        await persistOrders(ordersPath, currentOrders)
        return publicOrder
      })
      response.writeHead(201, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" })
      response.end(JSON.stringify(result))
    } catch (error) {
      const status = error instanceof InputError ? 400 : 500
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" })
      response.end(JSON.stringify({
        error: status === 400 ? "invalid_request" : "order_creation_failed",
        message: status === 400 ? error.message : "تعذّر حفظ الطلب الآن. لم يتم تأكيده؛ حاول مرة أخرى بعد قليل.",
      }))
    }
    return true
  }

  function enqueue(operation) {
    const result = writeQueue.then(operation)
    writeQueue = result.catch(() => undefined)
    return result
  }
}

export function decryptCustomerRecord(record, key) {
  return decryptJson(record.customer, key)
}

function isSameOrigin(request) {
  const origin = request.headers.origin
  if (!origin) return true
  try {
    return new URL(origin).host === request.headers.host
  } catch {
    return false
  }
}

function allowRequest(ip) {
  const now = Date.now()
  const current = requestCounts.get(ip)
  if (!current || now - current.startedAt > 60_000) {
    requestCounts.set(ip, { startedAt: now, count: 1 })
    return true
  }
  current.count += 1
  return current.count <= 12
}

async function readJson(request) {
  if (!String(request.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) {
    throw new InputError("تعذّر قراءة بيانات الطلب.")
  }
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new InputError("بيانات الطلب كبيرة جدًا.")
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"))
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid")
    return value
  } catch {
    throw new InputError("تعذّر قراءة بيانات الطلب.")
  }
}

function validateCustomer(payload) {
  const text = (field, label, maximum, optional = false) => {
    const value = typeof payload[field] === "string" ? payload[field].trim() : ""
    if (!value && optional) return ""
    if (value.length < (optional ? 0 : 2) || value.length > maximum || /[\u0000-\u001f\u007f]/u.test(value)) {
      throw new InputError(`تحقق من ${label}.`)
    }
    return value
  }
  const phone = text("phone", "رقم الهاتف", 30).replace(/[\s().-]/gu, "")
  if (!/^\+?[0-9]{10,15}$/u.test(phone)) throw new InputError("أدخل رقم هاتف صحيحًا.")
  const alternatePhone = text("alternatePhone", "رقم الهاتف البديل", 30, true).replace(/[\s().-]/gu, "")
  if (alternatePhone && !/^\+?[0-9]{10,15}$/u.test(alternatePhone)) throw new InputError("تحقق من رقم الهاتف البديل.")
  const email = text("email", "البريد الإلكتروني", 254, true)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) throw new InputError("تحقق من البريد الإلكتروني.")
  return {
    fullName: text("fullName", "الاسم الكامل", 120),
    phone,
    alternatePhone,
    email,
    governorate: text("governorate", "المحافظة", 80),
    city: text("city", "المدينة أو المركز", 100),
    area: text("area", "المنطقة", 120),
    street: text("street", "اسم الشارع", 160),
    building: text("building", "رقم المبنى", 40),
    apartment: text("apartment", "الشقة أو الطابق", 80, true),
    instructions: text("instructions", "تعليمات التوصيل", 500, true),
  }
}

function readDeliveryFees() {
  const raw = process.env.DELIVERY_FEES_EGP
  if (!raw) return {}
  let fees
  try { fees = JSON.parse(raw) } catch { throw new Error("DELIVERY_FEES_EGP must be a JSON object") }
  if (!fees || typeof fees !== "object" || Array.isArray(fees)) throw new Error("DELIVERY_FEES_EGP must be a JSON object")
  for (const value of Object.values(fees)) {
    if (!Number.isInteger(value) || value < 0 || value > 100_000) throw new Error("Delivery fees must be whole EGP amounts")
  }
  return fees
}

async function getEncryptionKey(development, dataDirectory) {
  const configured = process.env.ORDER_DATA_KEY
  if (configured) {
    const key = Buffer.from(configured, "base64")
    if (key.length !== 32) throw new Error("ORDER_DATA_KEY must be a base64-encoded 32-byte key")
    return key
  }
  if (!development) throw new Error("ORDER_DATA_KEY is required for production order storage")
  const keyPath = resolve(dataDirectory, "order-data.key")
  await mkdir(dirname(keyPath), { recursive: true, mode: 0o700 })
  try {
    return Buffer.from((await readFile(keyPath, "utf8")).trim(), "base64")
  } catch {
    const key = randomBytes(32)
    await writeFile(keyPath, key.toString("base64"), { mode: 0o600, flag: "wx" })
    await chmod(keyPath, 0o600)
    return key
  }
}

function encryptJson(value, key) {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()])
  return { algorithm: "aes-256-gcm", iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: ciphertext.toString("base64") }
}

function decryptJson(value, key) {
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(value.iv, "base64"))
  decipher.setAuthTag(Buffer.from(value.tag, "base64"))
  return JSON.parse(Buffer.concat([decipher.update(Buffer.from(value.data, "base64")), decipher.final()]).toString("utf8"))
}

async function readOrders(path) {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8"))
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    if (error?.code === "ENOENT") return []
    throw error
  }
}

async function persistOrders(path, orders) {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`
  const handle = await open(temporary, "wx", 0o600)
  try {
    await handle.writeFile(`${JSON.stringify(orders)}\n`)
    await handle.sync()
  } finally {
    await handle.close()
  }
  await chmod(temporary, 0o600)
  await rename(temporary, path)
  await chmod(path, 0o600)
  const directory = await open(dirname(path), "r")
  try { await directory.sync() } finally { await directory.close() }
}

class InputError extends Error {}
