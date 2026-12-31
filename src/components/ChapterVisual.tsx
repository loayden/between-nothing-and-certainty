import { useEffect, useState } from "react"
import { ArrowUpLeft, ChevronDown, ExternalLink } from "lucide-react"
import type { ChapterMedia } from "../content/chapter-media"

export function ChapterVisual({ media, onOpenSource }: { media: ChapterMedia; onOpenSource?: (page: number) => void }) {
  const [visible, setVisible] = useState(false)
  const chapter = media.chapter

  useEffect(() => {
    const target = document.querySelector(`[data-chapter-visual="${chapter.id}"]`)
    if (!target) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.12 })
    observer.observe(target)
    return () => observer.disconnect()
  }, [chapter.id])

  return (
    <figure className={`chapter-visual ${visible ? "is-visible" : ""}`} data-chapter-visual={chapter.id} data-chapter-number={chapter.number} data-stage-id={chapter.stageId}>
      <div className="chapter-visual-art">
        <img
          src={media.image.src}
          srcSet={media.image.srcSet}
          sizes="(max-width: 780px) calc(100vw - 48px), (max-width: 1100px) 76vw, 760px"
          alt={media.image.alt}
          loading="lazy"
          decoding="async"
        />
        <span className="visual-index" dir="ltr" aria-hidden="true">{String(chapter.number).padStart(2, "0")}</span>
        <span className="visual-caption-mark" aria-hidden="true" />
      </div>
      <figcaption>
        <div className="visual-caption-main">
          <span className="visual-label">صورة فوتوغرافية مرافقة</span>
          <strong>{chapter.title}</strong>
          <small>{media.image.credit}</small>
        </div>
        <details className="visual-details">
          <summary aria-label="تفاصيل الصورة ومصدرها"><ChevronDown size={16} aria-hidden="true" /><span>التفاصيل</span></summary>
          <div>
            <p>صورة فوتوغرافية تحريرية مرتبطة بموضوع الفصل. لا تمثل محتوى حرفيًا من المخطوط ولا تُقدَّم بوصفها دليلًا علميًا.</p>
            <a href={media.image.source} target="_blank" rel="noreferrer">المصدر والترخيص <ExternalLink size={13} aria-hidden="true" /></a>
            {onOpenSource && <button type="button" onClick={() => onOpenSource(chapter.startPage)}>افتح موضع المخطوط · ص {chapter.startPage}<ArrowUpLeft size={14} aria-hidden="true" /></button>}
          </div>
        </details>
      </figcaption>
      {media.video && <div className="chapter-video-link">
        <span className="video-kicker">مشاهدة من المصدر</span>
        <div><strong>{media.video.title}</strong><p>{media.video.description}</p></div>
        <a href={media.video.href} target="_blank" rel="noreferrer" aria-label={`مشاهدة: ${media.video.title} على ${media.video.publisher}`}><span>افتح صفحة الفيديو</span><ExternalLink size={16} aria-hidden="true" /></a>
      </div>}
    </figure>
  )
}
