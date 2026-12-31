export type Chapter = {
  id: string
  number: number
  stageId: number
  title: string
  subject?: string
  startPage: number
  endPage: number
}

export type ChapterGroup = {
  stageId: number
  title: string
  firstChapter: number
  lastChapter: number
}

export type Stage = {
  id: number
  title: string
  subtitle: string
  introPage: number
  atmosphere: string
}

export type BookSection = {
  id: string
  title: string
  startPage: number
  endPage: number
  stageId?: number
}

export const stages: Stage[] = [
  { id: 1, title: "السؤال", subtitle: "لماذا يوجد شيء بدل لا شيء؟", introPage: 16, atmosphere: "forest" },
  { id: 2, title: "الإلحاد على ميزان العقل", subtitle: "ركائز الإلحاد، وعلم الحياة، والقيم", introPage: 32, atmosphere: "microscope" },
  { id: 3, title: "الخالق", subtitle: "اجتماع الدلائل: ومن هو هذا الخالق؟", introPage: 66, atmosphere: "orbits" },
  { id: 4, title: "الرسالة", subtitle: "هل يتكلم الخالق؟ وبأي ميزان نحكم؟", introPage: 96, atmosphere: "manuscript" },
  { id: 5, title: "الإسلام: النبي والكتاب", subtitle: "ما الذي يقوله الإسلام، وما شواهده؟", introPage: 128, atmosphere: "architecture" },
  { id: 6, title: "الإسلام: الإنسان والغاية", subtitle: "الخلافة والاختبار والشر والعدل", introPage: 182, atmosphere: "human" },
  { id: 7, title: "آيات في الآفاق والأنفس", subtitle: "ما تصفه الآيات، وما كشفه البحث الحديث", introPage: 230, atmosphere: "cosmos" },
  { id: 8, title: "العدد والبيان والغيب والتشريع", subtitle: "وجوه أخرى للتأمل في القرآن", introPage: 400, atmosphere: "geometry" },
]

