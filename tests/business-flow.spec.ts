import { expect, test } from "@playwright/test"
import { readFileSync } from "node:fs"

test("free PDF access stays separate from the encrypted physical-book checkout", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("button", { name: "ابدأ الرحلة مجانًا" })).toBeVisible()
  const downloadLink = page.getByRole("link", { name: /تنزيل الكتاب كاملًا مجانًا/ })
  await expect(downloadLink).toHaveAttribute("href", "/downloads/between-nothing-and-certainty.pdf")
  const pdfHead = await page.request.head("/downloads/between-nothing-and-certainty.pdf")
  expect(pdfHead.ok()).toBeTruthy()
  expect(pdfHead.headers()["content-type"]).toContain("application/pdf")
  expect(Number(pdfHead.headers()["content-length"])).toBeGreaterThan(1_000_000)

  await page.getByRole("button", { name: /اطلب النسخة الورقية/ }).first().click()
  await expect(page).toHaveURL(/\/checkout$/u)
  await expect(page.getByRole("heading", { name: "اطلب نسختك الورقية" })).toBeVisible()
  await expect(page.getByText("نقدًا عند الاستلام").first()).toBeVisible()
  await expect(page.getByText(/رسوم التوصيل معك قبل إرسال الكتاب/)).toBeVisible()
  expect(await (await page.request.get("/api/shipping-fees")).json()).toEqual({})

  const invalidResponse = await page.request.post("/api/orders", {
    headers: { "Idempotency-Key": "00000000-0000-4000-8000-000000000001" },
    data: { fullName: "", phone: "bad", quantity: 1 },
  })
  expect(invalidResponse.status()).toBe(400)

  await page.getByLabel("الاسم الكامل").fill("قارئ تجريبي")
  await page.getByLabel("رقم الهاتف المحمول").fill("01012345678")
  await page.getByLabel("المحافظة").selectOption("القاهرة")
  await page.getByLabel("المدينة أو المركز").fill("مدينة نصر")
  await page.getByLabel("المنطقة").fill("الحي الأول")
  await page.getByLabel("اسم الشارع").fill("شارع الاختبار")
  await page.getByLabel("رقم المبنى").fill("12")
  await page.getByRole("button", { name: "تأكيد طلب النسخة الورقية" }).click()

  await expect(page.getByRole("heading", { name: "وصل طلبك." })).toBeVisible()
  await expect(page.locator(".confirmation-number strong")).toHaveText(/^BA-\d{8}-[A-F0-9]{6}$/u)
  await expect(page.getByText("تُؤكّد معك قبل الشحن")).toBeVisible()
  await expect(page.getByRole("link", { name: /تواصل مع الدعم عبر واتساب/ })).toHaveAttribute("href", /wa\.me\/201144999221/u)
  await expect(page.getByText("قارئ تجريبي")).toHaveCount(0)
  const orderApiRead = await page.request.get("/api/orders")
  expect(orderApiRead.status()).toBe(405)

  const storedOrders = JSON.parse(readFileSync("test-results/orders-playwright.json", "utf8")) as Array<{ public: { orderNumber: string; totalEgp: number | null }; customer: { algorithm: string; data: string } }>
  const confirmationNumber = await page.locator(".confirmation-number strong").innerText()
  const created = storedOrders.find((order) => order.public.orderNumber === confirmationNumber)
  expect(created?.public.totalEgp).toBeNull()
  expect(created?.customer.algorithm).toBe("aes-256-gcm")
  expect(JSON.stringify(storedOrders)).not.toContain("قارئ تجريبي")
  for (const width of [360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 850 : 980 })
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }))
    expect(dimensions.content, `confirmation overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport)
  }
})

test("checkout and confirmation fit the requested phone, tablet, and desktop widths", async ({ page }) => {
  await page.goto("/")
  for (const width of [360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 850 : 980 })
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }))
    expect(dimensions.content, `opening overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport)
  }
  await page.getByRole("button", { name: /اطلب النسخة الورقية/ }).first().click()
  for (const width of [360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 850 : 980 })
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }))
    expect(dimensions.content, `checkout overflow at ${width}px`).toBeLessThanOrEqual(dimensions.viewport)
  }
})

test("mobile page swipes and page-edge vertical gestures move through the book", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "touch navigation is checked in the mobile project")
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة مجانًا" }).click()
  const bookPage = page.locator(".book-page")
  await expect(bookPage).toHaveAttribute("data-page-number", "17")
  await bookPage.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 1, clientX: 330, clientY: 360 })
  await bookPage.dispatchEvent("pointerup", { pointerType: "touch", pointerId: 1, clientX: 220, clientY: 360 })
  await expect(bookPage).toHaveAttribute("data-page-number", "18")
  await bookPage.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 3, clientX: 200, clientY: 360 })
  await bookPage.dispatchEvent("pointerup", { pointerType: "touch", pointerId: 3, clientX: 200, clientY: 250 })
  await expect(bookPage).toHaveAttribute("data-page-number", "18")

  await page.evaluate(() => {
    const element = document.querySelector<HTMLElement>(".book-page")!
    window.scrollTo({ top: element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 1, behavior: "instant" })
  })
  const startY = await page.evaluate(() => {
    const rect = document.querySelector<HTMLElement>(".book-page")!.getBoundingClientRect()
    return Math.min(window.innerHeight - 45, rect.bottom - 30)
  })
  await bookPage.dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 2, clientX: 200, clientY: startY })
  await bookPage.dispatchEvent("pointerup", { pointerType: "touch", pointerId: 2, clientX: 200, clientY: startY - 110 })
  await expect(bookPage).toHaveAttribute("data-page-number", "19")
})
