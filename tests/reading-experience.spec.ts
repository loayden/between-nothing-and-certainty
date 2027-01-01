import { expect, type Page, test } from "@playwright/test"
import { existsSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { chapterMedia } from "../src/content/chapter-media"

mkdirSync("output/playwright", { recursive: true })

async function openReaderMobilePanel(page: Page) {
  const trigger = page.locator(".reader-mobile-menu-button")
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click()
}

test("all 70 chapters have a sourced local photograph", async () => {
  expect(chapterMedia).toHaveLength(70)
  expect(new Set(chapterMedia.map((item) => item.chapter.id)).size).toBe(70)
  expect(chapterMedia.find((item) => item.chapter.number === 40)?.video?.publisher).toContain("NASA")
  expect(new Set(chapterMedia.map((item) => item.image.source)).size).toBe(15)
  for (const { image } of chapterMedia) {
    expect(image.src).toMatch(/^\/assets\/photos\/.+-1600\.webp$/)
    expect(image.srcSet).toContain("800w")
    expect(image.srcSet).toContain("1600w")
    expect(image.source).toMatch(/^https:\/\//)
    expect(existsSync(resolve("public", image.src.slice(1)))).toBeTruthy()
  }
})

test("the manuscript uses the self-hosted Amiri book face with spacious Arabic metrics", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).toBeVisible()
  const typography = await page.evaluate(async () => {
    await document.fonts.ready
    const paragraph = document.querySelector<HTMLElement>("#reader-article .manuscript-paragraph")
    const heading = document.querySelector<HTMLElement>("#reader-article h1")
    return {
      family: paragraph ? getComputedStyle(paragraph).fontFamily : "",
      fontLoaded: document.fonts.check('22px "Amiri"', "بين العدم واليقين"),
      size: paragraph ? getComputedStyle(paragraph).fontSize : "",
      lineHeight: paragraph ? Number.parseFloat(getComputedStyle(paragraph).lineHeight) : 0,
      headingTracking: heading ? getComputedStyle(heading).letterSpacing : "",
    }
  })
  expect(typography.family).toContain("Amiri")
  expect(typography.fontLoaded).toBeTruthy()
  expect(typography.size).toBe("22px")
  expect(typography.lineHeight).toBeGreaterThan(44)
  expect(typography.headingTracking).toBe("normal")
})

test("multi-line Quranic text remains one dedicated Amiri passage", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  const stageSeven = page.locator(".stage-row").nth(6)
  await stageSeven.locator("button.stage-main").click()
  await stageSeven.getByRole("button", { name: /قبل أن ترى النور/ }).click()
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  const verse = page.locator(".quran-passage p")
  await expect(verse).toBeVisible()
  const passage = await verse.innerText()
  expect(passage.trim().startsWith("﴿")).toBeTruthy()
  expect(passage.trim().endsWith("﴾")).toBeTruthy()
  expect(passage.length).toBeGreaterThan(100)
  await expect(verse).toHaveCSS("font-family", /Amiri/)
})

