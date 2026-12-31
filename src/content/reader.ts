import { backMatter, chapters, frontMatter, stageOpenings, stageSupplements, type BookSection, type Chapter } from "./book"

export type ManuscriptPage = { number: number; text: string }
export type ManuscriptDocument = { source: string; pageCount: number; pages: ManuscriptPage[] }
export type ReadingBlock = {
  type: "paragraph" | "verse" | "heading" | "reflection" | "sources"
  text: string
  page: number
}

const pageChunkModules = import.meta.glob<ManuscriptDocument>("./page-chunks/pages-*.json")
let manuscriptPromise: Promise<ManuscriptDocument> | undefined
let manifestPromise: Promise<{ source: string; pageCount: number; chunkSize: number }> | undefined

function loadManifest() {
  manifestPromise ??= import("./page-chunks/manifest.json").then((module) => module.default).catch((error) => {
    manifestPromise = undefined
    throw error
  })
  return manifestPromise
}

async function loadChunksForRanges(ranges: Array<[number, number]>) {
  const manifest = await loadManifest()
  const chunkNumbers = new Set<number>()
  for (const [start, end] of ranges) {
    for (let number = Math.max(1, start); number <= Math.min(manifest.pageCount, end); number += 1) {
      chunkNumbers.add(Math.floor((number - 1) / manifest.chunkSize) + 1)
    }
  }
  const chunks = await Promise.all(Array.from(chunkNumbers, async (number) => {
    const filename = `./page-chunks/pages-${String(number).padStart(3, "0")}.json`
    const load = pageChunkModules[filename]
    if (!load) throw new Error(`Missing manuscript page chunk: ${filename}`)
    return load()
  }))
  const pages = chunks.flatMap((chunk) => chunk.pages)
  const uniquePages = Array.from(new Map(pages.map((page) => [page.number, page])).values())
    .sort((a, b) => a.number - b.number)
  return { source: manifest.source, pageCount: manifest.pageCount, pages: uniquePages }
}

export function loadPageRange(startPage: number, endPage: number) {
  return loadChunksForRanges([[startPage, endPage]])
}

export function loadPageRanges(ranges: Array<[number, number]>) {
  return loadChunksForRanges(ranges)
}

export function loadManuscript() {
  manuscriptPromise ??= loadManifest().then((manifest) => loadChunksForRanges([[1, manifest.pageCount]])).catch((error) => {
    manuscriptPromise = undefined
    throw error
  })
  return manuscriptPromise
}

function cleanPage(text: string, omitTitle?: string) {
  const lines = text.normalize("NFKC").replace(/[\u0000\u200e\u200f\u202a-\u202e\ufeff]/g, "").split(/\r?\n/)
  const cleaned: string[] = []
  for (const raw of lines) {
    const line = collapseRepeated(raw.trim())
    if (!line) {
      if (cleaned.at(-1) !== "") cleaned.push("")
      continue
    }
    const key = normalizeArabicKey(line)
    if (/^QX[A-Z0-9]*$/i.test(line)) continue
    if (/^[٠-٩۰-۹0-9]+$/.test(line)) continue
    if (/^✦\s*[٠-٩۰-۹0-9]+\s*✦$/.test(line)) continue
    if (key === normalizeArabicKey("بين العدم واليقين")) continue
    if (/^الباب\s+.{1,36}(?:\s*[·:،].*)?$/u.test(key)) continue
    if (omitTitle && compactKey(key) === compactKey(normalizeArabicKey(omitTitle))) continue
    if (cleaned.at(-1) === line) continue
    cleaned.push(line)
  }
  return cleaned.join("\n").replace(/\n{3,}/g, "\n\n").trim()
}

function normalizeArabicKey(value: string) {
  return value.normalize("NFKC")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/(^|\s)اال/gu, "$1الا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
}

function compactKey(value: string) {
  return value.replace(/\s+/g, "")
}

function collapseRepeated(value: string) {
  const line = value.replace(/\s+/g, " ").trim()
  if (line.length < 18) return line
  for (let count = 4; count >= 2; count -= 1) {
    for (const separator of [" ", ""]) {
      const bodyLength = line.length - separator.length * (count - 1)
      if (bodyLength <= 0 || bodyLength % count !== 0) continue
      const size = bodyLength / count
      const parts = Array.from({ length: count }, (_, index) => line.slice(index * (size + separator.length), index * (size + separator.length) + size))
      if (parts.every((part) => part === parts[0]) && line === parts.join(separator)) return parts[0]
    }
  }
  return line
}

function classify(text: string): ReadingBlock["type"] {
  if (/^المصادر\s*$/u.test(text)) return "sources"
  if (/^(✦\s*)?(وقفة تأمل|قفْ? وتأمّل|سؤال لك|رسالة أخيرة إلى القارئ|كلمة أخيرة)/u.test(text)) return "reflection"
  if (/﴿[\s\S]*﴾/u.test(text)) return "verse"
  if (/^✦/u.test(text)) return "heading"
  return "paragraph"
}