const chapterRows: Array<[number, number, string, string?]> = [
  [1, 17, "الإنسان الذي خرج من الغابة"],
  [1, 20, "سلسلة الأسباب: ماذا تقول الفيزياء عن البداية؟"],
  [1, 24, "اعتراضات على فكرة الخالق: أسئلة وأجوبة"],
  [2, 33, "ركائز الإلحاد الثماني: نعرضها كما يقولها أصحابها ثم نزنها"],
  [2, 37, "الشريط الذي يحمل معلومات: سؤال أصل الحياة"],
  [2, 42, "نقد التطور الكبير (١): هل تكفي الطفرات والانتقاء؟"],
  [2, 48, "نقد التطور الكبير (٢): الأحافير والجينات والتشابه وأصل الإنسان"],
  [2, 60, "القيم والمعنى: ماذا يقول الماديون أنفسهم؟"],
  [3, 67, "الحجة العقلية: لماذا يحتاج الوجود إلى موجِد؟"],
  [3, 71, "لغة الأرقام: هل تكفي الصدفة؟"],
  [3, 74, "ثلاث نوافذ على الخالق (١): البداية والدقة وأصل الحياة"],
  [3, 81, "ثلاث نوافذ على الخالق (٢): الوعي والأخلاق وثقة العقل"],
  [3, 88, "قفْ وتأمّل: في جسدك، وفي وجهك، وفي الفضاء"],
  [3, 92, "من هو هذا الخالق؟ ما يبلغه العقل وما لا يبلغه"],
  [4, 97, "الفيل والعميان: أين يحتاج العقل إلى معين؟"],
  [4, 100, "هل يتكلم الخالق؟ سؤال الوحي"],
  [4, 103, "كيف نقارن؟ اثنا عشر معيارًا"],
  [4, 106, "المدينة الأولى: اليهودية والمسيحية"],
  [4, 109, "اليهودية على الميزان: ما الذي يبقى بعد الفحص؟"],
  [4, 113, "المسيحية على الميزان: ما الذي يبقى بعد الفحص؟"],
  [4, 118, "المدينة الثانية: الهند والبوذية والربوبية والإلحاد"],
  [4, 121, "الهند والبوذية والربوبية على الميزان: ما الذي يبقى بعد الفحص؟"],
  [5, 129, "التوحيد: جواب الإسلام عن أسئلة الرحلة"],
  [5, 141, "النبي والقرآن وحفظه"],
  [5, 152, "الإسلام في التاريخ: في الشرق والغرب"],
  [5, 156, "الدين واحد وإن تعدّدت الشرائع"],
  [5, 161, "هل كان التوحيد أول الأديان؟ سؤال نشأة الدين"],
  [5, 164, "ماذا جرى للتوراة والإنجيل؟ مسألة التحريف"],
  [5, 168, "بشارات الكتب السابقة: ما يُستشهد به وما يُردّ به عليه"],
  [6, 183, "الإنسان والخلافة والابتلاء"],
  [6, 188, "آدم أبو البشر: خلق مستقل وليس أصلًا مشتركًا"],
  [6, 194, "لماذا لم يُجبرنا الله على الإيمان؟ فكرة الاختبار"],
  [6, 201, "الأخلاق غاية الاختبار: الشر سجن والخير حرية"],
  [6, 204, "لم يحدث شيء عبثًا: إبليس والقدر والحكمة"],
  [6, 211, "الجنة والنار: بين العدل والرحمة"],
  [6, 216, "القرآن وركائز الإلحاد الثماني: ماذا يقول فيها؟"],
  [6, 224, "عشر دعاوى لا تثبت أمام الفحص"],
  [7, 231, "عودة إلى الغابة: ومن هنا نقرأ القرآن"],
  [7, 237, "يومان من ستة: عمر الأرض وعمر الكون", "علم الفلك وعلم الأرض"],
  [7, 241, "كونٌ يتّسع، وأغلبه خفيّ", "علم الكونيات"],
  [7, 246, "رَتْقٌ ثم فَتْق: حين كانت البداية واحدة", "علم الكونيات والأحياء"],
  [7, 251, "حين كانت السماء دخانًا", "تكوّن النجوم والكواكب"],
  [7, 255, "الحديد: ضيفٌ جاء من النجوم", "الفيزياء الفلكية"],
  [7, 260, "كلٌّ في فلك: لا شيء ساكن", "علم الفلك المجري"],
  [7, 265, "سقفٌ محفوظ", "علوم الجو والفضاء القريب"],
  [7, 269, "سحابٌ كالجبال، وبَرَدٌ ينزل منها", "علم الأرصاد الجوية"],
  [7, 273, "بحران يلتقيان وحدٌّ لا يُرى", "علم المحيطات"],
  [7, 277, "ظلماتٌ بعضها فوق بعض", "علم المحيطات والأعماق"],
  [7, 281, "كأنما يصّعّد في السماء", "وظائف الأعضاء"],
  [7, 285, "الجبال أوتادًا: جذورٌ تحت الأرض", "علم طبقات الأرض"],
  [7, 289, "الرياح لواقح: حين تُلقِّح الريحُ الأرضَ والسحاب", "علم الأرصاد والنبات"],
  [7, 293, "قبل أن ترى النور", "علم الأجنة"],
  [7, 298, "من يقرّر الجنس؟", "علم الوراثة"],
  [7, 302, "الأذن قبل العين", "علم الأعصاب والأجنة"],
  [7, 306, "لغة النحل: وحيٌ بصيغة المؤنث", "علم سلوك الحشرات"],
  [7, 311, "بنانه: بصمةٌ لا تتكرر", "علم البصمات"],
  [7, 314, "نملةٌ تقول: ادخلوا مساكنكم", "علم سلوك النمل"],
  [7, 317, "ومن كل شيء خلقنا زوجين", "علم الأحياء والفيزياء"],
  [7, 320, "ثلاث إشارات أخرى: القمر، وتنفّس الصبح، والماء", "الإعجاز العلمي"],
  [8, 401, "العدد: ما يقوله الباحثون، وكيف نزن ما يقولون", "الإعجاز العددي"],
  [8, 406, "النظم: كيف قرأ العلماء بيان القرآن؟", "الإعجاز البلاغي واللغوي"],
  [8, 410, "لماذا هذه الكلمة بالذات؟", "الإعجاز البلاغي واللغوي"],
  [8, 415, "بداية السورة ونهايتها، وما بين السور", "الإعجاز البلاغي واللغوي"],
  [8, 418, "أخبار سبقت وقائعها", "الإعجاز التاريخي والغيبي"],
  [8, 421, "فرعون وبدنه، وأمم سبقت", "الإعجاز التاريخي والغيبي"],
  [8, 424, "التشريع والإنسان: عدلٌ بُني على الكرامة", "الإعجاز التشريعي والإنساني"],
  [8, 428, "ضوابط الاستدلال: كيف نحمي الحجة من أن تنقلب علينا", "الإعجاز البلاغي والغيبي"],
  [8, 443, "ما الذي قطعناه؟ عودةٌ إلى أسئلة البداية"],
  [8, 445, "الكون يتكلّم، والاختيار لك"],
  [8, 448, "بين العدم واليقين: نهاية الرحلة"],
]

