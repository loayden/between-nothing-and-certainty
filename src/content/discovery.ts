import { chapters, stages } from "./book"
import { chapterMedia } from "./chapter-media"
import type { ReaderQuestion } from "./questions"

export type KnowledgeCardType = "اكتشاف علمي" | "تأمل قرآني" | "سؤال فلسفي" | "محطة تاريخية"

export type KnowledgeCard = {
  id: string
  type: KnowledgeCardType
  title: string
  body: string
  takeaway: string
  chapterNumber: number
  chapterTitle: string
  questionText?: string
  image: string
  imageAlt: string
  imageCredit: string
}

const cardsSeed: Array<Omit<KnowledgeCard, "chapterTitle" | "image" | "imageAlt" | "imageCredit">> = [
  {
    id: "expanding-universe",
    type: "اكتشاف علمي",
    title: "كونٌ يتّسع، وأغلبه خفيّ",
    body: "يفرد الكتاب الفصل الأربعين لوصف تمدد الكون كما تقرره أرصاد علم الكونيات، ثم يناقش ما يمكن أن تقوله الآية وما لا يصح تحميله إياه. القراءة هنا تدعو إلى التمييز بين الوصف العلمي ودلالة النص.",
    takeaway: "العلم يصف كيف يتغير الكون؛ أما سؤال لماذا يوجد أصلًا فيبقى سؤالًا مختلفًا.",
    chapterNumber: 40,
    questionText: "ماذا يقول الكتاب عن اتساع الكون؟",
  },
  {
    id: "quran-method",
    type: "تأمل قرآني",
    title: "كيف نقرأ آيات الكون؟",
    body: "يضع الكتاب في الفصل السابع والستين ضوابط للاستدلال: مراعاة لغة العرب، وسياق الآية، والتمييز بين النص والعلم، وعدم بناء النتائج على نظرية متغيرة. هذه الضوابط تحمي التدبر من الإسقاط ومن التسرع في الجزم.",
    takeaway: "التأمل المنهجي يبدأ بفهم النص كما جاء، لا بتحميله ما نريد إثباته.",
    chapterNumber: 67,
    questionText: "كيف نحمي التفسير من الرأي المتعسف؟",
  },
  {
    id: "possibility-and-existence",
    type: "سؤال فلسفي",
    title: "هل يكفي أن يكون الشيء ممكنًا؟",
    body: "يفرّق الفصل التاسع بين تصور الشيء وتحققه في الخارج. كون الشيء ممكنًا لا يعني أنه موجود بذاته؛ فالسؤال عن سبب الوجود لا يجيب عنه مجرد وصف الإمكان أو القوانين التي تحكم الأشياء بعد وجودها.",
    takeaway: "الفرق بين «يمكن أن يكون» و«كان بلا سبب» هو مفتاح كثير من النقاشات.",
    chapterNumber: 9,
    questionText: "هل الكون أزلي أم حادث؟",
  },
  {
    id: "translation-movement",
    type: "محطة تاريخية",
    title: "حركة الترجمة وتفاعل الحضارات",
    body: "يعرض الفصل الخامس والعشرون نماذج من حركة الترجمة والتفاعل العلمي والترحال في التاريخ الإسلامي، مع تنبيه إلى ما في التاريخ من قوة وضعف. الصورة ليست بطولة بلا نقد ولا ظلامًا بلا نور.",
    takeaway: "قراءة التاريخ بإنصاف تعني إثبات ما فيه من إنجاز وضعف معًا.",
    chapterNumber: 25,
    questionText: "كيف تعامل المسلمون مع الحضارات الأخرى؟",
  },
  {
    id: "iron-from-stars",
    type: "اكتشاف علمي",
    title: "الحديد: ضيفٌ جاء من النجوم",
    body: "يتناول الفصل الثالث والأربعون لفظ «أنزل» في سياق الحديث عن الحديد، ويعرض ما تقوله الفيزياء الفلكية عن تكوّنه في النجوم، مع الحذر من الجزم بتفاصيل لا يقطع بها النص. هذا مثال على قراءة تجمع بين العلم والاحتمال.",
    takeaway: "من أدب العلم ألا نحوّل الاحتمال المحتمل إلى قطع لا يحتمله الدليل.",
    chapterNumber: 43,
    questionText: "لماذا يشير القرآن إلى أن الحديد «أنزل»؟",
  },
  {
    id: "justice-mercy",
    type: "تأمل قرآني",
    title: "التشريع بين العدل والرحمة",
    body: "يعرض الفصل السادس والستون فكرة أن الأحكام تقوم على العدل، مع فتح باب التوبة والرخصة والرحمة عند العسر. هذا التوازن يجعل التشريع أقرب إلى مقاصد الرحمة بالإنسان لا إلى قوالب جامدة.",
    takeaway: "العدل أصل، والرحمة والتيسير ليسا استثناءً غريبًا عنه.",
    chapterNumber: 66,
    questionText: "كيف يجمع القرآن بين العدل والرحمة؟",
  },
  {
    id: "meaning-after-matter",
    type: "سؤال فلسفي",
    title: "من أين يأتي المعنى؟",
    body: "يعرض الفصل الثامن ما يقوله الماديون أنفسهم عن القيم والمعنى، ثم يسأل هل يكفي التفسير الطبيعي لإلزام الإنسان بالأخلاق. الفصل لا يختزل المخالف في صورة كاريكاتورية، بل يعرض دعواه ثم يزنها.",
    takeaway: "السؤال عن المعنى ليس سؤالًا عن الراحة النفسية فقط، بل عن مصدر الإلزام.",
    chapterNumber: 8,
    questionText: "من أين يستمد الملحد المعنى؟",
  },
  {
    id: "quran-preservation",
    type: "محطة تاريخية",
    title: "حفظ القرآن: الصدور والسطور",
    body: "يعرض الفصل الرابع والعشرون جمع القرآن وكتابته وحفظه في الصدور، وخطوات نسخ المصاحف وتواتر النقل. المعالجة تاريخية توثيقية، وليست مجرد دعوى عابرة.",
    takeaway: "فهم تاريخ النص شرط لفهم قوة النقل ومكانته.",
    chapterNumber: 24,
    questionText: "كيف حفظ القرآن في الصدور والسطور؟",
  },
]

