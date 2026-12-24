import { chapters, type Chapter } from "./book"

export type ChapterPhoto = {
  src: string
  srcSet: string
  alt: string
  credit: string
  source: string
  license: string
}

export type ChapterMedia = {
  chapter: Chapter
  image: ChapterPhoto
  video?: { title: string; description: string; href: string; publisher: string }
}

const localPhoto = (file: string, alt: string, photographer: string, source: string, license = "ترخيص Unsplash") => ({
  src: `/assets/photos/${file}-1600.webp`,
  srcSet: `/assets/photos/${file}-800.webp 800w, /assets/photos/${file}-1600.webp 1600w`,
  alt,
  credit: `تصوير ${photographer} · ${license === "ترخيص Pexels" ? "Pexels" : "Unsplash"}`,
  source,
  license,
})

const photos = {
  forest: localPhoto("opening-forest", "أشجار غابة كثيفة يمر الضوء بينها.", "Ellie Macdonald", "https://unsplash.com/photos/a-forest-filled-with-lots-of-tall-trees-obkW5FQYd_0"),
  galaxy: localPhoto("milky-way", "سماء ليلية مرصعة بالنجوم ودرب التبانة.", "Ivana Cajina", "https://unsplash.com/photos/milky-way-asuyh-_ZX54"),
  laboratory: localPhoto("laboratory", "باحث في مختبر يفحص عينة بمجهر.", "National Cancer Institute", "https://unsplash.com/photos/man-in-white-dress-shirt-sitting-on-blue-office-rolling-chair-pzhmgzgL1Sk"),
  mosque: localPhoto("mosque-interior", "داخل مسجد ذي أعمدة وأقواس وزخارف إسلامية.", "Damian Kamp", "https://unsplash.com/photos/a-large-room-with-a-chandelier-hanging-from-the-ceiling-MYV7D55Lwvg"),
  book: localPhoto("open-book", "صفحات كتاب مفتوح في إضاءة هادئة.", "Artis Kančs", "https://unsplash.com/photos/opened-book-LrJOULe72zU"),
  quran: localPhoto("quran-study", "مصحف مفتوح على طاولة خشبية في ضوء الصباح.", "Sidik Kurniawan", "https://unsplash.com/photos/white-printer-paper-on-brown-wooden-table-WXKW-lLo7B0"),
  underwater: localPhoto("underwater-light", "ضوء الشمس يخترق مياه البحر الزرقاء.", "Krystian Tambur", "https://unsplash.com/id/foto/foto-bawah-air-k7rZ8wTfABA"),
  bee: localPhoto("bee-flower", "نحلة تستقر على زهرة صفراء.", "Richard Sagredo", "https://unsplash.com/es/fotos/un-primer-plano-de-una-abeja-en-una-flor-P2d1sYy3Lsg"),
  clouds: localPhoto("storm-clouds", "غيوم داكنة متراكمة قبل المطر.", "Laura B", "https://unsplash.com/photos/grey-rain-clouds-5AQ6LB1DpL4"),
  ocean: localPhoto("ocean-waves", "أمواج البحر مصورة من أعلى.", "Ivan Bandura", "https://unsplash.com/photos/sea-waves-stpi6rLRQx0"),
  traveler: localPhoto("solitary-traveler", "شخص وحيد يقف على قمة جبل.", "Daniel Born", "https://unsplash.com/photos/silhouette-photo-of-man-IrF6_J-2098"),
  elephant: localPhoto("elephant", "فيل يعبر أرضًا طبيعية مفتوحة.", "Elize Bezuidenhout", "https://unsplash.com/photos/an-elephant-walks-across-a-dusty-dry-landscape-KYb3b6Fm23Q"),
  desert: localPhoto("desert-dawn", "شروق الشمس فوق كثبان رملية.", "David Gavi", "https://unsplash.com/photos/landscape-photography-of-desert-AdIJ9S-kbrc"),
  ant: localPhoto("ant-leaf", "نملة سوداء على ورقة خضراء.", "Robert Thiemann", "https://unsplash.com/photos/black-ant-on-green-leaf-Lv0Z7x-jKkI"),
  fingerprint: localPhoto("fingerprint", "لقطة مقرّبة لأطراف أصابع تظهر خطوط البصمات.", "Angela Roma", "https://www.pexels.com/photo/human-s-fingers-in-close-up-photography-7479569/", "ترخيص Pexels"),
} satisfies Record<string, ChapterPhoto>

export type ChapterPhotoKey = keyof typeof photos

// Photos follow the subject of each chapter. They are editorial companions,
// never illustrations of the author's evidence or substitutes for the manuscript.
const chapterPhotos: ChapterPhotoKey[] = [
  "forest", "desert", "traveler", "book", "laboratory", "laboratory", "laboratory", "traveler", "traveler", "galaxy",
  "galaxy", "traveler", "laboratory", "galaxy", "elephant", "book", "book", "book", "book", "book",
  "book", "book", "quran", "quran", "mosque", "quran", "quran", "quran", "quran", "traveler",
  "forest", "traveler", "traveler", "clouds", "desert", "traveler", "book", "forest", "galaxy", "galaxy",
  "galaxy", "galaxy", "galaxy", "galaxy", "clouds", "clouds", "ocean", "underwater", "clouds", "desert",
  "clouds", "laboratory", "laboratory", "laboratory", "bee", "fingerprint", "ant", "bee", "ocean", "quran",
  "quran", "quran", "quran", "book", "book", "mosque", "book", "forest", "traveler", "desert",
]

const expansionVideo = {
  title: "تاريخ تمدد الكون في تصور بصري",
  description: "فيديو من NASA Scientific Visualization Studio؛ تصور بصري لا يُقدَّم هنا بوصفه قياسًا مستقلًا أو برهانًا على تفسير ديني.",
  href: "https://science.nasa.gov/svs/universe-expansion-funnel/",
  publisher: "NASA Scientific Visualization Studio",
}

export const chapterMedia: ChapterMedia[] = chapters.map((chapter, index) => ({
  chapter,
  image: photos[chapterPhotos[index] ?? "book"],
  ...(chapter.number === 40 ? { video: expansionVideo } : {}),
}))

export function getChapterMedia(chapter: Chapter) {
  return chapterMedia.find((item) => item.chapter.id === chapter.id) ?? chapterMedia[0]
}
