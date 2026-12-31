import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenText,
  ChevronDown,
  Command,
  Download,
  Headphones,
  Minus,
  PackageCheck,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react"
import { backMatter, chapterGroups, chapters, frontMatter, getStageChapters, stageOpenings, stages, stageSupplements, type BookSection, type Chapter, type Stage } from "./content/book"
import { estimateMinutes, getChapterBlocks, getPageBlocks, loadManuscript, loadPageRange, loadPageRanges, searchBook, type ManuscriptDocument, type ReadingBlock, type SearchHit } from "./content/reader"
import { getChapterMedia } from "./content/chapter-media"
import { ChapterVisual } from "./components/ChapterVisual"
import { ArabicAudioPlayer } from "./components/ArabicAudioPlayer"
import { questionChapters, questionSections, readerQuestions } from "./content/questions"

type View = "opening" | "journey" | "reader" | "questions" | "checkout" | "confirmation"
type Theme = "warm" | "paper" | "night"
type ProgressState = { chapterId: string; ratio: number; page?: number; updatedAt: number }
type ResumeRequest = { chapterId: string; ratio: number; page?: number }
type ReadingBookmark = { id: string; chapterId: string; page: number; label: string; blockKey?: string; createdAt: number }
type OrderConfirmation = {
  orderNumber: string
  productTitle: string
  quantity: number
  unitPriceEgp: number
  subtotalEgp: number
  deliveryFeeEgp: number | null
  totalEgp: number | null
  deliveryFeePending: boolean
  paymentMethod: "cash_on_delivery"
}

const pdfDownloadUrl = "/downloads/between-nothing-and-certainty.pdf"
const sourcePdfUrl = import.meta.env.DEV ? "/__dev/source-manuscript.pdf" : pdfDownloadUrl
const supportWhatsApp = "+201144999221"

const progressKey = "between-reading-progress-v1"
const bookmarksKey = "between-bookmarks-v1"
const historyKey = "between-reading-history-v1"
const highlightsKey = "between-reading-highlights-v1"
const settingsKey = "between-reading-settings-v1"
const completedKey = "between-completed-v1"

type ReadingSettings = { theme: Theme; fontSize: number; mode: "page" | "continuous"; lineHeight: number; width: "comfortable" | "wide" }

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function saveLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Reading remains available when browser persistence is blocked or full.
  }
}

function loadStringList(key: string) {
  const value = loadLocal<unknown>(key, [])
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
}

function loadBookmarks(): ReadingBookmark[] {
  const value = loadLocal<unknown>(bookmarksKey, [])
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (typeof item === "string") return [{ id: `${item}-legacy`, chapterId: item, page: 0, label: "علامة محفوظة", createdAt: 0 }]
    if (!item || typeof item !== "object") return []
    const bookmark = item as Partial<ReadingBookmark>
    if (typeof bookmark.id !== "string" || typeof bookmark.chapterId !== "string" || typeof bookmark.page !== "number") return []
    return [{
      id: bookmark.id,
      chapterId: bookmark.chapterId,
      page: bookmark.page,
      label: typeof bookmark.label === "string" ? bookmark.label : "علامة محفوظة",
      blockKey: typeof bookmark.blockKey === "string" ? bookmark.blockKey : undefined,
      createdAt: typeof bookmark.createdAt === "number" ? bookmark.createdAt : 0,
    }]
  })
}

function loadHighlights() {
  const value = loadLocal<unknown>(highlightsKey, {})
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return Object.fromEntries(Object.entries(value).flatMap(([chapterId, entries]) => [
    [chapterId, Array.isArray(entries) ? entries.filter((item): item is string => typeof item === "string") : []],
  ])) as Record<string, string[]>
}

function loadProgress(): ProgressState | null {
  const value = loadLocal<Partial<ProgressState> | null>(progressKey, null)
  if (!value || typeof value.chapterId !== "string" || !chapters.some((chapter) => chapter.id === value.chapterId)) return null
  const ratio = typeof value.ratio === "number" && Number.isFinite(value.ratio) ? Math.max(0, Math.min(1, value.ratio)) : 0
  return { chapterId: value.chapterId, ratio, updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : Date.now() }
}

function loadSettings(): ReadingSettings {
  const stored = loadLocal<Partial<ReadingSettings>>(settingsKey, {})
  const theme = stored.theme === "paper" || stored.theme === "night" ? stored.theme : "warm"
  const size = typeof stored.fontSize === "number" && Number.isFinite(stored.fontSize) ? stored.fontSize : 22
  return {
    theme,
    fontSize: Math.max(18, Math.min(32, size)),
    mode: stored.mode === "continuous" ? "continuous" : "page",
    lineHeight: typeof stored.lineHeight === "number" && Number.isFinite(stored.lineHeight) ? Math.max(1.7, Math.min(2.5, stored.lineHeight)) : 2.08,
    width: stored.width === "wide" ? "wide" : "comfortable",
  }
}

function stageFor(chapter: Chapter) {
  return stages.find((stage) => stage.id === chapter.stageId) ?? stages[0]
}

function formatNumber(value: number) {
  return String(value).padStart(2, "0")
}

function getExcerpt(blocks: ReadingBlock[], max = 250) {
  const first = blocks.find((block) => block.type === "paragraph" && block.text.length > 60 && !/^الباب\s/u.test(block.text))?.text ?? ""
  return first.length > max ? `${first.slice(0, max).trim()}…` : first
}