test("Arabic device reading supports playback controls and never speaks with an English voice", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const browserWindow = window as typeof window & { __spokenAudio?: Array<{ text: string; lang: string; rate: number }>; __fakeUtterances?: SpeechSynthesisUtterance[] }
    const spoken: Array<{ text: string; lang: string; rate: number }> = []
    const utterances: SpeechSynthesisUtterance[] = []
    browserWindow.__spokenAudio = spoken
    browserWindow.__fakeUtterances = utterances
    class FakeUtterance {
      lang = ""
      voice: SpeechSynthesisVoice | null = null
      rate = 1
      onstart: ((event: SpeechSynthesisEvent) => void) | null = null
      onend: ((event: SpeechSynthesisEvent) => void) | null = null
      onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null
      constructor(public text: string) {}
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance })
    const voice = { name: "Arabic Egypt Test", lang: "ar-EG", voiceURI: "test-ar-eg", default: true, localService: true } as SpeechSynthesisVoice
    const fakeSynthesis = {
      getVoices: () => [voice],
      speak: (utterance: SpeechSynthesisUtterance) => {
        spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate })
        utterances.push(utterance)
        utterance.onstart?.(new Event("start") as SpeechSynthesisEvent)
      },
      cancel: () => undefined,
      pause: () => undefined,
      resume: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      onvoiceschanged: null,
    } as unknown as SpeechSynthesis
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: fakeSynthesis })
  })
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "استمع إلى هذا الفصل" }).click()
  for (const width of [360, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 850 })
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(noOverflow, `audio player overflow at ${width}px`).toBeTruthy()
  }
  await page.setViewportSize({ width: 390, height: 850 })
  if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: "output/playwright/13-arabic-audio-mobile.png", fullPage: false })
  await page.getByRole("button", { name: "تشغيل القراءة" }).click()
  await expect(page.getByRole("button", { name: "إيقاف مؤقت" })).toBeVisible()
  await expect(page.locator(".manuscript-paragraph.audio-current")).toBeVisible()
  const spoken = await page.evaluate(() => (window as typeof window & { __spokenAudio?: Array<{ text: string; lang: string; rate: number }> }).__spokenAudio ?? [])
  expect(spoken[0]?.lang).toMatch(/^ar(?:-|$)/i)
  expect(spoken[0]?.text).not.toBe("")
  await page.evaluate(() => (window as typeof window & { __fakeUtterances?: SpeechSynthesisUtterance[] }).__fakeUtterances?.[0]?.onend?.(new Event("end") as SpeechSynthesisEvent))
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __spokenAudio?: unknown[] }).__spokenAudio?.length ?? 0)).toBeGreaterThan(1)
  await page.getByRole("button", { name: "إيقاف مؤقت" }).click()
  await expect(page.getByRole("button", { name: "استئناف القراءة" })).toBeVisible()
  await page.getByRole("button", { name: "استئناف القراءة" }).click()
  await page.getByRole("button", { name: "الفقرة التالية" }).click()
  await expect.poll(() => page.evaluate(() => (window as typeof window & { __spokenAudio?: unknown[] }).__spokenAudio?.length ?? 0)).toBeGreaterThan(1)
  await page.getByLabel("سرعة القراءة").selectOption("1.25")
  await expect(page.getByLabel("سرعة القراءة")).toHaveValue("1.25")
  await page.getByRole("button", { name: "إغلاق مشغل الصوت" }).click()
  await expect(page.locator(".arabic-audio-player")).toHaveCount(0)
})

test("Arabic audio reports when the device has no Arabic voice", async ({ page }) => {
  await page.addInitScript(() => {
    const english = { name: "English Test", lang: "en-US", voiceURI: "test-en-us", default: true, localService: true } as SpeechSynthesisVoice
    const fakeSynthesis = { getVoices: () => [english], cancel: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, onvoiceschanged: null } as unknown as SpeechSynthesis
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: fakeSynthesis })
  })
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "استمع إلى هذا الفصل" }).click()
  await expect(page.getByText("لا يتوفر صوت عربي محلي على هذا الجهاز. لن نستخدم صوتًا بلغة أخرى.")).toBeVisible()
  await expect(page.getByRole("button", { name: "تشغيل القراءة" })).toBeDisabled()
})

