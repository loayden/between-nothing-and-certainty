import { expect, type Page, test } from "@playwright/test"

const internalRoutes = ["/", "/questions", "/journey"]

async function openReaderMobilePanel(page: Page) {
  const trigger = page.locator(".reader-mobile-menu-button")
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click()
}

test("hero explains the platform and keeps the main entry points above the fold", async ({ page }) => {
  await page.goto("/")
  await expect(page.locator(".opening-eyebrow")).toContainText("منصة معرفة إسلامية")
  await expect(page.locator(".opening-lead")).toContainText("كتاب كامل مجانًا")
  const facts = page.locator(".hero-fact-row")
  await expect(facts).toContainText("٢٥٤")
  await expect(facts).toContainText("٧٠")
  await expect(facts).toContainText("مجاني بالكامل")

  const viewport = page.viewportSize()!
  const targets = [
    page.locator(".opening-eyebrow"),
    page.locator("main h1"),
    page.locator(".hero-search"),
    page.getByRole("button", { name: "ابدأ الرحلة مجانًا" }),
    page.locator(".hero-fact-row"),
  ]
  for (const target of targets) {
    const box = await target.boundingBox()
    expect(box, "hero element should be rendered").not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + Math.min(box!.height, 18)).toBeLessThanOrEqual(viewport.height)
    expect(box!.x).toBeGreaterThanOrEqual(-1)
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1)
  }

  await page.locator(".hero-search input").fill("القدر")
  await page.locator(".hero-search input").press("Enter")
  await expect(page.getByRole("dialog", { name: "ابحث في الكتاب والأسئلة" })).toBeVisible()
})

test("daily discovery, saved cards, shared card links and knowledge rail work", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/")
  const dailyCard = page.locator(".daily-card")
  await expect(dailyCard).toBeVisible()
  await expect(dailyCard.locator("h3")).not.toBeEmpty()
  await expect(page.locator(".daily-question h3")).not.toBeEmpty()

  const saveDaily = dailyCard.locator(".daily-card-actions button").filter({ hasText: /احفظ|محفوظ/ })
  await saveDaily.click()
  await expect(dailyCard.locator(".daily-card-actions button").filter({ hasText: "محفوظة" })).toBeVisible()
  const savedDiscoveries = await page.evaluate(() => JSON.parse(localStorage.getItem("between-saved-discoveries-v1") ?? "[]"))
  expect(savedDiscoveries).toHaveLength(1)
  await saveDaily.click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("between-saved-discoveries-v1") ?? "[]").length)).toBe(0)

  await expect(page.locator(".discovery-card")).toHaveCount(8)
  const firstCardCopy = page.locator(".discovery-card").first().locator(".discovery-actions button").filter({ hasText: "نسخ" })
  await firstCardCopy.click()
  await expect(page.locator(".card-feedback")).toContainText("تم نسخ بطاقة")
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toContain("بطاقة معرفة")
  expect(clipboard).toContain("?card=")

  await expect(page.locator(".learning-path-card")).toHaveCount(4)
  await expect(page.locator(".knowledge-map-node")).toHaveCount(8)
  await expect(page.locator(".rail-hint")).toHaveCount(2)
})

test("knowledge cards point to the right chapters and shared card links highlight the card", async ({ page }) => {
  await page.goto("/?card=iron-from-stars")
  const ironCard = page.locator(".discovery-card.discovery-iron-from-stars")
  await expect(ironCard).toHaveClass(/is-highlighted/)
  await expect(ironCard.locator(".discovery-chapter-link")).toContainText("الحديد")

  await page.goto("/")
  const expanding = page.locator(".discovery-card.discovery-expanding-universe")
  await expect(expanding.locator(".discovery-chapter-link")).toContainText("كونٌ يتّسع")
  await expanding.locator(".discovery-chapter-link").click()
  await expect(page.locator("#reader-article h1")).toHaveText("كونٌ يتّسع، وأغلبه خفيّ", { timeout: 15_000 })
})

