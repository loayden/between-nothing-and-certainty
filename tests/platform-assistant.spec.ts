import { expect, test } from "@playwright/test"

const categoryNames = [
  "الشكوك والإلحاد",
  "العقيدة والإيمان",
  "القرآن الكريم",
  "الإسلام والأديان",
  "الأسئلة الصعبة",
  "الوساوس والأفكار المتكررة",
]

const infoPages = [
  { path: "/about", title: "عن المنصة" },
  { path: "/mission", title: "رسالتنا" },
  { path: "/methodology", title: "المصادر والمنهجية" },
  { path: "/content-policy", title: "سياسة المحتوى" },
  { path: "/contact", title: "تواصل معنا" },
  { path: "/privacy", title: "سياسة الخصوصية" },
  { path: "/terms", title: "شروط الاستخدام" },
  { path: "/copyright", title: "حقوق النشر" },
]

test("homepage presents discovery sections, visible search and complete footer", async ({ page }) => {
  await page.goto("/")
  const heroSearch = page.getByRole("textbox", { name: "ابحث في الأسئلة والمخطوط" })
  await expect(heroSearch).toBeVisible()
  await expect(heroSearch).toHaveAttribute("placeholder", "ابحث عن سؤال أو موضوع…")

  await expect(page.locator("#platform-discovery-title")).toContainText("سؤال صعب يستحق")
  const categoryCards = page.locator(".platform-category-card")
  await expect(categoryCards).toHaveCount(6)
  for (const name of categoryNames) await expect(page.locator(".platform-category-grid")).toContainText(name)

  await expect(page.locator("#featured-questions-title")).toBeVisible()
  await expect(page.locator(".home-question-card")).toHaveCount(3)
  await expect(page.locator(".home-question-card").first()).toContainText("لماذا يوجد شيء بدل لا شيء؟")
  await expect(page.locator("#home-topics-title")).toBeVisible()
  await expect(page.locator(".home-topic-card")).toHaveCount(6)
  await expect(page.locator("#home-knowledge-title")).toBeVisible()
  await expect(page.locator(".home-knowledge-card")).toHaveCount(4)
  await expect(page.locator("#purchase")).toContainText("٩٩٩")
  await expect(page.getByRole("button", { name: "اقرأ الكتاب على الموقع" })).toBeVisible()
  await expect(page.locator("#home-return-title")).toBeVisible()
  await expect(page.locator(".platform-footer-brand")).toContainText("بين العدم واليقين")
  for (const info of infoPages) {
    await expect(page.locator(`.platform-footer a[href="${info.path}"]`)).toHaveText(info.title)
  }

  for (const width of [360, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 850 : 960 })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `homepage horizontal overflow at ${width}px`).toBeLessThanOrEqual(0)
  }
})

test("hero search opens a prefilled combined search and question results open expanded", async ({ page }) => {
  await page.goto("/")
  const heroSearch = page.getByRole("textbox", { name: "ابحث في الأسئلة والمخطوط" })
  await heroSearch.fill("وساوس العقيدة")
  await heroSearch.press("Enter")

  const dialog = page.getByRole("dialog", { name: "ابحث في الكتاب والأسئلة" })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole("searchbox")).toHaveValue("وساوس العقيدة")
  const questionResult = dialog.locator(".search-question-result").filter({ hasText: "ماذا أفعل مع وساوس العقيدة" }).first()
  await expect(questionResult).toBeVisible()
  await expect(dialog.getByText("من مكتبة الأسئلة المنشورة")).toBeVisible()
  await questionResult.click()

  await expect(page).toHaveURL(/\/questions\/faith-whispers$/u)
  await expect(page.getByRole("dialog")).toHaveCount(0)
  const focusedCard = page.locator(".question-card.open")
  await expect(focusedCard).toContainText("ماذا أفعل مع وساوس العقيدة؟")
  await expect(focusedCard.locator(".question-trigger")).toHaveAttribute("aria-expanded", "true")
  await expect(focusedCard).toContainText("يفرّق الملحق بين الشك الصادق")
})