test("real photographs load in the universe and embryology chapters", async ({ page }, testInfo) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابحث في الكتاب" }).click()
  await page.getByRole("searchbox").fill("أغلبه خفي")
  await page.locator(".search-result").filter({ hasText: "كونٌ يتّسع" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("كونٌ يتّسع، وأغلبه خفيّ")
  const universeVisual = page.locator(".chapter-visual img")
  await expect(universeVisual).toHaveAttribute("src", /milky-way-1600\.webp/)
  await universeVisual.scrollIntoViewIfNeeded()
  await expect.poll(() => universeVisual.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator(".chapter-video-link")).toContainText("NASA Scientific Visualization Studio")
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/11-universe-photo-chapter.png", fullPage: false })

  await openReaderMobilePanel(page)
  await page.locator(".reader-mobile-panel").getByRole("button", { name: "بحث في الكتاب" }).click()
  await page.getByRole("searchbox").fill("قبل أن ترى النور")
  await page.locator(".search-result").filter({ hasText: "قبل أن ترى النور" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("قبل أن ترى النور")
  const embryologyVisual = page.locator(".chapter-visual img")
  await expect(embryologyVisual).toHaveAttribute("src", /laboratory-1600\.webp/)
  await embryologyVisual.scrollIntoViewIfNeeded()
  await expect.poll(() => embryologyVisual.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator(".visual-caption-main")).toContainText("National Cancer Institute")
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/12-embryology-photo-chapter.png", fullPage: false })
})

test("opens the manuscript and keeps reading controls functional", async ({ page }, testInfo) => {
  await page.goto("/")
  await expect(page.locator("main.opening-screen h1")).toContainText("بين العدم")
  await expect(page.getByRole("button", { name: "ابدأ الرحلة" })).toBeVisible()
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/01-opening-desktop.png", fullPage: false })
  if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: "output/playwright/02-opening-mobile.png", fullPage: false })

  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await expect(page.getByText(/لا كتاب معي ولا اسم دين/)).toBeVisible()
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).not.toContainText("الباب")
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).not.toContainText("الإنسان الذي خرج من الغابة")
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/06-chapter-reading-desktop.png", fullPage: false })

  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "احفظ الموضع" }).click()
  await expect(page.getByRole("button", { name: "محفوظ" })).toBeVisible()
  await page.getByRole("button", { name: "تكبير الخط" }).click()
  await expect(page.locator(".reading-body")).toHaveCSS("font-size", "23px")
  await page.getByRole("button", { name: "سمة ليلية" }).click()
  await expect(page.locator(".reader-shell")).toHaveAttribute("data-theme", "night")

  const firstParagraph = page.locator("#reader-article .manuscript-paragraph").first()
  await firstParagraph.evaluate((paragraph) => {
    const textNode = paragraph.firstChild
    if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return
    const range = document.createRange()
    range.setStart(textNode, 0)
    range.setEnd(textNode, Math.min(12, textNode.textContent?.length ?? 0))
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
  })
  await firstParagraph.dispatchEvent("mouseup")
  await page.getByRole("button", { name: /تمييز/ }).click()
  await expect(page.locator("#reader-article mark").first()).toBeVisible()

  await page.getByRole("button", { name: /الصفحة الأصلية/ }).first().click()
  const originalPage = page.locator(".source-dialog canvas")
  await expect(originalPage).toBeVisible()
  await expect.poll(() => originalPage.evaluate((canvas: HTMLCanvasElement) => canvas.width)).toBeGreaterThan(0)
  await page.getByRole("button", { name: "إغلاق الصفحة الأصلية" }).click()

  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "18")
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "19")
  await page.getByRole("button", { name: /الفصل التالي/ }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("سلسلة الأسباب: ماذا تقول الفيزياء عن البداية؟")
  await openReaderMobilePanel(page)
  await page.getByRole("button", { name: "فتح فهرس الفصول" }).click()
  await expect(page.locator(".sidebar-history")).toContainText("الإنسان الذي خرج من الغابة")
  await page.getByRole("button", { name: "إغلاق فهرس الفصول" }).click()
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).toHaveText(/^قبل أن أسأل الفلاسفة/u)
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).not.toContainText("سلسلة الأسباب")
  await openReaderMobilePanel(page)
  await page.locator(".reader-mobile-panel").getByRole("button", { name: "بحث في الكتاب" }).click()
  const search = page.getByRole("searchbox")
  await search.fill("الفيزياء")
  await expect(page.locator(".search-result").first()).toBeVisible()
  await page.locator(".search-result").filter({ hasText: "سلسلة الأسباب" }).first().click()
  await expect(page.locator("#reader-article h1")).toContainText("الفيزياء")

  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/08-search-results-desktop.png", fullPage: false })
})

test("journey map opens real chapter destinations and fits mobile", async ({ page }, testInfo) => {
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  await expect(page.getByText("يسير هذا الكتاب", { exact: false })).toBeVisible()
  const firstStage = page.locator(".stage-row").first()
  await firstStage.locator("button.stage-main").click()
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/03-journey-desktop.png", fullPage: true })
  const seventhStage = page.locator(".stage-row").nth(6)
  await seventhStage.locator("button.stage-main").click()
  await expect(seventhStage.locator(".chapter-group-label").first()).toHaveText("رحلة في الكون")
  if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: "output/playwright/04-journey-mobile-stage7.png", fullPage: false })
  const secondChapter = firstStage.locator('[data-chapter="chapter-2"]')
  await expect(secondChapter).toBeVisible()
  await secondChapter.click()
  await expect(page.locator("#reader-article h1")).toHaveText("سلسلة الأسباب: ماذا تقول الفيزياء عن البداية؟")
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).toHaveText(/^قبل أن أسأل الفلاسفة/u)
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).not.toContainText("سلسلة الأسباب")

  for (const width of [360, 375, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 850 : 980 })
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(noOverflow, `horizontal overflow at ${width}px`).toBeTruthy()
  }
  if (testInfo.project.name === "mobile-chromium") {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(700)
    await page.screenshot({ path: "output/playwright/09-mobile-reading-390.png", fullPage: false })
  }
})

