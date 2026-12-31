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
  const matched = tokens.filter((token) => target.includes(token)).length
  const coverage = tokens.length ? matched / tokens.length : 0
  const exact = normalizedQuery.length > 2 && target.includes(normalizedQuery) ? 1 : 0
  if (!matched && !exact) return 0
  return matched + coverage * 2 + exact * 3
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
      const matched = tokens.filter((token) => normalizedText.includes(token)).length
      const coverage = matched / tokens.length
      const exact = normalizedText.includes(normalizedQuery) ? 1 : 0
      const score = scoreSearch(query, text)
      return { question, order, matched, coverage, exact, score }
    })
    .filter((item) => item.score > 0 && (item.coverage >= 0.34 || item.exact === 1))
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
      const matched = tokens.filter((token) => normalizedText.includes(token)).length
      const coverage = matched / tokens.length
      const exact = normalizedText.includes(normalizedQuery) ? 1 : 0
      return { question, order, coverage, exact, score: scoreSearch(query, text) }
    })
    .filter((item) => item.score > 0 && (item.coverage >= 0.6 || item.exact === 1))
    .sort((a, b) => b.score - a.score || b.exact - a.exact || a.order - b.order)
  return ranked[0]?.question ?? null
}