test("an individual doubt opens from its own shareable question route", async ({ page }) => {
  await page.goto("/questions/faith-whispers")
  await expect(page).toHaveTitle(/ماذا أفعل مع وساوس العقيدة/u)
  const focusedCard = page.locator(".question-card.open")
  await expect(focusedCard).toContainText("ماذا أفعل مع وساوس العقيدة؟")
  await expect(focusedCard.locator(".question-trigger")).toHaveAttribute("aria-expanded", "true")
  await expect(focusedCard).toContainText("ليست تشخيصًا طبيًا")
})

test("combined search normalizes Arabic and returns both published answers and manuscript results", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابحث في الكتاب" }).click()
  const dialog = page.getByRole("dialog", { name: "ابحث في الكتاب والأسئلة" })
  const input = dialog.getByRole("searchbox")

  await input.fill("الشكوك والالحاد")
  await expect(dialog.locator(".search-question-result").first()).toBeVisible()
  await expect(dialog.locator(".search-question-result").first()).toContainText("الشكوك والإلحاد")

  await input.fill("الفيزياء")
  await expect(dialog.getByText("من مكتبة الأسئلة المنشورة")).toBeVisible()
  await expect(dialog.getByText("من فصول الكتاب والمخطوط")).toBeVisible({ timeout: 15_000 })
  await expect(dialog.locator(".search-question-result").filter({ hasText: "الفيزياء" }).first()).toBeVisible()
  await expect(dialog.locator(".search-result").first()).toBeVisible()

  await input.fill("الفيزيا")
  await expect(dialog.locator(".search-question-result").first()).toContainText("الفيزياء", { timeout: 10_000 })
  await expect(dialog.locator(".search-result").first()).toBeVisible()

  await input.fill("كشمش مقرمش بالفضاء")
  await expect(dialog.getByText("لم تظهر نتائج لهذه العبارة.")).toBeVisible({ timeout: 10_000 })
})

test("Quran topic library is searchable, filtered and grounded in individual manuscript chapters", async ({ page }) => {
  await page.goto("/miracles")
  await expect(page).toHaveTitle(/معجزات القرآن/u)
  await expect(page.getByRole("heading", { name: /معجزات القرآن/u })).toBeVisible()
  await expect(page.locator(".miracle-card")).toHaveCount(29)

  await page.getByRole("button", { name: "العدد والبيان" }).click()
  await expect(page.locator(".miracle-card")).toHaveCount(4)
  await page.getByRole("searchbox", { name: "ابحث في موضوعات القرآن" }).fill("الباحثون")
  await expect(page.locator(".miracle-card")).toHaveCount(1)
  await page.locator(".miracle-card").click()

  await expect(page).toHaveURL(/\/miracles\/chapter-60$/u)
  await expect(page.locator(".miracle-detail-hero h1")).toContainText("العدد")
  await expect(page.getByRole("button", { name: "افتح الفصل في القارئ" })).toBeVisible()
  await page.locator(".miracle-original-text summary").click()
  await expect(page.locator(".miracle-original-text[open]")).toBeVisible()
  await page.getByRole("button", { name: "افتح الفصل في القارئ" }).click()
  await expect(page.locator("#reader-article h1")).toContainText("العدد")
})