test("bookmarks, highlights, settings, and history persist and can be removed", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "احفظ الموضع" }).click()
  await page.getByRole("button", { name: "تكبير الخط" }).click()
  await page.getByRole("button", { name: "سمة ليلية" }).click()

  const paragraph = page.locator("#reader-article .manuscript-paragraph").first()
  await paragraph.evaluate((element) => {
    const node = element.firstChild
    if (!node || node.nodeType !== Node.TEXT_NODE) return
    const range = document.createRange()
    range.setStart(node, 0)
    range.setEnd(node, Math.min(12, node.textContent?.length ?? 0))
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
  })
  await paragraph.dispatchEvent("mouseup")
  await page.getByRole("button", { name: /تمييز/ }).click()
  await expect(page.locator("#reader-article mark").first()).toBeVisible()

  await page.reload()
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await expect(page.getByRole("button", { name: "محفوظ" })).toBeVisible()
  await expect(page.locator(".reader-shell")).toHaveAttribute("data-theme", "night")
  await expect(page.locator(".reading-body")).toHaveCSS("font-size", "23px")
  const mark = page.locator("#reader-article mark").first()
  await expect(mark).toBeVisible()
  await mark.click()
  await expect(page.locator("#reader-article mark")).toHaveCount(0)
  await page.getByRole("button", { name: "محفوظ" }).click()
  await expect(page.getByRole("button", { name: "احفظ الموضع" })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("between-reading-highlights-v1") ?? "{}")?.["chapter-1"] ?? [])).toHaveLength(0)
})

test("search finds content in the final manuscript chunk and reports empty results", async ({ page }, testInfo) => {
  await page.goto("/")
  const openingSearch = page.getByRole("button", { name: "ابحث في الكتاب" })
  await openingSearch.click()
  const input = page.getByRole("searchbox")
  await expect(input).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "إغلاق البحث" })).toBeFocused()
  await page.keyboard.press("Shift+Tab")
  await expect(input).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(openingSearch).toBeFocused()
  await openingSearch.click()
  await input.fill("الاختيار لك")
  const lastChapterResult = page.locator(".search-result").filter({ hasText: "الكون يتكلّم، والاختيار لك" })
  await expect(lastChapterResult).toBeVisible({ timeout: 15_000 })
  await lastChapterResult.click()
  await expect(page.locator("#reader-article h1")).toHaveText("الكون يتكلّم، والاختيار لك")
  await expect(page.locator(".chapter-meta")).toContainText("445–447")

  await openReaderMobilePanel(page)
  await page.locator(".reader-mobile-panel").getByRole("button", { name: "بحث في الكتاب" }).click()
  await page.getByRole("searchbox").fill("عبارةلاوجودلهاعلىالإطلاق")
  await expect(page.getByText("لم تظهر نتائج لهذه العبارة.")).toBeVisible({ timeout: 8_000 })
})

test("chapter three ends before stage two and navigation follows the printed order", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  const stageOne = page.locator(".stage-row").first()
  await stageOne.locator("button.stage-main").click()
  await stageOne.locator('[data-chapter="chapter-3"]').click()
  await expect(page.locator("#reader-article h1")).toHaveText("اعتراضات على فكرة الخالق: أسئلة وأجوبة")
  await expect(page.locator(".chapter-meta")).toContainText("24–31")
  await expect(page.locator(".chapter-end-nav")).not.toBeVisible()
  for (let index = 0; index < 7; index += 1) await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "31")
  await page.getByRole("button", { name: /الفصل التالي/ }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("ركائز الإلحاد الثماني: نعرضها كما يقولها أصحابها ثم نزنها")
  await expect(page.locator(".chapter-meta")).toContainText("33–36")
  for (let index = 0; index < 3; index += 1) await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await page.getByRole("button", { name: /الفصل السابق/ }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("اعتراضات على فكرة الخالق: أسئلة وأجوبة")
})

