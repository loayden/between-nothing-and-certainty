import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  BookOpenText,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Compass,
  Copy,
  Download,
  Filter,
  GraduationCap,
  Headphones,
  House,
  Info,
  Library,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  Send,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingUp,
  Waypoints,
  X,
} from "lucide-react"
import { backMatter, chapterGroups, chapters, frontMatter, getStageChapters, stageOpenings, stages, stageSupplements, type BookSection, type Chapter, type Stage } from "./content/book"
import { estimateMinutes, getChapterBlocks, getPageBlocks, loadManuscript, loadPageRange, loadPageRanges, searchBook, type ManuscriptDocument, type ReadingBlock, type SearchHit } from "./content/reader"
import { getChapterMedia } from "./content/chapter-media"
import { getMiracleEntry, miracleCategories, miracleEntries, type MiracleEntry, type MiracleCategory } from "./content/miracles"
import { ChapterVisual } from "./components/ChapterVisual"
import { ArabicAudioPlayer } from "./components/ArabicAudioPlayer"
import { KnowledgeAssistant } from "./components/KnowledgeAssistant"
import { answerTypeLabel, INTRUSIVE_CATEGORY, questionCategories, questionChapters, questionSections, questionTopicList, readerQuestions, relatedQuestions, topicsForQuestion, type QuestionTopic, type ReaderQuestion } from "./content/questions"
import { searchQuestions } from "./content/search"
import { dayKey, getDailyDiscovery, knowledgeCardShareText, knowledgeCards, knowledgeMapNodes, learningPaths, questionShareText, readingStreak, type KnowledgeCard } from "./content/discovery"
import { INFO_PAGES, INFO_PAGES_LIST, infoSlugFromPath, supportWhatsApp, supportWhatsAppUrl, type InfoSlug } from "./content/site"
import { useOfflineBook, type OfflineBook } from "./content/offline"
import { OfflineHeroControl, OfflineReaderTile } from "./OfflineControls"

type View = "opening" | "journey" | "reader" | "questions" | "question-detail" | "miracles" | "miracle-detail" | "checkout" | "confirmation" | "info" | "not-found"
type ResolvedRoute = { view: View; infoSlug: InfoSlug | null; miracleId?: string; questionId?: string }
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

function resolveRoute(pathname = window.location.pathname): ResolvedRoute {
  const path = pathname.replace(/\/+$/, "") || "/"
  if (path === "/") return { view: "opening", infoSlug: null }
  if (path === "/journey") return { view: "journey", infoSlug: null }
  if (path === "/questions") return { view: "questions", infoSlug: null }
  if (path.startsWith("/questions/")) {
    const questionId = decodeURIComponent(path.slice("/questions/".length))
    return readerQuestions.some((question) => question.id === questionId)
      ? { view: "question-detail", infoSlug: null, questionId }
      : { view: "not-found", infoSlug: null }
  }
  if (path === "/miracles") return { view: "miracles", infoSlug: null }
  if (path.startsWith("/miracles/")) {
    const miracleId = decodeURIComponent(path.slice("/miracles/".length))
    return getMiracleEntry(miracleId)
      ? { view: "miracle-detail", infoSlug: null, miracleId }
      : { view: "not-found", infoSlug: null }
  }
  if (path === "/checkout") return { view: "checkout", infoSlug: null }
  if (path === "/order-confirmation") return { view: "confirmation", infoSlug: null }
  const info = infoSlugFromPath(path)
  if (info) return { view: "info", infoSlug: info }
  return { view: "not-found", infoSlug: null }
}

function questionFilterFromLocation() {
  const params = new URLSearchParams(window.location.search)
  const view = params.get("view") ?? undefined
  const allowedViews = ["all", "featured", "popular", "recent", "saved", "mine"]
  return {
    category: params.get("category") || "الكل",
    focusId: params.get("focus"),
    topic: params.get("topic") ?? undefined,
    query: params.get("q") ?? undefined,
    view: view && allowedViews.includes(view) ? view : undefined,
  }
}

function handleRouteClick(event: React.MouseEvent<HTMLAnchorElement>, navigate: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  navigate()
}

const progressKey = "between-reading-progress-v1"
const bookmarksKey = "between-bookmarks-v1"
const historyKey = "between-reading-history-v1"
const highlightsKey = "between-reading-highlights-v1"
const settingsKey = "between-reading-settings-v1"
const completedKey = "between-completed-v1"
const savedQuestionsKey = "between-saved-questions-v1"
const readQuestionsKey = "between-read-questions-v1"
const savedDiscoveriesKey = "between-saved-discoveries-v1"
const visitDaysKey = "between-visit-days-v1"

function preferredScrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
}

async function copyTextToClipboard(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const temporary = documentRoot().createElement("textarea")
    temporary.value = text
    temporary.style.position = "fixed"
    temporary.style.opacity = "0"
    documentRoot().body.appendChild(temporary)
    temporary.select()
    const copied = documentRoot().execCommand("copy")
    temporary.remove()
    return copied
  } catch {
    return false
  }
}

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

const arabicIndicDigits = "٠١٢٣٤٥٦٧٨٩"

function toArabicDigits(value: number | string) {
  return String(value).replace(/\d/g, (digit) => arabicIndicDigits[Number(digit)])
}

function formatNumber(value: number) {
  return toArabicDigits(String(value).padStart(2, "0"))
}

function formatDayCount(value: number) {
  if (value === 1) return "يوم"
  if (value === 2) return "يومان"
  if (value >= 3 && value <= 10) return `${toArabicDigits(value)} أيام`
  return `${toArabicDigits(value)} يومًا`
}

function getExcerpt(blocks: ReadingBlock[], max = 250) {
  const first = blocks.find((block) => block.type === "paragraph" && block.text.length > 60 && !/^الباب\s/u.test(block.text))?.text ?? ""
  return first.length > max ? `${first.slice(0, max).trim()}…` : first
}