test("question library exposes six categories, source detail and appendix links", async ({ page }) => {
  await page.goto("/questions")
  await expect(page.getByRole("heading", { name: "الرد على الشبهات." })).toBeVisible()
  await expect(page.locator(".breadcrumbs")).toContainText("الرد على الشبهات")
  await expect(page.locator(".question-categories button")).toHaveCount(7)
  for (const name of categoryNames) {
    await expect(page.locator(".question-categories")).toContainText(name)
  }

  await page.locator(".question-categories button", { hasText: "الوساوس والأفكار المتكررة" }).click()
  await expect(page.locator(".questions-category-note")).toContainText("تفريق لطيف")
  const visibleCards = page.locator(".question-card")
  expect(await visibleCards.count()).toBeGreaterThanOrEqual(6)
  for (let index = 0; index < await visibleCards.count(); index += 1) {
    await expect(visibleCards.nth(index)).toContainText("الوساوس والأفكار المتكررة")
  }

  const card = page.locator(".question-card", { hasText: "ماذا أفعل مع وساوس العقيدة؟" })
  await card.locator(".question-trigger").click()
  await expect(card.locator(".question-trigger")).toHaveAttribute("aria-expanded", "true")
  await expect(card).toContainText("خلاصة من ملحق «وساوس العقيدة» (ص 460–463)")
  await expect(card.getByRole("heading", { name: "خطوات عملية يذكرها الملحق" })).toBeVisible()
  await expect(card.getByRole("heading", { name: "حدود هذه الإجابة" })).toBeVisible()
  await expect(card.locator(".question-related button").first()).toBeVisible()

  await page.locator(".question-categories button", { hasText: "القرآن الكريم" }).first().click()
  const quranCard = page.locator(".question-card").first()
  await quranCard.locator(".question-trigger").click()
  await expect(quranCard.locator(".question-links button").first()).toBeVisible()

  await page.locator(".question-categories button", { hasText: "الوساوس والأفكار المتكررة" }).click()
  const appendixCard = page.locator(".question-card", { hasText: "ماذا أفعل مع وساوس العقيدة؟" })
  await appendixCard.locator(".question-trigger").click()
  await appendixCard.getByRole("button", { name: /افتح الملحق: ملحقات إضافية/ }).click()
  await expect(page.locator("#reader-article")).toContainText("وساوس العقيدة")
})

test("info routes, footer navigation, history and custom 404 work", async ({ page }) => {
  await page.goto("/")
  await page.locator('.platform-footer a[href="/methodology"]').click()
  await expect(page).toHaveURL(/\/methodology$/u)
  await expect(page.getByRole("heading", { level: 1, name: "المصادر والمنهجية" })).toBeVisible()
  await expect(page.locator(".breadcrumbs")).toContainText("الرئيسية")
  await expect(page.locator(".breadcrumbs")).toContainText("المصادر والمنهجية")
  await expect(page).toHaveTitle(/المصادر والمنهجية \| بين العدم واليقين/u)
  await expect(page.locator(".wordmark")).toHaveText("بين العدم واليقين")
  await expect(page.locator(".wordmark-glyph")).toHaveCount(0)

  await page.locator('.platform-footer a[href="/about"]').click()
  await expect(page).toHaveURL(/\/about$/u)
  await expect(page.getByRole("heading", { level: 1, name: "عن المنصة" })).toBeVisible()
  await expect(page).toHaveTitle("عن المنصة | بين العدم واليقين")
  await page.goBack()
  await expect(page).toHaveURL(/\/methodology$/u)
  await expect(page.getByRole("heading", { level: 1, name: "المصادر والمنهجية" })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole("heading", { level: 1, name: "عن المنصة" })).toBeVisible()

  for (const info of infoPages) {
    await page.goto(info.path)
    await expect(page.getByRole("heading", { level: 1, name: info.title })).toBeVisible()
    await expect(page).toHaveTitle(`${info.title} | بين العدم واليقين`)
    await expect(page.locator(".info-page .platform-footer")).toBeVisible()
    await expect(page.locator(".breadcrumbs")).toContainText(info.title)
  }

  await page.goto("/contact")
  await expect(page.getByRole("link", { name: /راسل الدعم عبر واتساب/ })).toHaveAttribute("href", "https://wa.me/201144999221")

  await page.goto("/this-route-does-not-exist")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("هذه الصفحة ليست")
  await expect(page).toHaveTitle("الصفحة غير موجودة | بين العدم واليقين")
  await page.getByRole("link", { name: /العودة إلى الرئيسية/ }).click()
  await expect(page).toHaveURL(/\/$/u)
  await expect(page.getByRole("heading", { level: 1 })).toContainText("بين العدم")
})