export const knowledgeCards: KnowledgeCard[] = cardsSeed.map((seed) => {
  const chapter = chapters[seed.chapterNumber - 1]
  const media = chapterMedia.find((item) => item.chapter.number === seed.chapterNumber) ?? chapterMedia[0]
  return {
    ...seed,
    chapterTitle: chapter.title,
    image: media.image.src.replace("-1600.webp", "-800.webp"),
    imageAlt: media.image.alt,
    imageCredit: `${media.image.credit} · ${media.image.source}`,
  }
})

export function knowledgeCardsForChapter(chapterNumber: number) {
  return knowledgeCards.filter((card) => card.chapterNumber === chapterNumber)
}

export type LearningPath = {
  id: string
  title: string
  tagline: string
  description: string
  chapterNumbers: number[]
  questionCategory?: string
  questionTopic?: string
  stagesLabel: string
  cardIds: string[]
}

export const learningPaths: LearningPath[] = [
  {
    id: "from-question-to-creator",
    title: "من سؤال الوجود إلى الخالق",
    tagline: "المسار التأسيسي",
    description: "ابدأ من سؤال «لماذا يوجد شيء بدل لا شيء؟» ثم امشِ مع الكتاب في سلسلة الأسباب، وشبهات الإلحاد، والدلائل على الخالق.",
    chapterNumbers: [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 14, 16],
    questionCategory: "الشكوك والإلحاد",
    questionTopic: "الوجود والكون",
    stagesLabel: "المراحل ١–٤",
    cardIds: ["possibility-and-existence", "meaning-after-matter"],
  },
  {
    id: "science-and-quran",
    title: "العلم والقرآن: كيف نقرأ الآيات الكونية؟",
    tagline: "مسارات العقل والتدبر",
    description: "اقرأ الآيات الكونية كما يعرضها الكتاب، مع ضوابط الاستدلال التي تحفظ البحث من الإسقاط والتسرع.",
    chapterNumbers: [38, 39, 40, 41, 43, 46, 47, 51, 52, 53, 54, 55, 57, 59, 67],
    questionCategory: "القرآن الكريم",
    questionTopic: "القرآن والعلم",
    stagesLabel: "المراحل ٧–٨",
    cardIds: ["expanding-universe", "iron-from-stars", "quran-method"],
  },
  {
    id: "religions-and-prophethood",
    title: "الأديان والنبوة: كيف نقارن ونزن؟",
    tagline: "مسارات المقارنة",
    description: "انتقل من سؤال الوحي إلى معايير المقارنة بين الأديان، ثم إلى النبي والكتاب وكيف تعامل المسلمون مع التاريخ.",
    chapterNumbers: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
    questionCategory: "الإسلام والأديان",
    questionTopic: "الأديان المقارنة",
    stagesLabel: "المراحل ٤–٥",
    cardIds: ["translation-movement", "quran-preservation"],
  },
  {
    id: "suffering-purpose",
    title: "الألم والغاية والاختبار",
    tagline: "مسارات المعنى",
    description: "واجه الأسئلة الصعبة عن الألم والشر والقدر والغاية، ورتّبها كما يرتّبها الكتاب: اختبار ومسؤولية ورحمة.",
    chapterNumbers: [30, 31, 32, 33, 34, 35, 36, 37, 68, 69, 70],
    questionCategory: "الأسئلة الصعبة",
    questionTopic: "الألم والشر",
    stagesLabel: "المراحل ٦–٨",
    cardIds: ["justice-mercy"],
  },
]