export default function App() {
  const [view, setView] = useState<View>(() => window.location.pathname === "/checkout" ? "checkout" : "opening")
  const [chapterId, setChapterId] = useState("chapter-1")
  const [pageIndex, setPageIndex] = useState(0)
  const [activeSection, setActiveSection] = useState<BookSection | null>(null)
  const [document, setDocument] = useState<ManuscriptDocument | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchCommitted, setSearchCommitted] = useState("")
  const [menuOpen, setMenuOpen] = useState(false)
  const [tocOpen, setTocOpen] = useState(false)
  const [sourceOpen, setSourceOpen] = useState(false)
  const [orderConfirmation, setOrderConfirmation] = useState<OrderConfirmation | null>(null)
  const [sourcePage, setSourcePage] = useState(1)
  const [theme, setTheme] = useState<Theme>(() => loadSettings().theme)
  const [fontSize, setFontSize] = useState(() => loadSettings().fontSize)
  const [readingMode, setReadingMode] = useState<"page" | "continuous">(() => loadSettings().mode)
  const [lineHeight, setLineHeight] = useState(() => loadSettings().lineHeight)
  const [readingWidth, setReadingWidth] = useState<"comfortable" | "wide">(() => loadSettings().width)
  const [bookmarks, setBookmarks] = useState<ReadingBookmark[]>(loadBookmarks)
  const [history, setHistory] = useState<string[]>(() => loadStringList(historyKey))
  const [completed, setCompleted] = useState<string[]>(() => loadStringList(completedKey))
  const [progress, setProgress] = useState<ProgressState | null>(loadProgress)
  const [resumeRequest, setResumeRequest] = useState<ResumeRequest | null>(null)
  const [highlights, setHighlights] = useState<Record<string, string[]>>(loadHighlights)
  const [selection, setSelection] = useState("")
  const [searchMatch, setSearchMatch] = useState("")
  const articleRef = useRef<HTMLElement | null>(null)
  const checkoutReturnView = useRef<View>("opening")
  const chapter = chapters.find((item) => item.id === chapterId) ?? chapters[0]
  const stage = stageFor(chapter)
  const chapterIndex = chapters.findIndex((item) => item.id === chapter.id)
  const previousChapter = chapters[chapterIndex - 1]
  const nextChapter = chapters[chapterIndex + 1]
  const visibleRange = activeSection ? [activeSection.startPage, activeSection.endPage] as const : [chapter.startPage, chapter.endPage] as const
  const visiblePageNumbers = useMemo(() => new Set(document?.pages.map((page) => page.number) ?? []), [document])
  const contentReady = !!document && Array.from({ length: visibleRange[1] - visibleRange[0] + 1 }, (_, index) => visibleRange[0] + index).every((number) => visiblePageNumbers.has(number))
  const readingDocument = contentReady ? document : null

  useEffect(() => {
    if (view !== "reader" && view !== "journey" && !searchOpen) return
    let mounted = true
    if (searchOpen) setSearchLoading(true)
    const request = searchOpen
      ? loadManuscript()
      : view === "journey"
        ? loadPageRanges(stages.map((item) => [item.introPage, item.introPage]))
        : activeSection
          ? loadPageRange(activeSection.startPage, activeSection.endPage)
          : loadPageRange(chapter.startPage, chapter.endPage)
    request.then((loaded) => {
      if (mounted) {
        setLoadError(false)
        setDocument((current) => {
          const pages = new Map([...(current?.pages ?? []), ...loaded.pages].map((page) => [page.number, page]))
          return { ...loaded, pages: Array.from(pages.values()).sort((a, b) => a.number - b.number) }
        })
        if (searchOpen) setSearchLoading(false)
      }
    }).catch(() => {
      if (mounted) {
        setLoadError(true)
        if (searchOpen) setSearchLoading(false)
      }
    })
    return () => { mounted = false }
  }, [view, searchOpen, activeSection?.startPage, activeSection?.endPage, chapter.startPage, chapter.endPage, loadAttempt])

  useEffect(() => {
    saveLocal(bookmarksKey, bookmarks)
  }, [bookmarks])

  useEffect(() => {
    saveLocal(historyKey, history.slice(0, 8))
  }, [history])

  useEffect(() => {
    saveLocal(highlightsKey, highlights)
  }, [highlights])

  useEffect(() => {
    saveLocal(settingsKey, { theme, fontSize, mode: readingMode, lineHeight, width: readingWidth })
  }, [theme, fontSize, readingMode, lineHeight, readingWidth])

  useEffect(() => {
    const onScroll = () => {
      documentRootStyle("--scene-drift", `${Math.min(window.scrollY * 0.13, 92)}px`)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        navigateSearch()
      }
    }
    window.addEventListener("keydown", onShortcut)
    return () => window.removeEventListener("keydown", onShortcut)
  }, [])

  useEffect(() => {
    if (view !== "reader") return
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }, [chapter.id, view])

  useEffect(() => {
    if (!resumeRequest || view !== "reader" || activeSection || chapter.id !== resumeRequest.chapterId || !contentReady) return
    const pageCount = Math.max(1, visibleRange[1] - visibleRange[0] + 1)
    setPageIndex(typeof resumeRequest.page === "number"
      ? Math.max(0, Math.min(pageCount - 1, resumeRequest.page - visibleRange[0]))
      : Math.round(resumeRequest.ratio * Math.max(0, pageCount - 1)))
    setResumeRequest(null)
  }, [resumeRequest, view, activeSection, chapter.id, contentReady])

  useEffect(() => {
    if (!searchOpen) return
    const timeout = window.setTimeout(() => setSearchCommitted(searchQuery.trim()), 180)
    return () => window.clearTimeout(timeout)
  }, [searchQuery, searchOpen])

  const blocks = useMemo(() => readingDocument
    ? activeSection ? getPageBlocks(readingDocument, activeSection.startPage, activeSection.endPage) : getChapterBlocks(readingDocument, chapter)
    : [], [readingDocument, chapter, activeSection])
  const wordCount = useMemo(() => blocks.reduce((sum, block) => sum + block.text.split(/\s+/).length, 0), [blocks])
  const searchResults = useMemo(() => document && searchCommitted.length > 1 ? searchBook(document, searchCommitted) : [], [document, searchCommitted])
  const savedChapter = progress ? chapters.find((item) => item.id === progress.chapterId) : undefined
  const readerPageCount = Math.max(1, visibleRange[1] - visibleRange[0] + 1)
  const currentReadingProgress = activeSection || readerPageCount <= 1 ? 0 : Math.min(1, pageIndex / (readerPageCount - 1))

  function openChapter(next: Chapter, resumeRatio = 0) {
    setActiveSection(null)
    setChapterId(next.id)
    setPageIndex(0)
    setView("reader")
    setSearchOpen(false)
    setMenuOpen(false)
    setTocOpen(false)
    setSourceOpen(false)
    setSelection("")
    setSearchMatch("")
    setHistory((current) => [next.id, ...current.filter((item) => item !== next.id)].slice(0, 8))
    setResumeRequest(resumeRatio > 0 ? { chapterId: next.id, ratio: Math.max(0, Math.min(1, resumeRatio)) } : null)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openSearchHit(hit: SearchHit) {
    setSearchMatch(hit.query)
    setSearchOpen(false)
    setMenuOpen(false)
    setTocOpen(false)
    setSourceOpen(false)
    setSelection("")
    if (hit.chapter) {
      setActiveSection(null)
      setChapterId(hit.chapter.id)
      setPageIndex(Math.max(0, Math.min(hit.chapter.endPage - hit.chapter.startPage, hit.page - hit.chapter.startPage)))
      setView("reader")
      setHistory((current) => [hit.chapter!.id, ...current.filter((item) => item !== hit.chapter!.id)].slice(0, 8))
    } else if (hit.section) {
      openSection(hit.section)
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openSection(section: BookSection) {
    const stageChapters = section.stageId ? getStageChapters(section.stageId) : []
    const context = [...stageChapters].reverse().find((item) => item.startPage <= section.startPage) ?? chapters[0]
    setChapterId(context.id)
    setPageIndex(0)
    setActiveSection(section)
    setView("reader")
    setSearchOpen(false)
    setMenuOpen(false)
    setTocOpen(false)
    setSourceOpen(false)
    setSelection("")
    setResumeRequest(null)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openBookmark(bookmark: ReadingBookmark) {
    const saved = chapters.find((item) => item.id === bookmark.chapterId)
    if (!saved) return
    setActiveSection(null)
    setChapterId(saved.id)
    setPageIndex(Math.max(0, Math.min(saved.endPage - saved.startPage, bookmark.page - saved.startPage)))
    setView("reader")
    setSearchOpen(false)
    setMenuOpen(false)
    setTocOpen(false)
    setSourceOpen(false)
    setSearchMatch("")
    setHistory((current) => [saved.id, ...current.filter((item) => item !== saved.id)].slice(0, 8))
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function changeReadingPage(nextIndex: number) {
    const pageCount = Math.max(1, visibleRange[1] - visibleRange[0] + 1)
    const boundedIndex = Math.min(pageCount - 1, Math.max(0, nextIndex))
    setPageIndex(boundedIndex)
    if (activeSection) return
    const ratio = pageCount <= 1 ? 0 : boundedIndex / (pageCount - 1)
    const next = { chapterId: chapter.id, ratio, page: visibleRange[0] + boundedIndex, updatedAt: Date.now() }
    setProgress(next)
    saveLocal(progressKey, next)
    if (boundedIndex === pageCount - 1) {
      setCompleted((old) => {
        if (old.includes(chapter.id)) return old
        const updated = [...old, chapter.id]
        saveLocal(completedKey, updated)
        return updated
      })
    }
  }

  function openPurchase() {
    checkoutReturnView.current = view === "checkout" || view === "confirmation" ? "opening" : view
    window.history.pushState({ betweenView: "checkout" }, "", "/checkout")
    setOrderConfirmation(null)
    setView("checkout")
    setMenuOpen(false)
  }

  function closeCheckout() {
    window.history.replaceState(null, "", "/")
    setView(checkoutReturnView.current)
  }

  function orderCreated(order: OrderConfirmation) {
    setOrderConfirmation(order)
    window.history.replaceState({ betweenView: "confirmation" }, "", "/order-confirmation")
    setView("confirmation")
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === "/checkout") setView("checkout")
      else if (view === "checkout") setView(checkoutReturnView.current)
      else if (view === "confirmation") setView("opening")
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [view])

  function openJourney() {
    setView("journey")
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openQuestions() {
    setView("questions")
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function toggleBookmark() {
    const page = visibleRange[0] + pageIndex
    setBookmarks((current) => {
      const existing = current.find((item) => item.chapterId === chapter.id && item.page === page)
      return existing
        ? current.filter((item) => item.id !== existing.id)
        : [...current, {
          id: `bookmark-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          chapterId: chapter.id,
          page,
          label: `الفصل ${formatNumber(chapter.number)} · ص ${page}`,
          blockKey: `${page}-0`,
          createdAt: Date.now(),
        }]
    })
  }

  function increaseFont(delta: number) {
    setFontSize((size) => Math.min(32, Math.max(18, size + delta)))
  }

  function captureSelection() {
    const activeSelection = window.getSelection()
    const selected = activeSelection?.toString().trim() ?? ""
    const anchor = activeSelection?.anchorNode ?? null
    const range = activeSelection?.rangeCount ? activeSelection.getRangeAt(0) : null
    const blockSelector = ".manuscript-paragraph, .manuscript-heading, .quran-passage, .reflection-block"
    const start = range?.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer as Element : range?.startContainer.parentElement
    const end = range?.endContainer.nodeType === Node.ELEMENT_NODE ? range.endContainer as Element : range?.endContainer.parentElement
    if (selected.length > 2 && articleRef.current?.contains(anchor) && start?.closest(blockSelector) === end?.closest(blockSelector)) setSelection(selected)
  }

  function saveHighlight() {
    if (!selection) return
    setHighlights((current) => ({ ...current, [chapter.id]: current[chapter.id]?.includes(selection) ? current[chapter.id] : [...(current[chapter.id] ?? []), selection] }))
    setSelection("")
    window.getSelection()?.removeAllRanges()
  }

  function removeHighlight(value: string) {
    setHighlights((current) => ({ ...current, [chapter.id]: (current[chapter.id] ?? []).filter((item) => item !== value) }))
  }

  async function copySelection() {
    if (!selection) return
    try {
      await navigator.clipboard.writeText(selection)
    } catch {
      const temporary = documentRoot().createElement("textarea")
      temporary.value = selection
      temporary.style.position = "fixed"
      temporary.style.opacity = "0"
      documentRoot().body.appendChild(temporary)
      temporary.select()
      documentRoot().execCommand("copy")
      temporary.remove()
    }
    setSelection("")
  }

  function navigateSearch() {
    setSearchOpen(true)
    setSearchLoading(true)
    setLoadError(false)
    setSearchQuery("")
    setSearchCommitted("")
  }

  return (
    <div className={`experience theme-${theme}`}>
      {view === "opening" && (
        <Opening
          onStart={() => openChapter(chapters[0])}
          onJourney={openJourney}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onQuestions={openQuestions}
        />
      )}

      {view === "journey" && (
        <Journey
          document={document}
          loadError={loadError}
          completed={completed}
          bookmarks={bookmarks}
          progress={progress}
          onOpen={openChapter}
          onOpenSection={openSection}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onQuestions={openQuestions}
          onHome={() => setView("opening")}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onOpenBookmark={openBookmark}
          onRemoveBookmark={(id) => setBookmarks((current) => current.filter((bookmark) => bookmark.id !== id))}
          onRetry={() => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1) }}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      {view === "reader" && (
        <Reader
          chapter={chapter}
          activeSection={activeSection}
          articleRef={articleRef}
          stage={stage}
          blocks={blocks}
          wordCount={wordCount}
          previousChapter={previousChapter}
          nextChapter={nextChapter}
          chapters={chapters}
          bookmarks={bookmarks}
          highlights={highlights[chapter.id] ?? []}
          searchMatch={searchMatch}
          fontSize={fontSize}
          theme={theme}
          progress={currentReadingProgress}
          pageIndex={pageIndex}
          onPageChange={changeReadingPage}
          history={history}
          document={readingDocument}
          loadingError={loadError && !contentReady}
          onOpen={openChapter}
          onOpenSection={openSection}
          onBookmark={toggleBookmark}
          onFontChange={increaseFont}
          readingMode={readingMode}
          onReadingMode={setReadingMode}
          lineHeight={lineHeight}
          onLineHeight={setLineHeight}
          readingWidth={readingWidth}
          onReadingWidth={setReadingWidth}
          onQuestions={openQuestions}
          onTheme={setTheme}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onHome={() => setView("opening")}
          onJourney={openJourney}
          onCaptureSelection={captureSelection}
          onSource={(page) => { setSourcePage(page); setSourceOpen(true) }}
          onRemoveHighlight={removeHighlight}
          onRetry={() => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1) }}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          tocOpen={tocOpen}
          setTocOpen={setTocOpen}
        />
      )}

      {view === "questions" && (
        <QuestionLibrary
          onHome={() => setView("opening")}
          onJourney={openJourney}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onOpenChapter={openChapter}
          onOpenSection={openSection}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      {view === "checkout" && <CheckoutPage onBack={closeCheckout} onCreated={orderCreated} />}

      {view === "confirmation" && orderConfirmation && <OrderConfirmationPage order={orderConfirmation} onRead={() => openChapter(chapters[0])} onJourney={openJourney} />}

      {searchOpen && (
        <SearchDialog
          query={searchQuery}
          committed={searchCommitted}
          results={searchResults}
          loading={searchLoading}
          failed={loadError}
          onQuery={setSearchQuery}
          onClose={() => setSearchOpen(false)}
          onOpen={openSearchHit}
          onRetry={() => { setLoadError(false); setSearchLoading(true); setLoadAttempt((attempt) => attempt + 1) }}
        />
      )}

      {sourceOpen && (
        <SourceViewer
          page={sourcePage}
          startPage={activeSection?.startPage ?? chapter.startPage}
          endPage={activeSection?.endPage ?? chapter.endPage}
          onPage={setSourcePage}
          onClose={() => setSourceOpen(false)}
        />
      )}

      {selection && view === "reader" && (
        <div className="selection-tools" role="toolbar" aria-label="إجراءات النص المحدد">
          <button type="button" onClick={saveHighlight}><Sparkles size={15} /> تمييز</button>
          <button type="button" onClick={copySelection}><span className="quote-mark">“</span> نسخ</button>
          <button type="button" className="selection-close" aria-label="إغلاق" onClick={() => setSelection("")}><X size={15} /></button>
        </div>
      )}
    </div>
  )
}

function Opening({ onStart, onJourney, onSearch, onPurchase, onQuestions }: { onStart: () => void; onJourney: () => void; onSearch: () => void; onPurchase: () => void; onQuestions: () => void }) {
  return (
    <main className="opening-screen" dir="rtl">
      <div className="opening-sky" aria-hidden="true" />
      <div className="opening-art" aria-hidden="true"><img src="/assets/photos/opening-forest-1600.webp" srcSet="/assets/photos/opening-forest-800.webp 800w, /assets/photos/opening-forest-1600.webp 1600w" sizes="100vw" alt="" fetchPriority="high" decoding="async" /></div>
      <div className="opening-vignette" aria-hidden="true" />
      <button className="opening-search" type="button" onClick={onSearch} aria-label="ابحث في الكتاب"><Search size={18} /><span>بحث في الكتاب</span></button>
      <div className="opening-content">
        <div className="title-rule"><span /></div>
        <h1>بين العدم<br /><em>واليقين</em></h1>
        <p className="opening-subtitle">رحلة عقل من العدم إلى اليقين</p>
        <div className="opening-question">
          <span className="question-line" />
          <p aria-label="لماذا يوجد شيء بدل لا شيء؟">لماذا يوجد شيء<br />بدل لا شيء؟</p>
        </div>
        <button className="begin-button" type="button" aria-label="ابدأ الرحلة مجانًا" onClick={onStart}>
          <span>ابدأ الرحلة مجانًا</span>
          <ArrowLeft size={19} strokeWidth={1.5} />
        </button>
        <div className="opening-secondary-actions">
          <a className="opening-download" href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} /> تنزيل الكتاب كاملًا مجانًا</a>
          <button className="opening-purchase" type="button" onClick={onPurchase}>اطلب النسخة الورقية <span>٩٩٩ ج.م</span></button>
          <button className="opening-purchase" type="button" onClick={onQuestions}>ماذا لو سألت؟</button>
        </div>
        <div className="opening-signature"><span>لؤي الدين</span><span className="signature-dot" /><span>الطبعة الأولى · ٢٠٢٧</span></div>
      </div>
      <button className="journey-peek" type="button" onClick={onJourney}>
        <ArrowDown size={16} strokeWidth={1.4} />
        <span>خريطة الرحلة</span>
      </button>
      <div className="opening-coordinate" aria-hidden="true">٠١ <span>—</span> ٠٨</div>
    </main>
  )
}

function SiteNav({ active, onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onMenu, menuOpen = false }: {
  active: "journey" | "reader" | "questions"; onHome: () => void; onJourney: () => void; onRead: () => void; onQuestions: () => void; onSearch: () => void; onPurchase: () => void; onMenu: () => void; menuOpen?: boolean
}) {
  return (
    <header className="site-nav" dir="rtl">
      <button className="wordmark" type="button" onClick={onHome} aria-label="العودة إلى البداية">
        <span className="wordmark-glyph">ب</span>
        <span>بين العدم واليقين</span>
      </button>
      <nav className="desktop-nav" aria-label="التنقل الرئيسي">
        <button type="button" className={active === "journey" ? "active" : ""} onClick={onJourney}>الرحلة</button>
        <button type="button" className={active === "reader" ? "active" : ""} onClick={onRead}>اقرأ الكتاب</button>
        <button type="button" className={active === "questions" ? "active" : ""} onClick={onQuestions}>ماذا لو سألت؟</button>
      </nav>
      <div className="nav-actions">
        <button type="button" className="purchase-nav-action" onClick={onPurchase}>النسخة الورقية <span>٩٩٩ ج.م</span></button>
        <button type="button" className="nav-search" onClick={onSearch}><Search size={16} /><span>ابحث في الكتاب</span><kbd>⌘ K</kbd></button>
        <button type="button" className="mobile-menu-trigger" onClick={onMenu} aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={menuOpen} aria-controls="mobile-navigation"><Command size={19} /></button>
      </div>
    </header>
  )
}

function Journey({ document, loadError, completed, bookmarks, progress, onOpen, onOpenSection, onSearch, onPurchase, onQuestions, onHome, onRead, onOpenBookmark, onRemoveBookmark, onRetry, menuOpen, setMenuOpen }: {
  document: ManuscriptDocument | null; loadError: boolean; completed: string[]; bookmarks: ReadingBookmark[]; progress: ProgressState | null
  onOpen: (chapter: Chapter, ratio?: number) => void; onOpenSection: (section: BookSection) => void; onSearch: () => void; onPurchase: () => void; onQuestions: () => void; onHome: () => void; onRead: () => void; onOpenBookmark: (bookmark: ReadingBookmark) => void; onRemoveBookmark: (id: string) => void; onRetry: () => void; menuOpen: boolean; setMenuOpen: (value: boolean) => void
}) {
  const resume = progress ? chapters.find((chapter) => chapter.id === progress.chapterId) : undefined
  return (
    <main className="journey-page" dir="rtl">
      <SiteNav active="journey" onHome={onHome} onJourney={() => window.scrollTo({ top: 0, behavior: "smooth" })} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} onJourney={() => setMenuOpen(false)} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} />}
      <section className="journey-heading">
        <div className="journey-heading-copy">
          <p className="section-kicker"><span className="kicker-rule" /> فهرس الطريق</p>
          <h1>يسير هذا الكتاب<br /><em>في ثماني مراحل.</em></h1>
          <p className="journey-intro">هذا كتاب رحلة، لا كتاب جدل. وهو رحلة بين إنسان وآلة تبحث فيها عن الحقيقة، تبدأ من العدم وتنتهي إلى اليقين.</p>
          <div className="journey-count"><span>٨</span><span className="count-divider" /><span>مراحل متصلة</span><span className="count-divider" /><span>٧٠ فصلًا</span></div>
          <div className="journey-access-actions">
            <button type="button" onClick={onRead}>اقرأ الكتاب مجانًا <ArrowLeft size={15} /></button>
            <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} /> نزّل PDF كاملًا</a>
          </div>
        </div>
        <div className="journey-orbit" aria-hidden="true"><span className="orbit-ring ring-one" /><span className="orbit-ring ring-two" /><span className="orbit-point" /><span className="orbit-core" /></div>
      </section>

      {resume && (
        <button className="resume-strip" type="button" onClick={() => onOpen(resume, progress?.ratio ?? 0)}>
          <span className="resume-mark"><BookOpenText size={17} /></span>
          <span className="resume-copy"><small>عُد إلى موضعك</small><strong>{resume.title}</strong></span>
          <span className="resume-progress"><span style={{ width: `${Math.max(7, (progress?.ratio ?? 0) * 100)}%` }} /></span>
          <span className="resume-link">تابع <ArrowLeft size={15} /></span>
        </button>
      )}

      <section className="stage-list" aria-label="مراحل الكتاب">
        <div className="stage-list-heading"><span>مسار القراءة</span><span>الفصول والموضع</span></div>
        {stages.map((item, index) => {
          const stageChapters = getStageChapters(item.id)
          const readCount = stageChapters.filter((chapter) => completed.includes(chapter.id)).length
          const firstChapter = stageChapters[0]
          const intro = document ? getPageBlocks(document, item.introPage, item.introPage) : []
          const excerpt = getExcerpt(intro, 225)
          const opening = stageOpenings.find((section) => section.stageId === item.id)!
          const supplement = stageSupplements.filter((section) => section.stageId === item.id)
          return (
            <StageRow
              key={item.id}
              stage={item}
              index={index}
              chaptersInStage={stageChapters}
              completedCount={readCount}
              excerpt={excerpt}
              opening={opening}
              supplements={supplement}
              onOpen={() => onOpen(firstChapter)}
              onOpenChapter={onOpen}
              onOpenSection={onOpenSection}
               bookmarkedIds={bookmarks.map((bookmark) => bookmark.chapterId)}
              completedIds={completed}
            />
          )
        })}
        {loadError && <p className="content-error">تعذّر تحميل نص المخطوط. <button type="button" onClick={onRetry}>أعد المحاولة</button></p>}
      </section>

      {bookmarks.length > 0 && <section className="bookmark-shelf" aria-label="علاماتك المحفوظة">
        <div className="matter-heading"><span>مواضعك المحفوظة</span><span>{formatNumber(bookmarks.length)} علامات</span></div>
        <div className="bookmark-list">{bookmarks.slice().reverse().map((bookmark) => <div className="bookmark-row" key={bookmark.id}><button type="button" onClick={() => onOpenBookmark(bookmark)}><Bookmark size={15} /> <span>{bookmark.label}</span><ArrowLeft size={13} /></button><button type="button" className="bookmark-remove" onClick={() => onRemoveBookmark(bookmark.id)} aria-label={`حذف ${bookmark.label}`}><X size={14} /></button></div>)}</div>
      </section>}

      <PurchaseSection onPurchase={onPurchase} />

      <section className="book-matter">
        <div className="matter-heading"><span>قبل الطريق وبعده</span><span>مداخل وملاحق المخطوط</span></div>
        <div className="matter-columns">
          <div className="matter-group"><h2>مداخل الكتاب</h2>{frontMatter.map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}><span>{section.title}</span><small>ص {section.startPage}</small><ArrowLeft size={14} /></button>)}</div>
          <div className="matter-group"><h2>ملاحق وختام</h2>{backMatter.map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}><span>{section.title}</span><small>ص {section.startPage}</small><ArrowLeft size={14} /></button>)}</div>
        </div>
      </section>

      <footer className="journey-footer">
        <span>بين العدم واليقين</span><span>لؤي الدين · ٢٠٢٧</span>
        <button type="button" onClick={onRead}>ابدأ القراءة <ArrowLeft size={15} /></button>
      </footer>
    </main>
  )
}

function StageRow({ stage, index, chaptersInStage, completedCount, excerpt, opening, supplements, onOpen, onOpenChapter, onOpenSection, bookmarkedIds, completedIds }: {
  stage: Stage; index: number; chaptersInStage: Chapter[]; completedCount: number; excerpt: string; opening: BookSection
  supplements: typeof stageSupplements; onOpen: () => void; onOpenChapter: (chapter: Chapter) => void; onOpenSection: (section: BookSection) => void; bookmarkedIds: string[]; completedIds: string[]
}) {
  const [expanded, setExpanded] = useState(false)
  const pct = chaptersInStage.length ? (completedCount / chaptersInStage.length) * 100 : 0
  return (
    <article className={`stage-row atmosphere-${stage.atmosphere} ${expanded ? "expanded" : ""}`}>
      <div className="stage-rail"><span className="stage-number">{formatNumber(stage.id)}</span><span className="rail-line" /><span className="stage-end-mark" /></div>
      <button className="stage-main" type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
        <span className="stage-copy">
          <span className="stage-meta"><span>المرحلة {formatNumber(stage.id)}</span><span className="meta-dot" /><span>{chaptersInStage.length} فصول</span></span>
          <span className="stage-title">{stage.title}</span>
          <span className="stage-excerpt">{excerpt || "تُحمّل مقدمة المرحلة من المخطوط الأصلي…"}</span>
        </span>
        <span className="stage-progress-side">
          <span className="stage-progress-numbers"><span>{formatNumber(completedCount)}</span><span className="progress-slash">/</span><span>{formatNumber(chaptersInStage.length)}</span></span>
          <span className="stage-track"><span style={{ width: `${pct}%` }} /></span>
        </span>
        <span className="stage-chevron"><ChevronDown size={18} strokeWidth={1.3} /></span>
      </button>
      {expanded && (
        <div className="stage-expanded">
          <div className="stage-expanded-top">
            <p>{stage.subtitle}</p>
            <div className="stage-expanded-actions">
              <button type="button" onClick={() => onOpenSection(opening)}>اقرأ مدخل المرحلة <small>ص {opening.startPage}</small> <ArrowLeft size={15} /></button>
              <button type="button" onClick={onOpen}>ابدأ من الفصل الأول <ArrowLeft size={15} /></button>
            </div>
          </div>
          <ol className="chapter-list">
            {chaptersInStage.map((chapter) => {
              const group = chapterGroups.find((item) => item.stageId === stage.id && item.firstChapter === chapter.number)
              return <Fragment key={chapter.id}>
                {group && <li className="chapter-group-label">{group.title}</li>}
                <li className={completedIds.includes(chapter.id) ? "chapter-done" : ""}>
                  <span className="chapter-list-number">{formatNumber(chapter.number)}</span>
                  <button type="button" data-chapter={chapter.id} onClick={() => onOpenChapter(chapter)}>{chapter.title}{chapter.subject && <small>{chapter.subject}</small>}</button>
                  {bookmarkedIds.includes(chapter.id) && <span className="chapter-mark" aria-label="محفوظ" />}
                </li>
              </Fragment>
            })}
          </ol>
          {supplements.length > 0 && <div className="supplement-list">{supplements.map((item) => <button type="button" key={item.id} onClick={() => onOpenSection(item)}><span className="supplement-dash" />{item.title}<small>ص {item.startPage}</small><ArrowLeft size={14} /></button>)}</div>}
        </div>
      )}
      <span className="stage-index-ghost" aria-hidden="true">{formatNumber(index + 1)}</span>
    </article>
  )
}

function PurchaseSection({ onPurchase }: { onPurchase: () => void }) {
  return (
    <section className="purchase-section" id="purchase" aria-labelledby="purchase-title">
      <div className="purchase-cover-wrap"><img src="/assets/photos/open-book-1600.webp" srcSet="/assets/photos/open-book-800.webp 800w, /assets/photos/open-book-1600.webp 1600w" sizes="(max-width: 780px) 84vw, 370px" alt="كتاب مفتوح في إضاءة هادئة" loading="lazy" decoding="async" /><span>القراءة على الورق</span></div>
      <div className="purchase-copy">
        <p className="section-kicker"><span className="kicker-rule" /> نسخة مطبوعة تصلك إلى باب البيت</p>
        <h2 id="purchase-title">بين العدم<br /><em>واليقين</em></h2>
        <p className="purchase-subtitle">رحلة عقل من العدم إلى اليقين</p>
        <p className="purchase-description">من سؤال الوجود الأول، إلى العلم والعقل، ثم سؤال الخالق والرسالة، فالإسلام والقرآن. اقرأ الكتاب كاملًا أو نزّل ملفه الأصلي مجانًا؛ وإن رغبت في نسخة مطبوعة، تصلك إلى عنوانك مقابل ٩٩٩ جنيهًا مصريًا.</p>
        <div className="purchase-author"><span>المؤلف</span><strong>لؤي الدين</strong><span className="purchase-dot" /><span>القراءة وملف PDF مجانًا</span></div>
        <div className="purchase-offer"><div><span>النسخة الورقية</span><strong>٩٩٩ <small>جنيه مصري</small></strong></div><button type="button" onClick={onPurchase}>اطلب نسختك الورقية <ArrowLeft size={17} /></button></div>
        <a className="purchase-free-download" href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} /> تنزيل النسخة الرقمية مجانًا</a>
      </div>
      <span className="purchase-orbit" aria-hidden="true" />
    </section>
  )
}

function Reader({ chapter, activeSection, articleRef, stage, blocks, wordCount, previousChapter, nextChapter, chapters: allChapters, bookmarks, highlights, searchMatch, fontSize, theme, progress, pageIndex, onPageChange, history, document: manuscript, loadingError, onOpen, onOpenSection, onBookmark, onFontChange, readingMode, onReadingMode, lineHeight, onLineHeight, readingWidth, onReadingWidth, onQuestions, onTheme, onSearch, onPurchase, onHome, onJourney, onCaptureSelection, onSource, onRemoveHighlight, onRetry, menuOpen, setMenuOpen, tocOpen, setTocOpen }: {
  chapter: Chapter; activeSection: BookSection | null; articleRef: React.RefObject<HTMLElement | null>; stage: Stage; blocks: ReadingBlock[]; wordCount: number; previousChapter?: Chapter; nextChapter?: Chapter; chapters: Chapter[]
  bookmarks: ReadingBookmark[]; highlights: string[]; searchMatch: string; fontSize: number; theme: Theme; progress: number; history: string[]; document: ManuscriptDocument | null; loadingError: boolean
  pageIndex: number; onPageChange: (index: number) => void
  onOpen: (chapter: Chapter, ratio?: number) => void; onOpenSection: (section: BookSection) => void; onBookmark: () => void; onFontChange: (delta: number) => void; readingMode: "page" | "continuous"; onReadingMode: (mode: "page" | "continuous") => void; lineHeight: number; onLineHeight: (value: number) => void; readingWidth: "comfortable" | "wide"; onReadingWidth: (value: "comfortable" | "wide") => void; onQuestions: () => void; onTheme: (theme: Theme) => void
  onSearch: () => void; onPurchase: () => void; onHome: () => void; onJourney: () => void; onCaptureSelection: () => void; onSource: (page: number) => void
  onRemoveHighlight: (value: string) => void; onRetry: () => void
  menuOpen: boolean; setMenuOpen: (value: boolean) => void; tocOpen: boolean; setTocOpen: (value: boolean) => void
}) {
  const historyChapters = history.map((id) => allChapters.find((item) => item.id === id)).filter((item): item is Chapter => Boolean(item)).slice(0, 4)
  const allStageChapters = getStageChapters(stage.id)
  const displayTitle = activeSection?.title ?? chapter.title
  const activeStage = activeSection?.stageId ? stages.find((item) => item.id === activeSection.stageId) ?? stage : stage
  const startPage = activeSection?.startPage ?? chapter.startPage
  const endPage = activeSection?.endPage ?? chapter.endPage
  const pageCount = Math.max(1, endPage - startPage + 1)
  const currentIndex = Math.min(pageCount - 1, Math.max(0, pageIndex))
  const currentPage = startPage + currentIndex
  const sourceButtonPage = currentPage
  const currentBlocks = blocks.flatMap((block, sourceIndex) => block.page === currentPage ? [{ block, sourceIndex }] : [])
  const isFirstPage = currentIndex === 0
  const isLastPage = currentIndex === pageCount - 1
  const sourceViewerAvailable = true
  const [audioOpen, setAudioOpen] = useState(false)
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null)
  const [turnDirection, setTurnDirection] = useState<"next" | "previous">("next")
  const pointerStart = useRef<{ x: number; y: number; pageTop: number; pageBottom: number } | null>(null)
  const restorePageFocus = useRef(false)
  useEffect(() => {
    if (!restorePageFocus.current) return
    restorePageFocus.current = false
    articleRef.current?.querySelector<HTMLElement>(".book-page")?.focus({ preventScroll: true })
  }, [currentPage, articleRef])
  useEffect(() => {
    setAudioOpen(false)
    setActiveAudioKey(null)
  }, [chapter.id])
  const goToPage = (index: number, direction: "next" | "previous") => {
    if (index < 0 || index >= pageCount || index === currentIndex) return
    setTurnDirection(direction)
    onPageChange(index)
  }
  const navigatePage = (direction: "next" | "previous", verticalEdge = false) => {
    const nextIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (nextIndex >= 0 && nextIndex < pageCount) {
      const pageElement = articleRef.current?.querySelector<HTMLElement>(".book-page")
      const pageRect = pageElement?.getBoundingClientRect()
      goToPage(nextIndex, direction)
      if (verticalEdge && pageRect) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const updatedRect = articleRef.current?.querySelector<HTMLElement>(".book-page")?.getBoundingClientRect()
          if (!updatedRect) return
          const top = direction === "next"
            ? window.scrollY + updatedRect.top - 156
            : window.scrollY + updatedRect.bottom - window.innerHeight + 24
          window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
        }))
      }
      return
    }
    if (direction === "next" && nextChapter) onOpen(nextChapter)
    if (direction === "previous" && previousChapter) onOpen(previousChapter, 1)
  }
  const onPageKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return
    if (event.key === "ArrowLeft") { event.preventDefault(); restorePageFocus.current = true; navigatePage("next") }
    if (event.key === "ArrowRight") { event.preventDefault(); restorePageFocus.current = true; navigatePage("previous") }
  }
  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch") return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest("button, a, input, textarea, select, [contenteditable='true']") || window.getSelection()?.toString()) {
      pointerStart.current = null
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    pointerStart.current = { x: event.clientX, y: event.clientY, pageTop: rect.top, pageBottom: rect.bottom }
  }
  const onPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const start = pointerStart.current
    pointerStart.current = null
    if (event.pointerType !== "touch" || !start || window.getSelection()?.toString()) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) >= 58 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
      navigatePage(deltaX < 0 ? "next" : "previous")
      return
    }
    if (Math.abs(deltaY) < 76 || Math.abs(deltaY) < Math.abs(deltaX) * 1.3) return
    const nearPageBottom = start.pageBottom <= window.innerHeight + 12 && start.y >= Math.min(start.pageBottom, window.innerHeight) - 96
    const nearPageTop = start.pageTop >= 130 && start.y <= start.pageTop + 90
    if (deltaY < 0 && nearPageBottom) navigatePage("next", true)
    if (deltaY > 0 && nearPageTop) navigatePage("previous", true)
  }
  const onTrackpad = (event: React.WheelEvent<HTMLElement>) => {
    if (window.getSelection()?.toString()) return
    if (Math.abs(event.deltaX) > 28 && Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.35) {
      navigatePage(event.deltaX < 0 ? "next" : "previous")
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    if (event.deltaY > 35 && rect.bottom <= window.innerHeight + 5) navigatePage("next", true)
    if (event.deltaY < -35 && rect.top >= 145) navigatePage("previous", true)
  }
  return (
    <main className="reader-shell" data-theme={theme} dir="rtl">
      <SiteNav active="reader" onHome={onHome} onJourney={onJourney} onRead={() => window.scrollTo({ top: 0, behavior: "smooth" })} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} onJourney={onJourney} onRead={() => setMenuOpen(false)} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} />}
      <div className="reader-progress-track" aria-label={`تقدم الفصل ${Math.round(progress * 100)} بالمئة`}><span style={{ width: `${progress * 100}%` }} /></div>
      <div className={`reader-layout ${tocOpen ? "toc-is-open" : ""}`}>
        <aside className="reader-sidebar" aria-label="فهرس الفصول">
          <div className="sidebar-topline"><span>مسار الكتاب</span><button type="button" className="sidebar-search" aria-label="بحث" onClick={onSearch}><Search size={15} /></button></div>
          <div className="sidebar-special-group"><span>مداخل الكتاب</span>{frontMatter.map((section) => <button type="button" key={section.id} className={activeSection?.id === section.id ? "current" : ""} onClick={() => onOpenSection(section)}>{section.title}</button>)}</div>
          <div className="sidebar-stage-title"><span>{formatNumber(activeStage.id)}</span><div><small>{activeSection ? "موضع في المخطوط" : "المرحلة الحالية"}</small><strong>{activeStage.title}</strong></div></div>
          <div className="sidebar-chapters">
            {stages.map((item) => (
              <details className={`sidebar-section ${item.id === activeStage.id ? "current" : ""}`} key={item.id} open={item.id === activeStage.id}>
                <summary className="sidebar-section-heading"><span>{formatNumber(item.id)}</span><strong>{item.title}</strong><ChevronDown size={14} /></summary>
                {getStageChapters(item.id).map((entry) => (
                  <Fragment key={entry.id}>
                    {chapterGroups.some((group) => group.stageId === item.id && group.firstChapter === entry.number) && <div className="sidebar-group-label">{chapterGroups.find((group) => group.stageId === item.id && group.firstChapter === entry.number)?.title}</div>}
                    <button type="button" className={`sidebar-chapter ${entry.id === chapter.id ? "selected" : ""} ${bookmarks.some((bookmark) => bookmark.chapterId === entry.id) ? "is-bookmarked" : ""}`} onClick={() => onOpen(entry)}>
                      <span>{formatNumber(entry.number)}</span><span>{entry.title}{entry.subject && <small>{entry.subject}</small>}</span>{entry.id === chapter.id && <i />}
                    </button>
                  </Fragment>
                ))}
              </details>
            ))}
          </div>
          <div className="sidebar-special-group sidebar-back-matter"><span>ملاحق وختام</span>{[...stageSupplements, ...backMatter].map((section) => <button type="button" key={section.id} className={activeSection?.id === section.id ? "current" : ""} onClick={() => onOpenSection(section)}>{section.title}</button>)}</div>
          {historyChapters.length > 1 && <div className="sidebar-history"><span>قراءة حديثة</span>{historyChapters.slice(1).map((item) => <button type="button" key={item.id} onClick={() => onOpen(item)}>{item.title}</button>)}</div>}
        </aside>

        <section className={`reader-main ${audioOpen ? "audio-open" : ""}`}>
          <div className="reader-mobile-tools">
            <button type="button" onClick={() => setTocOpen(!tocOpen)}><BookOpenText size={16} /> الفهرس</button>
            <button type="button" onClick={onSearch}><Search size={16} /> بحث</button>
            <button type="button" onClick={() => onReadingMode(readingMode === "page" ? "continuous" : "page")} aria-pressed={readingMode === "continuous"}>{readingMode === "page" ? "متصل" : "صفحة"}</button>
          </div>
          <div className="reading-toolbar" aria-label="أدوات القراءة">
            <div className="toolbar-group font-tools" aria-label="حجم الخط">
              <button type="button" onClick={() => onFontChange(-1)} disabled={fontSize <= 18} aria-label="تصغير الخط"><Minus size={15} /></button>
              <span>حجم الخط</span>
              <button type="button" onClick={() => onFontChange(1)} disabled={fontSize >= 32} aria-label="تكبير الخط"><Plus size={15} /></button>
            </div>
            <div className="toolbar-separator" />
            <div className="theme-tools" aria-label="سمة القراءة">
              <button type="button" className={`theme-choice warm-choice ${theme === "warm" ? "active" : ""}`} onClick={() => onTheme("warm")} aria-label="سمة دافئة" />
              <button type="button" className={`theme-choice paper-choice ${theme === "paper" ? "active" : ""}`} onClick={() => onTheme("paper")} aria-label="سمة ورقية" />
              <button type="button" className={`theme-choice night-choice ${theme === "night" ? "active" : ""}`} onClick={() => onTheme("night")} aria-label="سمة ليلية" />
            </div>
            <div className="reading-mode-tools" role="group" aria-label="طريقة عرض الكتاب">
              <button type="button" className={readingMode === "page" ? "active" : ""} onClick={() => onReadingMode("page")}>صفحة</button>
              <button type="button" className={readingMode === "continuous" ? "active" : ""} onClick={() => onReadingMode("continuous")}>متصل</button>
            </div>
            <button type="button" className="reading-detail-control" onClick={() => onLineHeight(lineHeight >= 2.4 ? 1.9 : Number((lineHeight + .2).toFixed(2)))} aria-label="تغيير تباعد السطور">
              تباعد السطور
            </button>
            <button type="button" className="reading-detail-control" onClick={() => onReadingWidth(readingWidth === "comfortable" ? "wide" : "comfortable")} aria-label="تغيير عرض القراءة">
              {readingWidth === "comfortable" ? "عرض مريح" : "عرض أوسع"}
            </button>
            {!activeSection && <button type="button" className={`bookmark-control ${bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage) ? "saved" : ""}`} onClick={onBookmark} aria-pressed={bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage)}>
              <Bookmark size={16} fill={bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage) ? "currentColor" : "none"} strokeWidth={1.6} /><span>{bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage) ? "العلامة محفوظة" : "احفظ الموضع"}</span>
            </button>}
            {!activeSection && <button type="button" className={`audio-toggle ${audioOpen ? "active" : ""}`} onClick={() => setAudioOpen(!audioOpen)} aria-expanded={audioOpen} aria-label={audioOpen ? "إغلاق القراءة الصوتية" : "استمع إلى هذا الفصل"}><Headphones size={16} /><span>{audioOpen ? "الصوت مفتوح" : "استمع"}</span></button>}
          </div>

          {audioOpen && <ArabicAudioPlayer key={chapter.id} chapterId={chapter.id} blocks={blocks} onCurrentBlock={(key) => {
            setActiveAudioKey(key)
            const block = blocks[Number(key.split("-").at(-1))]
            if (block) onPageChange(Math.max(0, Math.min(pageCount - 1, block.page - startPage)))
          }} onClose={() => { setAudioOpen(false); setActiveAudioKey(null) }} />}

          {readingMode === "page" && <div className="page-navigation" aria-label="تنقل صفحات الكتاب">
            <button type="button" aria-label="الصفحة السابقة" disabled={currentIndex === 0} onClick={() => goToPage(currentIndex - 1, "previous")}><ArrowRight size={17} /><span>السابقة</span></button>
            <div className="page-navigation-index"><strong>ص {currentPage} من ٤٥٨</strong><small>صفحة {currentIndex + 1} من {pageCount} في هذا الموضع</small></div>
            <button type="button" aria-label="الصفحة التالية" disabled={currentIndex === pageCount - 1} onClick={() => goToPage(currentIndex + 1, "next")}><span>التالية</span><ArrowLeft size={17} /></button>
          </div>}

            <article id="reader-article" ref={articleRef} className={`reading-article reading-mode-${readingMode} reading-width-${readingWidth}`} style={{ "--reading-size": `${fontSize}px`, "--reading-line-height": lineHeight } as React.CSSProperties} onMouseUp={onCaptureSelection}>
            <section key={currentPage} className={`book-page book-page-turn-${turnDirection}`} data-page-number={currentPage} tabIndex={0} aria-label={`صفحة ${currentPage} من المخطوط`} onKeyDown={onPageKeyDown} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { pointerStart.current = null }} onWheel={onTrackpad}>
             {!isFirstPage && <div className="chapter-running-head"><span>{activeSection ? "موضع من المخطوط" : `الفصل ${formatNumber(chapter.number)}`}</span><h1><strong>{displayTitle}</strong></h1></div>}
             {(isFirstPage || readingMode === "continuous") && <div className="chapter-open">
              <div className="chapter-overline"><span>{activeSection ? activeSection.stageId ? `المرحلة ${formatNumber(activeStage.id)}` : "من المخطوط" : `المرحلة ${formatNumber(stage.id)}`}</span><span className="overline-dot" /><span>{activeStage.title}</span></div>
              <div className={`chapter-number ${activeSection ? "section-number" : ""}`}>{activeSection ? "—" : formatNumber(chapter.number)}</div>
              <h1>{displayTitle}</h1>
              {!activeSection && chapter.subject && <p className="chapter-subject">{chapter.subject}</p>}
              <div className="chapter-opening-rule"><span /></div>
              <p className="chapter-meta"><span>صفحات المخطوط <bdi dir="ltr">{startPage}–{endPage}</bdi></span><span />{wordCount ? <span>{estimateMinutes(blocks.map((item) => item.text).join(" "))} دقائق للقراءة</span> : <span>نص المخطوط</span>}</p>
              {sourceViewerAvailable && <button className="source-page-button" type="button" onClick={() => onSource(sourceButtonPage)}><span className="source-page-mark" /> الصفحة الأصلية · ص {currentPage} <ArrowLeft size={15} /></button>}
            </div>}

             {(isFirstPage || readingMode === "continuous" || Boolean(searchMatch)) && !activeSection && <ChapterVisual media={getChapterMedia(chapter)} onOpenSource={sourceViewerAvailable ? onSource : undefined} />}

             <div className="reading-body" style={{ fontSize: `var(--reading-size)` }}>
               {loadingError ? <p className="content-error">تعذّر تحميل هذا الجزء من المخطوط. <button type="button" onClick={onRetry}>أعد المحاولة</button></p> : !manuscript ? <div className="reading-loading" aria-label="يُحمّل نص المخطوط"><span /><span /><span /><span /></div> : readingMode === "continuous" ? blocks.map((block, index) => (
                  <ReadingBlockView key={`${block.page}-${index}`} block={block} highlights={highlights} searchMatch={searchMatch} onRemoveHighlight={onRemoveHighlight} audioCurrent={activeAudioKey === `${block.page}-${index}`} />
               )) : currentBlocks.length ? currentBlocks.map((block) => (
                  <ReadingBlockView key={`${block.block.page}-${block.sourceIndex}`} block={block.block} highlights={highlights} searchMatch={searchMatch} onRemoveHighlight={onRemoveHighlight} audioCurrent={activeAudioKey === `${block.block.page}-${block.sourceIndex}`} />
               )) : <p className="empty-manuscript-page">صفحة بلا نص مستخرج · ص {currentPage}</p>}
             </div>

            <div className="page-folio"><span>نص مستخرج من المخطوط</span><span>ص {currentPage}</span>{sourceViewerAvailable ? <button type="button" onClick={() => onSource(sourceButtonPage)}>افتح الصفحة الأصلية <ArrowLeft size={14} /></button> : <small className="source-viewer-unavailable">النسخة المصوّرة غير متاحة حاليا</small>}</div>
            </section>

             {readingMode === "page" && <div className="page-navigation page-navigation-bottom" aria-label="تنقل صفحات الكتاب">
              <button type="button" aria-label="الصفحة السابقة" disabled={currentIndex === 0} onClick={() => goToPage(currentIndex - 1, "previous")}><ArrowRight size={17} /><span>الصفحة السابقة</span></button>
              <div className="page-navigation-index"><strong>ص {currentPage} من ٤٥٨</strong><small>{formatNumber(currentIndex + 1)} / {formatNumber(pageCount)}</small></div>
              <button type="button" aria-label="الصفحة التالية" disabled={currentIndex === pageCount - 1} onClick={() => goToPage(currentIndex + 1, "next")}><span>الصفحة التالية</span><ArrowLeft size={17} /></button>
             </div>}

            {isLastPage && <div className="chapter-end-nav">
              <div className="chapter-end-label"><span className="end-sigil" /><span>{activeSection ? "نهاية هذا الموضع" : `نهاية الفصل ${formatNumber(chapter.number)}`}</span><span className="end-line" /></div>
              <div className="chapter-prev-next">
                {activeSection ? <button type="button" className="next-chapter" onClick={() => onOpen(chapter)}><span><small>العودة إلى الفصل</small><strong>{chapter.title}</strong></span><ArrowLeft size={16} /></button> : <>{previousChapter ? <button type="button" className="prev-chapter" onClick={() => onOpen(previousChapter)}><ArrowRight size={16} /><span><small>الفصل السابق</small><strong>{previousChapter.title}</strong></span></button> : <span />}{nextChapter ? <button type="button" className="next-chapter" onClick={() => onOpen(nextChapter)}><span><small>الفصل التالي</small><strong>{nextChapter.title}</strong></span><ArrowLeft size={16} /></button> : <span />}</>}
              </div>
            </div>}
          </article>
        </section>

        <aside className="reader-margin" aria-label="معلومات القراءة">
          <div className="margin-progress"><span className="margin-progress-label">{activeSection ? "صفحة" : "في الطريق"}</span><strong>{activeSection ? startPage : <>{formatNumber(chapter.number)}<small> / ٧٠</small></>}</strong><span className="margin-progress-bar"><span style={{ height: `${activeSection ? 0 : ((chapter.number - 1 + progress) / chapters.length) * 100}%` }} /></span></div>
          <div className="margin-stage"><span>المرحلة {formatNumber(activeStage.id)}</span><strong>{activeStage.title}</strong><span>{allStageChapters.length} فصول</span></div>
          {sourceViewerAvailable && <button className="margin-source" type="button" onClick={() => onSource(sourceButtonPage)}><span>ص</span><small>الأصل المصوّر</small></button>}
          <div className="margin-folio">{formatNumber(chapter.number)}<span>—</span>{formatNumber(allStageChapters.length)}</div>
        </aside>
      </div>
    </main>
  )
}

function ReadingBlockView({ block, highlights, searchMatch = "", onRemoveHighlight, audioCurrent = false }: { block: ReadingBlock; highlights: string[]; searchMatch?: string; onRemoveHighlight: (value: string) => void; audioCurrent?: boolean }) {
  const content = useMemo(() => highlight(block.text, highlights, onRemoveHighlight, searchMatch), [block.text, highlights, onRemoveHighlight, searchMatch])
  if (block.type === "verse") return <blockquote className="quran-passage" dir="rtl"><p>{content}</p><span className="verse-page">ص {block.page}</span></blockquote>
  if (block.type === "reflection") return <div className={`reflection-block ${audioCurrent ? "audio-current" : ""}`}><span className="reflection-mark">✦</span><h2>{content}</h2><span className="reflection-page">وقفة · ص {block.page}</span></div>
  if (block.type === "heading") return <h2 className={`manuscript-heading ${audioCurrent ? "audio-current" : ""}`}>{content}</h2>
  if (block.type === "sources") return <h2 className="sources-heading">المصادر <span>ص {block.page}</span></h2>
  return <p className={`manuscript-paragraph ${audioCurrent ? "audio-current" : ""}`}>{content}</p>
}

function highlight(text: string, values: string[], onRemove: (value: string) => void, transientValue = "") {
  const matches = values.flatMap((value) => {
    if (!value) return []
    const found: Array<{ value: string; start: number; end: number }> = []
    let start = text.indexOf(value)
    while (start >= 0) {
      found.push({ value, start, end: start + value.length })
      start = text.indexOf(value, start + value.length)
    }
    return found
  }).sort((a, b) => a.start - b.start || b.end - a.end)
  const segments: React.ReactNode[] = []
  let cursor = 0
  for (const match of matches) {
    if (match.start < cursor) continue
    if (match.start > cursor) segments.push(text.slice(cursor, match.start))
    const transient = Boolean(transientValue && match.value === transientValue)
    segments.push(transient
      ? <mark className="search-hit" key={`${match.start}-${match.value}`}>{match.value}</mark>
      : <mark className="saved-highlight" key={`${match.start}-${match.value}`} role="button" tabIndex={0} aria-label={`إزالة التمييز: ${match.value}`} title="انقر لإزالة التمييز" onClick={() => onRemove(match.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onRemove(match.value) } }}>{match.value}</mark>)
    cursor = match.end
  }
  if (cursor < text.length) segments.push(text.slice(cursor))
  return segments.length ? segments : text
}

function SearchDialog({ query, committed, results, loading, failed, onQuery, onClose, onOpen, onRetry }: {
  query: string; committed: string; results: SearchHit[]; loading: boolean; failed: boolean
  onQuery: (value: string) => void; onClose: () => void; onOpen: (hit: SearchHit) => void; onRetry: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const previouslyFocused = documentRoot().activeElement as HTMLElement | null
    inputRef.current?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeRef.current() }
    window.addEventListener("keydown", onKey)
    return () => { window.removeEventListener("keydown", onKey); previouslyFocused?.focus() }
  }, [])
  const trapTab = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return
    const dialog = event.currentTarget
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    const first = items[0]
    const last = items.at(-1)
    if (!first || !last) return
    if (event.shiftKey && documentRoot().activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && documentRoot().activeElement === last) { event.preventDefault(); first.focus() }
  }
  return (
    <div className="search-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-title" dir="rtl" onKeyDown={trapTab}>
        <div className="search-dialog-head"><div><span className="search-sigil"><Search size={16} /></span><h2 id="search-title">ابحث في الكتاب</h2></div><button type="button" onClick={onClose} aria-label="إغلاق البحث"><X size={18} /></button></div>
        <label className="search-input-wrap"><Search size={19} /><input ref={inputRef} type="search" dir="rtl" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="اكتب كلمة أو عبارة من المخطوط" /><kbd>ESC</kbd></label>
        <div className="search-results" aria-live="polite">
          {!query.trim() && <div className="search-empty"><span className="search-empty-rule" /><p>ابحث في فصول الكتاب السبعين.</p><small>تظهر النتائج مع موضعها في المرحلة والفصل.</small></div>}
          {query.trim().length > 0 && query.trim().length < 2 && <p className="search-hint">اكتب حرفين على الأقل.</p>}
          {loading && query.trim().length > 1 && <p className="search-hint">يُحمّل فهرس المخطوط…</p>}
          {failed && <p className="content-error">تعذّر تحميل نص البحث. <button type="button" onClick={onRetry}>أعد المحاولة</button></p>}
          {!loading && committed.length > 1 && results.length === 0 && !failed && <div className="search-empty"><span className="search-empty-rule" /><p>لم تظهر نتائج لهذه العبارة.</p><small>جرّب كلمة أخرى من نص المخطوط.</small></div>}
          {!loading && results.map((hit, index) => (
              <button type="button" className="search-result" key={`${hit.chapter?.id ?? hit.section?.id}-${hit.page}`} onClick={() => onOpen(hit)}>
              <span className="result-index">{formatNumber(index + 1)}</span><span className="result-body"><span className="result-meta">{hit.chapter ? `المرحلة ${formatNumber(hit.chapter.stageId)} · الفصل ${formatNumber(hit.chapter.number)}` : `المخطوط · صفحة ${hit.page}`}</span><strong>{hit.title}</strong><span className="result-excerpt">{hit.excerpt}</span></span><ArrowLeft size={16} />
            </button>
          ))}
        </div>
        <div className="search-dialog-footer"><span>البحث داخل نص المخطوط</span><span><kbd>ESC</kbd> إغلاق</span></div>
      </section>
    </div>
  )
}

function SourceViewer({ page, startPage, endPage, onPage, onClose }: { page: number; startPage: number; endPage: number; onPage: (page: number) => void; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [pdf, setPdf] = useState<import("pdfjs-dist").PDFDocumentProxy | null>(null)
  const [loadingTask, setLoadingTask] = useState<import("pdfjs-dist").PDFDocumentLoadingTask | null>(null)
  const [loading, setLoading] = useState(true)
  const [rendering, setRendering] = useState(false)
  const [error, setError] = useState(false)
  const [width, setWidth] = useState(640)
  const panelRef = useRef<HTMLDivElement>(null)
  const renderTaskRef = useRef<import("pdfjs-dist").RenderTask | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ])
        GlobalWorkerOptions.workerSrc = worker.default
        const task = getDocument({ url: sourcePdfUrl })
        if (active) setLoadingTask(task)
        const documentProxy = await task.promise
        if (active) { setPdf(documentProxy); setLoading(false) }
        else void task.destroy().catch(() => undefined)
      } catch {
        if (active) { setError(true); setLoading(false) }
      }
    }
    void load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const updateWidth = () => setWidth(panel.clientWidth)
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(panel)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!pdf || !canvasRef.current) return
    let active = true
    let task: import("pdfjs-dist").RenderTask | null = null
    const pdfDocument = pdf
    const canvas = canvasRef.current
    const panelWidth = width || panelRef.current?.clientWidth || 640
    setError(false)
    setRendering(true)
    async function render() {
      try {
        const sourcePage = await pdfDocument.getPage(page)
        const original = sourcePage.getViewport({ scale: 1 })
        const scale = Math.min(1.35, Math.max(.25, (panelWidth - 44) / original.width))
        const viewport = sourcePage.getViewport({ scale })
        const ratio = window.devicePixelRatio || 1
        canvas.width = Math.floor(viewport.width * ratio)
        canvas.height = Math.floor(viewport.height * ratio)
        canvas.style.width = `${viewport.width}px`
        canvas.style.height = `${viewport.height}px`
        const context = canvas.getContext("2d")
        if (!context || !active) return
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        task = sourcePage.render({ canvas, canvasContext: context, viewport })
        renderTaskRef.current = task
        await task.promise
        if (active) setRendering(false)
      } catch {
        if (active) { setError(true); setRendering(false) }
      }
    }
    void render()
    return () => { active = false; task?.cancel() }
  }, [pdf, page, width])

  useEffect(() => () => {
    renderTaskRef.current?.cancel()
  }, [])

  useEffect(() => () => {
    if (loadingTask) void loadingTask.destroy().catch(() => undefined)
  }, [loadingTask])

  useEffect(() => {
    const previouslyFocused = documentRoot().activeElement as HTMLElement | null
    const closeButton = dialogRef.current?.querySelector<HTMLElement>('button[aria-label="إغلاق الصفحة الأصلية"]')
    closeButton?.focus()
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeRef.current() }
    window.addEventListener("keydown", onKey)
    return () => { window.removeEventListener("keydown", onKey); previouslyFocused?.focus() }
  }, [])

  const trapTab = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Tab") return
    const dialog = event.currentTarget
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
    const first = items[0]
    const last = items.at(-1)
    if (!first || !last) return
    if (event.shiftKey && documentRoot().activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && documentRoot().activeElement === last) { event.preventDefault(); first.focus() }
  }

  const prior = Math.max(1, Math.min(page - 1, endPage))
  const next = Math.max(startPage, Math.min(page + 1, endPage))
  return (
    <div className="source-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="source-dialog" role="dialog" aria-modal="true" aria-labelledby="source-title" dir="rtl" onKeyDown={trapTab}>
        <header className="source-dialog-head"><div><span className="source-seal">ص</span><div><h2 id="source-title">الصفحة الأصلية من المخطوط</h2><p>النسخة المصوّرة · صفحة {page}</p></div></div><button type="button" onClick={onClose} aria-label="إغلاق الصفحة الأصلية"><X size={19} /></button></header>
        <div className="source-canvas-wrap" ref={panelRef}>
          {(loading || rendering) && !error && <div className="source-loading"><span /><p>تُحمّل الصفحة الأصلية…</p></div>}
          {error && <div className="source-loading"><p>تعذّر عرض الصفحة الأصلية الآن. <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf">نزّل ملف PDF المجاني</a>.</p></div>}
          <canvas ref={canvasRef} role="img" aria-label={`الصفحة ${page} من المخطوط الأصلي`} />
        </div>
        <footer className="source-dialog-foot"><button type="button" disabled={page <= startPage} onClick={() => onPage(prior)}><ArrowRight size={16} /> السابقة</button><span>صفحة {page} <i /> {endPage}</span><button type="button" disabled={page >= endPage} onClick={() => onPage(next)}>التالية <ArrowLeft size={16} /></button></footer>
      </section>
    </div>
  )
}

function CheckoutPage({ onBack, onCreated }: { onBack: () => void; onCreated: (order: OrderConfirmation) => void }) {
  const [quantity, setQuantity] = useState(1)
  const [governorate, setGovernorate] = useState("")
  const [deliveryFees, setDeliveryFees] = useState<Record<string, number>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const idempotencyRef = useRef<{ payload: string; key: string } | null>(null)
  const subtotal = quantity * 999
  const deliveryFee = Object.hasOwn(deliveryFees, governorate) ? deliveryFees[governorate] : null

  useEffect(() => {
    let active = true
    fetch("/api/shipping-fees")
      .then(async (response) => {
        if (!response.ok) return
        const value = await response.json() as unknown
        if (value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every((fee) => Number.isInteger(fee) && Number(fee) >= 0)) {
          if (active) setDeliveryFees(value as Record<string, number>)
        }
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setError("")
    const data = new FormData(event.currentTarget)
    const payload: Record<string, string | number> = Object.fromEntries(data.entries()) as Record<string, string>
    payload.quantity = quantity
    const serialized = JSON.stringify(payload)
    if (idempotencyRef.current?.payload !== serialized) {
      idempotencyRef.current = { payload: serialized, key: crypto.randomUUID() }
    }
    setSubmitting(true)
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyRef.current.key },
        body: serialized,
      })
      const result = await response.json() as OrderConfirmation & { message?: string }
      if (!response.ok) throw new Error(result.message ?? "تعذّر حفظ الطلب الآن؛ لم يتم تأكيده.")
      onCreated(result)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "تعذّر حفظ الطلب الآن؛ لم يتم تأكيده.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="checkout-page" dir="rtl">
      <header className="checkout-nav"><button type="button" className="checkout-back" onClick={onBack}><ArrowRight size={17} /> العودة إلى القراءة</button><span className="checkout-wordmark">بين العدم واليقين</span><a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} /> PDF مجاني</a></header>
      <div className="checkout-layout">
        <section className="checkout-main">
          <p className="section-kicker"><span className="kicker-rule" /> النسخة المطبوعة</p>
          <h1>اطلب نسختك الورقية</h1>
          <p className="checkout-intro">القراءة على الموقع وتنزيل PDF متاحان مجانًا. هذا الطلب للنسخة المطبوعة فقط، والدفع نقدًا عند الاستلام.</p>
          <form className="checkout-form" onSubmit={submitOrder}>
            <fieldset>
              <legend><span>١</span> بيانات التواصل</legend>
              <label className="checkout-field checkout-field-wide">الاسم الكامل<input name="fullName" autoComplete="name" required minLength={2} maxLength={120} /></label>
              <label className="checkout-field">رقم الهاتف المحمول<input name="phone" type="tel" autoComplete="tel" inputMode="tel" required pattern="\\+?[0-9\\s().-]{10,20}" title="أدخل رقم هاتف من 10 إلى 15 رقمًا" /></label>
              <label className="checkout-field">هاتف بديل <span>(اختياري)</span><input name="alternatePhone" type="tel" autoComplete="tel-national" inputMode="tel" pattern="\\+?[0-9\\s().-]{10,20}" title="أدخل رقم هاتف صحيحًا" /></label>
              <label className="checkout-field checkout-field-wide">البريد الإلكتروني <span>(اختياري)</span><input name="email" type="email" autoComplete="email" maxLength={254} /></label>
            </fieldset>
            <fieldset>
              <legend><span>٢</span> عنوان التوصيل</legend>
              <label className="checkout-field">المحافظة<select name="governorate" autoComplete="address-level1" required value={governorate} onChange={(event) => setGovernorate(event.target.value)}><option value="" disabled>اختر المحافظة</option>{["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "البحر الأحمر", "البحيرة", "الفيوم", "الغربية", "الإسماعيلية", "المنوفية", "المنيا", "القليوبية", "الوادي الجديد", "السويس", "أسوان", "أسيوط", "بني سويف", "بورسعيد", "دمياط", "جنوب سيناء", "كفر الشيخ", "مطروح", "الأقصر", "قنا", "شمال سيناء", "سوهاج", "الشرقية"].map((governorateName) => <option key={governorateName}>{governorateName}</option>)}</select></label>
              <label className="checkout-field">المدينة أو المركز<input name="city" autoComplete="address-level2" required minLength={2} maxLength={100} /></label>
              <label className="checkout-field">المنطقة<input name="area" required minLength={2} maxLength={120} /></label>
              <label className="checkout-field">اسم الشارع<input name="street" autoComplete="street-address" required minLength={2} maxLength={160} /></label>
              <label className="checkout-field">رقم المبنى<input name="building" required minLength={1} maxLength={40} /></label>
              <label className="checkout-field">الشقة أو الطابق <span>(اختياري)</span><input name="apartment" maxLength={80} /></label>
              <label className="checkout-field checkout-field-wide">تعليمات إضافية للتوصيل <span>(اختياري)</span><textarea name="instructions" rows={3} maxLength={500} /></label>
            </fieldset>
            <p className="checkout-privacy">تُستخدم بياناتك لتوصيل هذا الطلب فقط. لا ننشئ حسابًا، ولا نعرض بيانات الطلب للعامة.</p>
            {error && <p className="checkout-error" role="alert">{error}</p>}
            <button className="checkout-submit" type="submit" disabled={submitting}><PackageCheck size={18} />{submitting ? "جارٍ تسجيل الطلب…" : "تأكيد طلب النسخة الورقية"}</button>
            <small className="checkout-submit-note">لن يظهر تأكيد الطلب إلا بعد حفظه بنجاح.</small>
          </form>
        </section>
        <aside className="checkout-summary" aria-label="ملخص الطلب">
          <div className="checkout-product"><img src="/assets/photos/open-book-800.webp" srcSet="/assets/photos/open-book-800.webp 800w, /assets/photos/open-book-1600.webp 1600w" sizes="82px" alt="كتاب مفتوح" loading="lazy" decoding="async" /><div><small>الكتاب المطبوع</small><h2>بين العدم واليقين</h2><p>لؤي الدين</p></div></div>
          <label className="checkout-quantity">الكمية<select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>{Array.from({ length: 10 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
          <div className="checkout-cost-row"><span>سعر النسخة</span><strong>٩٩٩ ج.م</strong></div>
          <div className="checkout-cost-row"><span>الكمية</span><strong>{quantity}</strong></div>
          <div className="checkout-cost-row"><span>المجموع</span><strong>{subtotal.toLocaleString("ar-EG")} ج.م</strong></div>
          <div className="checkout-cost-row"><span>التوصيل</span><strong>{deliveryFee === null ? "يُحدّد قبل الشحن" : `${deliveryFee.toLocaleString("ar-EG")} ج.م`}</strong></div>
          <p className="checkout-fee-note">{deliveryFee === null ? "نؤكد رسوم التوصيل معك قبل إرسال الكتاب. لا توجد رسوم مخفية أو مبلغ توصيل مفترض." : "تُضاف رسوم التوصيل المسجلة لهذه المحافظة إلى المبلغ عند الاستلام."}</p>
          <div className="checkout-total"><span>{deliveryFee === null ? "قيمة الكتب" : "الإجمالي عند الاستلام"}<small>{deliveryFee === null ? "التوصيل يُؤكّد معك قبل الشحن" : "يشمل التوصيل المسجّل"}</small></span><strong>{(subtotal + (deliveryFee ?? 0)).toLocaleString("ar-EG")} ج.م</strong></div>
          <div className="checkout-payment"><span>طريقة الدفع</span><strong>نقدًا عند الاستلام</strong><small>ادفع ثمن النسخ ورسوم التوصيل المؤكدة عند وصول الطلب.</small></div>
          <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf" className="checkout-free-link"><Download size={15} /> اقرأ أو نزّل الكتاب مجانًا</a>
        </aside>
      </div>
    </main>
  )
}

function OrderConfirmationPage({ order, onRead, onJourney }: { order: OrderConfirmation; onRead: () => void; onJourney: () => void }) {
  const whatsappUrl = `https://wa.me/${supportWhatsApp.replace("+", "")}?text=${encodeURIComponent(`مرحبًا، أود الاستفسار عن الطلب ${order.orderNumber}`)}`
  return (
    <main className="confirmation-page" dir="rtl">
      <div className="confirmation-shell">
        <div className="confirmation-mark"><PackageCheck size={27} strokeWidth={1.4} /></div>
        <p className="section-kicker"><span className="kicker-rule" /> تم تسجيل الطلب</p>
        <h1>وصل طلبك.</h1>
        <p className="confirmation-intro">{order.deliveryFeePending ? "حُفظ طلب النسخة الورقية بنجاح. سيتواصل فريق التوصيل لتأكيد العنوان ورسوم الشحن قبل الإرسال." : "حُفظ طلب النسخة الورقية بنجاح. سيتواصل فريق التوصيل لتأكيد العنوان قبل الإرسال."}</p>
        <div className="confirmation-number"><span>رقم الطلب</span><strong dir="ltr">{order.orderNumber}</strong></div>
        <dl className="confirmation-details">
          <div><dt>المنتج</dt><dd>{order.productTitle}</dd></div>
          <div><dt>الكمية</dt><dd>{order.quantity}</dd></div>
          <div><dt>سعر النسخة</dt><dd>٩٩٩ جنيه مصري</dd></div>
          <div><dt>قيمة الكتب</dt><dd>{order.subtotalEgp.toLocaleString("ar-EG")} جنيه مصري</dd></div>
          <div><dt>رسوم التوصيل</dt><dd>{order.deliveryFeePending ? "تُؤكّد معك قبل الشحن" : `${order.deliveryFeeEgp?.toLocaleString("ar-EG")} جنيه مصري`}</dd></div>
          <div><dt>الدفع</dt><dd>نقدًا عند الاستلام</dd></div>
        </dl>
        {order.totalEgp !== null && <div className="confirmation-total"><span>الإجمالي</span><strong>{order.totalEgp.toLocaleString("ar-EG")} جنيه مصري</strong></div>}
        <p className="confirmation-next">احتفظ برقم الطلب. سنراجع بيانات التوصيل {order.deliveryFeePending ? "ورسوم الشحن " : ""}معك، ثم تدفع عند وصول النسخة الورقية. يمكنك التواصل معنا عبر واتساب إذا احتجت مساعدة.</p>
        <div className="confirmation-actions"><a className="confirmation-support" href={whatsappUrl} target="_blank" rel="noreferrer">تواصل مع الدعم عبر واتساب <ArrowLeft size={16} /></a><button type="button" onClick={onRead}>تابع القراءة مجانًا</button><button type="button" onClick={onJourney}>خريطة الرحلة</button></div>
      </div>
    </main>
  )
}

function QuestionLibrary({ onHome, onJourney, onRead, onOpenChapter, onOpenSection, onSearch, onPurchase, menuOpen, setMenuOpen }: {
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onOpenChapter: (chapter: Chapter) => void
  onOpenSection: (section: BookSection) => void
  onSearch: () => void
  onPurchase: () => void
  menuOpen: boolean
  setMenuOpen: (value: boolean) => void
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("الكل")
  const [openId, setOpenId] = useState<string | null>(null)
  const categories = ["الكل", ...Array.from(new Set(readerQuestions.map((item) => item.category)))]
  const filtered = readerQuestions.filter((item) => {
    const matchesCategory = category === "الكل" || item.category === category
    const haystack = `${item.question} ${item.answer} ${item.category}`.toLocaleLowerCase("ar")
    return matchesCategory && (!query.trim() || haystack.includes(query.trim().toLocaleLowerCase("ar")))
  })
  return (
    <main className="questions-page" dir="rtl">
      <SiteNav active="questions" onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={() => window.scrollTo({ top: 0, behavior: "smooth" })} onSearch={onSearch} onPurchase={onPurchase} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} onJourney={onJourney} onRead={onRead} onQuestions={() => setMenuOpen(false)} onSearch={onSearch} onPurchase={onPurchase} />}
      <section className="questions-hero">
        <p className="section-kicker"><span className="kicker-rule" /> رفيق الرحلة</p>
        <h1>ماذا لو <em>سألت؟</em></h1>
        <p>أسئلة تبحث عن اليقين — مساحة مرافقة للكتاب، تُعيد ترتيب الأسئلة التي قد تخطر للقارئ وتربط كل إجابة بموضعها في الرحلة.</p>
        <button type="button" onClick={onRead}>عد إلى القراءة <ArrowLeft size={15} /></button>
      </section>
      <section className="questions-library" aria-label="مكتبة الأسئلة">
        <div className="questions-tools">
          <label><Search size={16} /><span className="sr-only">ابحث في الأسئلة</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث في الأسئلة…" /></label>
          <div className="question-categories" aria-label="تصنيف الأسئلة">
            {categories.map((item) => <button key={item} type="button" className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
        </div>
        <div className="questions-list">
          {filtered.map((item) => {
            const open = openId === item.id
            return (
              <article className={`question-card ${open ? "open" : ""}`} key={item.id}>
                <button type="button" className="question-trigger" aria-expanded={open} onClick={() => setOpenId(open ? null : item.id)}>
                  <span className="question-number">{formatNumber(readerQuestions.indexOf(item) + 1)}</span>
                  <span><small>{item.category}</small><strong>{item.question}</strong></span>
                  <ChevronDown size={17} />
                </button>
                {open && <div className="question-answer"><p>{item.answer}</p><div className="question-links">{questionChapters(item).map((chapter) => <button type="button" key={chapter.id} onClick={() => onOpenChapter(chapter)}>اقرأ: {chapter.title} <ArrowLeft size={13} /></button>)}{questionSections(item).map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}>افتح الملحق: {section.title} <ArrowLeft size={13} /></button>)}</div></div>}
              </article>
            )
          })}
          {!filtered.length && <p className="search-hint">لم تظهر أسئلة بهذه العبارة.</p>}
        </div>
      </section>
    </main>
  )
}

function MobileMenu({ onClose, onJourney, onRead, onQuestions, onSearch, onPurchase }: { onClose: () => void; onJourney: () => void; onRead: () => void; onQuestions: () => void; onSearch: () => void; onPurchase: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== "Tab" || !panelRef.current) return
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>("button, a[href], input, [tabindex]:not([tabindex='-1'])"))
        .filter((element) => !element.hasAttribute("disabled"))
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.setTimeout(() => document.querySelector<HTMLElement>(".mobile-menu-trigger")?.focus(), 0)
    }
  }, [])
  return <>
    <button type="button" className="mobile-menu-backdrop" aria-label="إغلاق القائمة" onClick={onClose} />
    <div ref={panelRef} id="mobile-navigation" className="mobile-menu-panel" dir="rtl" role="dialog" aria-modal="true" aria-label="قائمة التنقل"><button ref={closeRef} type="button" onClick={onClose} aria-label="إغلاق القائمة"><X size={18} /></button><button type="button" onClick={onJourney}>الرحلة</button><button type="button" onClick={onRead}>اقرأ الكتاب مجانًا</button><button type="button" onClick={onQuestions}>ماذا لو سألت؟</button><a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} /> نزّل PDF مجانًا</a><button type="button" onClick={onSearch}>ابحث في المخطوط</button><button type="button" className="mobile-purchase-link" onClick={onPurchase}>اطلب النسخة الورقية · ٩٩٩ جنيه مصري</button></div>
  </>
}

function documentRoot() {
  return window.document
}

function documentRootStyle(property: string, value: string) {
  documentRoot().documentElement.style.setProperty(property, value)
}
