import { readerQuestions, type ReaderQuestion } from "./questions"

const stopWords = new Set([
  "ما", "ماذا", "هل", "من", "في", "عن", "علي", "الي", "كيف", "لماذا", "هذا", "هذه", "ذلك", "تلك",
  "التي", "الذي", "الذين", "ان", "اذا", "او", "لا", "لم", "لن", "مع", "ثم", "قد", "كل", "بعض",
  "هو", "هي", "هم", "انا", "انت", "نحن", "يكون", "تكون", "كان", "كانت", "ليس", "حتي", "بل", "لكن",
  "حول", "اي", "ضد", "بين", "عند", "لدي", "فيه", "فيها", "منه", "منها", "عليه", "عليها", "اليه",
  "اليها", "ذلك", "كذلك", "ايضا", "فقط", "لقد", "لكي", "كي", "حين", "عندما", "لو", "لولا", "لعل",
])

export function normalizeArabicSearch(value: string) {
  return value.normalize("NFKC")
    .replace(/[\u0000\u200e\u200f\u202a-\u202e\ufeff]/g, "")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/(^|[\sو])اال/gu, "$1الا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("ar")
}

export function queryTokens(query: string) {
  const seen = new Set<string>()
  return normalizeArabicSearch(query)
    .replace(/[؟?،,.!:؛;()"'«»]/g, " ")
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length > 2 && !stopWords.has(token))
    .filter((token) => {
      if (seen.has(token)) return false
      seen.add(token)
      return true
    })
}

export function questionSearchText(question: ReaderQuestion) {
  return [
    question.category,
    question.question,
    question.answer,
    question.evidenceNote ?? "",
    ...(question.details ?? []).flatMap((part) => [part.heading, part.body]),
  ].join(" ")
}

export function scoreSearch(query: string, text: string) {
  const normalizedQuery = normalizeArabicSearch(query)
  if (normalizedQuery.length < 2) return 0
  const tokens = queryTokens(query)
  const target = normalizeArabicSearch(text)
  const words = target.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  const coverage = getTokenCoverage(tokens, words)
  const exact = normalizedQuery.length > 2 && target.includes(normalizedQuery) ? 1 : 0
  if (!coverage && !exact) return 0
  return coverage * tokens.length + coverage * 2 + exact * 4
}

export function searchCoverage(query: string, text: string) {
  const tokens = queryTokens(query)
  if (!tokens.length) return normalizeArabicSearch(text).includes(normalizeArabicSearch(query)) ? 1 : 0
  const words = normalizeArabicSearch(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  return getTokenCoverage(tokens, words)
}

function getTokenCoverage(tokens: string[], words: string[]) {
  if (!tokens.length) return 0
  return tokens.reduce((sum, token) => sum + bestTokenMatch(token, words), 0) / tokens.length
}

const synonymGroups: Record<string, string[]> = {
  "الحاد": ["ملحد"],
  "ملحد": ["الحاد"],
  "شكوك": ["شك"],
  "شك": ["شكوك"],
  "وسواس": ["وسوسه"],
  "وسوسه": ["وسواس"],
  "وجود": ["يوجد", "موجود"],
  "يوجد": ["وجود"],
  "موجود": ["وجود"],
  "خالق": ["خلق"],
  "خلق": ["خالق"],
}

const suffixStems = ["هما", "هنا", "هم", "هن", "ها", "كم", "نا", "ني", "تي", "ات", "ون", "ين", "ه", "ي", "ت"]

function bestTokenMatch(queryToken: string, targetWords: string[]) {
  const variants = tokenVariants(queryToken)
  let best = 0
  for (const word of targetWords) {
    const targetVariants = tokenVariants(word)
    if (variants.some((variant) => targetVariants.some((target) => target === variant || (variant.length >= 4 && target.includes(variant))))) {
      best = 1
      break
    }
    if (queryToken.length >= 4 && targetVariants.some((target) => target.length >= 4 && isOneEditAway(queryToken, target))) best = Math.max(best, .62)
  }
  return best
}

function tokenVariants(token: string) {
  const variants = new Set([token])
  const addDefiniteArticle = (value: string) => {
    variants.add(value)
    if (value.startsWith("ال") && value.length > 4) variants.add(value.slice(2))
  }
  addDefiniteArticle(token)
  if (/^[وفبكل]/u.test(token) && token.length > 4) addDefiniteArticle(token.slice(1))
  for (const synonym of synonymGroups[token] ?? []) variants.add(synonym)
  for (const base of Array.from(variants)) {
    for (const suffix of suffixStems) {
      if (base.length > suffix.length + 2 && base.endsWith(suffix)) variants.add(base.slice(0, -suffix.length))
    }
  }
  return Array.from(variants)
}

function isOneEditAway(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      i += 1
      j += 1
      continue
    }
    edits += 1
    if (edits > 1) return false
    if (left.length > right.length) i += 1
    else if (right.length > left.length) j += 1
    else { i += 1; j += 1 }
  }
  if (i < left.length || j < right.length) edits += 1
  return edits === 1
}

export function searchQuestions(query: string, questions: ReaderQuestion[] = readerQuestions) {
  const normalizedQuery = normalizeArabicSearch(query)
  if (normalizedQuery.length < 2) return [] as ReaderQuestion[]
  const tokens = queryTokens(query)
  if (!tokens.length) return [] as ReaderQuestion[]
  return questions
    .map((question, order) => {
      const text = questionSearchText(question)
      const normalizedText = normalizeArabicSearch(text)
      const words = normalizedText.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      const matched = tokens.filter((token) => bestTokenMatch(token, words) > 0).length
      const coverage = matched / tokens.length
      const exact = normalizedText.includes(normalizedQuery) ? 1 : 0
      const score = scoreSearch(query, text)
      return { question, order, matched, coverage, exact, score }
    })
    .filter((item) => item.score >= 1 && (item.coverage >= 0.34 || item.exact === 1))
    .sort((a, b) => b.score - a.score || b.exact - a.exact || a.order - b.order)
    .map((item) => item.question)
}

export function findBestQuestion(query: string, questions: ReaderQuestion[] = readerQuestions) {
  const tokens = queryTokens(query)
  if (tokens.length < 2) return null
  const normalizedQuery = normalizeArabicSearch(query)
  const ranked = questions
    .map((question, order) => {
      const text = questionSearchText(question)
      const normalizedText = normalizeArabicSearch(text)
      const words = normalizedText.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      const matched = tokens.filter((token) => bestTokenMatch(token, words) > 0).length
      const coverage = matched / tokens.length
      const exact = normalizedText.includes(normalizedQuery) ? 1 : 0
      const titleWords = normalizeArabicSearch(question.question).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      const titleCoverage = getTokenCoverage(tokens, titleWords)
      return { question, order, coverage, exact, score: scoreSearch(query, text) + titleCoverage * 2 }
    })
    .filter((item) => item.score > 0 && (item.coverage >= 0.6 || item.exact === 1))
    .sort((a, b) => b.score - a.score || b.exact - a.exact || a.order - b.order)
  return ranked[0]?.question ?? null
}
