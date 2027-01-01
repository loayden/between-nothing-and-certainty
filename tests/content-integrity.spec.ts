import { expect, test } from "@playwright/test"
import { chapterGroups, chapters, stages } from "../src/content/book"
import { chapterMedia } from "../src/content/chapter-media"
import { getMiracleEntry, miracleEntries } from "../src/content/miracles"
import { questionCategories, readerQuestions } from "../src/content/questions"

// Chapter page ranges are derived from chapterRows in src/content/book.ts.
// Three chapters have documented end-page exceptions whose gaps are covered
// by front/back-matter sections, not by any chapter:
// - chapter 3 ends at p.31 (p.32 is unassigned front matter)
// - chapter 59 ends at p.322 (pp.323-400 are stage-7 supplements/register)
// - chapter 67 ends at p.432 (pp.433-442 are stage-8 appendices/ending)
const documentedGaps = [3, 59, 67]

test("chapter map is sequential, in-bounds and contiguous outside documented gaps", () => {
  expect(chapters).toHaveLength(70)
  chapters.forEach((chapter, index) => {
    expect(chapter.number).toBe(index + 1)
    expect(chapter.id).toBe(`chapter-${index + 1}`)
    expect(chapter.startPage).toBeGreaterThanOrEqual(1)
    expect(chapter.endPage).toBeGreaterThanOrEqual(chapter.startPage)
    expect(chapter.endPage).toBeLessThanOrEqual(463)
    if (index > 0) expect(chapter.startPage).toBeGreaterThan(chapters[index - 1].startPage)
  })
  const gaps = chapters
    .slice(0, -1)
    .filter((chapter, index) => chapter.endPage + 1 !== chapters[index + 1].startPage)
    .map((chapter) => chapter.number)
  expect(gaps).toEqual(documentedGaps)
})

test("miracle catalog entries resolve to chapters 40-66, uniquely", () => {
  expect(miracleEntries).toHaveLength(29)
  expect(new Set(miracleEntries.map((entry) => entry.id)).size).toBe(29)
  for (const entry of miracleEntries) {
    expect(entry.chapter.number).toBeGreaterThanOrEqual(40)
    expect(entry.chapter.number).toBeLessThanOrEqual(66)
    expect(getMiracleEntry(entry.id)).toBe(entry)
  }
})

test("question bank references resolve to real chapters and categories", () => {
  expect(readerQuestions.length).toBe(254)
  expect(new Set(readerQuestions.map((question) => question.id)).size).toBe(254)
  const chapterIds = new Set(chapters.map((chapter) => chapter.id))
  const categoryNames = new Set(questionCategories.map((category) => category.name))
  for (const question of readerQuestions) {
    expect(question.answer.length).toBeGreaterThan(20)
    expect(categoryNames.has(question.category)).toBe(true)
    for (const chapterId of question.chapterIds) {
      expect(chapterIds.has(chapterId), `${question.id} -> ${chapterId}`).toBe(true)
    }
  }
})

test("chapter media covers every chapter exactly once", () => {
  const mediaChapterIds = chapterMedia.map((item) => item.chapter.id)
  expect(new Set(mediaChapterIds).size).toBe(70)
  expect(new Set(mediaChapterIds)).toEqual(new Set(chapters.map((chapter) => chapter.id)))
})

test("stages and chapter groups are consistent and non-overlapping", () => {
  expect(stages).toHaveLength(8)
  const covered: number[] = []
  for (const group of chapterGroups) {
    expect(group.firstChapter).toBeLessThanOrEqual(group.lastChapter)
    for (let number = group.firstChapter; number <= group.lastChapter; number += 1) covered.push(number)
  }
  expect(new Set(covered).size).toBe(covered.length)
  for (const number of covered) {
    expect(number).toBeGreaterThanOrEqual(1)
    expect(number).toBeLessThanOrEqual(70)
  }
})