function blocksForPage(page: ManuscriptPage, omitTitle?: string): ReadingBlock[] {
  const lines = cleanPage(page.text, omitTitle).split("\n")
  const blocks: ReadingBlock[] = []
  let paragraph: string[] = []
  let verseLines: string[] = []

  const flush = () => {
    const value = paragraph.join(" ").replace(/\s+/g, " ").trim()
    if (value) blocks.push({ type: classify(value), text: value, page: page.number })
    paragraph = []
  }
  const flushVerse = () => {
    const value = verseLines.join(" ").replace(/\s+/g, " ").trim()
    if (value) blocks.push({ type: "verse", text: value, page: page.number })
    verseLines = []
  }

  for (const line of lines) {
    if (verseLines.length) {
      if (line) verseLines.push(line)
      if (line.includes("﴾")) flushVerse()
      continue
    }
    if (!line) {
      flush()
      continue
    }
    if (line.startsWith("﴿")) {
      flush()
      verseLines.push(line)
      if (line.includes("﴾")) flushVerse()
      continue
    }
    if (/^(✦|المصادر\s*$)/u.test(line)) {
      flush()
      blocks.push({ type: classify(line), text: line, page: page.number })
      continue
    }
    paragraph.push(line)
  }
  flush()
  if (verseLines.length) flushVerse()
  if (!omitTitle) return blocks
  return blocks.flatMap((block) => {
    const text = stripLeadingTitle(block.text, omitTitle)
    return text ? [{ ...block, text }] : []
  })
}

function stripLeadingTitle(text: string, title: string) {
  const target = compactKey(normalizeArabicKey(title))
  let prefix = ""
  for (const character of text) {
    prefix += character
    const normalized = compactKey(normalizeArabicKey(prefix))
    if (normalized === target) return text.slice(prefix.length).trim()
    if (normalized.length > target.length) return text
  }
  return text
}

export function getChapterBlocks(document: ManuscriptDocument, chapter: Chapter): ReadingBlock[] {
  const byPage = new Map(document.pages.map((page) => [page.number, page]))
  const result: ReadingBlock[] = []
  for (let number = chapter.startPage; number <= chapter.endPage; number += 1) {
    const page = byPage.get(number)
    if (page) result.push(...blocksForPage(page, chapter.title))
  }
  return result
}

export function getPageBlocks(document: ManuscriptDocument, startPage: number, endPage: number) {
  const byPage = new Map(document.pages.map((page) => [page.number, page]))
  const result: ReadingBlock[] = []
  for (let number = startPage; number <= endPage; number += 1) {
    const page = byPage.get(number)
    if (page) result.push(...blocksForPage(page))
  }
  return result
}

export function getChapterWords(document: ManuscriptDocument, chapter: Chapter) {
  const byPage = new Map(document.pages.map((page) => [page.number, page]))
  return Array.from({ length: chapter.endPage - chapter.startPage + 1 }, (_, offset) => {
    const page = byPage.get(chapter.startPage + offset)
    return page ? cleanPage(page.text, chapter.title) : ""
  }).join(" ")
}

export function estimateMinutes(text: string) {
  return Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 190))
}

export type SearchHit = { title: string; page: number; blockIndex: number; excerpt: string; query: string; chapter?: Chapter; section?: BookSection }

export function searchBook(document: ManuscriptDocument, query: string): SearchHit[] {
  const term = normalizeSearchText(query)
  if (term.length < 2) return []
  const chapterTargets = chapters.map((chapter) => ({ title: chapter.title, startPage: chapter.startPage, endPage: chapter.endPage, chapter }))
  const sectionTargets = [...frontMatter, ...stageOpenings, ...stageSupplements, ...backMatter].map((section) => ({
    title: section.title,
    startPage: section.startPage,
    endPage: section.endPage,
    section,
  }))
  const targets = [...sectionTargets, ...chapterTargets].sort((a, b) => a.startPage - b.startPage)
  const hits = targets.flatMap((target) => {
    const blocks = getPageBlocks(document, target.startPage, target.endPage)
    const blockIndex = blocks.findIndex((block) => findSearchIndex(normalizeSearchText(block.text), term) >= 0)
    if (blockIndex < 0) return []
    const block = blocks[blockIndex]
    const source = normalizeSearchText(block.text)
    const index = findSearchIndex(source, term)
    const start = Math.max(0, index - 70)
    const end = Math.min(source.length, index + term.length + 115)
    return [{
      title: target.title,
      page: block.page,
      blockIndex,
      query,
      excerpt: source.slice(start, end).replace(/\s+/g, " ").trim(),
      ...( "chapter" in target ? { chapter: target.chapter } : {}),
      ...( "section" in target ? { section: target.section } : {}),
    }]
  })
  return hits.slice(0, 50)
}

function normalizeSearchText(value: string) {
  return value.normalize("NFKC")
    .replace(/[\u0000\u200e\u200f\u202a-\u202e\ufeff]/g, "")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/(^|[\sو])اال/gu, "$1الا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("ar")
}

function findSearchIndex(source: string, term: string) {
  const exact = source.indexOf(term)
  if (exact >= 0) return exact
  const flexible = Array.from(term).map((character) => character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*")
  return new RegExp(flexible, "u").exec(source)?.index ?? -1
}