export default function App() {
  const initialRoute = useRef<ResolvedRoute>(resolveRoute()).current
  const [view, setView] = useState<View>(() => initialRoute.view === "confirmation" ? "opening" : initialRoute.view)
  const [infoSlug, setInfoSlug] = useState<InfoSlug | null>(() => initialRoute.infoSlug)
  const [miracleId, setMiracleId] = useState<string | null>(() => initialRoute.miracleId ?? null)
  const [questionFilter, setQuestionFilter] = useState<{ category: string; focusId: string | null; topic?: string; query?: string; view?: string; nonce: number }>(() => initialRoute.view === "questions" || initialRoute.view === "question-detail" ? { ...questionFilterFromLocation(), focusId: initialRoute.questionId ?? questionFilterFromLocation().focusId, nonce: 0 } : { category: "الكل", focusId: null, nonce: 0 })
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
  const [savedQuestionIds, setSavedQuestionIds] = useState<string[]>(() => loadStringList(savedQuestionsKey))
  const [readQuestionIds, setReadQuestionIds] = useState<string[]>(() => loadStringList(readQuestionsKey))
  const [savedDiscoveries, setSavedDiscoveries] = useState<string[]>(() => loadStringList(savedDiscoveriesKey))
  const [visitDays, setVisitDays] = useState<string[]>(() => loadStringList(visitDaysKey))
  const offline = useOfflineBook()
  const [selection, setSelection] = useState("")
  const [searchMatch, setSearchMatch] = useState("")
  const articleRef = useRef<HTMLElement | null>(null)
  const checkoutReturnView = useRef<View>("opening")
  const checkoutReturnPath = useRef("/")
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
    saveLocal(savedQuestionsKey, savedQuestionIds)
  }, [savedQuestionIds])

  useEffect(() => {
    saveLocal(readQuestionsKey, readQuestionIds)
  }, [readQuestionIds])

  useEffect(() => {
    saveLocal(savedDiscoveriesKey, savedDiscoveries)
  }, [savedDiscoveries])

  useEffect(() => {
    const today = dayKey()
    setVisitDays((current) => {
      if (current.includes(today)) return current
      const next = [...current, today].slice(-90)
      saveLocal(visitDaysKey, next)
      return next
    })
  }, [])

  useEffect(() => {
    saveLocal(settingsKey, { theme, fontSize, mode: readingMode, lineHeight, width: readingWidth })
  }, [theme, fontSize, readingMode, lineHeight, readingWidth])

  useEffect(() => {
    const pageTitle = view === "opening"
      ? "بين العدم واليقين — منصة معرفة إسلامية"
      : view === "journey"
        ? "الرحلة | بين العدم واليقين"
      : view === "reader"
          ? `${activeSection?.title ?? chapter.title} | بين العدم واليقين`
            : view === "questions"
              ? "الرد على الشبهات | بين العدم واليقين"
              : view === "question-detail" && questionFilter.focusId
                ? `${readerQuestions.find((question) => question.id === questionFilter.focusId)?.question ?? "سؤال وجواب"} | الرد على الشبهات`
            : view === "miracles"
              ? "معجزات القرآن | بين العدم واليقين"
              : view === "miracle-detail" && miracleId
                ? `${getMiracleEntry(miracleId)?.title ?? "معجزة قرآنية"} | معجزات القرآن`
            : view === "checkout"
              ? "طلب النسخة الورقية | بين العدم واليقين"
              : view === "confirmation"
                ? "تم تسجيل الطلب | بين العدم واليقين"
                : view === "info" && infoSlug
                  ? `${INFO_PAGES[infoSlug].title} | بين العدم واليقين`
                  : "الصفحة غير موجودة | بين العدم واليقين"
    const pageDocument = window.document
    pageDocument.title = pageTitle
    const description = view === "info" && infoSlug
      ? INFO_PAGES[infoSlug].intro
      : view === "questions" || view === "question-detail"
        ? "أسئلة وأجوبة موثقة المصدر في العقيدة والشكوك والقرآن والأديان والوساوس، مع إحالة إلى مواضعها في الكتاب."
        : view === "reader"
          ? "اقرأ كتاب بين العدم واليقين كاملًا مجانًا مع البحث والعلامات والوضع الليلي."
          : "بين العدم واليقين — منصة معرفة إسلامية تجمع الكتاب كاملًا ومكتبة أسئلة وأجوبة ومساعد مصادر يبحث في المنشور داخل المنصة."
    const setMeta = (selector: string, attribute: "content" | "href", value: string) => {
      let element = pageDocument.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector)
      if (!element) {
        if (selector.startsWith("link")) {
          element = pageDocument.createElement("link")
          element.setAttribute("rel", "canonical")
        } else {
          element = pageDocument.createElement("meta")
          const property = selector.match(/meta\[(?:property|name)="([^"]+)"\]/)?.[1]
          if (!property) return
          if (selector.includes("property=")) element.setAttribute("property", property)
          else element.setAttribute("name", property)
        }
        pageDocument.head.appendChild(element)
      }
      element.setAttribute(attribute, value)
    }
    const canonicalPath = view === "confirmation" ? "/" : window.location.pathname
    const canonicalUrl = `${window.location.origin}${canonicalPath}`
    setMeta('meta[name="description"]', "content", description)
    setMeta('meta[property="og:title"]', "content", pageTitle)
    setMeta('meta[property="og:description"]', "content", description)
    setMeta('meta[property="og:url"]', "content", canonicalUrl)
    setMeta('meta[property="og:image"]', "content", `${window.location.origin}/assets/photos/opening-forest-1600.webp`)
    setMeta('meta[name="twitter:title"]', "content", pageTitle)
    setMeta('meta[name="twitter:description"]', "content", description)
    setMeta('meta[name="twitter:image"]', "content", `${window.location.origin}/assets/photos/opening-forest-1600.webp`)
    setMeta('link[rel="canonical"]', "href", canonicalUrl)
  }, [view, chapter.id, activeSection?.id, infoSlug, orderConfirmation])

  useEffect(() => {
    const onScroll = () => {
      documentRootStyle("--scene-drift", `${Math.min(window.scrollY * 0.13, 92)}px`)
    }
    onScroll()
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
  const questionResults = useMemo(() => searchCommitted.length > 1 ? searchQuestions(searchCommitted).slice(0, 4) : [], [searchCommitted])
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
    checkoutReturnPath.current = window.location.pathname + window.location.search
    window.history.pushState({ betweenView: "checkout" }, "", "/checkout")
    setOrderConfirmation(null)
    setView("checkout")
    setMenuOpen(false)
  }

  function closeCheckout() {
    window.history.replaceState(null, "", checkoutReturnPath.current || "/")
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
      const route = resolveRoute()
      setMenuOpen(false)
      setSearchOpen(false)
      setSourceOpen(false)
      setTocOpen(false)
      if (route.view === "confirmation") {
        setView(orderConfirmation ? "confirmation" : "not-found")
        setInfoSlug(null)
        return
      }
      setView(route.view)
      setInfoSlug(route.infoSlug)
      setMiracleId(route.miracleId ?? null)
      if (route.view === "questions" || route.view === "question-detail") {
        setQuestionFilter((current) => ({ ...questionFilterFromLocation(), focusId: route.questionId ?? questionFilterFromLocation().focusId, nonce: current.nonce + 1 }))
      }
      if (route.view !== "reader") window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [orderConfirmation])

  function pushPath(path: string) {
    if (window.location.pathname + window.location.search !== path) window.history.pushState({}, "", path)
  }

  function goHome() {
    pushPath("/")
    setInfoSlug(null)
    setView("opening")
    setMenuOpen(false)
    setSearchOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openInfo(slug: InfoSlug) {
    pushPath(INFO_PAGES[slug].path)
    setInfoSlug(slug)
    setView("info")
    setMenuOpen(false)
    setSearchOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openJourney() {
    pushPath("/journey")
    setView("journey")
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openQuestions(category = "الكل", focusId: string | null = null, options: { topic?: string; query?: string; view?: string } = {}) {
    pushPath(options.query ? `/questions?q=${encodeURIComponent(options.query)}` : focusId ? `/questions/${focusId}` : "/questions")
    setQuestionFilter({ category, focusId, topic: options.topic, query: options.query, view: options.view, nonce: questionFilter.nonce + 1 })
    setView("questions")
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function openMiracle(entry: MiracleEntry) {
    pushPath(`/miracles/${entry.id}`)
    setMiracleId(entry.id)
    setView("miracle-detail")
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
  }

  function toggleSavedQuestion(id: string) {
    setSavedQuestionIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  function markQuestionRead(id: string) {
    setReadQuestionIds((current) => current.includes(id) ? current : [...current, id])
  }

  function toggleSavedDiscovery(id: string) {
    setSavedDiscoveries((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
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

  function navigateSearch(initialQuery?: string) {
    const initial = typeof initialQuery === "string" ? initialQuery : ""
    setSearchOpen(true)
    setSearchLoading(true)
    setLoadError(false)
    setSearchQuery(initial)
    setSearchCommitted(initial.trim())
  }

  function openQuestionFromSearch(id: string) {
    setSearchOpen(false)
    openQuestions("الكل", id)
  }

  return (
    <div className={`experience theme-${theme}`}>
      <a className="skip-link" href="#main-content">تخطَّ إلى المحتوى</a>
      {view === "opening" && (
        <Opening
          onStart={() => openChapter(chapters[0])}
          onJourney={openJourney}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onQuestions={() => openQuestions()}
          onInfo={openInfo}
          onOpenCategory={(category) => openQuestions(category)}
          onOpenTopic={(category, topic) => openQuestions(category, null, { topic })}
          onOpenQuestion={(id) => openQuestions("الكل", id)}
          onOpenChapter={openChapter}
          savedDiscoveries={savedDiscoveries}
          onToggleDiscovery={toggleSavedDiscovery}
          offline={offline}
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
          onQuestions={() => openQuestions()}
          onOpenSavedQuestions={() => openQuestions("الكل", null, { view: "saved" })}
          onHome={goHome}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onOpenBookmark={openBookmark}
          onRemoveBookmark={(id) => setBookmarks((current) => current.filter((bookmark) => bookmark.id !== id))}
          onRetry={() => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1) }}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          savedQuestions={savedQuestionIds}
          readQuestions={readQuestionIds}
          visitDays={visitDays}
          highlights={highlights}
          savedDiscoveries={savedDiscoveries}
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
          onQuestions={() => openQuestions()}
          onTheme={setTheme}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onHome={goHome}
          onJourney={openJourney}
          onCaptureSelection={captureSelection}
          onSource={(page) => { setSourcePage(page); setSourceOpen(true) }}
          onRemoveHighlight={removeHighlight}
          onRetry={() => { setLoadError(false); setLoadAttempt((attempt) => attempt + 1) }}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          tocOpen={tocOpen}
          setTocOpen={setTocOpen}
          offline={offline}
        />
      )}

      {(view === "questions" || view === "question-detail") && (
        <QuestionLibrary
          key={questionFilter.nonce}
          initialCategory={questionFilter.category}
          initialTopic={questionFilter.topic}
          initialQuery={questionFilter.query}
          initialView={questionFilter.view}
          focusQuestionId={questionFilter.focusId}
          onHome={goHome}
          onJourney={openJourney}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onOpenChapter={openChapter}
          onOpenSection={openSection}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          savedQuestionIds={savedQuestionIds}
          readQuestionIds={readQuestionIds}
          onToggleSavedQuestion={toggleSavedQuestion}
          onMarkQuestionRead={markQuestionRead}
        />
      )}

      {(view === "miracles" || view === "miracle-detail") && (
        <MiraclesPage
          entry={view === "miracle-detail" && miracleId ? getMiracleEntry(miracleId) : null}
          onOpen={openMiracle}
          onOpenChapter={openChapter}
          onHome={goHome}
          onJourney={openJourney}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onQuestions={() => openQuestions()}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      {view === "info" && infoSlug && (
        <InfoPage
          slug={infoSlug}
          onHome={goHome}
          onJourney={openJourney}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onQuestions={() => openQuestions()}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      {view === "not-found" && (
        <NotFoundPage
          onHome={goHome}
          onJourney={openJourney}
          onRead={() => openChapter(savedChapter ?? chapters[0], savedChapter ? progress?.ratio ?? 0 : 0)}
          onQuestions={() => openQuestions()}
          onSearch={navigateSearch}
          onPurchase={openPurchase}
          onInfo={openInfo}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
        />
      )}

      {view === "checkout" && <CheckoutPage onBack={closeCheckout} onCreated={orderCreated} />}

      {view === "confirmation" && orderConfirmation && <OrderConfirmationPage order={orderConfirmation} onRead={() => { window.history.replaceState(null, "", "/"); openChapter(chapters[0]) }} onJourney={openJourney} />}

      <KnowledgeAssistant compact={view === "reader"} onOpenChapter={openChapter} onOpenSection={openSection} onOpenHit={openSearchHit} />

      {searchOpen && (
        <SearchDialog
          query={searchQuery}
          committed={searchCommitted}
          results={searchResults}
          questionResults={questionResults}
          loading={searchLoading}
          failed={loadError}
          onQuery={setSearchQuery}
          onClose={() => setSearchOpen(false)}
          onOpen={openSearchHit}
          onOpenQuestion={openQuestionFromSearch}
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
          <button type="button" onClick={saveHighlight}><Sparkles size={15} aria-hidden="true" /> تمييز</button>
          <button type="button" onClick={copySelection}><span className="quote-mark">“</span> نسخ</button>
          <button type="button" className="selection-close" aria-label="إغلاق" onClick={() => setSelection("")}><X size={15} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  )
}

function Opening({ onStart, onJourney, onSearch, onPurchase, onQuestions, onInfo, onOpenCategory, onOpenTopic, onOpenQuestion, onOpenChapter, savedDiscoveries, onToggleDiscovery, offline }: {
  onStart: () => void
  onJourney: () => void
  onSearch: (query?: string) => void
  onPurchase: () => void
  onQuestions: () => void
  onInfo: (slug: InfoSlug) => void
  onOpenCategory: (category: string) => void
  onOpenTopic: (category: string, topic: string) => void
  onOpenQuestion: (id: string) => void
  onOpenChapter: (chapter: Chapter) => void
  savedDiscoveries: string[]
  onToggleDiscovery: (id: string) => void
  offline: OfflineBook
}) {
  const [heroQuery, setHeroQuery] = useState("")
  const [cardFeedback, setCardFeedback] = useState<string | null>(null)
  const [highlightedCard, setHighlightedCard] = useState<string | null>(null)
  const daily = useMemo(() => getDailyDiscovery(readerQuestions), [])

  useEffect(() => {
    const cardId = new URLSearchParams(window.location.search).get("card")
    if (!cardId) return
    setHighlightedCard(cardId)
    const timer = window.setTimeout(() => {
      documentRoot().getElementById(`card-${cardId}`)?.scrollIntoView({ block: "center", inline: "center", behavior: preferredScrollBehavior() })
    }, 240)
    return () => window.clearTimeout(timer)
  }, [])
  const featuredQuestions = ["why-anything", "suffering", "intrusive-vs-genuine"]
    .map((id) => readerQuestions.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
  const introQuestion = readerQuestions.find((item) => item.category === INTRUSIVE_CATEGORY)
  const topicCards: Array<{ label: string; detail: string; action: () => void }> = [
    { label: "أصل الحياة والكون", detail: chapters[4].title, action: () => onOpenChapter(chapters[4]) },
    { label: "الأخلاق والمعنى", detail: chapters[32].title, action: () => onOpenChapter(chapters[32]) },
    { label: "القرآن والبيان", detail: chapters[60].title, action: () => onOpenChapter(chapters[60]) },
    { label: "الأديان والمقارنة", detail: chapters[16].title, action: () => onOpenChapter(chapters[16]) },
    { label: "الإنسان والغاية", detail: chapters[29].title, action: () => onOpenChapter(chapters[29]) },
    { label: "الوساوس والطمأنينة", detail: introQuestion?.question ?? "الوساوس والأفكار المتكررة", action: () => onOpenQuestion(introQuestion?.id ?? "intrusive-vs-genuine") },
  ]
  const featuredKnowledge = [9, 16, 40, 67].map((number) => chapters[number - 1])
  const dailyQuestion = daily.question
  const dailySaved = savedDiscoveries.includes(daily.card.id)

  async function shareCard(card: KnowledgeCard) {
    const copied = await copyTextToClipboard(knowledgeCardShareText(card, window.location.origin))
    setCardFeedback(copied ? `تم نسخ بطاقة: ${card.title}` : "تعذّر النسخ من المتصفح")
    window.setTimeout(() => setCardFeedback(null), 2600)
  }

  function openCardQuestion(card: KnowledgeCard) {
    const match = card.questionText ? readerQuestions.find((item) => item.question === card.questionText) : undefined
    if (match) onOpenQuestion(match.id)
    else onOpenChapter(chapters[card.chapterNumber - 1])
  }

  return (
    <>
      <main id="main-content" tabIndex={-1} className="opening-screen" dir="rtl">
        <div className="opening-sky" aria-hidden="true" />
        <div className="opening-art" aria-hidden="true"><img src="/assets/photos/opening-forest-1600.webp" srcSet="/assets/photos/opening-forest-800.webp 800w, /assets/photos/opening-forest-1600.webp 1600w" sizes="100vw" alt="" fetchPriority="high" decoding="async" /></div>
        <div className="opening-vignette" aria-hidden="true" />
        <p className="opening-brand">بين العدم واليقين <span>·</span> منصة معرفة</p>
        <button className="opening-search" type="button" onClick={() => onSearch()} aria-label="ابحث في الكتاب"><Search size={18} aria-hidden="true" /><span>اسأل وابحث في المعرفة</span></button>
        <div className="opening-content">
          <div className="title-rule"><span /></div>
          <p className="opening-eyebrow"><Sparkles size={13} aria-hidden="true" /> منصة معرفة إسلامية · الكتاب ومكتبة الأسئلة</p>
          <h1>بين العدم<br /><em>واليقين</em></h1>
          <p className="opening-subtitle">من سؤال الوجود إلى اليقين: اقرأ، واستكشف، واسأل.</p>
          <p className="opening-lead">كتاب كامل مجانًا، ومكتبة أسئلة مرتبطة بمواضعه، ومساعد مصادر يبحث في المنشور داخل المنصة فقط — لتفهم المسألة قبل أن تحكم عليها.</p>
          <form className="hero-search" role="search" aria-label="ابحث في المنصة" onSubmit={(event) => { event.preventDefault(); onSearch(heroQuery) }}>
            <Search size={17} aria-hidden="true" />
            <input type="text" value={heroQuery} onChange={(event) => setHeroQuery(event.target.value)} placeholder="ابحث عن سؤال أو موضوع…" aria-label="ابحث في الأسئلة والمخطوط" maxLength={200} />
            <button type="submit" aria-label="ابحث الآن"><ArrowLeft size={16} aria-hidden="true" /></button>
          </form>
          <div className="hero-fact-row" aria-label="أرقام المنصة">
            <span><strong>{readerQuestions.length.toLocaleString("ar-EG")}</strong> سؤالًا موثق المصدر</span>
            <span><strong>{stages.length.toLocaleString("ar-EG")}</strong> مراحل</span>
            <span><strong>{chapters.length.toLocaleString("ar-EG")}</strong> فصلًا</span>
            <span className="hero-fact-free">مجاني بالكامل</span>
          </div>
          <div className="opening-question">
            <span className="question-line" aria-hidden="true" />
            <p aria-label="لماذا يوجد شيء بدل لا شيء؟">لماذا يوجد شيء<br />بدل لا شيء؟</p>
          </div>
          <button className="begin-button" type="button" aria-label="ابدأ الرحلة مجانًا" onClick={onStart}>
            <span>ابدأ الرحلة مجانًا</span>
            <ArrowLeft size={19} aria-hidden="true" />
          </button>
          <div className="opening-secondary-actions">
            <a className="opening-download" href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} aria-hidden="true" /> تنزيل الكتاب كاملًا مجانًا</a>
            <button className="opening-purchase" type="button" onClick={onPurchase}>اطلب النسخة الورقية <span>٩٩٩ ج.م</span></button>
            <button className="opening-purchase" type="button" onClick={onQuestions}>تصفّح مكتبة الأسئلة</button>
            <a className="opening-purchase" href="/miracles"><Sparkles size={14} aria-hidden="true" /> معجزات القرآن</a>
          </div>
          <OfflineHeroControl offline={offline} />
          <div className="opening-signature"><span>لؤي الدين</span><span className="signature-dot" /><span>الطبعة الأولى · ٢٠٢٧</span></div>
        </div>
        <button className="journey-peek" type="button" onClick={onJourney}>
          <ArrowDown size={16} aria-hidden="true" />
          <span>خريطة الرحلة</span>
        </button>
        <div className="opening-coordinate" aria-hidden="true">٠١ <span>—</span> ٠٨</div>
      </main>

      <section className="platform-discovery" dir="rtl" aria-labelledby="platform-discovery-title">
        <div className="platform-discovery-copy">
          <p className="section-kicker"><span className="kicker-rule" /> مساحة معرفة إسلامية</p>
          <h2 id="platform-discovery-title">سؤال صعب يستحق<br /><em>إجابة واضحة.</em></h2>
          <p>استكشف أسئلة العقيدة والشكوك والقرآن والأديان والأسئلة الصعبة والوساوس، بإجابات مرتبطة بمواضعها من الكتاب والملحق.</p>
          <button type="button" onClick={onQuestions}>الرد على الشبهات <ArrowLeft size={15} aria-hidden="true" /></button>
          <a className="home-miracles-link" href="/miracles"><Sparkles size={15} aria-hidden="true" /> استكشف معجزات القرآن</a>
        </div>
        <div className="platform-category-grid" aria-label="أبواب مكتبة الأسئلة">
          {questionCategories.map((item) => {
            const count = readerQuestions.filter((question) => question.category === item.name).length
            return (
              <button type="button" className="platform-category-card" key={item.name} onClick={() => onOpenCategory(item.name)}>
                <span>
                  <small>{count.toLocaleString("ar-EG")} سؤالًا</small>
                  <strong>{item.name}</strong>
                  <p>{item.description}</p>
                </span>
                <ArrowLeft size={15} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </section>

      <section className="home-section home-daily" dir="rtl" aria-labelledby="home-daily-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> اكتشاف اليوم</p>
            <h2 id="home-daily-title">بطاقة اليوم<br /><em>وسؤال يستحق التأمل.</em></h2>
          </div>
          <span className="daily-date"><CalendarCheck size={15} aria-hidden="true" /> {new Date().toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" })}</span>
        </div>
        <div className="daily-grid">
          <article className="daily-card">
            <div className="daily-card-media">
              <img src={daily.card.image} alt={daily.card.imageAlt} loading="lazy" decoding="async" />
              <span className="daily-type">{daily.card.type}</span>
            </div>
            <div className="daily-card-copy">
              <h3>{daily.card.title}</h3>
              <p>{daily.card.body}</p>
              <blockquote>{daily.card.takeaway}</blockquote>
              <div className="daily-card-actions">
                <button type="button" className="daily-open" onClick={() => onOpenChapter(chapters[daily.card.chapterNumber - 1])}><BookOpen size={15} aria-hidden="true" /> الفصل {daily.card.chapterNumber}: {daily.card.chapterTitle}</button>
                <button type="button" className={dailySaved ? "saved" : ""} onClick={() => onToggleDiscovery(daily.card.id)} aria-pressed={dailySaved}>{dailySaved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />} {dailySaved ? "محفوظة" : "احفظ البطاقة"}</button>
                <button type="button" onClick={() => void shareCard(daily.card)}><Share2 size={15} aria-hidden="true" /> انسخ البطاقة</button>
              </div>
            </div>
          </article>
          <aside className="daily-question" aria-label="سؤال اليوم">
            <p className="section-kicker"><span className="kicker-rule" /> سؤال اليوم</p>
            <h3>{dailyQuestion.question}</h3>
            <p>{dailyQuestion.answer.length > 220 ? `${dailyQuestion.answer.slice(0, 220).trim()}…` : dailyQuestion.answer}</p>
            <small>{dailyQuestion.category} · {answerTypeLabel(dailyQuestion)}</small>
            <button type="button" onClick={() => onOpenQuestion(dailyQuestion.id)}>افتح الإجابة كاملة <ArrowLeft size={15} aria-hidden="true" /></button>
          </aside>
        </div>
        {cardFeedback && <p className="card-feedback" role="status">{cardFeedback}</p>}
      </section>

      <section className="home-section home-featured-questions" dir="rtl" aria-labelledby="featured-questions-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> من مكتبة الأسئلة</p>
            <h2 id="featured-questions-title">أسئلة يبدأ بها <em>الكثيرون.</em></h2>
          </div>
          <button type="button" onClick={onQuestions}>كل الأسئلة <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
        <div className="home-question-grid">
          {featuredQuestions.map((item) => (
            <article className="home-question-card" key={item.id}>
              <small>{item.category}</small>
              <h3>{item.question}</h3>
              <p>{item.answer.length > 180 ? `${item.answer.slice(0, 180).trim()}…` : item.answer}</p>
              <button type="button" onClick={() => onOpenQuestion(item.id)}>{answerTypeLabel(item)} <ArrowLeft size={14} aria-hidden="true" /></button>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section home-paths" dir="rtl" aria-labelledby="home-paths-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> مسارات مقترحة</p>
            <h2 id="home-paths-title">ابدأ من طريق <em>يناسب سؤالك.</em></h2>
          </div>
          <span className="rail-hint"><Compass size={15} aria-hidden="true" /> اختر مسارًا وابدأ من فصله الأول</span>
        </div>
        <div className="home-paths-rail" role="list" aria-label="مسارات التعلم المقترحة">
          {learningPaths.map((path) => (
            <article className="learning-path-card" role="listitem" key={path.id}>
              <span className="path-tag"><Waypoints size={14} aria-hidden="true" /> {path.tagline}</span>
              <h3>{path.title}</h3>
              <p>{path.description}</p>
              <div className="path-meta"><span>{path.chapterNumbers.length.toLocaleString("ar-EG")} فصول مختارة</span><span>{path.stagesLabel}</span></div>
              <div className="path-actions">
                <button type="button" className="path-start" onClick={() => onOpenChapter(chapters[path.chapterNumbers[0] - 1])}>ابدأ المسار <ArrowLeft size={14} aria-hidden="true" /></button>
                {path.questionCategory && path.questionTopic && <button type="button" onClick={() => onOpenTopic(path.questionCategory!, path.questionTopic!)}>أسئلة المسار</button>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section home-topics" dir="rtl" aria-labelledby="home-topics-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> أبواب المعرفة</p>
            <h2 id="home-topics-title">استكشف بحسب <em>الموضوع.</em></h2>
          </div>
          <button type="button" onClick={onJourney}>افتح الرحلة <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
        <div className="home-topic-grid">
          {topicCards.map((topic) => (
            <button type="button" className="home-topic-card" key={topic.label} onClick={topic.action}>
              <span><strong>{topic.label}</strong><small>{topic.detail}</small></span>
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section className="home-section home-knowledge" dir="rtl" aria-labelledby="home-knowledge-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> من قلب الكتاب</p>
            <h2 id="home-knowledge-title">فصول تُفتح بها <em>الأسئلة.</em></h2>
          </div>
          <button type="button" onClick={onStart}>ابدأ القراءة <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
        <div className="home-knowledge-grid">
          {featuredKnowledge.map((item) => (
            <button type="button" className="home-knowledge-card" key={item.id} onClick={() => onOpenChapter(item)}>
              <span className="knowledge-number">{formatNumber(item.number)}</span>
              <span className="knowledge-copy"><small>الفصل · ص {item.startPage}</small><strong>{item.title}</strong>{item.subject && <span>{item.subject}</span>}</span>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section className="home-section home-cards" dir="rtl" aria-labelledby="home-cards-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> بطاقات معرفة</p>
            <h2 id="home-cards-title">بطاقات تفتح <em>أفقًا.</em></h2>
          </div>
          <span className="rail-hint"><Share2 size={15} aria-hidden="true" /> احفظ البطاقة أو شاركها</span>
        </div>
        <div className="discovery-rail" role="list" aria-label="بطاقات المعرفة">
          {knowledgeCards.map((card) => {
            const saved = savedDiscoveries.includes(card.id)
            return (
              <article id={`card-${card.id}`} className={`discovery-card discovery-${card.id}${highlightedCard === card.id ? " is-highlighted" : ""}`} role="listitem" key={card.id}>
                <div className="discovery-media">
                  <img src={card.image} alt={card.imageAlt} loading="lazy" decoding="async" />
                  <span>{card.type}</span>
                </div>
                <div className="discovery-copy">
                  <h3>{card.title}</h3>
                  <p>{card.takeaway}</p>
                  <button type="button" className="discovery-chapter-link" onClick={() => onOpenChapter(chapters[card.chapterNumber - 1])}><BookOpen size={14} aria-hidden="true" /> الفصل {card.chapterNumber}: {card.chapterTitle}</button>
                </div>
                <div className="discovery-actions">
                  <button type="button" onClick={() => onToggleDiscovery(card.id)} aria-pressed={saved} aria-label={saved ? `إزالة حفظ بطاقة ${card.title}` : `احفظ بطاقة ${card.title}`}>{saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />} {saved ? "محفوظة" : "احفظ"}</button>
                  <button type="button" onClick={() => void shareCard(card)} aria-label={`انسخ بطاقة ${card.title}`}><Copy size={15} aria-hidden="true" /> نسخ</button>
                  {card.questionText && <button type="button" onClick={() => openCardQuestion(card)} aria-label={`افتح سؤال: ${card.questionText}`}><MessageCircle size={15} aria-hidden="true" /> السؤال</button>}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="home-section home-map" dir="rtl" aria-labelledby="home-map-title">
        <div className="home-section-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> خريطة المعرفة</p>
            <h2 id="home-map-title">كيف ترتبط <em>الأسئلة؟</em></h2>
          </div>
          <button type="button" onClick={onJourney}>خريطة الكتاب <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
        <p className="home-map-intro">ثماني محطات تربط سؤال البداية بالعلم والوحي والقرآن والغاية. اختر محطة لتفتح أسئلتها المرتبطة في مكتبة الأسئلة.</p>
        <div className="knowledge-map-grid">
          {knowledgeMapNodes.map((node) => (
            <button type="button" className="knowledge-map-node" key={node.id} onClick={() => onOpenTopic(node.questionCategory, node.questionTopic)}>
              <span className="map-node-number">{formatNumber(node.stageNumber)}</span>
              <span className="map-node-copy"><strong>{node.title}</strong><small>{node.subtitle}</small></span>
              <span className="map-node-topic">{node.questionTopic} <ArrowLeft size={13} aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </section>

      <div dir="rtl">
        <PurchaseSection onPurchase={onPurchase} onRead={onStart} />
      </div>

      <section className="home-return-cta" dir="rtl" aria-labelledby="home-return-title">
        <div>
          <p className="section-kicker"><span className="kicker-rule" /> عودة إلى البحث</p>
          <h2 id="home-return-title">هل بقي سؤال لم تجد <em>طريقه؟</em></h2>
          <p>ابحث في الأسئلة المنشورة وفي نص المخطوط، أو اسأل مساعد المصادر عن موضع مرتبط بسؤالك، أو أرسل سؤالك لتقرأه لاحقًا.</p>
        </div>
        <div className="home-return-actions">
          <button type="button" className="primary" onClick={() => onSearch()}>ابحث في المصادر <Search size={15} aria-hidden="true" /></button>
          <button type="button" onClick={onQuestions}>تصفح كل الأسئلة <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
      </section>

      <PlatformFooter onHome={goHomeSmooth} onJourney={onJourney} onRead={onStart} onQuestions={onQuestions} onSearch={() => onSearch()} onInfo={onInfo} />
    </>
  )
}

function goHomeSmooth() {
  window.scrollTo({ top: 0, behavior: preferredScrollBehavior() })
}

function PlatformFooter({ onHome, onJourney, onRead, onQuestions, onSearch, onInfo }: {
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onQuestions: () => void
  onSearch: () => void
  onInfo: (slug: InfoSlug) => void
}) {
  return <footer className="platform-footer" dir="rtl">
    <div className="platform-footer-brand">
      <strong>بين العدم واليقين</strong>
      <p>منصة معرفية تقدم إجابات واضحة عن الأسئلة الوجودية والعقدية والفكرية، من منظور إسلامي قائم على المعرفة والدليل، وتُحيل ما لا يثبت إلى موضعه.</p>
      <small className="platform-footer-disclaimer">المحتوى للتعلم والبحث، وليس فتوى شخصية ولا استشارة طبية أو نفسية.</small>
    </div>
    <div className="platform-footer-links">
      <div><b>استكشف</b>
        <a href="/" onClick={(event) => handleRouteClick(event, onHome)}>الرئيسية</a>
        <a href="/questions" onClick={(event) => handleRouteClick(event, onQuestions)}>اسأل وابحث</a>
        <a href="/journey" onClick={(event) => handleRouteClick(event, onJourney)}>الرحلة</a>
        <button type="button" onClick={onRead}>الكتاب</button>
      </div>
      <div><b>المحتوى</b>
        <button type="button" onClick={onSearch}>البحث في المصادر</button>
        <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf">تنزيل الكتاب</a>
        <a href="/methodology" onClick={(event) => handleRouteClick(event, () => onInfo("methodology"))}>المصادر والمنهجية</a>
        <a href="/content-policy" onClick={(event) => handleRouteClick(event, () => onInfo("content-policy"))}>سياسة المحتوى</a>
      </div>
      <div><b>عن المنصة</b>
        <a href="/about" onClick={(event) => handleRouteClick(event, () => onInfo("about"))}>عن المنصة</a>
        <a href="/mission" onClick={(event) => handleRouteClick(event, () => onInfo("mission"))}>رسالتنا</a>
        <a href="/contact" onClick={(event) => handleRouteClick(event, () => onInfo("contact"))}>تواصل معنا</a>
      </div>
      <div><b>الدعم والقانون</b>
        <a href="/privacy" onClick={(event) => handleRouteClick(event, () => onInfo("privacy"))}>سياسة الخصوصية</a>
        <a href="/terms" onClick={(event) => handleRouteClick(event, () => onInfo("terms"))}>شروط الاستخدام</a>
        <a href="/copyright" onClick={(event) => handleRouteClick(event, () => onInfo("copyright"))}>حقوق النشر</a>
      </div>
    </div>
    <div className="platform-footer-bottom"><span>© ٢٠٢٧ بين العدم واليقين</span><span>لؤي الدين · جميع الحقوق محفوظة</span></div>
  </footer>
}

function SiteNav({ active, onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onMenu, onInfo, menuOpen = false }: {
  active?: "journey" | "reader" | "questions" | "miracles" | "about"; onHome: () => void; onJourney: () => void; onRead: () => void; onQuestions: () => void; onSearch: () => void; onPurchase: () => void; onMenu: () => void; onInfo: (slug: InfoSlug) => void; menuOpen?: boolean
}) {
  return (
    <header className="site-nav" dir="rtl">
      <button className="wordmark" type="button" onClick={onHome} aria-label="بين العدم واليقين — العودة إلى الرئيسية">
        <span>بين العدم واليقين</span>
      </button>
      <nav className="desktop-nav" aria-label="التنقل الرئيسي">
        <details className={`desktop-discover ${active === "questions" || active === "miracles" ? "active" : ""}`}>
          <summary>استكشف <ChevronDown size={13} aria-hidden="true" /></summary>
          <div>
            <a href="/questions" aria-current={active === "questions" ? "page" : undefined} onClick={(event) => handleRouteClick(event, onQuestions)}>الرد على الشبهات</a>
            <a href="/miracles" aria-current={active === "miracles" ? "page" : undefined}>معجزات القرآن</a>
          </div>
        </details>
        <button type="button" className={active === "journey" ? "active" : ""} aria-current={active === "journey" ? "page" : undefined} onClick={onJourney}>الرحلة</button>
        <button type="button" className={active === "reader" ? "active" : ""} aria-current={active === "reader" ? "page" : undefined} onClick={onRead}>الكتاب</button>
        <button type="button" className={active === "about" ? "active" : ""} aria-current={active === "about" ? "page" : undefined} onClick={() => onInfo("about")}>عن المنصة</button>
      </nav>
      <div className="nav-actions">
        <button type="button" className="purchase-nav-action" onClick={onPurchase}>النسخة الورقية <span>٩٩٩ ج.م</span></button>
        <button type="button" className="nav-search" onClick={() => onSearch()}><Search size={16} aria-hidden="true" /><span>ابحث في الكتاب</span><kbd>⌘ K</kbd></button>
        <button type="button" className="mobile-menu-trigger" onClick={onMenu} aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={menuOpen} aria-controls="mobile-navigation">{menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}</button>
      </div>
    </header>
  )
}

function MiraclesPage({ entry, onOpen, onOpenChapter, onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onInfo, menuOpen, setMenuOpen }: {
  entry: MiracleEntry | null
  onOpen: (entry: MiracleEntry) => void
  onOpenChapter: (chapter: Chapter) => void
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onQuestions: () => void
  onSearch: () => void
  onPurchase: () => void
  onInfo: (slug: InfoSlug) => void
  menuOpen: boolean
  setMenuOpen: (value: boolean) => void
}) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<MiracleCategory>("الكل")
  const [blocks, setBlocks] = useState<ReadingBlock[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!entry) return
    let active = true
    setLoading(true)
    setFailed(false)
    loadPageRange(entry.chapter.startPage, entry.chapter.endPage)
      .then((loaded) => {
        if (active) setBlocks(getChapterBlocks(loaded, entry.chapter))
      })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [entry?.id])

  const normalizedQuery = query.trim().toLocaleLowerCase("ar")
  const filteredEntries = miracleEntries.filter((item) =>
    (category === "الكل" || item.category === category)
    && (!normalizedQuery || `${item.title} ${item.category} ${item.evidenceLabel}`.toLocaleLowerCase("ar").includes(normalizedQuery)),
  )
  const allVerses = blocks.flatMap((block, index) => {
    if (block.type !== "verse") return []
    const preceding = blocks[index - 1]?.text ?? ""
    const reference = preceding.length < 70 && /[·٠-٩0-9]/u.test(preceding) ? preceding : ""
    const context = blocks.slice(Math.max(0, index - 3), index + 1).map((item) => item.text).join(" ").toLocaleLowerCase("ar")
    const focused = entry?.focusTerms?.some((term) => context.includes(term))
    return [{ text: block.text, reference, page: block.page, focused }]
  })
  const focusedVerses = entry?.focusTerms ? allVerses.filter((verse) => verse.focused) : allVerses
  const verses = focusedVerses.length ? focusedVerses : allVerses
  const focusedExcerpt = entry?.focusTerms
    ? blocks.find((block) => block.type === "paragraph" && entry.focusTerms!.some((term) => block.text.toLocaleLowerCase("ar").includes(term)))?.text
    : undefined
  const related = entry
    ? miracleEntries.filter((item) => item.id !== entry.id && item.category === entry.category).slice(0, 4)
    : []
  const dailyIndex = Math.floor(Date.now() / 86_400_000) % miracleEntries.length

  return (
    <main id="main-content" tabIndex={-1} className="miracles-page" dir="rtl">
      <SiteNav active="miracles" onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu active="miracles" onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}

      {!entry ? (
        <div className="miracles-shell">
          <header className="miracles-hero">
            <span className="section-kicker"><Sparkles size={14} aria-hidden="true" /> مكتبة موضوعية من فصول الكتاب</span>
            <h1>معجزات القرآن <em>وآياته.</em></h1>
            <p>استكشف الموضوعات التي أفرد لها الكتاب فصولًا، من آيات الكون والإنسان إلى العدد والبيان والتاريخ. كل بطاقة تقود إلى نقاش الكتاب نفسه ومراجعه؛ دون إضافة ادعاءات من خارج النص.</p>
            <div className="miracles-hero-actions">
              <a href={`/miracles/${miracleEntries[dailyIndex].id}`} onClick={(event) => handleRouteClick(event, () => onOpen(miracleEntries[dailyIndex]))}><Sparkles size={16} aria-hidden="true" /> اكتشف موضوعًا</a>
              <span>{toArabicDigits(miracleEntries.length)} موضوعًا موصولًا بفصول الكتاب</span>
            </div>
          </header>
          <section className="miracles-library" aria-label="موضوعات القرآن في الكتاب">
            <div className="miracles-library-head">
              <div><span className="section-kicker">من الفهرس إلى الدليل</span><h2>اختر بابًا <em>للتأمل.</em></h2></div>
              <label className="miracles-search"><Search size={17} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="ابحث عن موضوع أو إشارة…" aria-label="ابحث في موضوعات القرآن" /></label>
            </div>
            <div className="miracle-category-list" role="group" aria-label="تصفية موضوعات القرآن">
              {miracleCategories.map((item) => <button type="button" key={item} className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
            </div>
            <p className="miracle-result-count" role="status">{toArabicDigits(filteredEntries.length)} موضوعًا في هذا العرض</p>
            {filteredEntries.length ? (
              <div className="miracle-card-grid">
                {filteredEntries.map((item, index) => (
                  <a className="miracle-card" href={`/miracles/${item.id}`} key={item.id} onClick={(event) => handleRouteClick(event, () => onOpen(item))}>
                    <span className="miracle-card-index">{formatNumber(index + 1)}</span>
                    <span className="miracle-card-content"><small>{item.category} · {item.evidenceLabel}</small><strong>{item.title}</strong><span>الفصل {formatNumber(item.chapter.number)} · الصفحة {toArabicDigits(item.chapter.startPage)}</span></span>
                    <ArrowLeft size={17} aria-hidden="true" />
                  </a>
                ))}
              </div>
            ) : <div className="miracles-empty"><Search size={20} aria-hidden="true" /><p>لم نعثر على موضوع بهذه الصياغة.</p><button type="button" onClick={() => { setQuery(""); setCategory("الكل") }}>عرض كل الموضوعات</button></div>}
          </section>
          <section className="miracles-method-note"><BookOpen size={19} aria-hidden="true" /><p><strong>منهج المكتبة</strong> كل موضوع هنا مرتبط بفصل موجود في الكتاب. الاقتباسات والآيات والمراجع في صفحة الموضوع مأخوذة من نص الفصل، وأي نقاش علمي يُعرض بوصفه طرح الكتاب لا بوصفه إجماعًا علميًا مستقلًا.</p></section>
        </div>
      ) : (
        <article className="miracle-detail-shell">
          <nav className="miracle-breadcrumbs" aria-label="مسار التنقل"><a href="/miracles">معجزات القرآن</a><span aria-hidden="true">/</span><span>{entry.category}</span></nav>
          <header className="miracle-detail-hero">
            <span className="section-kicker">{entry.category} · الفصل {formatNumber(entry.chapter.number)}</span>
            <h1>{entry.title}</h1>
            {entry.chapter.subject && <p className="miracle-detail-subject">{entry.chapter.subject}</p>}
            <p>نقرأ هذا الموضوع من موضعه في الكتاب، مع إظهار الآيات التي يوردها الفصل ونصه الأصلي حتى يستطيع القارئ التحقق والمتابعة في سياقها.</p>
            <div className="miracle-detail-actions">
              <button type="button" onClick={() => onOpenChapter(entry.chapter)}><BookOpen size={16} aria-hidden="true" /> افتح الفصل في القارئ</button>
              <span>ص {toArabicDigits(entry.chapter.startPage)}–{toArabicDigits(entry.chapter.endPage)}</span>
            </div>
          </header>
          <div className="miracle-detail-grid">
            <section className="miracle-content-column">
              <section className="miracle-source-intro"><span className="section-kicker">كما يعرضه الكتاب</span><h2>موضع الفكرة <em>في الرحلة.</em></h2>{loading ? <p role="status">نحمّل صفحات الفصل…</p> : failed ? <p role="alert">تعذّر تحميل نص الفصل. <button type="button" onClick={() => { setFailed(false); setLoading(true); loadPageRange(entry.chapter.startPage, entry.chapter.endPage).then((loaded) => setBlocks(getChapterBlocks(loaded, entry.chapter))).catch(() => setFailed(true)).finally(() => setLoading(false)) }}>أعد المحاولة</button></p> : <p>{focusedExcerpt ? getExcerpt([{ type: "paragraph", text: focusedExcerpt, page: entry.chapter.startPage }], 520) : getExcerpt(blocks, 520) || `يعرض الفصل «${entry.title}» موضوعه ضمن ${entry.category}، ويمكن قراءة النص الأصلي ومراجعه أدناه.`}</p>}</section>
              {verses.length > 0 && <section className="miracle-verses"><span className="section-kicker">النصوص القرآنية الواردة في الفصل</span><h2>الآية في <em>سياقها.</em></h2>{verses.map((verse, index) => <blockquote key={`${verse.page}-${index}`}><p>{verse.text}</p><footer>{verse.reference || "من نص الفصل"} · ص {toArabicDigits(verse.page)}</footer></blockquote>)}</section>}
              {!loading && !failed && <details className="miracle-original-text"><summary><BookOpenText size={17} aria-hidden="true" /> قراءة نص الفصل كاملًا من المخطوط <ChevronDown size={16} aria-hidden="true" /></summary><div>{blocks.map((block, index) => block.type === "verse" ? <blockquote key={`${block.page}-${index}`}><p>{block.text}</p><small>ص {toArabicDigits(block.page)}</small></blockquote> : block.type === "heading" ? <h3 key={`${block.page}-${index}`}>{block.text.replace(/^✦\s*/u, "")}</h3> : <p key={`${block.page}-${index}`} className={block.type === "sources" ? "miracle-source-heading" : ""}>{block.text}</p>)}</div></details>}
              {related.length > 0 && <section className="miracle-related"><h2>تابع التأمل <em>في الباب نفسه.</em></h2><div>{related.map((item) => <a href={`/miracles/${item.id}`} key={item.id} onClick={(event) => handleRouteClick(event, () => onOpen(item))}><span>{item.evidenceLabel}</span><strong>{item.title}</strong><ArrowLeft size={15} aria-hidden="true" /></a>)}</div></section>}
            </section>
            <aside className="miracle-context-card"><span className="section-kicker">صلة بالكتاب</span><strong>المرحلة {formatNumber(entry.chapter.stageId)}</strong><p>{stages[entry.chapter.stageId - 1]?.title}</p><hr /><span>الفصل الأصلي</span><strong>{entry.chapter.title}</strong><button type="button" onClick={() => onOpenChapter(entry.chapter)}>انتقل إلى القراءة <ArrowLeft size={14} aria-hidden="true" /></button><a href={`/questions?q=${encodeURIComponent(entry.chapter.subject ?? entry.category)}`}><MessageSquarePlus size={15} aria-hidden="true" /> ابحث عن أسئلة مرتبطة</a></aside>
          </div>
        </article>
      )}
    </main>
  )
}

function InfoPage({ slug, onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onInfo, menuOpen, setMenuOpen }: {
  slug: InfoSlug
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onQuestions: () => void
  onSearch: () => void
  onPurchase: () => void
  onInfo: (slug: InfoSlug) => void
  menuOpen: boolean
  setMenuOpen: (value: boolean) => void
}) {
  const page = INFO_PAGES[slug]
  return (
    <main id="main-content" tabIndex={-1} className="info-page" dir="rtl">
      <SiteNav active="about" onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu active="about" onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}
      <div className="info-shell">
        <nav className="breadcrumbs" aria-label="مسار التنقل">
          <a href="/" onClick={(event) => handleRouteClick(event, onHome)}>الرئيسية</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{page.title}</span>
        </nav>
        <header className="info-hero">
          <p className="section-kicker"><span className="kicker-rule" /> {page.kicker}</p>
          <h1>{page.title}</h1>
          <p className="info-intro">{page.intro}</p>
        </header>
        <div className="info-content">
          {page.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.bullets && <ul>{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
            </section>
          ))}
          {slug === "contact" && (
            <a className="info-whatsapp" href={supportWhatsAppUrl} target="_blank" rel="noreferrer">
              <MessageCircle size={17} aria-hidden="true" /> راسل الدعم عبر واتساب <span dir="ltr">{supportWhatsApp}</span>
            </a>
          )}
        </div>
        <nav className="info-related" aria-label="صفحات معلومات ذات صلة">
          <span>صفحات ذات صلة</span>
          {INFO_PAGES_LIST.filter((item) => item.slug !== slug).slice(0, 5).map((item) => (
            <a key={item.slug} href={item.path} onClick={(event) => handleRouteClick(event, () => onInfo(item.slug))}>{item.title}</a>
          ))}
        </nav>
      </div>
      <PlatformFooter onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onInfo={onInfo} />
    </main>
  )
}

function NotFoundPage({ onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onInfo, menuOpen, setMenuOpen }: {
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onQuestions: () => void
  onSearch: () => void
  onPurchase: () => void
  onInfo: (slug: InfoSlug) => void
  menuOpen: boolean
  setMenuOpen: (value: boolean) => void
}) {
  return (
    <main id="main-content" tabIndex={-1} className="not-found-page" dir="rtl">
      <SiteNav onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}
      <section className="not-found-shell">
        <p className="section-kicker"><span className="kicker-rule" /> خطأ ٤٠٤</p>
        <h1>هذه الصفحة ليست<br /><em>على الخريطة.</em></h1>
        <p>الرابط الذي فتحته غير موجود أو تغيّر موضعه. يمكنك العودة إلى الرئيسية، أو البحث في مكتبة الأسئلة والمخطوط، أو استكشاف رحلة الكتاب.</p>
        <div className="not-found-actions">
          <a className="primary" href="/" onClick={(event) => handleRouteClick(event, onHome)}>العودة إلى الرئيسية <ArrowLeft size={15} aria-hidden="true" /></a>
          <button type="button" onClick={onQuestions}>اسأل وابحث</button>
          <button type="button" onClick={() => onSearch()}>ابحث في المصادر</button>
          <button type="button" onClick={onJourney}>خريطة الرحلة</button>
        </div>
        <p className="not-found-path">المسار المطلوب: <code dir="ltr">{window.location.pathname}</code></p>
      </section>
      <PlatformFooter onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onInfo={onInfo} />
    </main>
  )
}

function Journey({ document, loadError, completed, bookmarks, progress, onOpen, onOpenSection, onSearch, onPurchase, onQuestions, onOpenSavedQuestions, onHome, onRead, onOpenBookmark, onRemoveBookmark, onRetry, onInfo, menuOpen, setMenuOpen, savedQuestions, readQuestions, visitDays, highlights, savedDiscoveries }: {
  document: ManuscriptDocument | null; loadError: boolean; completed: string[]; bookmarks: ReadingBookmark[]; progress: ProgressState | null
  onOpen: (chapter: Chapter, ratio?: number) => void; onOpenSection: (section: BookSection) => void; onSearch: () => void; onPurchase: () => void; onQuestions: () => void; onOpenSavedQuestions: () => void; onHome: () => void; onRead: () => void; onOpenBookmark: (bookmark: ReadingBookmark) => void; onRemoveBookmark: (id: string) => void; onRetry: () => void; onInfo: (slug: InfoSlug) => void; menuOpen: boolean; setMenuOpen: (value: boolean) => void
  savedQuestions: string[]; readQuestions: string[]; visitDays: string[]; highlights: Record<string, string[]>; savedDiscoveries: string[]
}) {
  const resume = progress ? chapters.find((chapter) => chapter.id === progress.chapterId) : undefined
  const completedPercent = Math.round((completed.length / chapters.length) * 100)
  const highlightCount = Object.values(highlights).reduce((sum, values) => sum + values.length, 0)
  const streak = readingStreak(visitDays)
  const savedCards = knowledgeCards.filter((card) => savedDiscoveries.includes(card.id))
  return (
    <main id="main-content" tabIndex={-1} className="journey-page" dir="rtl">
      <SiteNav active="journey" onHome={onHome} onJourney={() => window.scrollTo({ top: 0, behavior: "smooth" })} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu active="journey" onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={() => setMenuOpen(false)} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}
      <section className="journey-heading">
        <div className="journey-heading-copy">
          <p className="section-kicker"><span className="kicker-rule" /> فهرس الطريق</p>
          <h1>يسير هذا الكتاب<br /><em>في ثماني مراحل.</em></h1>
          <p className="journey-intro">هذا كتاب رحلة، لا كتاب جدل. وهو رحلة بين إنسان وآلة تبحث فيها عن الحقيقة، تبدأ من العدم وتنتهي إلى اليقين.</p>
          <div className="journey-count"><span>٨</span><span className="count-divider" /><span>مراحل متصلة</span><span className="count-divider" /><span>٧٠ فصلًا</span></div>
          <div className="journey-access-actions">
            <button type="button" onClick={onRead}>اقرأ الكتاب مجانًا <ArrowLeft size={15} aria-hidden="true" /></button>
            <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} aria-hidden="true" /> نزّل PDF كاملًا</a>
          </div>
        </div>
        <div className="journey-orbit" aria-hidden="true"><span className="orbit-ring ring-one" /><span className="orbit-ring ring-two" /><span className="orbit-point" /><span className="orbit-core" /></div>
      </section>

      {resume && (
        <button className="resume-strip" type="button" onClick={() => onOpen(resume, progress?.ratio ?? 0)}>
          <span className="resume-mark"><BookOpenText size={17} aria-hidden="true" /></span>
          <span className="resume-copy"><small>عُد إلى موضعك</small><strong>{resume.title}</strong></span>
          <span className="resume-progress"><span style={{ width: `${Math.max(7, (progress?.ratio ?? 0) * 100)}%` }} /></span>
          <span className="resume-link">تابع <ArrowLeft size={15} aria-hidden="true" /></span>
        </button>
      )}

      <section className="reading-dashboard" aria-labelledby="dashboard-title">
        <div className="dashboard-head">
          <div>
            <p className="section-kicker"><span className="kicker-rule" /> لوحتك المعرفية</p>
            <h2 id="dashboard-title">رحلتك <em>حتى الآن.</em></h2>
          </div>
          <p className="dashboard-note"><Info size={14} aria-hidden="true" /> تُحفظ تقدمك ومحفوظاتك على هذا الجهاز فقط، بلا حساب ولا تتبّع.</p>
        </div>
        <div className="dashboard-grid">
          <article className="dashboard-stat dashboard-stat-wide">
            <span className="dashboard-icon"><BookOpenText size={18} aria-hidden="true" /></span>
            <div><small>تقدّم الكتاب</small><strong>{completed.length.toLocaleString("ar-EG")} من {chapters.length.toLocaleString("ar-EG")} فصلًا</strong></div>
            <span className="dashboard-bar" aria-label={`نسبة إكمال الكتاب ${completedPercent}%`}><span style={{ width: `${completedPercent}%` }} /></span>
            <em>{completedPercent.toLocaleString("ar-EG")}٪ مكتمل</em>
          </article>
          <article className="dashboard-stat">
            <span className="dashboard-icon"><CalendarCheck size={18} aria-hidden="true" /></span>
            <div><small>أيام الحضور المتواصلة</small><strong>{formatDayCount(streak)}</strong></div>
            <em>بلا ضغط ولا عقاب؛ عُد متى شئت.</em>
          </article>
          <article className="dashboard-stat">
            <span className="dashboard-icon"><Bookmark size={18} aria-hidden="true" /></span>
            <div><small>علامات القراءة</small><strong>{bookmarks.length.toLocaleString("ar-EG")} موضعًا</strong></div>
            <em>مواضع محفوظة داخل الكتاب.</em>
          </article>
          <article className="dashboard-stat">
            <span className="dashboard-icon"><MessageCircle size={18} aria-hidden="true" /></span>
            <div><small>مكتبة الأسئلة</small><strong>{savedQuestions.length.toLocaleString("ar-EG")} محفوظ · {readQuestions.length.toLocaleString("ar-EG")} مقروء</strong></div>
            <em>من أصل {readerQuestions.length.toLocaleString("ar-EG")} سؤالًا موثق المصدر.</em>
          </article>
          <article className="dashboard-stat">
            <span className="dashboard-icon"><Sparkles size={18} aria-hidden="true" /></span>
            <div><small>نصوص مميزة</small><strong>{highlightCount.toLocaleString("ar-EG")} تمييزًا</strong></div>
            <em>تعود إليها داخل صفحات الكتاب.</em>
          </article>
        </div>
        <div className="dashboard-actions">
          <button type="button" className="primary" onClick={onRead}>تابع القراءة <ArrowLeft size={15} aria-hidden="true" /></button>
          <button type="button" onClick={onOpenSavedQuestions}>المحفوظات من الأسئلة <ArrowLeft size={15} aria-hidden="true" /></button>
          <button type="button" onClick={onQuestions}>كل الأسئلة <ArrowLeft size={15} aria-hidden="true" /></button>
        </div>
        {savedCards.length > 0 && <div className="dashboard-saved">
          <strong>بطاقات معرفة محفوظة</strong>
          <div>{savedCards.map((card) => <button type="button" key={card.id} onClick={() => onOpen(chapters[card.chapterNumber - 1])}><BookmarkCheck size={14} aria-hidden="true" /> {card.title} <small>الفصل {card.chapterNumber}</small></button>)}</div>
        </div>}
      </section>

      <section className="journey-paths" aria-label="مسارات القراءة المقترحة">
        <div className="stage-list-heading"><span>مسارات قراءة مختارة</span><span>ابدأ من الفصل الأول</span></div>
        <div className="journey-paths-grid">
          {learningPaths.map((path) => (
            <article className="journey-path-card" key={path.id}>
              <span className="path-tag"><GraduationCap size={14} aria-hidden="true" /> {path.tagline}</span>
              <h3>{path.title}</h3>
              <p>{path.description}</p>
              <button type="button" onClick={() => onOpen(chapters[path.chapterNumbers[0] - 1])}>ابدأ المسار <ArrowLeft size={14} aria-hidden="true" /></button>
            </article>
          ))}
        </div>
      </section>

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
        <div className="bookmark-list">{bookmarks.slice().reverse().map((bookmark) => <div className="bookmark-row" key={bookmark.id}><button type="button" onClick={() => onOpenBookmark(bookmark)}><Bookmark size={15} aria-hidden="true" /> <span>{bookmark.label}</span><ArrowLeft size={13} aria-hidden="true" /></button><button type="button" className="bookmark-remove" onClick={() => onRemoveBookmark(bookmark.id)} aria-label={`حذف ${bookmark.label}`}><X size={14} aria-hidden="true" /></button></div>)}</div>
      </section>}

      <PurchaseSection onPurchase={onPurchase} />

      <section className="book-matter">
        <div className="matter-heading"><span>قبل الطريق وبعده</span><span>مداخل وملاحق المخطوط</span></div>
        <div className="matter-columns">
          <div className="matter-group"><h2>مداخل الكتاب</h2>{frontMatter.map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}><span>{section.title}</span><small>ص {section.startPage}</small><ArrowLeft size={14} aria-hidden="true" /></button>)}</div>
          <div className="matter-group"><h2>ملاحق وختام</h2>{backMatter.map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}><span>{section.title}</span><small>ص {section.startPage}</small><ArrowLeft size={14} aria-hidden="true" /></button>)}</div>
        </div>
      </section>

      <footer className="journey-footer">
        <span>بين العدم واليقين</span><span>لؤي الدين · ٢٠٢٧</span>
        <button type="button" onClick={onRead}>ابدأ القراءة <ArrowLeft size={15} aria-hidden="true" /></button>
      </footer>
      <PlatformFooter onHome={onHome} onJourney={() => window.scrollTo({ top: 0, behavior: "smooth" })} onRead={onRead} onQuestions={onQuestions} onSearch={onSearch} onInfo={onInfo} />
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
        <span className="stage-chevron"><ChevronDown size={18} strokeWidth={1.3} aria-hidden="true" /></span>
      </button>
      {expanded && (
        <div className="stage-expanded">
          <div className="stage-expanded-top">
            <p>{stage.subtitle}</p>
            <div className="stage-expanded-actions">
              <button type="button" onClick={() => onOpenSection(opening)}>اقرأ مدخل المرحلة <small>ص {opening.startPage}</small> <ArrowLeft size={15} aria-hidden="true" /></button>
              <button type="button" onClick={onOpen}>ابدأ من الفصل الأول <ArrowLeft size={15} aria-hidden="true" /></button>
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
          {supplements.length > 0 && <div className="supplement-list">{supplements.map((item) => <button type="button" key={item.id} onClick={() => onOpenSection(item)}><span className="supplement-dash" />{item.title}<small>ص {item.startPage}</small><ArrowLeft size={14} aria-hidden="true" /></button>)}</div>}
        </div>
      )}
      <span className="stage-index-ghost" aria-hidden="true">{formatNumber(index + 1)}</span>
    </article>
  )
}

function PurchaseSection({ onPurchase, onRead }: { onPurchase: () => void; onRead?: () => void }) {
  return (
    <section className="purchase-section" id="purchase" aria-labelledby="purchase-title">
      <div className="purchase-cover-wrap"><img src="/assets/photos/open-book-1600.webp" srcSet="/assets/photos/open-book-800.webp 800w, /assets/photos/open-book-1600.webp 1600w" sizes="(max-width: 780px) 84vw, 370px" alt="كتاب مفتوح في إضاءة هادئة" loading="lazy" decoding="async" /><span>القراءة على الورق</span></div>
      <div className="purchase-copy">
        <p className="section-kicker"><span className="kicker-rule" /> نسخة مطبوعة تصلك إلى باب البيت</p>
        <h2 id="purchase-title">بين العدم<br /><em>واليقين</em></h2>
        <p className="purchase-subtitle">رحلة عقل من العدم إلى اليقين</p>
        <p className="purchase-description">من سؤال الوجود الأول، إلى العلم والعقل، ثم سؤال الخالق والرسالة، فالإسلام والقرآن. اقرأ الكتاب كاملًا أو نزّل ملفه الأصلي مجانًا؛ وإن رغبت في نسخة مطبوعة، تصلك إلى عنوانك مقابل ٩٩٩ جنيهًا مصريًا.</p>
        <div className="purchase-author"><span>المؤلف</span><strong>لؤي الدين</strong><span className="purchase-dot" /><span>القراءة وملف PDF مجانًا</span></div>
        <div className="purchase-offer"><div><span>النسخة الورقية</span><strong>٩٩٩ <small>جنيه مصري</small></strong></div><button type="button" onClick={onPurchase}>اطلب نسختك الورقية <ArrowLeft size={17} aria-hidden="true" /></button></div>
        <div className="purchase-free-actions">
          <a className="purchase-free-download" href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} aria-hidden="true" /> تنزيل النسخة الرقمية مجانًا</a>
          {onRead && <button type="button" className="purchase-read-free" onClick={onRead}>اقرأ الكتاب على الموقع <ArrowLeft size={15} aria-hidden="true" /></button>}
        </div>
      </div>
      <span className="purchase-orbit" aria-hidden="true" />
    </section>
  )
}

function Reader({ chapter, activeSection, articleRef, stage, blocks, wordCount, previousChapter, nextChapter, chapters: allChapters, bookmarks, highlights, searchMatch, fontSize, theme, progress, pageIndex, onPageChange, history, document: manuscript, loadingError, onOpen, onOpenSection, onBookmark, onFontChange, readingMode, onReadingMode, lineHeight, onLineHeight, readingWidth, onReadingWidth, onQuestions, onTheme, onSearch, onPurchase, onHome, onJourney, onCaptureSelection, onSource, onRemoveHighlight, onRetry, onInfo, menuOpen, setMenuOpen, tocOpen, setTocOpen, offline }: {
  chapter: Chapter; activeSection: BookSection | null; articleRef: React.RefObject<HTMLElement | null>; stage: Stage; blocks: ReadingBlock[]; wordCount: number; previousChapter?: Chapter; nextChapter?: Chapter; chapters: Chapter[]
  bookmarks: ReadingBookmark[]; highlights: string[]; searchMatch: string; fontSize: number; theme: Theme; progress: number; history: string[]; document: ManuscriptDocument | null; loadingError: boolean
  pageIndex: number; onPageChange: (index: number) => void
  onOpen: (chapter: Chapter, ratio?: number) => void; onOpenSection: (section: BookSection) => void; onBookmark: () => void; onFontChange: (delta: number) => void; readingMode: "page" | "continuous"; onReadingMode: (mode: "page" | "continuous") => void; lineHeight: number; onLineHeight: (value: number) => void; readingWidth: "comfortable" | "wide"; onReadingWidth: (value: "comfortable" | "wide") => void; onQuestions: () => void; onTheme: (theme: Theme) => void
  onSearch: () => void; onPurchase: () => void; onHome: () => void; onJourney: () => void; onCaptureSelection: () => void; onSource: (page: number) => void
  onRemoveHighlight: (value: string) => void; onRetry: () => void; onInfo: (slug: InfoSlug) => void
  menuOpen: boolean; setMenuOpen: (value: boolean) => void; tocOpen: boolean; setTocOpen: (value: boolean) => void
  offline: OfflineBook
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
  const [toolsOpen, setToolsOpen] = useState(false)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [readerNavVisible, setReaderNavVisible] = useState(false)
  const tocPanelRef = useRef<HTMLElement>(null)
  const tocCloseRef = useRef<HTMLButtonElement>(null)
  const tocTriggerRef = useRef<HTMLButtonElement>(null)
  const lastScrollY = useRef(0)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const wheelGesture = useRef({ value: 0, time: 0 })
  const restorePageFocus = useRef(false)
  useEffect(() => {
    lastScrollY.current = window.scrollY
    const onScroll = () => {
      const current = window.scrollY
      const delta = current - lastScrollY.current
      if (Math.abs(delta) >= 8) {
        if (current < 36 || delta < 0) setReaderNavVisible(current >= 36)
        else setReaderNavVisible(false)
      }
      lastScrollY.current = current
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  useEffect(() => {
    if (!tocOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    tocCloseRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        setTocOpen(false)
        return
      }
      if (event.key !== "Tab") return
      const focusable = tocPanelRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], summary, [tabindex]:not([tabindex='-1'])")
      if (!focusable?.length) return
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
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.body.style.overflow = previousOverflow
      window.setTimeout(() => tocTriggerRef.current?.focus(), 0)
    }
  }, [tocOpen, setTocOpen])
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
  const navigatePage = (direction: "next" | "previous", verticalEdge = false, alignTop = false) => {
    const nextIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (nextIndex >= 0 && nextIndex < pageCount) {
      goToPage(nextIndex, direction)
      if (alignTop || verticalEdge) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const updatedRect = articleRef.current?.querySelector<HTMLElement>(".book-page")?.getBoundingClientRect()
          if (!updatedRect) return
          const top = verticalEdge
            ? direction === "next"
              ? window.scrollY + updatedRect.top - 156
              : window.scrollY + updatedRect.bottom - window.innerHeight + 24
            : window.scrollY + updatedRect.top - 150
          window.scrollTo({ top: Math.max(0, top), behavior: "instant" as ScrollBehavior })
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
    pointerStart.current = { x: event.clientX, y: event.clientY }
  }
  const onPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const start = pointerStart.current
    pointerStart.current = null
    if (event.pointerType !== "touch" || !start || window.getSelection()?.toString()) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) >= 58 && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
      navigatePage(deltaX > 0 ? "next" : "previous")
      return
    }
  }
  const onTrackpad = (event: React.WheelEvent<HTMLElement>) => {
    if (window.getSelection()?.toString()) return
    const scale = event.deltaMode === 1 ? 33 : 1
    const deltaX = event.deltaX * scale
    const deltaY = event.deltaY * scale
    if (Math.abs(deltaX) <= Math.abs(deltaY) * 1.35) {
      wheelGesture.current = { value: 0, time: 0 }
      return
    }
    const now = Date.now()
    if (now - wheelGesture.current.time > 180) wheelGesture.current.value = 0
    wheelGesture.current = { value: wheelGesture.current.value + deltaX, time: now }
    if (Math.abs(wheelGesture.current.value) >= 60) {
      const accumulated = wheelGesture.current.value
      wheelGesture.current = { value: 0, time: now }
      navigatePage(accumulated < 0 ? "next" : "previous")
    }
  }
  return (
    <main id="main-content" tabIndex={-1} className={`reader-shell ${readerNavVisible ? "reader-nav-visible" : "reader-nav-hidden"} ${toolsOpen ? "reader-tools-open" : ""}`} data-theme={theme} dir="rtl">
      <SiteNav active="reader" onHome={onHome} onJourney={onJourney} onRead={() => window.scrollTo({ top: 0, behavior: "smooth" })} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu active="reader" onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={onJourney} onRead={() => setMenuOpen(false)} onQuestions={onQuestions} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}
      <div className="reader-progress-track" aria-label={`تقدم الفصل ${Math.round(progress * 100)} بالمئة`}><span style={{ width: `${progress * 100}%` }} /></div>
      <div className={`reader-layout ${tocOpen ? "toc-is-open" : ""}`}>
        {tocOpen && <button type="button" className="reader-toc-backdrop" aria-label="إغلاق خلفية الفهرس" onClick={() => setTocOpen(false)} />}
        <aside id="reader-chapter-index" ref={tocPanelRef} className="reader-sidebar" role={tocOpen ? "dialog" : undefined} aria-modal={tocOpen || undefined} aria-labelledby="reader-toc-title" aria-hidden={!tocOpen} inert={!tocOpen}>
          <div className="sidebar-topline"><span id="reader-toc-title">مسار الكتاب</span><button type="button" className="sidebar-search" aria-label="بحث" onClick={onSearch}><Search size={15} aria-hidden="true" /></button><button ref={tocCloseRef} type="button" className="sidebar-close" aria-label="إغلاق فهرس الفصول" onClick={() => setTocOpen(false)}><X size={16} aria-hidden="true" /></button></div>
          <div className="sidebar-special-group"><span>مداخل الكتاب</span>{frontMatter.map((section) => <button type="button" key={section.id} className={activeSection?.id === section.id ? "current" : ""} onClick={() => onOpenSection(section)}>{section.title}</button>)}</div>
          <div className="sidebar-stage-title"><span>{formatNumber(activeStage.id)}</span><div><small>{activeSection ? "موضع في المخطوط" : "المرحلة الحالية"}</small><strong>{activeStage.title}</strong></div></div>
          <div className="sidebar-chapters">
            {stages.map((item) => (
              <details className={`sidebar-section ${item.id === activeStage.id ? "current" : ""}`} key={item.id} open={item.id === activeStage.id}>
                <summary className="sidebar-section-heading"><span>{formatNumber(item.id)}</span><strong>{item.title}</strong><ChevronDown size={14} aria-hidden="true" /></summary>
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
          <div className="reader-mobile-tools" onKeyDown={(event) => { if (event.key === "Escape" && mobilePanelOpen) setMobilePanelOpen(false) }}>
            <div className="reader-mobile-bar">
              <button type="button" className="reader-mobile-menu-button" aria-label={mobilePanelOpen ? "إغلاق أدوات القراءة السريعة" : "فتح أدوات القراءة السريعة"} aria-expanded={mobilePanelOpen} aria-controls="reader-mobile-panel" onClick={() => setMobilePanelOpen((value) => !value)}><SlidersHorizontal size={16} aria-hidden="true" /><span>أدوات</span><ChevronDown className={`reader-mobile-chevron${mobilePanelOpen ? " is-open" : ""}`} size={15} aria-hidden="true" /></button>
              <span className="reader-mobile-progress" role="progressbar" aria-label={`تقدم القراءة داخل الفصل: الصفحة ${currentPage} من ${endPage}، ${Math.round(progress * 100)} بالمئة`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} title={`الصفحة ${currentPage} من ${endPage} — تقدم الفصل ${Math.round(progress * 100)} بالمئة`} style={{ "--reader-progress": `${Math.round(progress * 100)}%` } as React.CSSProperties}><span className="reader-mobile-progress-page">ص {currentPage} / {endPage}</span><strong>{Math.round(progress * 100)}٪</strong></span>
            </div>
            <section id="reader-mobile-panel" className={`reader-mobile-panel${mobilePanelOpen ? " is-open" : ""}`} aria-label="أدوات القراءة السريعة" aria-hidden={!mobilePanelOpen} inert={!mobilePanelOpen}>
              <button ref={tocTriggerRef} type="button" aria-label="فتح فهرس الفصول" aria-expanded={tocOpen} aria-controls="reader-chapter-index" onClick={() => setTocOpen(!tocOpen)}><BookOpenText size={20} aria-hidden="true" /><span>الفهرس</span></button>
              <button type="button" aria-label="بحث في الكتاب" onClick={() => { setMobilePanelOpen(false); onSearch() }}><Search size={20} aria-hidden="true" /><span>بحث</span></button>
              <button type="button" className="reader-mode-toggle" aria-label={readingMode === "page" ? "التحويل إلى القراءة المتصلة" : "التحويل إلى عرض الصفحات"} title={readingMode === "page" ? "التحويل إلى القراءة المتصلة" : "التحويل إلى عرض الصفحات"} onClick={() => onReadingMode(readingMode === "page" ? "continuous" : "page")} aria-pressed={readingMode === "continuous"}><BookOpen size={20} aria-hidden="true" /><span>{readingMode === "page" ? "متصل" : "صفحات"}</span></button>
              <button type="button" className="reader-tools-toggle" aria-label={toolsOpen ? "إخفاء أدوات القراءة" : "إظهار أدوات القراءة"} aria-expanded={toolsOpen} aria-controls="reader-tools-panel" onClick={() => { setToolsOpen((value) => !value); setMobilePanelOpen(false) }}><SlidersHorizontal size={20} aria-hidden="true" /><span>أدوات القراءة</span></button>
              <OfflineReaderTile offline={offline} />
            </section>
          </div>
          <p className="reader-swipe-hint" role="note"><span aria-hidden="true">↔</span> اسحب يمينًا للصفحة التالية ويسارًا للسابقة · التمرير العمودي طبيعي للقراءة</p>
          <div id="reader-tools-panel" className="reading-toolbar" aria-label="أدوات القراءة" aria-hidden={!toolsOpen} inert={!toolsOpen}>
            <div className="toolbar-group font-tools" aria-label="حجم الخط">
              <button type="button" onClick={() => onFontChange(-1)} disabled={fontSize <= 18} aria-label="تصغير الخط"><Minus size={15} aria-hidden="true" /></button>
              <span>حجم الخط</span>
              <button type="button" onClick={() => onFontChange(1)} disabled={fontSize >= 32} aria-label="تكبير الخط"><Plus size={15} aria-hidden="true" /></button>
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
              <Bookmark size={16} fill={bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage) ? "currentColor" : "none"} strokeWidth={1.6} aria-hidden="true" /><span>{bookmarks.some((bookmark) => bookmark.chapterId === chapter.id && bookmark.page === currentPage) ? "العلامة محفوظة" : "احفظ الموضع"}</span>
            </button>}
            {!activeSection && <button type="button" className={`audio-toggle ${audioOpen ? "active" : ""}`} onClick={() => setAudioOpen(!audioOpen)} aria-expanded={audioOpen} aria-label={audioOpen ? "إغلاق القراءة الصوتية" : "استمع إلى هذا الفصل"}><Headphones size={16} aria-hidden="true" /><span>{audioOpen ? "الصوت مفتوح" : "استمع"}</span></button>}
          </div>

          {audioOpen && <ArabicAudioPlayer key={chapter.id} chapterId={chapter.id} blocks={blocks} onCurrentBlock={(key) => {
            setActiveAudioKey(key)
            const block = blocks[Number(key.split("-").at(-1))]
            if (block) onPageChange(Math.max(0, Math.min(pageCount - 1, block.page - startPage)))
          }} onClose={() => { setAudioOpen(false); setActiveAudioKey(null) }} />}

          {readingMode === "page" && <div className="page-navigation" aria-label="تنقل صفحات الكتاب">
            <button type="button" aria-label="الصفحة السابقة" disabled={currentIndex === 0} onClick={() => navigatePage("previous", false, true)}><ArrowRight size={17} aria-hidden="true" /><span>السابقة</span></button>
            <div className="page-navigation-index"><strong>ص {currentPage} من ٤٦٣</strong><small>صفحة {currentIndex + 1} من {pageCount} في هذا الموضع</small></div>
            <button type="button" aria-label="الصفحة التالية" disabled={currentIndex === pageCount - 1} onClick={() => navigatePage("next", false, true)}><span>التالية</span><ArrowLeft size={17} aria-hidden="true" /></button>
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
              {sourceViewerAvailable && <button className="source-page-button" type="button" onClick={() => onSource(sourceButtonPage)}><span className="source-page-mark" /> الصفحة الأصلية · ص {currentPage} <ArrowLeft size={15} aria-hidden="true" /></button>}
            </div>}

             {(isFirstPage || readingMode === "continuous" || Boolean(searchMatch)) && !activeSection && <ChapterVisual media={getChapterMedia(chapter)} onOpenSource={sourceViewerAvailable ? onSource : undefined} />}

             <div className="reading-body" style={{ fontSize: `var(--reading-size)` }}>
               {loadingError ? <p className="content-error">تعذّر تحميل هذا الجزء من المخطوط. <button type="button" onClick={onRetry}>أعد المحاولة</button></p> : !manuscript ? <div className="reading-loading" aria-label="يُحمّل نص المخطوط"><span /><span /><span /><span /></div> : readingMode === "continuous" ? blocks.map((block, index) => (
                  <ReadingBlockView key={`${block.page}-${index}`} block={block} highlights={highlights} searchMatch={searchMatch} onRemoveHighlight={onRemoveHighlight} audioCurrent={activeAudioKey === `${block.page}-${index}`} />
               )) : currentBlocks.length ? currentBlocks.map((block) => (
                  <ReadingBlockView key={`${block.block.page}-${block.sourceIndex}`} block={block.block} highlights={highlights} searchMatch={searchMatch} onRemoveHighlight={onRemoveHighlight} audioCurrent={activeAudioKey === `${block.block.page}-${block.sourceIndex}`} />
               )) : <p className="empty-manuscript-page">صفحة بلا نص مستخرج · ص {currentPage}</p>}
             </div>

            <div className="page-folio"><span>نص مستخرج من المخطوط</span><span>ص {currentPage}</span>{sourceViewerAvailable ? <button type="button" onClick={() => onSource(sourceButtonPage)}>افتح الصفحة الأصلية <ArrowLeft size={14} aria-hidden="true" /></button> : <small className="source-viewer-unavailable">النسخة المصوّرة غير متاحة حاليا</small>}</div>
            </section>

             {readingMode === "page" && <div className="page-navigation page-navigation-bottom" aria-label="تنقل صفحات الكتاب">
              <button type="button" aria-label="الصفحة السابقة" disabled={currentIndex === 0} onClick={() => navigatePage("previous", false, true)}><ArrowRight size={17} aria-hidden="true" /><span>الصفحة السابقة</span></button>
              <div className="page-navigation-index"><strong>ص {currentPage} من ٤٦٣</strong><small>{formatNumber(currentIndex + 1)} / {formatNumber(pageCount)}</small></div>
              <button type="button" aria-label="الصفحة التالية" disabled={currentIndex === pageCount - 1} onClick={() => navigatePage("next", false, true)}><span>الصفحة التالية</span><ArrowLeft size={17} aria-hidden="true" /></button>
             </div>}

            {isLastPage && <div className="chapter-end-nav">
              <div className="chapter-end-label"><span className="end-sigil" /><span>{activeSection ? "نهاية هذا الموضع" : `نهاية الفصل ${formatNumber(chapter.number)}`}</span><span className="end-line" /></div>
              <div className="chapter-prev-next">
                {activeSection ? <button type="button" className="next-chapter" onClick={() => onOpen(chapter)}><span><small>العودة إلى الفصل</small><strong>{chapter.title}</strong></span><ArrowLeft size={16} aria-hidden="true" /></button> : <>{previousChapter ? <button type="button" className="prev-chapter" onClick={() => onOpen(previousChapter)}><ArrowRight size={16} aria-hidden="true" /><span><small>الفصل السابق</small><strong>{previousChapter.title}</strong></span></button> : <span />}{nextChapter ? <button type="button" className="next-chapter" onClick={() => onOpen(nextChapter)}><span><small>الفصل التالي</small><strong>{nextChapter.title}</strong></span><ArrowLeft size={16} aria-hidden="true" /></button> : <span />}</>}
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

function SearchDialog({ query, committed, results, questionResults, loading, failed, onQuery, onClose, onOpen, onOpenQuestion, onRetry }: {
  query: string; committed: string; results: SearchHit[]; questionResults: typeof readerQuestions; loading: boolean; failed: boolean
  onQuery: (value: string) => void; onClose: () => void; onOpen: (hit: SearchHit) => void; onOpenQuestion: (id: string) => void; onRetry: () => void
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
  const hasResults = questionResults.length > 0 || results.length > 0
  return (
    <div className="search-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="search-dialog" role="dialog" aria-modal="true" aria-labelledby="search-title" dir="rtl" onKeyDown={trapTab}>
        <div className="search-dialog-head"><div><span className="search-sigil"><Search size={16} aria-hidden="true" /></span><h2 id="search-title">ابحث في الكتاب والأسئلة</h2></div><button type="button" onClick={onClose} aria-label="إغلاق البحث"><X size={18} aria-hidden="true" /></button></div>
        <label className="search-input-wrap"><Search size={19} aria-hidden="true" /><input ref={inputRef} type="search" dir="rtl" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="اكتب سؤالًا أو كلمة أو عبارة من المخطوط" /><kbd>ESC</kbd></label>
        <div className="search-results" aria-live="polite">
          {!query.trim() && <div className="search-empty"><span className="search-empty-rule" /><p>ابحث في مكتبة الأسئلة وفي فصول الكتاب السبعين.</p><small>تظهر الإجابات المنشورة ومواضعها في المرحلة والفصل.</small></div>}
          {query.trim().length > 0 && query.trim().length < 2 && <p className="search-hint">اكتب حرفين على الأقل.</p>}
          {loading && query.trim().length > 1 && <p className="search-hint">يُحمّل فهرس المخطوط…</p>}
          {failed && <p className="content-error">تعذّر تحميل نص البحث. <button type="button" onClick={onRetry}>أعد المحاولة</button></p>}
          {committed.length > 1 && questionResults.length > 0 && (
            <>
              <div className="search-group-label">من مكتبة الأسئلة المنشورة</div>
              {questionResults.map((item) => (
                <button type="button" className="search-question-result" key={item.id} onClick={() => onOpenQuestion(item.id)}>
                  <span className="result-index">{formatNumber(readerQuestions.indexOf(item) + 1)}</span>
                  <span className="result-body"><span className="result-meta">{item.category} · {answerTypeLabel(item)}</span><strong>{item.question}</strong><span className="result-excerpt">{item.answer}</span></span>
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
              ))}
            </>
          )}
          {!loading && committed.length > 1 && results.length > 0 && (
            <>
              <div className="search-group-label">من فصول الكتاب والمخطوط</div>
              {results.map((hit, index) => (
                <button type="button" className="search-result" key={`${hit.chapter?.id ?? hit.section?.id}-${hit.page}`} onClick={() => onOpen(hit)}>
                  <span className="result-index">{formatNumber(index + 1)}</span><span className="result-body"><span className="result-meta">{hit.chapter ? `المرحلة ${formatNumber(hit.chapter.stageId)} · الفصل ${formatNumber(hit.chapter.number)}` : `المخطوط · صفحة ${hit.page}`}</span><strong>{hit.title}</strong><span className="result-excerpt">{hit.excerpt}</span></span><ArrowLeft size={16} aria-hidden="true" />
                </button>
              ))}
            </>
          )}
          {!loading && committed.length > 1 && !hasResults && !failed && <div className="search-empty"><span className="search-empty-rule" /><p>لم تظهر نتائج لهذه العبارة.</p><small>جرّب كلمة أخرى أو صياغة أقصر.</small></div>}
        </div>
        <div className="search-dialog-footer"><span>البحث في الأسئلة المنشورة ونص المخطوط</span><span><kbd>ESC</kbd> إغلاق</span></div>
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
        <header className="source-dialog-head"><div><span className="source-seal">ص</span><div><h2 id="source-title">الصفحة الأصلية من المخطوط</h2><p>النسخة المصوّرة · صفحة {page}</p></div></div><button type="button" onClick={onClose} aria-label="إغلاق الصفحة الأصلية"><X size={19} aria-hidden="true" /></button></header>
        <div className="source-canvas-wrap" ref={panelRef}>
          {(loading || rendering) && !error && <div className="source-loading"><span /><p>تُحمّل الصفحة الأصلية…</p></div>}
          {error && <div className="source-loading"><p>تعذّر عرض الصفحة الأصلية الآن. <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf">نزّل ملف PDF المجاني</a>.</p></div>}
          <canvas ref={canvasRef} role="img" aria-label={`الصفحة ${page} من المخطوط الأصلي`} />
        </div>
        <footer className="source-dialog-foot"><button type="button" disabled={page <= startPage} onClick={() => onPage(prior)}><ArrowRight size={16} aria-hidden="true" /> السابقة</button><span>صفحة {page} <i /> {endPage}</span><button type="button" disabled={page >= endPage} onClick={() => onPage(next)}>التالية <ArrowLeft size={16} aria-hidden="true" /></button></footer>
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
    <main id="main-content" tabIndex={-1} className="checkout-page" dir="rtl">
      <header className="checkout-nav"><button type="button" className="checkout-back" onClick={onBack}><ArrowRight size={17} aria-hidden="true" /> العودة إلى القراءة</button><span className="checkout-wordmark">بين العدم واليقين</span><a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={15} aria-hidden="true" /> PDF مجاني</a></header>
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
            <button className="checkout-submit" type="submit" disabled={submitting}><PackageCheck size={18} aria-hidden="true" />{submitting ? "جارٍ تسجيل الطلب…" : "تأكيد طلب النسخة الورقية"}</button>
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
          <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf" className="checkout-free-link"><Download size={15} aria-hidden="true" /> اقرأ أو نزّل الكتاب مجانًا</a>
        </aside>
      </div>
    </main>
  )
}

function OrderConfirmationPage({ order, onRead, onJourney }: { order: OrderConfirmation; onRead: () => void; onJourney: () => void }) {
  const whatsappUrl = `https://wa.me/${supportWhatsApp.replace("+", "")}?text=${encodeURIComponent(`مرحبًا، أود الاستفسار عن الطلب ${order.orderNumber}`)}`
  return (
    <main id="main-content" tabIndex={-1} className="confirmation-page" dir="rtl">
      <div className="confirmation-shell">
        <div className="confirmation-mark"><PackageCheck size={27} strokeWidth={1.4} aria-hidden="true" /></div>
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
        <div className="confirmation-actions"><a className="confirmation-support" href={whatsappUrl} target="_blank" rel="noreferrer">تواصل مع الدعم عبر واتساب <ArrowLeft size={16} aria-hidden="true" /></a><button type="button" onClick={onRead}>تابع القراءة مجانًا</button><button type="button" onClick={onJourney}>خريطة الرحلة</button></div>
      </div>
    </main>
  )
}

function QuestionLibrary({ onHome, onJourney, onRead, onOpenChapter, onOpenSection, onSearch, onPurchase, onInfo, menuOpen, setMenuOpen, initialCategory = "الكل", initialTopic, initialQuery, initialView, focusQuestionId = null, savedQuestionIds, readQuestionIds, onToggleSavedQuestion, onMarkQuestionRead }: {
  onHome: () => void
  onJourney: () => void
  onRead: () => void
  onOpenChapter: (chapter: Chapter) => void
  onOpenSection: (section: BookSection) => void
  onSearch: () => void
  onPurchase: () => void
  onInfo: (slug: InfoSlug) => void
  menuOpen: boolean
  setMenuOpen: (value: boolean) => void
  initialCategory?: string
  initialTopic?: string
  initialQuery?: string
  initialView?: string
  focusQuestionId?: string | null
  savedQuestionIds: string[]
  readQuestionIds: string[]
  onToggleSavedQuestion: (id: string) => void
  onMarkQuestionRead: (id: string) => void
}) {
  type SubmittedQuestion = { id: string; category: string; question: string; createdAt: number }
  const submittedKey = "between-submitted-questions-v1"
  const validCategories = ["الكل", ...questionCategories.map((item) => item.name)]
  const validViews = ["all", "featured", "popular", "recent", "saved", "mine"]
  const pageSize = 36
  const [query, setQuery] = useState(initialQuery ?? "")
  const [searchFocused, setSearchFocused] = useState(false)
  const searchWrapRef = useRef<HTMLDivElement | null>(null)
  const [category, setCategory] = useState(() => validCategories.includes(initialCategory) ? initialCategory : "الكل")
  const [topic, setTopic] = useState<string>(() => initialTopic && questionTopicList.includes(initialTopic as (typeof questionTopicList)[number]) ? initialTopic : "الكل")
  const [view, setView] = useState(() => initialView && validViews.includes(initialView) ? initialView : "all")
  const [openId, setOpenId] = useState<string | null>(focusQuestionId)
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null)
  const [scrollTarget, setScrollTarget] = useState<string | null>(null)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitCategory, setSubmitCategory] = useState(questionCategories[0].name)
  const [submitText, setSubmitText] = useState("")
  const [submitError, setSubmitError] = useState("")
  const [submitDone, setSubmitDone] = useState<SubmittedQuestion | null>(null)
  const [submitted, setSubmitted] = useState<SubmittedQuestion[]>(() => loadLocal<SubmittedQuestion[]>(submittedKey, []))
  const focusedRef = useRef<HTMLElement | null>(null)

  const trimmedQuery = query.trim()
  const searched = useMemo(() => trimmedQuery.length > 1 ? searchQuestions(trimmedQuery) : readerQuestions, [trimmedQuery])
  const filtered = useMemo(() => {
    let items = searched.filter((item) =>
      (category === "الكل" || item.category === category) &&
      (topic === "الكل" || topicsForQuestion(item).includes(topic as QuestionTopic)))
    if (view === "featured") items = items.filter((item) => item.featured)
    if (view === "popular") items = items.filter((item) => item.popular)
    if (view === "saved") items = items.filter((item) => savedQuestionIds.includes(item.id))
    const ordered = [...items]
    if (view === "popular") ordered.sort((a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || (a.addedOrder ?? 0) - (b.addedOrder ?? 0))
    if (view === "recent") ordered.sort((a, b) => (b.addedOrder ?? 0) - (a.addedOrder ?? 0))
    if (focusQuestionId) {
      const focusIndex = ordered.findIndex((item) => item.id === focusQuestionId)
      if (focusIndex > 0) ordered.unshift(...ordered.splice(focusIndex, 1))
    }
    return ordered
  }, [searched, category, topic, view, savedQuestionIds, focusQuestionId])

  useEffect(() => {
    setVisibleCount(pageSize)
  }, [query, category, topic, view])

  useEffect(() => {
    if (!searchFocused) return
    function closeOnOutside(event: PointerEvent) {
      if (!searchWrapRef.current?.contains(event.target as Node)) setSearchFocused(false)
    }
    document.addEventListener("pointerdown", closeOnOutside)
    return () => document.removeEventListener("pointerdown", closeOnOutside)
  }, [searchFocused])

  useEffect(() => {
    if (!focusQuestionId) return
    setOpenId(focusQuestionId)
    onMarkQuestionRead(focusQuestionId)
    const timer = window.setTimeout(() => focusedRef.current?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() }), 90)
    return () => window.clearTimeout(timer)
  }, [focusQuestionId])

  useEffect(() => {
    if (!scrollTarget) return
    const timer = window.setTimeout(() => {
      documentRoot().getElementById(`question-${scrollTarget}`)?.scrollIntoView({ block: "start", behavior: preferredScrollBehavior() })
      setScrollTarget(null)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [scrollTarget, openId])

  const suggestions = useMemo(() => {
    if (trimmedQuery.length < 2) return []
    return searched.filter((item) => item.question !== trimmedQuery).slice(0, 5)
  }, [searched, trimmedQuery])

  const visible = filtered.slice(0, visibleCount)
  const categoryCount = (name: string) => readerQuestions.filter((item) => item.category === name).length
  const savedCount = readerQuestions.filter((item) => savedQuestionIds.includes(item.id)).length
  const readCount = readerQuestions.filter((item) => readQuestionIds.includes(item.id)).length
  const readPercent = readCount === 0 ? 0 : Math.min(100, Math.max(1, Math.round((readCount / readerQuestions.length) * 100)))
  const viewOptions = [
    { id: "all", label: "كل الأسئلة", icon: Library },
    { id: "featured", label: "مختارة", icon: Star },
    { id: "popular", label: "الأكثر بحثًا", icon: TrendingUp },
    { id: "recent", label: "الأحدث", icon: Clock3 },
    { id: "saved", label: `المحفوظة (${toArabicDigits(savedCount)})`, icon: Bookmark },
    { id: "mine", label: `أسئلتي (${toArabicDigits(submitted.length)})`, icon: MessageSquarePlus },
  ]

  function toggleOpen(item: ReaderQuestion) {
    if (openId === item.id) {
      setOpenId(null)
      return
    }
    setOpenId(item.id)
    onMarkQuestionRead(item.id)
  }

  function openRelated(id: string) {
    const index = filtered.findIndex((item) => item.id === id)
    if (index === -1) {
      setQuery("")
      setCategory("الكل")
      setTopic("الكل")
      setView("all")
      setVisibleCount(pageSize)
    } else if (index >= visibleCount) {
      setVisibleCount(index + 1)
    }
    setOpenId(id)
    setScrollTarget(id)
    onMarkQuestionRead(id)
  }

  async function shareQuestion(item: ReaderQuestion) {
    const copied = await copyTextToClipboard(questionShareText(item, window.location.origin))
    setCopiedId(copied ? item.id : null)
    setCopyFailedId(copied ? null : item.id)
    window.setTimeout(() => {
      setCopiedId((current) => current === item.id ? null : current)
      setCopyFailedId((current) => current === item.id ? null : current)
    }, 2800)
  }

  function saveSubmitted(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = submitText.trim()
    if (text.length < 8) {
      setSubmitError("اكتب سؤالك بوضوح في جملة كاملة (٨ أحرف على الأقل) حتى يسهل فهمه.")
      return
    }
    const entry: SubmittedQuestion = {
      id: `local-${Date.now()}`,
      category: submitCategory,
      question: text,
      createdAt: Date.now(),
    }
    const next = [entry, ...submitted].slice(0, 50)
    setSubmitted(next)
    saveLocal(submittedKey, next)
    setSubmitText("")
    setSubmitError("")
    setSubmitDone(entry)
    setView("mine")
    setCategory("الكل")
    setTopic("الكل")
    setQuery("")
  }

  function removeSubmitted(id: string) {
    const next = submitted.filter((item) => item.id !== id)
    setSubmitted(next)
    saveLocal(submittedKey, next)
    if (submitDone?.id === id) setSubmitDone(null)
  }

  const whatsappQuestion = (text: string, entryCategory: string) =>
    `${supportWhatsAppUrl}?text=${encodeURIComponent(`سؤال من منصة «بين العدم واليقين»\nالتصنيف: ${entryCategory}\n${text}`)}`

  return (
    <main id="main-content" tabIndex={-1} className="questions-page" dir="rtl">
      <SiteNav active="questions" onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={() => window.scrollTo({ top: 0, behavior: "smooth" })} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} onMenu={() => setMenuOpen(!menuOpen)} menuOpen={menuOpen} />
      {menuOpen && <MobileMenu active="questions" onClose={() => setMenuOpen(false)} onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={() => setMenuOpen(false)} onSearch={onSearch} onPurchase={onPurchase} onInfo={onInfo} />}
      <div className="questions-shell">
        <nav className="breadcrumbs" aria-label="مسار التنقل">
          <a href="/" onClick={(event) => handleRouteClick(event, onHome)}>الرئيسية</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">الرد على الشبهات</span>
        </nav>
        <section className="questions-hero">
          <p className="section-kicker"><span className="kicker-rule" /> أسئلة صعبة، وإجابات موصولة بمصادرها</p>
          <h1>الرد على <em>الشبهات.</em></h1>
          <p>مكتبة أسئلة ترافق رحلة الكتاب: نعرض الاعتراض بجدية، ونرتب الجواب، ونحيل إلى الفصول والملحق حيث يمكن مراجعة أصل النقاش. هذه خلاصات تعليمية وليست فتاوى شخصية.</p>
          <div className="questions-hero-actions">
            <button type="button" onClick={onRead}>عد إلى القراءة <ArrowLeft size={15} aria-hidden="true" /></button>
            <button type="button" onClick={() => onSearch()}>ابحث في المصادر <Search size={15} aria-hidden="true" /></button>
            <button type="button" className="question-submit-trigger" onClick={() => { setSubmitOpen((open) => !open); setSubmitDone(null) }} aria-expanded={submitOpen} aria-controls="question-submit-panel"><MessageSquarePlus size={15} aria-hidden="true" /> أضف سؤالك</button>
          </div>
          <div className="question-read-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={readPercent} aria-label={`تقدم قراءة الأسئلة ${readPercent} بالمئة`}>
            <span className="question-read-progress-label"><BookOpen size={14} aria-hidden="true" /> تقدم قراءتك: {formatNumber(readCount)} من {formatNumber(readerQuestions.length)} سؤالًا</span>
            <span className="question-read-progress-track"><span style={{ width: `${readPercent}%` }} /></span>
            <strong>{toArabicDigits(readPercent)}٪</strong>
          </div>
        </section>

        {submitOpen && (
          <section className="question-submit-panel" id="question-submit-panel" aria-labelledby="question-submit-title">
            <div className="question-submit-head">
              <div>
                <p className="section-kicker"><span className="kicker-rule" /> سؤال لم تجد له إجابة بعد؟</p>
                <h2 id="question-submit-title">أرسل سؤالك <em>للمراجعة.</em></h2>
                <p>لا توجد قاعدة بيانات مركزية للأسئلة بعد؛ يُحفظ سؤالك في «أسئلتي» على هذا الجهاز فقط، ويمكنك إرساله إلى فريق المنصة عبر واتساب ليُراجع لاحقًا. لا تعتبر الإجابات المنشورة فتوى شخصية.</p>
              </div>
              <button type="button" className="question-submit-close" onClick={() => setSubmitOpen(false)} aria-label="إغلاق نموذج إرسال السؤال"><X size={17} aria-hidden="true" /></button>
            </div>
            <form className="question-submit-form" onSubmit={saveSubmitted} noValidate>
              <label>
                <span>تصنيف السؤال</span>
                <select value={submitCategory} onChange={(event) => setSubmitCategory(event.target.value)}>
                  {questionCategories.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                  <option value="سؤال عام">سؤال عام</option>
                </select>
              </label>
              <label className="question-submit-text">
                <span>نص السؤال</span>
                <textarea value={submitText} onChange={(event) => { setSubmitText(event.target.value); setSubmitError("") }} rows={3} maxLength={400} placeholder="اكتب سؤالك هنا بوضوح واختصار…" aria-describedby="question-submit-help" />
              </label>
              {submitError && <p className="question-submit-error" role="alert">{submitError}</p>}
              <div className="question-submit-actions">
                <button type="submit" className="primary"><Send size={15} aria-hidden="true" /> احفظ سؤالي</button>
                {submitText.trim().length >= 8 && <a href={whatsappQuestion(submitText.trim(), submitCategory)} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" /> أرسله عبر واتساب</a>}
                <small id="question-submit-help">يُحفظ محليًا على جهازك؛ لا يُرسل تلقائيًا إلى أي خادم.</small>
              </div>
            </form>
            {submitDone && <p className="question-submit-done" role="status"><CheckCircle2 size={16} aria-hidden="true" /> حُفظ سؤالك في «أسئلتي» على هذا الجهاز. يمكنك إرساله عبر واتساب متى شئت.</p>}
          </section>
        )}

        <section className="questions-library" aria-label="مكتبة الأسئلة">
          <div className="questions-tools">
            <div className="question-search-wrap" ref={searchWrapRef}>
              <label className="question-search-field">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">ابحث في الأسئلة</span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
                  onKeyDown={(event) => { if (event.key === "Escape") setSearchFocused(false) }}
                  placeholder="ابحث في الأسئلة… (مثال: القدر، القرآن، الألم)"
                  maxLength={200}
                  autoComplete="off"
                  aria-autocomplete="list"
                  aria-controls="question-suggestions-list"
                  aria-expanded={searchFocused && suggestions.length > 0}
                />
                {query && <button type="button" onClick={() => setQuery("")} aria-label="مسح البحث"><X size={15} aria-hidden="true" /></button>}
              </label>
              {searchFocused && suggestions.length > 0 && (
                <div className="question-suggestions" id="question-suggestions-list" aria-label="اقتراحات البحث">
                  {suggestions.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => { setQuery(item.question); setSearchFocused(false) }}
                    >
                      <Search size={13} aria-hidden="true" />
                      <span>{item.question}</span>
                      <small>{item.category}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="question-categories" aria-label="تصنيف الأسئلة">
              {validCategories.map((item) => <button key={item} type="button" className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}{item !== "الكل" && <small>{toArabicDigits(categoryCount(item))}</small>}</button>)}
            </div>
            <div className="question-filter-row">
              <div className="question-views" role="group" aria-label="طرق عرض الأسئلة">
                {viewOptions.map((option) => {
                  const Icon = option.icon
                  return <button type="button" key={option.id} className={view === option.id ? "active" : ""} aria-pressed={view === option.id} onClick={() => setView(option.id)}><Icon size={14} aria-hidden="true" /> {option.label}</button>
                })}
              </div>
              <label className="question-topic-select">
                <Filter size={14} aria-hidden="true" />
                <span>الموضوع</span>
                <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                  <option value="الكل">كل الموضوعات</option>
                  {questionTopicList.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
            </div>
            <div className="question-topics" aria-label="تصفية حسب الموضوع">
              <button type="button" className={topic === "الكل" ? "active" : ""} aria-pressed={topic === "الكل"} onClick={() => setTopic("الكل")}>كل الموضوعات</button>
              {questionTopicList.map((item) => <button type="button" key={item} className={topic === item ? "active" : ""} aria-pressed={topic === item} onClick={() => setTopic(item)}>{item}</button>)}
            </div>
          </div>

          {category !== "الكل" && (
            <p className="questions-category-note">{questionCategories.find((item) => item.name === category)?.description}</p>
          )}

          <div className="questions-result-head" role="status" aria-live="polite">
            {view === "mine"
              ? `${toArabicDigits(submitted.length)} سؤالًا محفوظًا محليًا`
              : `${toArabicDigits(filtered.length)} سؤالًا${trimmedQuery ? ` يطابق «${trimmedQuery}»` : ""}${topic !== "الكل" ? ` · الموضوع: ${topic}` : ""}`}
            {view === "saved" && savedCount === 0 && <span> — استخدم زر الحفظ بجوار أي سؤال ليظهر هنا.</span>}
          </div>

          {view === "mine" ? (
            <div className="submitted-list">
              {submitted.length === 0 && (
                <div className="questions-empty">
                  <MessageSquarePlus size={26} aria-hidden="true" />
                  <h3>لا توجد أسئلة محفوظة على هذا الجهاز بعد.</h3>
                  <p>اكتب سؤالك في النموذج أعلاه ليُحفظ هنا، أو أرسله عبر واتساب لفريق المنصة. الأسئلة المرسلة لا تظهر تلقائيًا ضمن مكتبة الأسئلة المنشورة.</p>
                  <button type="button" onClick={() => setSubmitOpen(true)}><Send size={15} aria-hidden="true" /> اكتب سؤالًا</button>
                </div>
              )}
              {submitted.map((entry) => (
                <article className="question-card submitted-card" key={entry.id}>
                  <div className="question-card-head">
                    <div className="submitted-card-body">
                      <small>{entry.category} · {new Date(entry.createdAt).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" })} · محفوظ محليًا</small>
                      <strong>{entry.question}</strong>
                      <p>لم يُرسل هذا السؤال إلى المنصة بعد، ولا توجد له إجابة منشورة. أرسله عبر واتساب ليُراجع، أو ابحث في المكتبة عن سؤال قريب منه.</p>
                    </div>
                    <button type="button" className="question-save" onClick={() => removeSubmitted(entry.id)} aria-label="حذف السؤال المحفوظ من هذا الجهاز"><X size={16} aria-hidden="true" /></button>
                  </div>
                  <div className="question-links">
                    <a href={whatsappQuestion(entry.question, entry.category)} target="_blank" rel="noreferrer"><MessageCircle size={14} aria-hidden="true" /> أرسله عبر واتساب</a>
                    <button type="button" onClick={() => { setQuery(entry.question); setView("all"); setCategory("الكل"); setTopic("الكل") }}><Search size={14} aria-hidden="true" /> ابحث عن سؤال مشابه</button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="questions-list">
              {visible.map((item) => {
                const open = openId === item.id
                const saved = savedQuestionIds.includes(item.id)
                const read = readQuestionIds.includes(item.id)
                return (
                  <article id={`question-${item.id}`} className={`question-card ${open ? "open" : ""} ${read ? "is-read" : ""}`} key={item.id} ref={open && item.id === focusQuestionId ? focusedRef : undefined}>
                    <div className="question-card-head">
                      <button type="button" className="question-trigger" aria-expanded={open} aria-controls={`question-answer-${item.id}`} onClick={() => toggleOpen(item)}>
                        <span className="question-number">{formatNumber(readerQuestions.indexOf(item) + 1)}</span>
                        <span className="question-trigger-copy">
                          <small>{item.category} · {answerTypeLabel(item)}{item.featured ? " · مختارة" : ""}{item.popular ? " · الأكثر بحثًا" : ""}{read ? " · مقروء" : ""}</small>
                          <strong>{item.question}</strong>
                        </span>
                        <ChevronDown size={17} aria-hidden="true" />
                      </button>
                      <button type="button" className={`question-save ${saved ? "saved" : ""}`} aria-pressed={saved} aria-label={saved ? "إزالة السؤال من المحفوظات" : "احفظ السؤال في المحفوظات"} title={saved ? "إزالة من المحفوظات" : "حفظ السؤال"} onClick={() => onToggleSavedQuestion(item.id)}>
                        {saved ? <BookmarkCheck size={17} aria-hidden="true" /> : <Bookmark size={17} aria-hidden="true" />}
                      </button>
                    </div>
                    {open && (
                      <div className="question-answer" id={`question-answer-${item.id}`}>
                        <p>{item.answer}</p>
                        {item.evidenceNote && <p className="question-evidence"><Info size={13} aria-hidden="true" /> {item.evidenceNote}</p>}
                        {item.details && item.details.length > 0 && (
                          <div className="question-details">
                            {item.details.map((detail) => (
                              <div key={detail.heading}>
                                <h3>{detail.heading}</h3>
                                <p>{detail.body}</p>
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="question-type-note">نوع الإجابة: {answerTypeLabel(item)}. هذه خلاصة تحيل إلى المصدر ولا تغني عن قراءته كاملًا، ولا تُعد فتوى شخصية.</p>
                        <div className="question-answer-actions">
                          <button type="button" onClick={() => void shareQuestion(item)}>{copiedId === item.id ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />} {copiedId === item.id ? "تم نسخ السؤال والإجابة" : copyFailedId === item.id ? "تعذّر النسخ تلقائيًا" : "انسخ السؤال والإجابة"}</button>
                          <button type="button" onClick={() => onToggleSavedQuestion(item.id)} aria-pressed={saved}>{saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />} {saved ? "محفوظ" : "احفظ السؤال"}</button>
                          <button type="button" onClick={() => onOpenChapter(questionChapters(item)[0] ?? chapters[0])}><BookOpen size={15} aria-hidden="true" /> اقرأ الفصل المرتبط</button>
                        </div>
                        <div className="question-links">
                          {questionChapters(item).map((chapter) => <button type="button" key={chapter.id} onClick={() => onOpenChapter(chapter)}>اقرأ: {chapter.title} <ArrowLeft size={13} aria-hidden="true" /></button>)}
                          {questionSections(item).map((section) => <button type="button" key={section.id} onClick={() => onOpenSection(section)}>افتح الملحق: {section.title} <ArrowLeft size={13} aria-hidden="true" /></button>)}
                        </div>
                        {relatedQuestions(item, 3).length > 0 && (
                          <div className="question-related">
                            <strong>أسئلة ذات صلة ومتابعة مقترحة</strong>
                            <div>
                              {relatedQuestions(item, 3).map((related) => (
                                <button type="button" key={related.id} onClick={() => openRelated(related.id)}>{related.question}</button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
              {!filtered.length && (
                <div className="questions-empty">
                  <Search size={26} aria-hidden="true" />
                  <h3>لم نجد سؤالًا بهذه المعايير.</h3>
                  <p>جرّب عبارة أقصر أو امسح التصفية، أو أرسل سؤالك ليراجعه الفريق.</p>
                  <div>
                    <button type="button" onClick={() => { setQuery(""); setCategory("الكل"); setTopic("الكل"); setView("all") }}><RotateCcw size={15} aria-hidden="true" /> امسح البحث والتصفية</button>
                    <button type="button" onClick={() => setSubmitOpen(true)}><MessageSquarePlus size={15} aria-hidden="true" /> أضف سؤالك</button>
                  </div>
                </div>
              )}
              {visible.length < filtered.length && (
                <div className="questions-load-more">
                  <button type="button" onClick={() => setVisibleCount((count) => count + pageSize)}>اعرض المزيد من الأسئلة <ChevronDown size={16} aria-hidden="true" /></button>
                  <small>عرض {toArabicDigits(visible.length)} من {toArabicDigits(filtered.length)}</small>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      <PlatformFooter onHome={onHome} onJourney={onJourney} onRead={onRead} onQuestions={() => window.scrollTo({ top: 0, behavior: "smooth" })} onSearch={onSearch} onInfo={onInfo} />
    </main>
  )
}

function MobileMenu({ active, onClose, onHome, onJourney, onRead, onQuestions, onSearch, onPurchase, onInfo }: {
  active?: "journey" | "reader" | "questions" | "miracles" | "about"
  onClose: () => void; onHome: () => void; onJourney: () => void; onRead: () => void; onQuestions: () => void; onSearch: () => void; onPurchase: () => void; onInfo: (slug: InfoSlug) => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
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
      document.body.style.overflow = previousOverflow
      window.setTimeout(() => document.querySelector<HTMLElement>(".mobile-menu-trigger")?.focus(), 0)
    }
  }, [onClose])
  const go = (action: () => void) => () => { onClose(); action() }
  return <>
    <button type="button" className="mobile-menu-backdrop" aria-label="إغلاق القائمة" onClick={onClose} />
    <div ref={panelRef} id="mobile-navigation" className="mobile-menu-panel" dir="rtl" role="dialog" aria-modal="true" aria-labelledby="mobile-navigation-title">
      <div className="mobile-menu-head">
        <div><span>بين العدم واليقين</span><h2 id="mobile-navigation-title">قائمة التنقل</h2></div>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="إغلاق القائمة"><X size={19} aria-hidden="true" /></button>
      </div>
      <nav className="mobile-menu-primary" aria-label="التنقل الرئيسي">
        <button type="button" onClick={go(onHome)}><House size={17} aria-hidden="true" /><span>الرئيسية</span></button>
        <button type="button" className={active === "journey" ? "active" : ""} aria-current={active === "journey" ? "page" : undefined} onClick={go(onJourney)}><Compass size={17} aria-hidden="true" /><span>الرحلة</span></button>
        <button type="button" className={active === "reader" ? "active" : ""} aria-current={active === "reader" ? "page" : undefined} onClick={go(onRead)}><BookOpen size={17} aria-hidden="true" /><span>اقرأ الكتاب مجانًا</span></button>
        <button type="button" className={active === "questions" ? "active" : ""} aria-current={active === "questions" ? "page" : undefined} onClick={go(onQuestions)}><MessageSquarePlus size={17} aria-hidden="true" /><span>الرد على الشبهات</span></button>
        <a className={active === "miracles" ? "active" : ""} aria-current={active === "miracles" ? "page" : undefined} href="/miracles"><Sparkles size={17} aria-hidden="true" /><span>معجزات القرآن</span></a>
      </nav>
      <p className="mobile-menu-label">وصول سريع</p>
      <div className="mobile-menu-shortcuts">
        <a href={pdfDownloadUrl} download="بين-العدم-واليقين.pdf"><Download size={16} aria-hidden="true" /> نزّل PDF مجانًا</a>
        <button type="button" onClick={go(onSearch)}><Search size={16} aria-hidden="true" /> ابحث في الكتاب والأسئلة</button>
      </div>
      <button type="button" className="mobile-purchase-link" onClick={go(onPurchase)}><PackageCheck size={17} aria-hidden="true" /><span>اطلب النسخة الورقية</span><strong>٩٩٩ ج.م</strong></button>
      <p className="mobile-menu-label">عن المنصة</p>
      <div className="mobile-menu-info">
        <button type="button" onClick={go(() => onInfo("about"))}>عن المنصة</button>
        <button type="button" onClick={go(() => onInfo("methodology"))}>المصادر والمنهجية</button>
        <button type="button" onClick={go(() => onInfo("content-policy"))}>سياسة المحتوى</button>
        <button type="button" onClick={go(() => onInfo("contact"))}>تواصل معنا</button>
      </div>
    </div>
  </>
}

function documentRoot() {
  return window.document
}

function documentRootStyle(property: string, value: string) {
  documentRoot().documentElement.style.setProperty(property, value)
}