test("learning paths and knowledge map open the intended chapter, topic and question views", async ({ page }) => {
  await page.goto("/")
  const firstPath = page.locator(".learning-path-card").first()
  await expect(firstPath).toContainText("من سؤال الوجود إلى الخالق")
  await firstPath.locator(".path-start").click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة", { timeout: 15_000 })

  await page.goto("/")
  const sciencePath = page.locator(".learning-path-card").filter({ hasText: "العلم والقرآن" })
  await sciencePath.locator(".path-start").click()
  await expect(page.locator("#reader-article h1")).toContainText("عودة إلى الغابة", { timeout: 15_000 })

  await page.goto("/")
  const pathQuestions = page.locator(".learning-path-card").filter({ hasText: "الألم والغاية" }).locator("button").filter({ hasText: "أسئلة المسار" })
  await pathQuestions.click()
  await expect(page).toHaveURL(/\/questions$/u)
  await expect(page.locator(".question-topics button.active")).toHaveText("الألم والشر")
  await expect(page.locator(".questions-result-head")).toContainText("الموضوع: الألم والشر")

  await page.goto("/")
  await page.locator(".knowledge-map-node").filter({ hasText: "الوجود والكون" }).click()
  await expect(page).toHaveURL(/\/questions$/u)
  await expect(page.locator(".question-topics button.active")).toHaveText("الوجود والكون")
  await expect(page.locator(".questions-result-head")).toContainText("الموضوع: الوجود والكون")
})

test("the question library renders all 254 unique questions and every answer opens with sources", async ({ page }) => {
  await page.goto("/questions")
  const cards = page.locator(".questions-list .question-card")
  const loadMore = page.locator(".questions-load-more button")
  while (await loadMore.count()) {
    await loadMore.click()
    await page.waitForTimeout(60)
  }
  await expect(cards).toHaveCount(254)
  const questions = await page.locator(".questions-list .question-trigger-copy strong").allInnerTexts()
  expect(new Set(questions).size).toBe(254)
  expect(questions.every((question) => question.trim().length > 6)).toBeTruthy()

  const result = await page.evaluate(async () => {
    const allCards = [...document.querySelectorAll<HTMLElement>(".questions-list .question-card")]
    const wait = () => new Promise((resolve) => setTimeout(resolve, 0))
    let opened = 0
    const broken: string[] = []
    for (const card of allCards) {
      const trigger = card.querySelector<HTMLButtonElement>(".question-trigger")
      if (!trigger) {
        broken.push("missing-trigger")
        continue
      }
      trigger.click()
      await wait()
      const openCard = document.querySelector<HTMLElement>(".question-card.open")
      const answer = openCard?.querySelector<HTMLElement>(".question-answer > p")
      const links = openCard?.querySelectorAll(".question-links button, .question-links a").length ?? 0
      const related = openCard?.querySelectorAll(".question-related button").length ?? 0
      if (openCard === card && answer && answer.textContent!.trim().length > 20 && links > 0) opened += 1
      else broken.push(trigger.textContent?.trim().slice(0, 40) ?? "unknown")
    }
    return { opened, broken, total: allCards.length }
  })
  expect(result).toEqual({ opened: 254, broken: [], total: 254 })
})

