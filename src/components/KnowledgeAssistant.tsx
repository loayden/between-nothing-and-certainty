import { useEffect, useRef, useState } from "react"
import { Bot, Check, Clipboard, ExternalLink, MessageCircleQuestion, Send, X } from "lucide-react"
import { chapters, type BookSection, type Chapter } from "../content/book"
import { loadManuscript, searchBook, type SearchHit } from "../content/reader"
import { questionSections, relatedQuestions, type ReaderQuestion } from "../content/questions"
import { findBestQuestion } from "../content/search"

type AssistantSource = {
  label: string
  detail: string
  chapter?: Chapter
  section?: BookSection
  hit?: SearchHit
}

type AssistantSuggestion = {
  label: string
  query: string
}

type AssistantMessage = {
  id: string
  role: "assistant" | "user"
  text: string
  sources?: AssistantSource[]
  suggestions?: AssistantSuggestion[]
}

export const ASSISTANT_UNKNOWN_ANSWER = "لم أجد في المصادر المتاحة داخل المنصة معلومات كافية للإجابة عن هذا السؤال بدقة."

const welcome: AssistantMessage = {
  id: "welcome",
  role: "assistant",
  text: "مرحبًا بك. أنا مساعد المصادر في المنصة. أبحث في الأسئلة المنشورة وفي نص المخطوط المتاح، ولا أضيف معلومة من خارج المنصة. ما السؤال الذي تبحث عن فهمه؟",
  suggestions: [
    { label: "لماذا يوجد شيء بدل لا شيء؟", query: "لماذا يوجد شيء بدل لا شيء؟" },
    { label: "ما وساوس العقيدة؟", query: "وساوس العقيدة" },
    { label: "هل الإيمان ضد العقل؟", query: "هل الإيمان ضد العقل والعلم؟" },
  ],
}

function questionSources(question: ReaderQuestion): AssistantSource[] {
  const chapterSources = question.chapterIds
    .map((id) => chapters.find((chapter) => chapter.id === id))
    .filter((chapter): chapter is Chapter => Boolean(chapter))
    .slice(0, 4)
    .map((chapter) => ({ label: "كتاب بين العدم واليقين", detail: `الفصل ${chapter.number}: ${chapter.title}`, chapter }))
  const sectionSources = questionSections(question).map((section) => ({
    label: "ملحق الكتاب",
    detail: `${section.title} · ص ${section.startPage}–${section.endPage}`,
    section,
  }))
  return [...chapterSources, ...sectionSources]
}

function composeAnswer(question: ReaderQuestion) {
  const details = (question.details ?? []).map((detail) => `${detail.heading}: ${detail.body}`)
  const evidence = question.evidenceNote ? `\n\nتنبيه المصدر: ${question.evidenceNote}` : ""
  return [question.answer, ...details].join("\n\n") + evidence
}

function suggestionsForQuestion(question: ReaderQuestion): AssistantSuggestion[] {
  return relatedQuestions(question, 3).map((related) => ({ label: related.question, query: related.question }))
}

