import { expect, test, type Page } from "@playwright/test"

async function openReaderMobilePanel(page: Page) {
  const trigger = page.locator(".reader-mobile-menu-button")
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click()
}

test("offline reading: download the book, disconnect, reload and keep reading, searching and bookmarks", async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")

  await page.getByRole("button", { name: "القراءة بدون إنترنت" }).click()
  await expect(page.getByText("جاري تجهيز الكتاب للقراءة بدون إنترنت")).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText("تم تجهيز الكتاب بنجاح")).toBeVisible({ timeout: 120_000 })

  await page.getByRole("button", { name: "ابدأ الرحلة مجانًا" }).click()
  await expect(page.locator("#reader-article h1")).toBeVisible()
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "احفظ الموضع" }).click()
  await expect(page.getByRole("button", { name: "محفوظ" })).toBeVisible()

  await page.context().setOffline(true)
  await page.reload()

  await expect(page.locator("main.opening-screen h1")).toContainText("بين العدم")
  await expect(page.getByText("أنت تقرأ بدون اتصال بالإنترنت")).toBeVisible()
  await page.getByRole("button", { name: "ابدأ الرحلة مجانًا" }).click()
  await expect(page.locator("#reader-article h1")).toBeVisible()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "17")

  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "18")
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "19")
  await page.getByRole("button", { name: /الفصل التالي/u }).click()
  await expect(page.locator("#reader-article h1")).toContainText("سلسلة الأسباب")

  await openReaderMobilePanel(page)
  await page.locator(".reader-mobile-panel").getByRole("button", { name: "بحث في الكتاب" }).click()
  const search = page.getByRole("searchbox")
  await search.fill("الفيزياء")
  await expect(page.locator(".search-result").first()).toBeVisible({ timeout: 20_000 })
  await page.keyboard.press("Escape")

  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "احفظ الموضع" }).click()
  await expect(page.getByRole("button", { name: "محفوظ" })).toBeVisible()
  const storedBookmarks = await page.evaluate(() => JSON.parse(localStorage.getItem("between-bookmarks-v1") ?? "[]") as Array<{ chapterId: string }>)
  expect(storedBookmarks.some((bookmark) => bookmark.chapterId === "chapter-2")).toBe(true)

  await page.context().setOffline(false)
  await expect(page.getByText("أنت تقرأ بدون اتصال بالإنترنت")).toHaveCount(0)
})