test("question search suggestions, filters, topics, sharing and read progress work", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/questions")
  const search = page.locator(".question-search-field input")
  await search.click()
  await search.fill("القدر")
  await expect(page.locator(".question-suggestions button")).toHaveCount(5)
  await page.locator(".question-suggestions button").first().click()
  await expect(search).not.toHaveValue("القدر")
  await expect(page.locator(".questions-result-head")).toContainText("سؤالًا")
  await page.getByRole("button", { name: "مسح البحث" }).click()
  await expect(search).toHaveValue("")
  await expect(page.locator(".questions-list .question-card")).toHaveCount(36)

  await page.locator(".question-views button").filter({ hasText: "مختارة" }).click()
  const featuredCount = await page.locator(".questions-list .question-card").count()
  expect(featuredCount).toBeGreaterThan(0)
  for (let index = 0; index < featuredCount; index += 1) {
    await expect(page.locator(".questions-list .question-card").nth(index)).toContainText("مختارة")
  }

  await page.locator(".question-views button").filter({ hasText: "الأكثر بحثًا" }).click()
  await expect(page.locator(".question-views button.active")).toContainText("الأكثر بحثًا")
  for (const card of await page.locator(".questions-list .question-card").all()) {
    await expect(card).toContainText("الأكثر بحثًا")
  }

  await page.locator(".question-views button").filter({ hasText: "الأحدث" }).click()
  await expect(page.locator(".question-views button.active")).toContainText("الأحدث")
  expect(await page.locator(".questions-list .question-card").count()).toBeGreaterThan(0)

  await page.locator(".question-views button").filter({ hasText: "كل الأسئلة" }).click()
  await page.locator(".question-topics button").filter({ hasText: "علوم القرآن" }).click()
  await expect(page.locator(".questions-result-head")).toContainText("الموضوع: علوم القرآن")
  await expect(page.locator(".questions-result-head")).toContainText("٣٩ سؤالًا")
  await expect(page.locator(".questions-list .question-card")).toHaveCount(36)
  await page.locator(".questions-load-more button").click()
  await expect(page.locator(".questions-list .question-card")).toHaveCount(39)

  await page.locator(".question-topics button").filter({ hasText: "كل الموضوعات" }).click()
  await page.locator(".question-categories button", { hasText: "القرآن الكريم" }).click()
  await expect(page.locator(".questions-category-note")).toContainText("الوحي والحفظ")
  await search.fill("الكون")
  await expect(page.locator(".questions-result-head")).toContainText("يطابق")
  const filteredTexts = await page.locator(".questions-result-head").innerText()
  expect(filteredTexts).toContain("سؤالًا")
  await search.press("Escape")
  await expect(page.locator(".question-suggestions")).toHaveCount(0)

  await page.locator(".question-categories button", { hasText: "الكل" }).click()
  await page.getByRole("button", { name: "مسح البحث" }).click()
  const firstCard = page.locator(".questions-list .question-card").first()
  await firstCard.locator(".question-trigger").click()
  await expect(page.locator(".question-read-progress")).toContainText("٠١ من ٢٥٤ سؤالًا")
  await expect(page.locator(".question-read-progress strong")).toHaveText("١٪")
  await expect(page.locator(".question-read-progress")).toHaveAttribute("aria-valuenow", "1")

  const copyAnswer = firstCard.locator(".question-answer-actions button").filter({ hasText: "انسخ السؤال والإجابة" })
  await copyAnswer.click()
  await expect(firstCard.locator(".question-answer-actions button").first()).toContainText("تم نسخ السؤال والإجابة")
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toContain("/questions?focus=")
  await expect(firstCard.locator(".question-related strong")).toContainText("متابعة مقترحة")
})

