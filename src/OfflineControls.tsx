import { AlertCircle, CheckCircle2, CloudOff, Download, RefreshCw, Trash2, WifiOff } from "lucide-react"
import type { OfflineBook } from "./content/offline"

function OfflineBanners({ offline }: { offline: OfflineBook }) {
  return (
    <>
      {offline.updateAvailable && (
        <div className="offline-update" role="status">
          <RefreshCw size={15} aria-hidden="true" />
          <span>يوجد تحديث جديد للكتاب.</span>
          <button type="button" onClick={offline.applyUpdate}>تحديث الآن</button>
        </div>
      )}
      {!offline.online && (
        <p className="offline-status-line" role="status">
          <WifiOff size={15} aria-hidden="true" /> أنت تقرأ بدون اتصال بالإنترنت.
        </p>
      )}
    </>
  )
}

export function OfflineHeroControl({ offline }: { offline: OfflineBook }) {
  if (!offline.supported) return null
  return (
    <div className="offline-control" dir="rtl">
      <OfflineBanners offline={offline} />
      {offline.showInstall && (
        <div className="offline-install" role="status">
          <Download size={15} aria-hidden="true" />
          {offline.isIos && !offline.installed ? (
            <span>للتثبيت على آيفون: «مشاركة» ثم «إضافة إلى الشاشة الرئيسية».</span>
          ) : (
            <>
              <span>ثبّت التطبيق على جهازك للوصول السريع والقراءة دون اتصال.</span>
              <button type="button" className="offline-install-button" onClick={() => void offline.promptInstall()}>تثبيت</button>
            </>
          )}
          <button type="button" className="offline-install-dismiss" onClick={offline.dismissInstall} aria-label="لاحقًا">لاحقًا</button>
        </div>
      )}
      {offline.phase === "idle" && (
        <button type="button" className="offline-download-button" onClick={() => void offline.download()} aria-label="القراءة بدون إنترنت">
          <CloudOff size={17} aria-hidden="true" />
          <span>القراءة بدون إنترنت</span>
        </button>
      )}
      {offline.phase === "downloading" && (
        <div className="offline-progress-wrap">
          <p className="offline-progress-label" role="status">جاري تجهيز الكتاب للقراءة بدون إنترنت…</p>
          <div className="offline-progress" role="progressbar" aria-label="تقدم تجهيز الكتاب للقراءة بدون إنترنت" aria-valuemin={0} aria-valuemax={100} aria-valuenow={offline.progress}>
            <span style={{ width: `${offline.progress}%` }} />
          </div>
          <strong>{offline.progress}٪</strong>
        </div>
      )}
      {offline.phase === "ready" && (
        <div className="offline-ready">
          <p role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>تم تجهيز الكتاب بنجاح{offline.usageMb ? ` · ${offline.usageMb} م.ب على هذا الجهاز` : ""}{offline.persisted ? " · محفوظ بشكل دائم على الجهاز" : ""}</span>
          </p>
          <button type="button" className="offline-remove-button" onClick={() => void offline.removeDownload()} aria-label="إزالة المحتوى المنزّل من الجهاز">
            <Trash2 size={14} aria-hidden="true" /> إزالة من الجهاز
          </button>
          {offline.pdfCached ? (
            <p className="offline-pdf-status" role="status">
              <CheckCircle2 size={14} aria-hidden="true" /> ملف PDF محفوظ على الجهاز
            </p>
          ) : (
            <button type="button" className="offline-remove-button" onClick={() => void offline.downloadPdf()} disabled={offline.pdfBusy} aria-label="تنزيل ملف PDF للقراءة دون اتصال">
              <Download size={14} aria-hidden="true" /> {offline.pdfBusy ? "جاري تنزيل ملف PDF…" : "تنزيل ملف PDF دون اتصال (21 م.ب)"}
            </button>
          )}
        </div>
      )}
      {offline.phase === "error" && (
        <div className="offline-ready offline-error">
          <p role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>تعذر تحميل بعض الملفات.</span>
          </p>
          <button type="button" className="offline-remove-button" onClick={() => void offline.download()} aria-label="إعادة محاولة تجهيز الكتاب للقراءة بدون إنترنت">
            <RefreshCw size={14} aria-hidden="true" /> حاول مجددًا
          </button>
        </div>
      )}
    </div>
  )
}

export function OfflineReaderTile({ offline }: { offline: OfflineBook }) {
  if (!offline.supported) return null
  if (offline.phase === "downloading") {
    return (
      <button type="button" className="reader-offline-tile" disabled aria-label={`جاري تجهيز الكتاب للقراءة بدون إنترنت ${offline.progress} بالمئة`}>
        <CloudOff size={20} aria-hidden="true" />
        <span className="reader-offline-tile-text">
          <strong>جاري تجهيز الكتاب للقراءة بدون إنترنت…</strong>
          <small>{offline.progress}٪</small>
        </span>
      </button>
    )
  }
  if (offline.phase === "ready") {
    return (
      <button type="button" className="reader-offline-tile is-ready" aria-label="تم تجهيز الكتاب بنجاح. انقر لإزالة المحتوى المنزّل من الجهاز" onClick={() => void offline.removeDownload()}>
        <CheckCircle2 size={20} aria-hidden="true" />
        <span className="reader-offline-tile-text">
          <strong>تم تجهيز الكتاب بنجاح</strong>
          <small>{offline.online ? `انقر للإزالة من الجهاز${offline.usageMb ? ` · ${offline.usageMb} م.ب` : ""}` : "أنت تقرأ بدون اتصال بالإنترنت"}</small>
        </span>
      </button>
    )
  }
  if (offline.phase === "error") {
    return (
      <button type="button" className="reader-offline-tile is-error" aria-label="تعذر تحميل بعض الملفات. انقر لإعادة المحاولة" onClick={() => void offline.download()}>
        <AlertCircle size={20} aria-hidden="true" />
        <span className="reader-offline-tile-text">
          <strong>تعذر تحميل بعض الملفات</strong>
          <small>انقر لإعادة المحاولة</small>
        </span>
      </button>
    )
  }
  return (
    <button type="button" className="reader-offline-tile" aria-label="القراءة بدون إنترنت" onClick={() => void offline.download()}>
      <CloudOff size={20} aria-hidden="true" />
      <span className="reader-offline-tile-text">
        <strong>القراءة بدون إنترنت</strong>
        <small>نزّل الكتاب كاملًا واقرأه في أي وقت</small>
      </span>
    </button>
  )
}