test("navigation and mobile menu link to platform pages and close on Escape", async ({ page }, testInfo) => {
  await page.goto("/journey")
  if (testInfo.project.name === "mobile-chromium") {
    await page.setViewportSize({ width: 320, height: 740 })
    await page.getByRole("button", { name: "فتح القائمة" }).click()
    const menu = page.locator("#mobile-navigation")
    await expect(menu).toBeVisible()
    await expect(page.getByRole("dialog", { name: "قائمة التنقل" })).toBeVisible()
    await expect(menu.getByRole("button", { name: "إغلاق القائمة" })).toHaveCount(1)
    await expect(menu.getByRole("button", { name: "الرحلة" })).toHaveAttribute("aria-current", "page")
    await expect(page.locator(".mobile-menu-trigger")).toHaveCSS("visibility", "hidden")
    await expect(page.locator(".assistant-fab")).toHaveCSS("visibility", "hidden")
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden")
    expect(await menu.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
    await expect(menu.getByRole("button", { name: "إغلاق القائمة" })).toBeFocused()
    await page.keyboard.press("Shift+Tab")
    await expect(menu.getByRole("button", { name: "تواصل معنا" })).toBeFocused()
    await expect(menu.getByRole("button", { name: "الرد على الشبهات" })).toBeVisible()
    await expect(menu.getByRole("button", { name: "المصادر والمنهجية" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu).toHaveCount(0)
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden")
    await expect(page.getByRole("button", { name: "فتح القائمة" })).toBeFocused()
    await page.getByRole("button", { name: "فتح القائمة" }).click()
    await page.locator("#mobile-navigation").getByRole("button", { name: "عن المنصة" }).click()
    await expect(page).toHaveURL(/\/about$/u)
    await expect(page.locator("#mobile-navigation")).toHaveCount(0)
  } else {
    await expect(page.locator(".desktop-nav")).toContainText("الرد على الشبهات")
    await expect(page.locator(".desktop-nav")).toContainText("الرحلة")
    await expect(page.locator(".desktop-nav")).toContainText("الكتاب")
    await page.locator(".desktop-nav .desktop-discover > summary").click()
    await page.locator(".desktop-nav").getByRole("link", { name: "الرد على الشبهات" }).click()
    await expect(page).toHaveURL(/\/questions$/u)
    await page.locator(".desktop-nav").getByRole("button", { name: "عن المنصة" }).click()
    await expect(page).toHaveURL(/\/about$/u)
  }
  await expect(page.locator(".wordmark")).toHaveText("بين العدم واليقين")
})

test("assistant answers with published sources, copy, history and appendix section links", async ({ page }) => {
  await page.goto("/")
  const fab = page.locator(".assistant-fab")
  await fab.click()
  const panel = page.locator(".assistant-panel")
  const input = page.getByLabel("سؤال المساعد")
  await expect(panel).toBeVisible()
  await expect(input).toBeFocused()
  await expect(panel).toContainText("ليس نموذجًا توليديًا")

  await input.fill("هل الإيمان ضد العقل والعلم؟")
  await input.press("Enter")
  await expect(panel.locator(".assistant-message.assistant").last()).toContainText("اختبار ما يقال بالحجة والدليل")
  const firstAnswer = panel.locator(".assistant-message.assistant").last()
  await expect(firstAnswer.locator(".assistant-sources")).toContainText("كتاب بين العدم واليقين")
  await expect(firstAnswer.locator(".assistant-suggestions button").first()).toBeVisible()

  await firstAnswer.getByRole("button", { name: "نسخ الإجابة" }).click()
  await expect(firstAnswer.getByRole("button", { name: "نسخ الإجابة" })).toContainText("تم النسخ")

  await page.keyboard.press("Escape")
  await expect(panel).toHaveCount(0)
  await expect(fab).toBeFocused()
  await fab.click()
  await expect(page.getByLabel("سؤال المساعد")).toBeVisible()
  await expect(page.locator(".assistant-panel")).toContainText("اختبار ما يقال بالحجة والدليل")

  const reopened = page.locator(".assistant-panel")
  await reopened.getByLabel("سؤال المساعد").fill("ماذا أفعل مع وساوس العقيدة؟")
  await reopened.getByLabel("سؤال المساعد").press("Enter")
  const answer = reopened.locator(".assistant-message.assistant").last()
  await expect(answer).toContainText("يفرّق الملحق بين الشك الصادق")
  const appendixSource = answer.locator(".assistant-sources button").filter({ hasText: "ملحق الكتاب" }).first()
  await expect(appendixSource).toContainText("ملحقات إضافية")
  await expect(appendixSource).toContainText("460–463")
  await expect(answer.locator(".assistant-suggestions button").first()).toBeVisible()

  await answer.locator(".assistant-suggestions button").first().click()
  await expect(reopened.locator(".assistant-message.user")).toHaveCount(3)

  await reopened.locator(".assistant-message.assistant").last().locator(".assistant-sources button").filter({ hasText: "ملحق الكتاب" }).first().click()
  await expect(reopened).toHaveCount(0)
  await expect(page.locator("#reader-article")).toContainText("وساوس العقيدة")
})

test("assistant returns the exact insufficient answer and works at phone width", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto("/")
  const fab = page.locator(".assistant-fab")
  await expect(fab).toBeVisible()
  await expect(fab).toHaveAccessibleName("افتح مساعد المصادر")
  const fabBox = await fab.boundingBox()
  expect(fabBox).not.toBeNull()
  expect(fabBox!.width).toBe(48)
  expect(fabBox!.height).toBe(48)
  await fab.click()
  const panel = page.locator(".assistant-panel")
  await expect(panel).toBeVisible()
  const box = await panel.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(321)

  await page.getByLabel("سؤال المساعد").fill("كشمش مقرمش بالفضاء")
  await page.getByLabel("سؤال المساعد").press("Enter")
  const answer = panel.locator(".assistant-message.assistant").last()
  await expect(answer.locator("p")).toHaveText("لم أجد في المصادر المتاحة داخل المنصة معلومات كافية للإجابة عن هذا السؤال بدقة.")
  await expect(answer.locator(".assistant-suggestions button").first()).toBeVisible()
  await expect(answer.locator(".assistant-sources")).toHaveCount(0)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.screenshot({ path: `output/playwright/14-assistant-390-${test.info().project.name}.png` })
})

test("metadata, manifest, robots and sitemap are present and assistant flows log no errors", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`))
  page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`) })

  await page.goto("/")
  await expect(page).toHaveTitle("بين العدم واليقين — منصة معرفة إسلامية")
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /بين العدم واليقين/u)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /بين العدم واليقين/u)
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image")
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1)
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg")
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/site.webmanifest")

  const robots = await page.request.get("/robots.txt")
  expect(robots.ok()).toBeTruthy()
  const robotsText = await robots.text()
  expect(robotsText).toContain("User-agent: *")
  expect(robotsText).toContain("Sitemap:")

  const sitemap = await page.request.get("/sitemap.xml")
  expect(sitemap.ok()).toBeTruthy()
  const sitemapText = await sitemap.text()
  for (const info of infoPages) expect(sitemapText).toContain(`/${info.path === "/about" ? "about" : info.path.slice(1)}`)
  expect(sitemapText).toContain("/questions")

  const manifest = await (await page.request.get("/site.webmanifest")).json() as { name: string; dir: string; lang: string }
  expect(manifest.name).toBe("بين العدم واليقين")
  expect(manifest.dir).toBe("rtl")
  expect(manifest.lang).toBe("ar")
  const favicon = await (await page.request.get("/favicon.svg")).text()
  expect(favicon).toContain("<svg")
  expect(favicon).not.toContain(">ب<")

  await page.locator(".assistant-fab").click()
  await page.getByLabel("سؤال المساعد").fill("كشمش مقرمش بالفضاء")
  await page.getByLabel("سؤال المساعد").press("Enter")
  await expect(page.locator(".assistant-message.assistant").last()).toContainText("لم أجد في المصادر المتاحة داخل المنصة")
  await page.keyboard.press("Escape")

  await page.goto("/questions")
  await page.goto("/about")
  await page.goto("/no-such-page")
  expect(errors).toEqual([])
})