test("saved questions, related navigation, deep links and local submission persist", async ({ page }) => {
  await page.goto("/questions?focus=why-anything")
  const focused = page.locator(".question-card.open")
  await expect(focused).toContainText("لماذا يوجد شيء بدل لا شيء؟")
  const readStored = await page.evaluate(() => JSON.parse(localStorage.getItem("between-read-questions-v1") ?? "[]"))
  expect(readStored).toContain("why-anything")

  await focused.locator(".question-save").click()
  await expect(focused.locator(".question-save")).toHaveAttribute("aria-pressed", "true")
  await page.reload()
  await page.locator(".question-views button").filter({ hasText: "المحفوظة" }).click()
  await expect(page.locator(".questions-list .question-card")).toHaveCount(1)
  await expect(page.locator(".questions-list .question-card")).toContainText("لماذا يوجد شيء بدل لا شيء؟")

  await page.locator(".question-views button").filter({ hasText: "كل الأسئلة" }).click()
  const firstCard = page.locator(".questions-list .question-card").first()
  if (!(await firstCard.evaluate((element) => element.classList.contains("open")))) {
    await firstCard.locator(".question-trigger").click()
  }
  const relatedQuestion = await firstCard.locator(".question-related button").first().innerText()
  await firstCard.locator(".question-related button").first().click()
  await expect(page.locator(".question-card.open .question-trigger strong")).toHaveText(relatedQuestion.split("\n")[0].trim())
  await expect(page.locator(".questions-result-head")).not.toContainText("الموضوع:")

  await page.locator(".question-submit-trigger").click()
  await expect(page.locator("#question-submit-panel")).toBeVisible()
  await page.locator(".question-submit-form button[type=submit]").click()
  await expect(page.locator(".question-submit-error")).toContainText("اكتب سؤالك")
  await page.locator(".question-submit-form textarea").fill("قصير")
  await page.locator(".question-submit-form button[type=submit]").click()
  await expect(page.locator(".question-submit-error")).toBeVisible()
  const questionText = "كيف أجيب من يسألني عن معنى الحياة بعد الموت؟"
  await page.locator(".question-submit-form textarea").fill(questionText)
  await expect(page.locator(".question-submit-form a")).toHaveAttribute("href", /wa\.me\/201144999221/)
  await page.locator(".question-submit-form button[type=submit]").click()
  await expect(page.locator(".question-submit-done")).toContainText("حُفظ سؤالك")
  await expect(page.locator(".submitted-list .submitted-card")).toHaveCount(1)
  await expect(page.locator(".submitted-list .submitted-card")).toContainText(questionText)
  await expect(page.locator(".submitted-list .submitted-card a")).toHaveAttribute("href", /wa\.me\/201144999221\?text=/)
  await page.reload()
  await page.locator(".question-views button").filter({ hasText: "أسئلتي" }).click()
  await expect(page.locator(".submitted-list .submitted-card")).toContainText(questionText)
  await page.locator(".submitted-card .question-save").click()
  await expect(page.locator(".submitted-card")).toHaveCount(0)
  await expect(page.locator(".questions-empty")).toContainText("لا توجد أسئلة محفوظة")
})

test("question search query and view deep links hydrate the library", async ({ page }) => {
  await page.goto("/questions?q=" + encodeURIComponent("القدر"))
  await expect(page.locator(".question-search-field input")).toHaveValue("القدر")
  await expect(page.locator(".questions-result-head")).toContainText("يطابق «القدر»")
  expect(await page.locator(".questions-list .question-card").count()).toBeGreaterThan(0)
  await expect(page.locator(".question-topics button.active")).toHaveText("كل الموضوعات")

  await page.goto("/questions?view=featured")
  await expect(page.locator(".question-views button.active")).toContainText("مختارة")
  expect(await page.locator(".questions-list .question-card").count()).toBeGreaterThan(0)
  await expect(page.locator(".questions-list .question-card").first()).toContainText("مختارة")
})

test("journey dashboard reflects saved progress and links back into the journey", async ({ page }) => {
  const now = new Date()
  const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  await page.addInitScript(({ todayKey, yesterdayKey }) => {
    localStorage.setItem("between-completed-v1", JSON.stringify(["chapter-1", "chapter-2", "chapter-40"]))
    localStorage.setItem("between-visit-days-v1", JSON.stringify([yesterdayKey, todayKey]))
    localStorage.setItem("between-saved-questions-v1", JSON.stringify(["why-anything"]))
    localStorage.setItem("between-read-questions-v1", JSON.stringify(["why-anything", "suffering"]))
    localStorage.setItem("between-saved-discoveries-v1", JSON.stringify(["iron-from-stars"]))
    localStorage.setItem("between-bookmarks-v1", JSON.stringify([{ id: "b1", chapterId: "chapter-2", page: 21, label: "الفصل ٢ · ص ٢١", createdAt: 1 }]))
    localStorage.setItem("between-reading-highlights-v1", JSON.stringify({ "chapter-1": ["نص مميز"] }))
  }, { todayKey: key(now), yesterdayKey: key(yesterday) })

  await page.goto("/journey")
  const dashboard = page.locator(".reading-dashboard")
  await expect(dashboard).toContainText("٣ من ٧٠ فصلًا")
  await expect(dashboard).toContainText("يومان")
  await expect(dashboard).toContainText("١ موضعًا")
  await expect(dashboard).toContainText("١ محفوظ · ٢ مقروء")
  await expect(dashboard).toContainText("١ تمييزًا")
  await expect(dashboard.locator(".dashboard-saved")).toContainText("الحديد: ضيفٌ جاء من النجوم")
  await expect(page.locator(".journey-path-card")).toHaveCount(4)

  await dashboard.locator(".dashboard-saved button").click()
  await expect(page.locator("#reader-article h1")).toContainText("الحديد", { timeout: 15_000 })

  await page.goto("/journey")
  await page.getByRole("button", { name: /المحفوظات من الأسئلة/ }).click()
  await expect(page).toHaveURL(/\/questions$/u)
  await expect(page.locator(".question-views button.active")).toContainText("المحفوظة")
  await expect(page.locator(".questions-list .question-card")).toHaveCount(1)
  await expect(page.locator(".questions-list .question-card")).toContainText("لماذا يوجد شيء بدل لا شيء؟")
})

