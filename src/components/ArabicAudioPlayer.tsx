import { useEffect, useMemo, useRef, useState } from "react"
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react"
import type { ReadingBlock } from "../content/reader"

type SpeechItem = { key: string; block: ReadingBlock }

export function ArabicAudioPlayer({ chapterId, blocks, onCurrentBlock, onClose }: {
  chapterId: string
  blocks: ReadingBlock[]
  onCurrentBlock: (key: string) => void
  onClose: () => void
}) {
  const items = useMemo<SpeechItem[]>(() => blocks.flatMap((block, index) =>
    block.type === "verse" || block.type === "sources" || !block.text.trim()
      ? []
      : [{ key: `${block.page}-${index}`, block }]), [blocks])
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voiceURI, setVoiceURI] = useState("")
  const [rate, setRate] = useState(1)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [message, setMessage] = useState("")
  const generation = useRef(0)
  const speakAtRef = useRef<(nextIndex: number) => void>(() => undefined)
  const safeIndex = Math.min(Math.max(0, index), Math.max(items.length - 1, 0))
  const voice = voices.find((item) => item.voiceURI === voiceURI) ?? voices.find((item) => /^ar-EG(?:-|$)/i.test(item.lang)) ?? voices[0]

  useEffect(() => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setMessage("ميزة القراءة الصوتية غير متاحة في هذا المتصفح.")
      return
    }
    const synth = window.speechSynthesis
    const priorHandler = synth.onvoiceschanged
    const refresh = () => {
      const arabicVoices = synth.getVoices().filter((item) => item.localService && /^ar(?:-|$)/i.test(item.lang))
      setVoices(arabicVoices)
      setVoiceURI((current) => current && arabicVoices.some((item) => item.voiceURI === current)
        ? current
        : arabicVoices.find((item) => /^ar-EG(?:-|$)/i.test(item.lang))?.voiceURI ?? arabicVoices[0]?.voiceURI ?? "")
      if (!arabicVoices.length) setMessage("لا يتوفر صوت عربي محلي على هذا الجهاز. لن نستخدم صوتًا بلغة أخرى.")
      else setMessage("")
    }
    refresh()
    if (synth.addEventListener) synth.addEventListener("voiceschanged", refresh)
    else synth.onvoiceschanged = refresh
    return () => {
      if (synth.removeEventListener) synth.removeEventListener("voiceschanged", refresh)
      else if (synth.onvoiceschanged === refresh) synth.onvoiceschanged = priorHandler
      synth.cancel()
      generation.current += 1
    }
  }, [])

  const speakAt = (nextIndex: number) => {
    if (!voice || !items[nextIndex] || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return
    const synth = window.speechSynthesis
    const token = ++generation.current
    synth.cancel()
    setIndex(nextIndex)
    onCurrentBlock(items[nextIndex].key)
    const utterance = new SpeechSynthesisUtterance(items[nextIndex].block.text)
    utterance.lang = voice.lang || "ar"
    utterance.voice = voice
    utterance.rate = rate
    utterance.onstart = () => {
      if (generation.current === token) { setPlaying(true); setPaused(false); setMessage("") }
    }
    utterance.onend = () => {
      if (generation.current !== token) return
      if (nextIndex + 1 < items.length) window.setTimeout(() => {
        if (generation.current === token) speakAtRef.current(nextIndex + 1)
      }, 80)
      else { setPlaying(false); setPaused(false) }
    }
    utterance.onerror = () => {
      if (generation.current === token) { setPlaying(false); setPaused(false); setMessage("تعذّر تشغيل هذا المقطع على صوت الجهاز.") }
    }
    synth.speak(utterance)
  }
  speakAtRef.current = speakAt

  const togglePlayback = () => {
    if (!voice || !items.length) return
    const synth = window.speechSynthesis
    if (paused) { synth.resume(); setPaused(false); setPlaying(true); return }
    if (playing) { synth.pause(); setPaused(true); setPlaying(false); return }
    speakAt(safeIndex)
  }
  const stopAndClose = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel()
    generation.current += 1
    onClose()
  }
  const changeIndex = (delta: number) => {
    const target = Math.max(0, Math.min(items.length - 1, safeIndex + delta))
    if (playing || paused) speakAt(target)
    else { setIndex(target); if (items[target]) onCurrentBlock(items[target].key) }
  }
  const current = items[safeIndex]
  const percent = items.length ? ((safeIndex + (playing || paused ? 1 : 0)) / items.length) * 100 : 0

  return <section className="arabic-audio-player" aria-label="مشغل القراءة الصوتية" dir="rtl">
    <div className="audio-player-topline"><span className="audio-player-mark">صوت</span><div><strong>قراءة صوتية عربية</strong><small>صوت الجهاز · قد تختلف الجودة حسب المتصفح</small></div><button type="button" className="audio-close" aria-label="إغلاق مشغل الصوت" onClick={stopAndClose}><X size={17} aria-hidden="true" /></button></div>
    <div className="audio-track-line"><span>{current?.block.type === "reflection" ? "وقفة تأمل" : `الفصل ${chapterId.replace("chapter-", "")}`}</span><span>{safeIndex + 1} / {items.length || 0}</span></div>
    <div className="audio-progress" role="progressbar" aria-label="تقدم القراءة الصوتية" aria-valuemin={0} aria-valuemax={items.length || 1} aria-valuenow={items.length ? safeIndex + (playing ? 1 : 0) : 0}><span style={{ width: `${percent}%` }} /></div>
    <div className="audio-controls">
      <button type="button" aria-label="الفقرة السابقة" title="الفقرة السابقة" disabled={!items.length || safeIndex === 0} onClick={() => changeIndex(-1)}><SkipForward size={18} aria-hidden="true" /></button>
      <button type="button" className="audio-play" aria-label={playing ? "إيقاف مؤقت" : paused ? "استئناف القراءة" : "تشغيل القراءة"} disabled={!voice || !items.length} onClick={togglePlayback}>{playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>
      <button type="button" aria-label="الفقرة التالية" title="الفقرة التالية" disabled={!items.length || safeIndex >= items.length - 1} onClick={() => changeIndex(1)}><SkipBack size={18} aria-hidden="true" /></button>
      <label className="audio-rate">السرعة<select aria-label="سرعة القراءة" value={rate} onChange={(event) => setRate(Number(event.target.value))}>{[0.75, 1, 1.25, 1.5].map((value) => <option key={value} value={value}>{value}×</option>)}</select></label>
    </div>
    {voices.length > 1 && <label className="audio-voice">صوت الجهاز<select aria-label="الصوت العربي" value={voice?.voiceURI ?? ""} onChange={(event) => setVoiceURI(event.target.value)}>{voices.map((item) => <option value={item.voiceURI} key={item.voiceURI}>{item.name} · {item.lang}</option>)}</select></label>}
    <p className={`audio-note ${message ? "has-message" : ""}`} role="status">{message || "يُستخدم صوت عربي محلي يوفّره الجهاز. تُستثنى الآيات القرآنية من النطق العام احترامًا لضبط التلاوة."}</p>
  </section>
}