export const chapters: Chapter[] = chapterRows.map(([stageId, startPage, title, subject], index) => {
  const number = index + 1
  const nextStart = chapterRows[index + 1]?.[1]
  const endPage = number === 3 ? 31 : number === 59 ? 322 : number === 67 ? 432 : (nextStart ? nextStart - 1 : 452)
  return { id: `chapter-${number}`, number, stageId, title, subject, startPage, endPage }
})

export const chapterGroups: ChapterGroup[] = [
  { stageId: 7, title: "رحلة في الكون", firstChapter: 39, lastChapter: 44 },
  { stageId: 7, title: "بين الأرض والبحر", firstChapter: 45, lastChapter: 51 },
  { stageId: 7, title: "رحلة في خلق الإنسان", firstChapter: 52, lastChapter: 58 },
  { stageId: 7, title: "إشارات أخرى", firstChapter: 59, lastChapter: 59 },
  { stageId: 8, title: "العدد", firstChapter: 60, lastChapter: 60 },
  { stageId: 8, title: "البيان", firstChapter: 61, lastChapter: 63 },
  { stageId: 8, title: "الغيب والتاريخ", firstChapter: 64, lastChapter: 65 },
  { stageId: 8, title: "التشريع", firstChapter: 66, lastChapter: 66 },
  { stageId: 8, title: "الضوابط", firstChapter: 67, lastChapter: 67 },
  { stageId: 8, title: "خاتمة الكتاب", firstChapter: 68, lastChapter: 70 },
]

export const stageOpenings: BookSection[] = stages.map((stage) => ({
  id: `stage-opening-${stage.id}`,
  title: `مدخل المرحلة: ${stage.title}`,
  startPage: stage.introPage,
  endPage: stage.introPage,
  stageId: stage.id,
}))

export const stageSupplements: BookSection[] = [
  { id: "stage-7-panels", stageId: 7, title: "لوحات الرحلات وحصادها", startPage: 323, endPage: 325 },
  { id: "stage-7-register", stageId: 7, title: "سجلّ المواضع", startPage: 326, endPage: 399 },
  { id: "stage-8-appendix", stageId: 8, title: "ملاحق الباب الثامن: جداول البيان، والباحثون، والمصادر", startPage: 433, endPage: 441 },
  { id: "stage-8-ending", stageId: 8, title: "خاتمة الكتاب: الكون يتكلّم", startPage: 442, endPage: 442 },
]

export const frontMatter: BookSection[] = [
  { id: "title-page", title: "صفحة العنوان", startPage: 2, endPage: 2 },
  { id: "publication", title: "بيانات النشر", startPage: 3, endPage: 3 },
  { id: "dedication", title: "الإهداء", startPage: 4, endPage: 4 },
  { id: "opening-verse", title: "آية الرحلة", startPage: 5, endPage: 5 },
  { id: "author-note", title: "كلمة المؤلف", startPage: 6, endPage: 6 },
  { id: "introduction", title: "مقدمة: سؤالٌ لا يصمت", startPage: 7, endPage: 7 },
  { id: "journey-map", title: "ابدأ من هنا: خريطة الرحلة", startPage: 8, endPage: 8 },
  { id: "method", title: "منهج الكتاب", startPage: 9, endPage: 9 },
  { id: "contents", title: "فهرس المحتويات", startPage: 10, endPage: 14 },
]

export const backMatter: BookSection[] = [
  { id: "glossary", title: "مسرد المصطلحات", startPage: 453, endPage: 454 },
  { id: "index", title: "فهرس الأسماء والمصطلحات", startPage: 455, endPage: 457 },
  { id: "about-author", title: "عن المؤلف", startPage: 458, endPage: 458 },
  { id: "new-appendix", title: "ملحقات إضافية: الإيمان، الكون، والعلم", startPage: 460, endPage: 462 },
]

export function getStageChapters(stageId: number) {
  return chapters.filter((chapter) => chapter.stageId === stageId)
}