test("Quran passages are styled distinctly and the source viewer follows the chapter page", async ({ page }, testInfo) => {
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  const stageFive = page.locator(".stage-row").nth(4)
  await stageFive.locator("button.stage-main").click()
  await stageFive.getByRole("button", { name: /التوحيد: جواب الإسلام/ }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("التوحيد: جواب الإسلام عن أسئلة الرحلة")
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect(page.locator(".quran-passage").first()).toBeVisible()
  await page.locator(".quran-passage").first().scrollIntoViewIfNeeded()
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/07-quran-reading-desktop.png", fullPage: false })

  await page.getByRole("button", { name: /الصفحة الأصلية/ }).first().click()
  await expect(page.locator(".source-dialog-head p")).toHaveText("النسخة المصوّرة · صفحة 131")
  const canvas = page.locator(".source-dialog canvas")
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width)).toBeGreaterThan(0)
  await expect(page.locator(".source-loading")).toBeHidden({ timeout: 15_000 })
  await page.getByRole("button", { name: "إغلاق الصفحة الأصلية" }).focus()
  await page.keyboard.press("Shift+Tab")
  await expect(page.locator(".source-dialog-foot button").last()).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "إغلاق الصفحة الأصلية" })).toBeFocused()
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/10-original-pdf-page-131.png", fullPage: false })
  await page.locator(".source-dialog-foot").getByRole("button", { name: "التالية" }).click()
  await expect(page.locator(".source-dialog-head p")).toHaveText("النسخة المصوّرة · صفحة 132")
  await expect(page.locator(".source-loading")).toBeHidden({ timeout: 15_000 })
  await page.locator(".source-dialog-foot button").first().click()
  await expect(page.locator(".source-dialog-head p")).toHaveText("النسخة المصوّرة · صفحة 131")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.locator(".page-folio button")).toBeFocused()
})

test("a failed manuscript chunk can be retried", async ({ page }) => {
  const chunkPattern = "**/pages-001.json*"
  await page.route(chunkPattern, (route) => route.abort())
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator(".content-error")).toBeVisible()
  await page.unroute(chunkPattern)
  await page.getByRole("button", { name: "أعد المحاولة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).toBeVisible()
})

test("a missing original PDF shows a useful fallback", async ({ page }) => {
  await page.route("**/__dev/source-manuscript.pdf", (route) => route.abort())
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await page.getByRole("button", { name: /الصفحة الأصلية/ }).first().click()
  await expect(page.getByText(/تعذّر عرض الصفحة الأصلية الآن/u)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole("link", { name: "نزّل ملف PDF المجاني" })).toBeVisible()
})

test("reading remains usable when local storage is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new Error("storage blocked") } })
  })
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "تكبير الخط" }).click()
  await expect(page.locator(".reading-body")).toHaveCSS("font-size", "23px")
  await page.getByRole("button", { name: "سمة ورقية" }).click()
  await expect(page.locator(".reader-shell")).toHaveAttribute("data-theme", "paper")
})

test("restores reading position after a reload", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await expect(page.locator("#reader-article .manuscript-paragraph").first()).toBeVisible()
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await expect.poll(() => page.evaluate(() => {
    const progress = JSON.parse(localStorage.getItem("between-reading-progress-v1") ?? "null")
    return progress?.ratio ?? 0
  })).toBeGreaterThan(0.2)
  await page.reload()
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  await expect(page.getByRole("button", { name: /عُد إلى موضعك/ })).toBeVisible()
  await page.getByRole("button", { name: /عُد إلى موضعك/ }).click()
  await expect(page.locator(".chapter-running-head strong")).toHaveText("الإنسان الذي خرج من الغابة")
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "19")
})