export function KnowledgeAssistant({ onOpenChapter, onOpenSection, onOpenHit, compact = false }: {
  onOpenChapter: (chapter: Chapter) => void
  onOpenSection: (section: BookSection) => void
  onOpenHit: (hit: SearchHit) => void
  compact?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [messages, setMessages] = useState<AssistantMessage[]>([welcome])
  const fabRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<() => void>(() => undefined)
  closeRef.current = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        closeRef.current()
        fabRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  useEffect(() => {
    const list = messagesRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages, loading])

  async function submitQuestion(raw: string) {
    const value = raw.trim()
    if (!value || loading) return
    setQuery("")
    setMessages((current) => [...current, { id: `user-${Date.now()}`, role: "user", text: value }])
    setLoading(true)
    try {
      const direct = findBestQuestion(value)
      if (direct) {
        setMessages((current) => [...current, {
          id: `answer-${Date.now()}`,
          role: "assistant",
          text: composeAnswer(direct),
          sources: questionSources(direct),
          suggestions: suggestionsForQuestion(direct),
        }])
        return
      }
      const document = await loadManuscript()
      const hits = searchBook(document, value).slice(0, 3)
      if (hits.length) {
        setMessages((current) => [...current, {
          id: `retrieval-${Date.now()}`,
          role: "assistant",
          text: "وجدت مواضع مرتبطة بهذا السؤال في المصادر المنشورة. لا أستخلص منها جوابًا جديدًا ولا أنسب إليها ما لا تقوله؛ افتح الموضع واقرأ سياقه الكامل.",
          sources: hits.map((hit) => ({ label: hit.title, detail: `صفحة ${hit.page} · ${hit.excerpt}`, hit })),
          suggestions: [
            { label: "جرّب صياغة أخرى", query: value },
            { label: "تصفح الأسئلة المنشورة", query: "وساوس العقيدة" },
          ],
        }])
      } else {
        setMessages((current) => [...current, {
          id: `unknown-${Date.now()}`,
          role: "assistant",
          text: ASSISTANT_UNKNOWN_ANSWER,
          suggestions: [
            { label: "لماذا يوجد شيء بدل لا شيء؟", query: "لماذا يوجد شيء بدل لا شيء؟" },
            { label: "ما وساوس العقيدة؟", query: "وساوس العقيدة" },
          ],
        }])
      }
    } catch {
      setMessages((current) => [...current, {
        id: `error-${Date.now()}`,
        role: "assistant",
        text: navigator.onLine
          ? "تعذّر الوصول إلى قاعدة المعرفة الآن. حاول مرة أخرى بعد قليل."
          : "أنت غير متصل الآن، ونص الكتاب الكامل غير محفوظ على هذا الجهاز بعد، لذلك لا أستطيع البحث في المخطوط. نزّل الكتاب من زر «القراءة بدون إنترنت» ثم اسأل مجددًا. الأسئلة المنشورة ما زالت متاحة هنا مباشرة.",
      }])
    } finally {
      setLoading(false)
    }
  }

  async function ask(event?: React.FormEvent) {
    event?.preventDefault()
    await submitQuestion(query)
  }

  async function copy(text: string, id: string) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
      else {
        const temporary = document.createElement("textarea")
        temporary.value = text
        temporary.style.position = "fixed"
        temporary.style.opacity = "0"
        document.body.appendChild(temporary)
        temporary.select()
        document.execCommand("copy")
        temporary.remove()
      }
      setCopied(id)
      window.setTimeout(() => setCopied(null), 1500)
    } catch {
      const temporary = document.createElement("textarea")
      temporary.value = text
      temporary.style.position = "fixed"
      temporary.style.opacity = "0"
      document.body.appendChild(temporary)
      temporary.select()
      try { document.execCommand("copy"); setCopied(id); window.setTimeout(() => setCopied(null), 1500) } catch { setCopied(null) }
      temporary.remove()
    }
  }

  function openSource(source: AssistantSource) {
    if (source.section) onOpenSection(source.section)
    else if (source.chapter) onOpenChapter(source.chapter)
    else if (source.hit) onOpenHit(source.hit)
    setOpen(false)
  }

  function close() {
    setOpen(false)
    fabRef.current?.focus()
  }

  return (
    <>
      <button ref={fabRef} type="button" className={`assistant-fab ${compact ? "assistant-fab-compact" : ""}`} aria-label={open ? "إغلاق مساعد المصادر" : "افتح مساعد المصادر"} title={compact ? "مساعد المصادر — بحث في الكتاب والأسئلة المنشورة" : undefined} aria-expanded={open} aria-controls="knowledge-assistant-panel" onClick={() => setOpen((value) => !value)}>
        {open ? <X size={compact ? 18 : 19} aria-hidden="true" /> : compact ? <MessageCircleQuestion size={18} aria-hidden="true" /> : <Bot size={19} aria-hidden="true" />}
        {!compact && <span>اسأل المنصة</span>}
      </button>
      {open && (
        <section id="knowledge-assistant-panel" className="assistant-panel" role="dialog" aria-modal="false" aria-label="مساعد المصادر" dir="rtl">
          <header className="assistant-header">
            <div><span className="assistant-mark"><Bot size={16} aria-hidden="true" /></span><div><strong>مساعد المصادر</strong><small>بحث في المنشور داخل المنصة فقط</small></div></div>
            <button type="button" onClick={close} aria-label="إغلاق المساعد"><X size={17} aria-hidden="true" /></button>
          </header>
          <div className="assistant-notice">هذا مساعد بحث واسترجاع من الأسئلة المنشورة والمخطوط المتاح، وليس نموذجًا توليديًا. لا يستخدم معرفة عامة، وعند عدم كفاية المصدر يقول ذلك بوضوح. <kbd>Esc</kbd> للإغلاق.</div>
          <div className="assistant-messages" aria-live="polite" ref={messagesRef}>
            {messages.map((message) => (
              <article className={`assistant-message ${message.role}`} key={message.id}>
                <p>{message.text}</p>
                {message.role === "assistant" && (
                  <button type="button" className="assistant-copy" onClick={() => copy(message.text, message.id)} aria-label="نسخ الإجابة">
                    {copied === message.id ? <Check size={13} aria-hidden="true" /> : <Clipboard size={13} aria-hidden="true" />} {copied === message.id ? "تم النسخ" : "نسخ الإجابة"}
                  </button>
                )}
                {message.sources && message.sources.length > 0 && (
                  <div className="assistant-sources">
                    <strong>المصادر من المنصة</strong>
                    {message.sources.map((source, index) => (
                      <button type="button" key={`${source.label}-${index}`} onClick={() => openSource(source)}>
                        <ExternalLink size={13} aria-hidden="true" />
                        <span>{source.label}<small>{source.detail}</small></span>
                      </button>
                    ))}
                  </div>
                )}
                {message.role === "assistant" && message.suggestions && message.suggestions.length > 0 && (
                  <div className="assistant-suggestions" aria-label="أسئلة مقترحة">
                    {message.suggestions.map((suggestion) => (
                      <button type="button" key={suggestion.label} onClick={() => { void submitQuestion(suggestion.query) }} disabled={loading}>{suggestion.label}</button>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {loading && <div className="assistant-loading" aria-label="يبحث في المصادر"><i /><i /><i /></div>}
          </div>
          <form className="assistant-form" onSubmit={ask}>
            <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ما السؤال الذي تبحث عن فهمه؟" aria-label="سؤال المساعد" maxLength={500} />
            <button type="submit" disabled={!query.trim() || loading} aria-label="إرسال السؤال"><Send size={16} aria-hidden="true" /></button>
          </form>
        </section>
      )}
    </>
  )
}
