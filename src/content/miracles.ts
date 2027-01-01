import { chapters, type Chapter } from "./book"

export const miracleCategories = [
  "الكل",
  "الكون والسماء",
  "الأرض والبحار",
  "الإنسان والحياة",
  "العدد والبيان",
  "الغيب والتاريخ",
  "التشريع والإنسان",
] as const

export type MiracleCategory = (typeof miracleCategories)[number]

export type MiracleEntry = {
  id: string
  title: string
  category: Exclude<MiracleCategory, "الكل">
  chapter: Chapter
  evidenceLabel: string
  focusTerms?: string[]
}

function categoryForChapter(number: number): Exclude<MiracleCategory, "الكل"> {
  if (number <= 44) return "الكون والسماء"
  if (number <= 51) return "الأرض والبحار"
  if (number <= 59) return "الإنسان والحياة"
  if (number <= 63) return "العدد والبيان"
  if (number <= 65) return "الغيب والتاريخ"
  return "التشريع والإنسان"
}

function evidenceLabelForChapter(chapter: Chapter) {
  if (chapter.number === 66) return "قراءة تشريعية"
  if (chapter.number === 60) return "الإعجاز العددي"
  if (chapter.number >= 61 && chapter.number <= 63) return "الإعجاز البياني واللغوي"
  if (chapter.number >= 64 && chapter.number <= 65) return "الإخبار والتاريخ"
  if (chapter.number >= 40 && chapter.number <= 59) return chapter.subject ?? "آيات في الآفاق والأنفس"
  return chapter.subject ?? "تأمل قرآني"
}

// This catalog is deliberately chapter-backed: each entry exists because the
// manuscript gives it a named, dedicated discussion. No extra miracle claims
// or scientific summaries are introduced here.
const chapterEntries: MiracleEntry[] = chapters
  .filter((chapter) => chapter.number >= 40 && chapter.number <= 66 && chapter.number !== 59)
  .map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    category: categoryForChapter(chapter.number),
    chapter,
    evidenceLabel: evidenceLabelForChapter(chapter),
  }))

const threeSignsChapter = chapters.find((chapter) => chapter.number === 59)
const threeSigns: MiracleEntry[] = threeSignsChapter ? [
  { id: "sign-of-the-moon", title: "إشارة القمر", category: "الإنسان والحياة", chapter: threeSignsChapter, evidenceLabel: "القمر · من فصل الإشارات الثلاث", focusTerms: ["القمر"] },
  { id: "sign-of-dawn", title: "تنفّس الصبح", category: "الإنسان والحياة", chapter: threeSignsChapter, evidenceLabel: "الصبح · من فصل الإشارات الثلاث", focusTerms: ["الصبح", "الفجر"] },
  { id: "sign-of-water", title: "إشارة الماء", category: "الإنسان والحياة", chapter: threeSignsChapter, evidenceLabel: "الماء · من فصل الإشارات الثلاث", focusTerms: ["الماء"] },
] : []

export const miracleEntries: MiracleEntry[] = [
  ...chapterEntries.filter((entry) => entry.chapter.number < 59),
  ...threeSigns,
  ...chapterEntries.filter((entry) => entry.chapter.number > 59),
]

export function getMiracleEntry(id: string) {
  return miracleEntries.find((entry) => entry.id === id) ?? null
}