test("page turning follows RTL keyboard and horizontal swipe directions", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  const bookPage = page.locator(".book-page")
  await expect(bookPage).toHaveAttribute("data-page-number", "17")
  await bookPage.focus()
  await page.keyboard.press("ArrowLeft")
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "18")
  await page.keyboard.press("ArrowRight")
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "17")
  await page.locator(".book-page").evaluate((element) => {
    element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", clientX: 170, clientY: 260 }))
    element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch", clientX: 280, clientY: 263 }))
  })
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "18")
  await page.locator(".book-page").evaluate((element) => {
    element.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", clientX: 280, clientY: 260 }))
    element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch", clientX: 170, clientY: 263 }))
  })
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "17")
  await bookPage.dispatchEvent("wheel", { deltaX: -82, deltaY: 0 })
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "18")
  await bookPage.dispatchEvent("wheel", { deltaX: 82, deltaY: 0 })
  await expect(page.locator(".book-page")).toHaveAttribute("data-page-number", "17")

  // Vertical movement belongs to natural reading scroll, not page-turn gestures.
  await bookPage.dispatchEvent("wheel", { deltaY: 85 })
  await expect(bookPage).toHaveAttribute("data-page-number", "17")
  await bookPage.dispatchEvent("wheel", { deltaY: -85 })
  await expect(bookPage).toHaveAttribute("data-page-number", "17")
})

test("reading and the original PDF are free while physical copies use checkout", async ({ page }, testInfo) => {
  const publicPdf = await page.request.head("/downloads/between-nothing-and-certainty.pdf")
  expect(publicPdf.headers()["content-type"]).toContain("application/pdf")
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  await page.locator("#purchase").scrollIntoViewIfNeeded()
  await expect(page.locator("#purchase")).toContainText("٩٩٩")
  const purchaseCover = page.locator("#purchase .purchase-cover-wrap img")
  await expect.poll(() => purchaseCover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await purchaseCover.evaluate((image: HTMLImageElement) => image.decode())
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  if (testInfo.project.name === "desktop-chromium") await page.screenshot({ path: "output/playwright/11-purchase-desktop.png", fullPage: false })
  if (testInfo.project.name === "mobile-chromium") await page.screenshot({ path: "output/playwright/12-purchase-mobile.png", fullPage: false })
  await page.locator("#purchase").getByRole("button", { name: /اطلب نسختك الورقية/ }).click()
  await expect(page).toHaveURL(/\/checkout$/u)
  await expect(page.locator(".checkout-page")).toContainText("القراءة على الموقع وتنزيل PDF متاحان مجانًا")
  await expect(page.locator(".checkout-summary")).toContainText("٩٩٩")
  await expect(page.getByRole("button", { name: "تأكيد طلب النسخة الورقية" })).toBeEnabled()
})

test("the updated appendix is readable from the manuscript matter index", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "خريطة الرحلة" }).click()
  await page.getByRole("button", { name: /ملحقات إضافية/ }).click()
  await expect(page.locator("#reader-article")).toContainText("وساوس العقيدة")
  await expect(page.locator(".chapter-meta")).toContainText("460–463")
})

test("questions companion includes appendix questions and links back to the source", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "الرد على الشبهات" }).click()
  await expect(page.getByRole("heading", { name: "الرد على الشبهات." })).toBeVisible()
  await page.getByRole("button", { name: /ماذا أفعل مع وساوس العقيدة/ }).click()
  await expect(page.getByText(/يفرّق الملحق بين الشك الصادق/)).toBeVisible()
  await page.getByRole("button", { name: /افتح الملحق: ملحقات إضافية/ }).click()
  await expect(page.locator("#reader-article")).toContainText("وساوس العقيدة")
})

test("continuous reading mode and exact bookmark records work together", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "ابدأ الرحلة" }).click()
  await expect(page.locator("#reader-article h1")).toHaveText("الإنسان الذي خرج من الغابة")
  await page.getByRole("button", { name: "الصفحة التالية" }).last().click()
  await openReaderMobilePanel(page)
  await page.locator(".reader-tools-toggle").click()
  await page.getByRole("button", { name: "احفظ الموضع" }).click()
  const bookmark = await page.evaluate(() => JSON.parse(localStorage.getItem("between-bookmarks-v1") ?? "[]")[0])
  expect(bookmark.page).toBe(18)
  if (await page.locator(".reader-mobile-tools").isVisible()) {
    await openReaderMobilePanel(page)
    await page.locator(".reader-mobile-tools").getByRole("button", { name: "متصل" }).click()
  } else {
    await page.locator(".reading-mode-tools").getByRole("button", { name: "متصل" }).click()
  }
  await expect(page.locator(".reading-article")).toHaveClass(/reading-mode-continuous/)
  await expect(page.locator(".page-navigation")).toHaveCount(0)
})