test("mobile pages scroll vertically with native rails and useful sticky controls", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile ergonomics test runs on the mobile project")

  await page.goto("/")
  const metrics = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    width: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(metrics.height).toBeGreaterThan(4000)
  expect(metrics.width).toBeLessThanOrEqual(metrics.innerWidth)

  await page.mouse.move(195, 500)
  await page.mouse.wheel(0, 1500)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(700)

  await page.locator(".home-paths").scrollIntoViewIfNeeded()
  const rail = await page.locator(".home-paths-rail").evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
    overflowX: getComputedStyle(element).overflowX,
    overscroll: getComputedStyle(element).overscrollBehaviorX,
  }))
  expect(rail.scrollWidth).toBeGreaterThan(rail.clientWidth)
  expect(rail.overflowX).toMatch(/auto|scroll/)
  expect(rail.overscroll).toBe("contain")
  const beforeRailWheel = await page.evaluate(() => window.scrollY)
  await page.mouse.move(195, 500)
  await page.mouse.wheel(0, 700)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(beforeRailWheel + 200)

  await page.goto("/questions")
  await page.mouse.move(195, 600)
  await page.mouse.wheel(0, 1200)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500)
  const questionsWidth = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(questionsWidth).toBeLessThanOrEqual(0)

  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toBeVisible()
  await expect(page.locator(".reader-swipe-hint")).toBeVisible()
  await expect(page.locator(".reader-mobile-progress")).toBeVisible()
  await expect(page.getByRole("progressbar", { name: /تقدم القراءة داخل الفصل/u })).toHaveAttribute("aria-valuenow", "0")
  await expect(page.locator(".reader-mobile-progress")).toContainText(/ص \d+ \/ \d+/u)
  await expect(page.locator(".reader-mobile-progress strong")).toHaveText("0٪")
  await openReaderMobilePanel(page)
  await expect(page.getByRole("button", { name: "التحويل إلى القراءة المتصلة" })).toBeVisible()
  const bookTouchAction = await page.locator(".book-page").first().evaluate((element) => getComputedStyle(element).touchAction)
  expect(bookTouchAction).toContain("pan-y")
  const navPosition = await page.locator(".page-navigation.page-navigation-bottom").evaluate((element) => getComputedStyle(element).position)
  expect(navPosition).toBe("sticky")
  const readerWidth = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(readerWidth).toBeLessThanOrEqual(0)

  await page.setViewportSize({ width: 320, height: 740 })
  await expect(page.getByRole("button", { name: "فتح فهرس الفصول" })).toBeVisible()
  await expect(page.getByRole("button", { name: "بحث في الكتاب" })).toBeVisible()
  await expect(page.getByRole("button", { name: "التحويل إلى القراءة المتصلة" })).toBeVisible()
  await expect(page.getByRole("button", { name: "إظهار أدوات القراءة" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test("reader auto-hides navigation by scroll direction and keeps reading tools quiet", async ({ page, isMobile }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  const readerNav = page.locator(".reader-shell")
  await expect(readerNav).not.toHaveClass(/reader-nav-visible/)
  await expect(page.getByRole("button", { name: "إظهار شريط التنقل" })).toHaveCount(0)
  await expect(page.locator(".reading-toolbar")).toHaveAttribute("aria-hidden", "true")
  await expect(page.locator(".reader-tools-toggle")).toHaveAttribute("aria-expanded", "false")
  await expect(page.locator(".reader-sidebar")).not.toHaveClass(/toc-is-open/)

  const assistant = page.locator(".assistant-fab-compact")
  await expect(assistant).toBeVisible()
  await expect(assistant).toHaveAccessibleName("افتح مساعد المصادر")
  await expect(assistant).toHaveAttribute("title", /بحث في الكتاب والأسئلة المنشورة/u)
  await expect(assistant).not.toContainText("اسأل المنصة")
  await expect(assistant).toHaveCSS("opacity", "1")
  await expect(assistant).toHaveCSS("color", "rgb(93, 69, 20)")
  const assistantBox = await assistant.boundingBox()
  expect(assistantBox).not.toBeNull()
  expect(assistantBox!.width).toBeLessThanOrEqual(44)
  if (isMobile) expect(assistantBox!.width).toBeGreaterThanOrEqual(40)

  await expect(page.locator(".reader-shell > .site-nav")).toHaveCSS("position", "fixed")
  await page.evaluate(() => window.scrollTo({ top: 420, behavior: "instant" }))
  await expect(readerNav).not.toHaveClass(/reader-nav-visible/)
  await expect(page.getByRole("button", { name: "إظهار شريط التنقل" })).toHaveCount(0)
  await page.evaluate(() => window.scrollTo({ top: 240, behavior: "instant" }))
  await expect(readerNav).toHaveClass(/reader-nav-visible/)
  if (isMobile) {
    const headerBottom = await page.locator(".reader-shell > .site-nav").evaluate((element) => element.getBoundingClientRect().bottom)
    const toolsTop = await page.locator(".reader-mobile-tools").evaluate((element) => element.getBoundingClientRect().top)
    expect(toolsTop).toBeGreaterThanOrEqual(headerBottom - 1)
    expect(Number.parseFloat(await page.locator(".reader-mobile-progress").evaluate((element) => getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(9)
  }
  await page.evaluate(() => window.scrollTo({ top: 420, behavior: "instant" }))
  await expect(readerNav).not.toHaveClass(/reader-nav-visible/)
  await page.waitForTimeout(300)

  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await expect(page.locator(".reading-toolbar")).toHaveAttribute("aria-hidden", "false")
  await expect(page.getByRole("button", { name: "تكبير الخط" })).toBeVisible()
  await page.getByRole("button", { name: "سمة ليلية" }).click()
  await expect(assistant).toHaveCSS("color", "rgb(240, 215, 132)")

  await assistant.click()
  await expect(page.getByRole("dialog", { name: "مساعد المصادر" })).toBeVisible()
  await expect(page.getByRole("dialog", { name: "مساعد المصادر" })).toHaveCSS("position", "fixed")
  await page.getByRole("button", { name: "إغلاق المساعد" }).click()
  await expect(page.getByRole("dialog", { name: "مساعد المصادر" })).toHaveCount(0)

  await openReaderMobilePanel(page)
  await page.getByRole("button", { name: "فتح فهرس الفصول" }).click()
  await expect(page.locator(".reader-layout")).toHaveClass(/toc-is-open/)
  const tocDialog = page.getByRole("dialog", { name: "مسار الكتاب" })
  await expect(tocDialog).toBeVisible()
  await expect(tocDialog.getByRole("button", { name: "إغلاق فهرس الفصول" })).toBeFocused()
  await expect(page.getByRole("button", { name: "إغلاق فهرس الفصول" })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.locator(".reader-layout")).not.toHaveClass(/toc-is-open/)
  await expect(page.getByRole("button", { name: "فتح فهرس الفصول" })).toBeFocused()

  if (isMobile) {
    await expect(page.locator(".page-navigation.page-navigation-bottom")).toHaveCSS("position", "sticky")
    expect(assistantBox!.height).toBeGreaterThanOrEqual(40)
    const assistantPlacement = await assistant.evaluate((element) => {
      const rect = element.getBoundingClientRect()
      const menuRect = document.querySelector(".reader-mobile-menu-button")!.getBoundingClientRect()
      const toolsRect = document.querySelector(".reader-mobile-tools")!.getBoundingClientRect()
      return {
        gapToMenu: Math.abs(menuRect.left - rect.right),
        topGap: Math.abs(rect.top - toolsRect.top),
      }
    })
    expect(assistantPlacement.gapToMenu).toBeLessThan(20)
    expect(assistantPlacement.topGap).toBeLessThan(16)

    await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }))
    const previousPage = page.locator(".page-navigation.page-navigation-bottom").getByRole("button", { name: "الصفحة السابقة" })
    await expect(previousPage).toBeVisible()
  }
})

test("all interactive icons are Lucide, consistently stroked and accessibly labelled", async ({ page }) => {
  for (const route of internalRoutes) {
    await page.goto(route)
    const audit = await page.evaluate(() => {
      const svgs = [...document.querySelectorAll("svg")]
      const lucide = svgs.filter((svg) => svg.classList.contains("lucide"))
      const visibleButtons = [...document.querySelectorAll("button")].filter((button) => button.getClientRects().length > 0)
      const unnamedButtons = visibleButtons.filter((button) => !(button.getAttribute("aria-label")?.trim() || button.textContent?.trim())).length
      const unlabelledImages = [...document.querySelectorAll("img")].filter((image) => !image.hasAttribute("alt")).length
      return {
        nonLucide: svgs.length - lucide.length,
        strokes: [...new Set(lucide.map((svg) => getComputedStyle(svg).strokeWidth))],
        unnamedButtons,
        unlabelledImages,
        h1Count: document.querySelectorAll("h1").length,
      }
    })
    expect(audit.nonLucide, `non-Lucide svg on ${route}`).toBe(0)
    expect(audit.strokes, `stroke weight on ${route}`).toEqual(["1.65px"])
    expect(audit.unnamedButtons, `unnamed button on ${route}`).toBe(0)
    expect(audit.unlabelledImages, `image alt on ${route}`).toBe(0)
    expect(audit.h1Count, `h1 count on ${route}`).toBe(1)
  }

  await page.goto("/")
  await page.keyboard.press("Tab")
  const skipLink = page.locator(".skip-link")
  await expect(skipLink).toBeFocused()
  await expect(skipLink).toHaveAttribute("href", "#main-content")
  await page.keyboard.press("Enter")
  await expect(page.locator("#main-content")).toBeFocused()
})

test("reduced motion and extreme viewport widths stay within bounds", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  const duration = await page.locator(".begin-button").evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration))
  expect(duration).toBeLessThanOrEqual(0.001)

  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 700 ? 780 : 960 })
    for (const route of ["/", "/questions", "/journey"]) {
      await page.goto(route)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${route} horizontal overflow at ${width}px`).toBeLessThanOrEqual(0)
      if (route === "/questions" && width <= 768) {
        for (const selector of [".question-categories button", ".question-views button", ".question-topics button"]) {
          const target = page.locator(selector).first()
          await expect(target).toBeVisible()
          const box = await target.boundingBox()
          expect(box?.height, `${selector} touch height at ${width}px`).toBeGreaterThanOrEqual(44)
        }
      }
    }
  }
})

test("footer and navigation links resolve without console errors", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()) })
  await page.goto("/")
  const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')].map((anchor) => anchor.getAttribute("href")!))])
  expect(hrefs.length).toBeGreaterThan(8)
  for (const href of hrefs) {
    const response = await page.request.get(href)
    expect(response.status(), `link ${href}`).toBe(200)
  }
  expect(errors).toEqual([])
})