export type KnowledgeMapNode = {
  id: string
  stageNumber: number
  title: string
  subtitle: string
  questionCategory: string
  questionTopic: string
  chapterNumber: number
}

const mapTopics: Array<{ category: string; topic: string; chapter: number }> = [
  { category: "الشكوك والإلحاد", topic: "الوجود والكون", chapter: 9 },
  { category: "الشكوك والإلحاد", topic: "العلم والحياة", chapter: 5 },
  { category: "العقيدة والإيمان", topic: "الفلسفة والمنطق", chapter: 14 },
  { category: "الإسلام والأديان", topic: "الأديان المقارنة", chapter: 17 },
  { category: "الإسلام والأديان", topic: "النبي والرسالة", chapter: 24 },
  { category: "الأسئلة الصعبة", topic: "الغاية والمعنى", chapter: 30 },
  { category: "القرآن الكريم", topic: "القرآن والعلم", chapter: 40 },
  { category: "القرآن الكريم", topic: "علوم القرآن", chapter: 61 },
]

export const knowledgeMapNodes: KnowledgeMapNode[] = stages.map((stage, index) => {
  const subject = mapTopics[index] ?? mapTopics[0]
  return {
    id: `map-${stage.id}`,
    stageNumber: stage.id,
    title: stage.title,
    subtitle: stage.subtitle,
    questionCategory: subject.category,
    questionTopic: subject.topic,
    chapterNumber: subject.chapter,
  }
})

export function dayIndex(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0)
  const diff = date.getTime() - start.getTime()
  const day = Math.floor(diff / 86_400_000)
  return ((day % knowledgeCards.length) + knowledgeCards.length) % knowledgeCards.length
}

export function getDailyDiscovery(questions: ReaderQuestion[], date = new Date()) {
  const index = dayIndex(date)
  const card = knowledgeCards[index]
  const curated = questions.filter((question) => question.featured || question.popular)
  const pool = curated.length ? curated : questions
  const question = pool[(index * 5 + date.getFullYear()) % pool.length]
  const chapter = chapters[card.chapterNumber - 1]
  return { card, question, chapter, dateKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` }
}

export function knowledgeCardShareText(card: KnowledgeCard, origin = "") {
  const link = `${origin}/?card=${card.id}`
  return `بطاقة معرفة من «بين العدم واليقين»\n${card.type}: ${card.title}\n${card.takeaway}\nمن الفصل ${card.chapterNumber}: ${card.chapterTitle}\n${link}\nالمحتوى للتعلم والبحث، وليس فتوى شخصية.`
}

export function questionShareText(question: ReaderQuestion, origin = "") {
  const link = `${origin}/questions?focus=${question.id}`
  return `${question.question}\n${question.answer}\n— من مكتبة أسئلة «بين العدم واليقين»\n${link}`
}

export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export function readingStreak(days: string[], today = new Date()) {
  const unique = new Set(days)
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  // A streak survives until the end of today; if today is not yet recorded, count from yesterday.
  if (!unique.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let count = 0
  while (unique.has(dayKey(cursor))) {
    count += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}
