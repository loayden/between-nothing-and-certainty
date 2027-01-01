import { useCallback, useEffect, useRef, useState } from "react"
import { chapterMedia } from "./chapter-media"
import { manuscriptChunkLoaders, preloadManuscriptManifest } from "./reader"

// Keep in sync with CACHE names in public/sw.js
export const BOOK_CACHE = "between-book-v1"
const DONE_CHUNKS_KEY = "between-offline-chunks-v1"

export type OfflinePhase = "idle" | "downloading" | "ready" | "error"

const imageUrls = Array.from(new Set(chapterMedia.flatMap((item) => [
  item.image.src,
  ...item.image.srcSet.split(",").map((part) => part.trim().split(/\s+/)[0]),
]))).filter(Boolean)

function loadDoneChunks() {
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(DONE_CHUNKS_KEY) ?? "[]") as string[])
  } catch {
    return new Set<string>()
  }
}

function saveDoneChunks(done: Set<string>) {
  try {
    localStorage.setItem(DONE_CHUNKS_KEY, JSON.stringify(Array.from(done)))
  } catch {
    // storage unavailable; download still proceeds, resume simply re-fetches
  }
}

async function estimateUsageMb() {
  try {
    const estimate = await navigator.storage.estimate()
    return estimate.usage ? Math.round((estimate.usage / 1048576) * 10) / 10 : null
  } catch {
    return null
  }
}

const fontSpecs = [
  "400 16px 'IBM Plex Sans Arabic'",
  "500 16px 'IBM Plex Sans Arabic'",
  "600 16px 'IBM Plex Sans Arabic'",
  "400 16px 'Noto Naskh Arabic'",
  "500 16px 'Noto Naskh Arabic'",
  "600 16px 'Noto Naskh Arabic'",
  "400 16px 'Amiri'",
  "700 16px 'Amiri'",
]

// In production the worker always registers. In dev it only registers when
// explicitly enabled (localStorage flag) or on demand from the download
// action, so HMR and route-based failure simulation stay unaffected.
function shouldRegisterSW() {
  if (import.meta.env.PROD) return true
  try {
    return localStorage.getItem("between-offline-enabled") === "1"
  } catch {
    return false
  }
}

export function useOfflineBook() {
  const supported = typeof navigator !== "undefined" && "serviceWorker" in navigator && "caches" in window
  const totalChunks = Object.keys(manuscriptChunkLoaders).length
  const [phase, setPhase] = useState<OfflinePhase>(() => {
    if (!supported) return "idle"
    const done = loadDoneChunks()
    return done.size >= totalChunks && done.size > 0 ? "ready" : "idle"
  })
  const [progress, setProgress] = useState(0)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [usageMb, setUsageMb] = useState<number | null>(null)
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null)
  const reloadingRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    estimateUsageMb().then((value) => { if (!cancelled) setUsageMb(value) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])

  const registrationPromiseRef = useRef<Promise<ServiceWorkerRegistration | null> | null>(null)
  const ensureRegistration = useCallback(() => {
    if (!supported) return Promise.resolve(null)
    registrationPromiseRef.current ??= navigator.serviceWorker.register("/sw.js").then((registration) => {
      registrationRef.current = registration
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing
        if (!installing) return
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) setUpdateAvailable(true)
        })
      })
      if (registration.waiting && navigator.serviceWorker.controller) setUpdateAvailable(true)
      return registration
    }).catch(() => null)
    return registrationPromiseRef.current
  }, [supported])

  useEffect(() => {
    if (shouldRegisterSW()) void ensureRegistration()
    const onOnline = () => {
      setOnline(true)
      registrationRef.current?.update().catch(() => undefined)
    }
    const onOffline = () => setOnline(false)
    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    return () => {
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
    }
  }, [ensureRegistration])

  const applyUpdate = useCallback(() => {
    const reloadOnce = () => {
      if (reloadingRef.current) return
      reloadingRef.current = true
      window.location.reload()
    }
    const waiting = registrationRef.current?.waiting
    if (waiting) {
      navigator.serviceWorker.addEventListener("controllerchange", reloadOnce, { once: true })
      waiting.postMessage({ type: "SKIP_WAITING" })
      window.setTimeout(reloadOnce, 3000)
    } else {
      reloadOnce()
    }
  }, [])

  const download = useCallback(async () => {
    if (!supported) return
    setPhase((current) => (current === "downloading" ? current : "downloading"))
    setProgress(0)
    try {
      await ensureRegistration()
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 4000)
          navigator.serviceWorker.addEventListener("controllerchange", () => { window.clearTimeout(timer); resolve() }, { once: true })
        })
      }
      await preloadManuscriptManifest()
      const cache = await caches.open(BOOK_CACHE)
      const loaders = Object.entries(manuscriptChunkLoaders)
      const total = loaders.length + imageUrls.length + 1
      let done = 0
      let failed = 0
      const doneSet = loadDoneChunks()
      const report = () => setProgress(Math.min(100, Math.round((done / total) * 100)))
      report()
      for (const [key, load] of loaders) {
        if (!doneSet.has(key)) {
          try {
            await load()
            doneSet.add(key)
            saveDoneChunks(doneSet)
          } catch {
            failed += 1
          }
        }
        done += 1
        report()
      }
      for (const url of imageUrls) {
        try {
          if (!(await cache.match(url))) {
            const response = await fetch(url)
            if (!response.ok) throw new Error(`HTTP ${response.status}`)
            const headers = new Headers(response.headers)
            headers.delete("vary")
            await cache.put(url, new Response(response.body, { status: response.status, statusText: response.statusText, headers }))
          }
        } catch {
          failed += 1
        }
        done += 1
        report()
      }
      try {
        // The first load happens before the service worker controls the page,
        // so its boot modules were never intercepted. Re-fetching the already
        // loaded resources routes them through the worker cache.
        const bootUrls = new Set<string>(["/src/main.tsx", "/src/styles.css", "/@vite/client"])
        for (const entry of performance.getEntriesByType("resource")) {
          try {
            const url = new URL(entry.name)
            if (url.origin === location.origin && (url.pathname.startsWith("/src/") || url.pathname.startsWith("/node_modules/") || url.pathname === "/@vite/client" || /\.(css|woff2?|ttf)$/i.test(url.pathname))) {
              bootUrls.add(url.pathname + url.search)
            }
          } catch {
            // ignore malformed resource names
          }
        }
        await Promise.allSettled(Array.from(bootUrls).map((url) => fetch(url).then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return response
        })))
      } catch {
        // boot assets are best-effort alongside the book payload
      }
      try {
        await Promise.allSettled(fontSpecs.map((spec) => document.fonts.load(spec)))
      } catch {
        // fonts are best-effort; text chunks are the essential payload
      }
      done += 1
      report()
      setUsageMb(await estimateUsageMb())
      setPhase(failed === 0 ? "ready" : "error")
    } catch {
      setPhase("error")
    }
  }, [supported, ensureRegistration])

  const removeDownload = useCallback(async () => {
    try {
      await caches.delete(BOOK_CACHE)
    } catch {
      // cache removal is best-effort
    }
    try {
      localStorage.removeItem(DONE_CHUNKS_KEY)
    } catch {
      // ignore unavailable storage
    }
    setPhase("idle")
    setProgress(0)
    setUsageMb(await estimateUsageMb())
  }, [])

  return { supported, phase, progress, online, updateAvailable, usageMb, download, removeDownload, applyUpdate }
}

export type OfflineBook = ReturnType<typeof useOfflineBook>
