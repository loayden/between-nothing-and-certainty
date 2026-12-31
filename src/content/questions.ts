import type { BookSection, Chapter } from "./book"
import { backMatter, chapters, frontMatter, stageOpenings, stageSupplements } from "./book"
import { questionBank } from "./question-bank"

export type AnswerType = "book-summary" | "appendix-summary" | "editorial-explanation" | "topic-guide"

export type QuestionDetail = {
  heading: string
  body: string
}

export type ReaderQuestion = {
  id: string
  category: string
  question: string
  answer: string
  details?: QuestionDetail[]
  chapterIds: string[]
  sectionIds?: string[]
  answerType?: AnswerType
  evidenceNote?: string
  featured?: boolean
  popular?: boolean
  addedOrder?: number
}

export type QuestionTopic =
  | "الوجود والكون"
  | "الإلحاد والعقل"
  | "العلم والحياة"
  | "القرآن والعلم"
  | "علوم القرآن"
  | "النبي والرسالة"
  | "الأديان المقارنة"
  | "التشريع والحياة"
  | "الألم والشر"
  | "الغاية والمعنى"
  | "الفلسفة والمنطق"
  | "الغيب والجزاء"
  | "الوسواس والطمأنينة"

export const questionTopicList: QuestionTopic[] = [
  "الوجود والكون",
  "الإلحاد والعقل",
  "العلم والحياة",
  "القرآن والعلم",
  "علوم القرآن",
  "النبي والرسالة",
  "الأديان المقارنة",
  "التشريع والحياة",
  "الألم والشر",
  "الغاية والمعنى",
  "الفلسفة والمنطق",
  "الغيب والجزاء",
  "الوسواس والطمأنينة",
]

export type QuestionCategory = {
  name: string
  description: string
}

export const questionCategories: QuestionCategory[] = [
  { name: "الشكوك والإلحاد", description: "أسئلة وجود الخالق، وأصل الكون، والاعتراضات الفلسفية، والأخلاق بلا دين." },
  { name: "العقيدة والإيمان", description: "حدود العقل، والاختبار والمسؤولية، ومعنى اليقين في مواجهة السؤال." },
  { name: "القرآن الكريم", description: "الوحي والحفظ، وضوابط الاستدلال، والإعجاز العلمي والعددي والبياني." },
  { name: "الإسلام والأديان", description: "معايير المقارنة، والنبوة، وتعدد الشرائع، ونشأة الدين." },
  { name: "الأسئلة الصعبة", description: "الألم، والغاية، والشر، والغيب، والأسئلة التي لا تنتهي بجواب مختصر." },
  { name: "الوساوس والأفكار المتكررة", description: "تفريق لطيف بين السؤال الحقيقي والفكرة الاقتحامية، وإرشاد عملي يحفظ الإنسان." },
]

export const INTRUSIVE_CATEGORY = "الوساوس والأفكار المتكررة"

const chapter = (number: number) => chapters[number - 1]!

const featuredQuestionIds = new Set([
  "why-anything",
  "morality-without-religion",
  "intellect-limits",
  "why-not-coerced",
  "revelation",
  "quran-authenticity",
  "scientific-signs",
  "suffering",
  "free-will",
  "human-purpose",
  "intrusive-vs-genuine",
  "faith-whispers",
])

const popularQuestionIds = new Set([
  "why-anything",
  "cause-everything",
  "science-beginning",
  "atheism-strongest",
  "morality-without-religion",
  "reason-and-faith",
  "intellect-limits",
  "why-not-coerced",
  "religions-diversity",
  "revelation",
  "quran-authenticity",
  "scientific-signs",
  "suffering",
  "evil-under-testing",
  "god-invisible",
  "free-will",
  "human-purpose",
  "creation-purpose",
  "evolution",
  "faith-whispers",
  "intrusive-vs-genuine",
  "large-universe",
])

const baseQuestions: ReaderQuestion[] = [
  {
    id: "why-anything",
    category: "الشكوك والإلحاد",
    question: "لماذا يوجد شيء بدل لا شيء؟",
    answer: "يبدأ الكتاب من هذا السؤال لا من نتيجة جاهزة. يميّز بين وصف كيفية تغيّر الأشياء داخل الكون وبين السؤال الأعمق عن سبب وجود الكون أصلًا، ثم يعرض حجة الحاجة إلى مُوجِد كما صاغها في الفصل الأول. هذه الصفحة تلخّص مسار الكتاب، أما البرهان وتفصيل الاعتراضات فموضعهما الفصل نفسه.",
    chapterIds: [chapter(1).id, chapter(9).id],
  },
  {
    id: "cause-everything",
    category: "الشكوك والإلحاد",
    question: "هل يحتاج كل شيء إلى سبب؟",
    answer: "لا يقدّم الكتاب العبارة السطحية «كل شيء له سبب» بوصفها نهاية النقاش؛ بل يفرّق بين الموجود المحتاج والموجود الذي يُبحث عنه بوصفه أصلًا لسلسلة الأسباب. لذلك يناقش صياغة الحجة وحدودها قبل الانتقال إلى سؤال صفات الخالق.",
    chapterIds: [chapter(2).id, chapter(9).id, chapter(14).id],
  },
  {
    id: "science-beginning",
    category: "الشكوك والإلحاد",
    question: "ماذا تقول الفيزياء عن بداية الكون؟",
    answer: "يعرض الكتاب ما يخص البداية وسلسلة الأسباب من داخل السؤال الفلسفي، ثم يعود في القسم العلمي إلى اتساع الكون وبدايته. لا يخلط بين النموذج العلمي الذي يصف الوقائع المرصودة وبين الاستنتاج الميتافيزيقي الذي يسأل عن سبب وجود القوانين والكون.",
    chapterIds: [chapter(2).id, chapter(40).id, chapter(41).id],
  },
  {
    id: "atheism-strongest",
    category: "الشكوك والإلحاد",
    question: "ما أقوى الاعتراضات على الإيمان بالخالق؟",
    answer: "يصرّح الكتاب بأنه يعرض الجواب المنافس بأقوى صورة قبل نقده. لذلك يجمع في بدايته اعتراضات القوانين، والتفسير العلمي المستقبلي، والشر، ثم يعود إلى الركائز التي يناقشها في باب الإلحاد. لا تختصر هذه الصفحة الاعتراضات في صورة كاريكاتورية؛ ينبغي قراءة الفصول المرتبطة لفهم كل اعتراض وسياقه.",
    chapterIds: [chapter(3).id, chapter(4).id],
  },
  {
    id: "morality-without-religion",
    category: "الشكوك والإلحاد",
    question: "هل يمكن أن توجد الأخلاق بلا دين؟",
    answer: "يفصل الكتاب بين معرفة بعض الأحكام الأخلاقية وبين تفسير إلزامها ومعناها. يناقش ما يقوله الماديون عن القيم والمعنى، ثم يربط الأخلاق بسؤال الغاية والاختبار. والنتيجة ليست أن كل من لا يدين بدين عاجز عن فعل الخير، بل أن تفسير الإلزام الأخلاقي يحتاج إلى فحص مستقل.",
    chapterIds: [chapter(8).id, chapter(33).id, chapter(37).id],
  },
  {
    id: "reason-and-faith",
    category: "العقيدة والإيمان",
    question: "هل الإيمان ضد العقل والعلم؟",
    answer: "المشروع المعلن للكتاب هو اختبار ما يقال بالحجة والدليل، والتمييز بين البرهان والقرينة، وعدم تحميل النص أكثر مما يحتمل. لذلك لا يعامل العلم خصمًا للدين، ولا يحوّل كل توافق محتمل إلى برهان؛ بل يسأل عن حدود كل نوع من أنواع الدليل.",
    chapterIds: [chapter(14).id, chapter(15).id, chapter(16).id, chapter(67).id],
  },
  {
    id: "intellect-limits",
    category: "العقيدة والإيمان",
    question: "ما حدود العقل في معرفة الله؟",
    answer: "يخصّص الكتاب موضعًا مستقلًا لما يبلغه العقل وما لا يبلغه، ويؤكد أن العقل يسأل ويستدل ويميّز دون أن يدّعي الإحاطة بكل شيء. ثم يأتي باب الوحي ليميّز بين ما يُطلب فيه البرهان وما يُتلقى بخبر موثوق، ولذلك لا يُطرح السؤال بوصفه صراعًا بين عقل ونقل.",
    chapterIds: [chapter(14).id, chapter(15).id, chapter(16).id],
  },
  {
    id: "why-not-coerced",
    category: "العقيدة والإيمان",
    question: "لماذا لم يجبر الله الناس على الإيمان؟",
    answer: "يعالج الكتاب هذا السؤال من جهة فكرة الاختبار: فالإيمان الذي لا يكون للإنسان فيه اختيار لا يحمل معنى التكليف والمسؤولية. ثم يربط ذلك بالعدل والرحمة في الجزاء، من غير إلغاء لقدر الله ولا لمسؤولية الإنسان.",
    chapterIds: [chapter(32).id, chapter(34).id, chapter(35).id],
  },
  {
    id: "why-islam",
    category: "الإسلام والأديان",
    question: "لماذا ينتقل الكتاب من سؤال الخالق إلى سؤال الإسلام؟",
    answer: "بعد مناقشة وجود الخالق وصفاته، يسأل الكتاب هل يترك الإنسان بلا خبر عن غايته. من هنا ينتقل إلى إمكان الوحي، ثم يضع معايير لمقارنة دعاوى الرسالة قبل تطبيقها على الأديان التي يناقشها.",
    chapterIds: [chapter(15).id, chapter(16).id, chapter(17).id, chapter(23).id],
  },
  {
    id: "compare-religions",
    category: "الإسلام والأديان",
    question: "كيف يقارن الكتاب بين الأديان؟",
    answer: "يضع الكتاب اثني عشر معيارًا معلنًا للمقارنة، ثم يزور نماذج من اليهودية والمسيحية والهندوسية والبوذية والربوبية والإلحاد قبل تطبيق الميزان على الإسلام. يمكن للقارئ مراجعة كل مدينة أو تقليد في فصله بدل الاكتفاء بخلاصة واحدة.",
    chapterIds: [chapter(17).id, chapter(18).id, chapter(19).id, chapter(20).id, chapter(21).id, chapter(22).id],
  },
  {
    id: "religions-diversity",
    category: "الإسلام والأديان",
    question: "لماذا تختلف الأديان إذا كان أصل الرسالة واحدًا؟",
    answer: "يفرّق الكتاب بين أصل الدعوة إلى التوحيد وما طرأ على بعض الشرائع والكتب من تغيّر أو تحريف، كما يسأل عن نشأة الدين وتعدداته التاريخية. لذلك لا تُختزل الأديان في صورة واحدة، بل تُقرأ مع فصول المقارنة والتحريف والبشارات حتى تتضح مواضع الاتفاق والافتراق.",
    chapterIds: [chapter(26).id, chapter(27).id, chapter(28).id, chapter(29).id],
  },
  {
    id: "revelation",
    category: "الإسلام والأديان",
    question: "لماذا يحتاج الإنسان إلى الوحي إذا كان يملك العقل؟",
    answer: "لا يضع الكتاب العقل والوحي في مجال واحد. العقل يسأل ويميز ويختبر دعوى الوحي، بينما يجيب الوحي عن الغاية وما لا يستقل العقل بإدراك تفاصيله. لذلك يسبق دراسة الأديان بحث إمكان الوحي ومعايير صدقه.",
    chapterIds: [chapter(15).id, chapter(16).id],
  },
  {
    id: "quran-authenticity",
    category: "القرآن الكريم",
    question: "كيف يبحث الكتاب في حفظ القرآن ومصدريته؟",
    answer: "يعالج الكتاب القرآن ضمن سؤال النبي والكتاب وحفظه، ثم يربط ذلك بشهادة التاريخ ومقارنة دعوى الإسلام بالدعاوى الأخرى. هذه الصفحة لا تنشئ اقتباسات جديدة ولا تستبدل نص الآيات؛ الإحالات الأصلية والمصادر تبقى في الفصول والملاحق.",
    chapterIds: [chapter(24).id, chapter(28).id, chapter(29).id],
  },
  {
    id: "quran-doubts",
    category: "القرآن الكريم",
    question: "كيف نتعامل مع الشبهات المثارة حول القرآن؟",
    answer: "يعرض الكتاب حفظ القرآن ومصدريته داخل سياق النبي والكتاب، ثم يضع ضوابط للاستدلال حتى لا يُبنى الحكم على دعوى ناقصة. الأسلوب المناسب أن تُفحص الشبهة نفسها، ويُفرّق بين دعوى تاريخية ودعوى تفسيرية ودعوى علمية، ثم تُراجع المواضع المختصة قبل إصدار الحكم.",
    chapterIds: [chapter(24).id, chapter(28).id, chapter(29).id, chapter(67).id],
    answerType: "editorial-explanation",
    evidenceNote: "إرشاد تحريري في طريقة التعامل مع الشبهة، يحيل إلى فصول الكتاب ولا يضيف فتوى جديدة.",
  },
  {
    id: "scientific-signs",
    category: "القرآن الكريم",
    question: "هل كل توافق بين آية واكتشاف علمي يُعد إعجازًا؟",
    answer: "الكتاب نفسه يضع حدودًا لهذا الباب. يعرض ما يقوله الباحثون، ويميّز بين ما يتفق وما لا يتفق وما اختلف فيه المفسرون، ثم يخصص بابًا لضوابط الاستدلال حتى لا تنقلب الحجة على صاحبها. لذلك لا يكفي تشابه لفظي أو نظرية قابلة للتغير وحده.",
    chapterIds: [chapter(38).id, chapter(59).id, chapter(67).id],
  },
  {
    id: "scientific-controls",
    category: "القرآن الكريم",
    question: "ما أهم ضوابط الاستدلال في الإعجاز العلمي؟",
    answer: "يجمع الفصل الختامي في الباب الثامن ضوابط تحفظ الاستدلال من التسرع: التمييز بين المعنى اللغوي المحتمل واليقين، ومراعاة أن النظرية العلمية قابلة للتغير، وعدم تحميل النص ما لا يحتمله. من أراد أن يحكم على دعوى إعجازية بعينها فليبدأ من هذا الفصل ثم يرجع إلى مادتها العلمية.",
    chapterIds: [chapter(59).id, chapter(67).id],
    answerType: "book-summary",
  },
  {
    id: "numbers",
    category: "القرآن الكريم",
    question: "كيف ينبغي التعامل مع الإعجاز العددي؟",
    answer: "يطلب الكتاب وزن الأرقام كما يوردها أصحابها، ومراجعة طريقة العد والاختيار والاحتمال قبل بناء نتيجة. لذلك يضع الإعجاز العددي في باب مستقل ويختم بضوابط الاستدلال، بدل تقديم كل نمط عددي على أنه برهان حاسم.",
    chapterIds: [chapter(60).id, chapter(67).id],
  },
  {
    id: "rhetoric-vs-numbers",
    category: "القرآن الكريم",
    question: "ما الفرق بين النظم القرآني والإعجاز العددي؟",
    answer: "يعرض الكتاب العدد في باب مستقل يبدأ بمراجعة ما يقوله الباحثون وكيف نزن ما يقولون، ثم ينتقل إلى النظم والبيان: لماذا جاءت هذه الكلمة في موضعها، وكيف يترابط بدء السورة وخاتمتها. الفرق المنهجي أن الحديث عن النظم يبحث في بنية اللغة والسياق، أما العدد فيحتاج إلى ضبط العد والاختيار قبل الاستدلال.",
    chapterIds: [chapter(60).id, chapter(61).id, chapter(62).id, chapter(63).id, chapter(67).id],
    answerType: "editorial-explanation",
    evidenceNote: "مقارنة إرشادية بين أبواب الكتاب، وليست حكمًا على دعوى إعجازية بعينها.",
  },
  {
    id: "suffering",
    category: "الأسئلة الصعبة",
    question: "لماذا يسمح الله بالشر والألم؟",
    answer: "يصف الكتاب هذا بأنه أقوى الأسئلة وأصدقها لأن الألم حقيقي. لا يدّعي جوابًا يمسح الألم، بل يقدم ملاحظات عن الاختبار والحرية والقدر والحكمة والعدل والرحمة. من يريد معالجة السؤال كاملة ينبغي أن يقرأ هذه الفصول بوصفها سلسلة مترابطة لا جوابًا منفصلًا.",
    chapterIds: [chapter(3).id, chapter(33).id, chapter(34).id, chapter(35).id, chapter(37).id],
  },
  {
    id: "evil-under-testing",
    category: "الأسئلة الصعبة",
    question: "كيف يفهم الكتاب الألم ضمن الاختبار والعدل؟",
    answer: "لا يقدّم الكتاب جوابًا واحدًا يمحو الألم، بل يضعه في سياق الاختبار والحرية والقدر والحكمة والعدل والرحمة. يقرأ هذه الفصول مترابطة حتى لا يُفصل الحديث عن العدل عن الحديث عن الرحمة، ويبقى السؤال عن المصاب الفردي أوسع من أن تُغلقه عبارة.",
    chapterIds: [chapter(33).id, chapter(34).id, chapter(35).id],
    answerType: "book-summary",
  },
  {
    id: "god-invisible",
    category: "الأسئلة الصعبة",
    question: "لماذا لا نرى الله؟",
    answer: "يتناول الكتاب حدود إدراك العقل لما وراء الحس، ويميّز بين السؤال عن وجود الخالق والسؤال عن إمكان رؤيته في هذه الحياة. موضع المعالجة الأقرب هو الفصل الخاص بما يبلغه العقل وما لا يبلغه، ثم فصول الوحي التي تشرح كيف يتعامل الإنسان مع الغيب. هذه إشارة إلى المواضع لا فتوى في تفصيل الغيب.",
    chapterIds: [chapter(14).id, chapter(15).id, chapter(16).id],
    answerType: "editorial-explanation",
    evidenceNote: "خلاصة إرشادية تحيل إلى مواضع الكتاب؛ تفاصيل الغيب تُترك إلى النصوص المعتمدة وأهل العلم.",
  },
  {
    id: "free-will",
    category: "الأسئلة الصعبة",
    question: "إذا كان الله يعلم كل شيء، فهل للإنسان اختيار؟",
    answer: "يربط الكتاب السؤال بفكرة الاختبار وبمسألة القدر، ولا يعالجه بعبارة واحدة. يناقش معنى أن يكون الإنسان مسؤولًا، وكيف يجتمع العلم السابق مع التكليف والحساب، ثم يضع ذلك ضمن تصور أوسع للعدل والرحمة.",
    chapterIds: [chapter(32).id, chapter(34).id, chapter(35).id],
  },
  {
    id: "human-purpose",
    category: "الأسئلة الصعبة",
    question: "ما غاية الإنسان في تصور الكتاب؟",
    answer: "يعود الكتاب إلى الإنسان بوصفه خليفة ومبتلى ومسؤولًا، لا كائنًا بلا سياق. الغاية تظهر من خلال العبادة والأخلاق والاختبار والحساب، ويشرحها القسم الخاص بالإنسان والغاية لا المقدمة وحدها.",
    chapterIds: [chapter(30).id, chapter(32).id, chapter(35).id],
  },
  {
    id: "creation-purpose",
    category: "الأسئلة الصعبة",
    question: "لماذا خلق الله الإنسان؟",
    answer: "يربط الكتاب غاية الإنسان بالخلافة والاختبار والمسؤولية، لا بمجرد وجوده في الكون. يظهر ذلك في باب الإنسان والخلافة ثم في فصول الاختبار والأخلاق والجزاء، ولذلك يُقرأ السؤال مع سؤال الحرية والمسؤولية.",
    chapterIds: [chapter(30).id, chapter(32).id, chapter(33).id, chapter(35).id, chapter(70).id],
  },
  {
    id: "evolution",
    category: "الشكوك والإلحاد",
    question: "كيف يناقش الكتاب التطور وأصل الإنسان؟",
    answer: "يفرد الكتاب فصلين لنقد التطور الكبير، فيتناول الطفرات والانتقاء والأحافير والجينات والتشابه وأصل الإنسان. هذه الصفحة لا تستبدل المناقشة العلمية التفصيلية، بل تقترح مدخلًا لها وتذكّر بأن الاعتراض ينبغي أن يوجّه إلى الحجة المحددة لا إلى صورة مبسطة عنها.",
    chapterIds: [chapter(6).id, chapter(7).id, chapter(31).id],
  },
  {
    id: "unanswered",
    category: "الأسئلة الصعبة",
    question: "هل يجيب الكتاب عن كل سؤال يمكن أن يطرحه القارئ؟",
    answer: "لا. الكتاب رحلة محددة لها أسئلتها ومصادرها وحدودها. بعض الأسئلة يعرضها صراحة، وبعضها يتركه مفتوحًا أو يحيل إلى مصادر إضافية. الاعتراف بما لم يُبحث بما يكفي جزء من الأمانة العلمية، وليس نقصًا ينبغي إخفاؤه بإجابة مصطنعة.",
    chapterIds: [chapter(67).id, chapter(70).id],
  },
  {
    id: "faith-whispers",
    category: INTRUSIVE_CATEGORY,
    question: "ماذا أفعل مع وساوس العقيدة؟",
    answer: "يفرّق الملحق بين الشك الصادق الذي يطلب الجواب، والوسوسة التي تقتحم الذهن وتعيد السؤال إلى دوامة لا تنتهي. يوصي النص، عند الوسوسة، بالاستعاذة والانصراف إلى نافع وعدم مجادلة الخاطر، مع العودة إلى البحث الهادئ حين تستقر النفس. هذه إرشادات الملحق كما وردت فيه، وليست تشخيصًا طبيًا أو بديلًا عن طلب المساعدة المختصة عند الحاجة.",
    details: [
      { heading: "خطوات عملية يذكرها الملحق", body: "سمِّ الفكرة باسمها، واستعذ بالله وانصرف إلى نافع، ولا تدخل في جدال طويل مع الخاطر، ولا تطلب يقينًا مطلقًا في لحظة الاضطراب. اجعل للسؤال الجاد وقتًا هادئًا، وحافظ على الصلاة والذكر والصحبة الطيبة." },
      { heading: "حدود هذه الإجابة", body: "هذه الإرشادات منقولة باختصار من ملحق الكتاب (ص 460–463)، وليست تشخيصًا لحالة فردية ولا فتوى. إذا تكررت الأفكار بشكل يرهقك ويعطّل عبادتك أو نومك أو عملك، فالأفضل الجمع بين مراجعة جهة علمية موثوقة ومختص نفسي." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا ولا بديلًا عن المختص.",
  },
  {
    id: "intrusive-vs-genuine",
    category: INTRUSIVE_CATEGORY,
    question: "كيف أفرّق بين سؤال حقيقي وبين فكرة اقتحامية؟",
    answer: "يميّز الملحق بين السؤال الذي يطلب جوابًا ويمكن أن يهدأ صاحبه عندما يفهم، وبين الفكرة التي تقتحم الذهن وتتكرر وتعود بصيغة جديدة كلما أُجيب عنها. السؤال الحقيقي يُحترم ويُطلب له الدليل في وقته، أما الفكرة الاقتحامية فلا تُعامل كأنها عقيدة مستقرة أو قرار واعٍ.",
    details: [
      { heading: "علامات السؤال الحقيقي", body: "يبحث صاحبه عن فهم، ويستطيع أن يسمعه بهدوء، ويتغير موقفه إذا ظهر له دليل، ويجد في البحث النافع سكينة تدريجية." },
      { heading: "علامات الفكرة الاقتحامية", body: "تأتي بغير طلب، وتقترن بالضيق والرغبة في الهرب منها، وتعود كلما أُجيب عنها بسؤال جديد، وصاحبها يكرهها ولا يريدها. الملحق يذكّر أن كراهية الفكرة ليست دليلًا على فقدان الإيمان." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا طبيًا.",
  },
  {
    id: "intrusive-unwanted-thoughts",
    category: INTRUSIVE_CATEGORY,
    question: "ماذا أفعل عندما تهجم عليّ أفكار غير مرغوبة عن الدين؟",
    answer: "لا تعامل الفكرة الاقتحامية كأنها إيمان جديد أو قرار صادر منك. يذكر الملحق أن المطلوب ليس منع الخاطر من المرور، وإنما ألا تتبعه؛ فيسمّى الفكرة وسوسة، ويُستعاذ بالله وينصرف الذهن إلى شيء نافع، مع الامتناع عن مجادلة الخاطر أو تكرار السؤال نفسه طلبًا للاطمئنان.",
    details: [
      { heading: "إرشاد عملي", body: "أبقِ على صلاتك وذكرك وعلاقاتك اليومية، ولا تنعزل؛ فالعزلة تغذي الوسوسة. وإذا كان لديك سؤال حقيقي فاكتبه واسأل عنه أهل العلم أو اقرأ فيه حين تكون هادئًا، لا في وسط عاصفة الخاطر." },
      { heading: "تنبيه", body: "هذه ليست تعليمات تشخيصية فردية. الاستمرار في الأذى النفسي الشديد أو تعطيل الحياة اليومية يحتاج إلى مختص." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا طبيًا.",
  },
  {
    id: "intrusive-reassurance-loop",
    category: INTRUSIVE_CATEGORY,
    question: "أشعر أني أعيد السؤال نفسه ولا أطمئن؛ ماذا أفعل؟",
    answer: "التكرار الذي لا يصل إلى طمأنينة قد يكون محاولة لطلب ضمان مطلق، والملحق يحذّر من الدخول في حوار طويل مع الخاطر ومن طلب «التأكد» مرة بعد مرة. الأقرب أن تتوقف عن مجادلة الفكرة، وتستعيذ بالله، وتواصل يومك، وتترك السؤال الجاد لوقت هادئ تحدده مسبقًا مع مصدر موثوق.",
    details: [
      { heading: "لماذا لا ينفع التكرار دائمًا؟", body: "لأن الوسوسة قد تطلب يقينًا مطلقًا لا يُعطى في اللحظة، وكل جواب يصبح بداية سؤال جديد. الخروج من الحلقة يكون بوقف الاستجابة المتكررة لا بزيادة عدد الإجابات." },
      { heading: "متى نطلب عونًا مختصًا؟", body: "إذا أصبح التكرار يستهلك وقتًا كبيرًا، أو يعطّل الصلاة والنوم والعمل، أو ظهرت أفكار بإيذاء النفس، فطلب المساعدة من مختص نفسي أو جهة مختصة مناسب ولا يتعارض مع التوكل." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا طبيًا ولا خطة علاجية فردية.",
  },
  {
    id: "intrusive-anxiety-faith",
    category: INTRUSIVE_CATEGORY,
    question: "هل القلق الشديد بسبب الأفكار الدينية علامة على ضعف الإيمان؟",
    answer: "الملحق لا يربط شدة الوساوس بضعف الإيمان؛ بل يذكر أن نفور الشخص من الفكرة وكراهيته لها علامة على أن الإيمان حاضر في قلبه. في الوقت نفسه، إذا تحولت الأفكار إلى عبء متكرر يعطّل العبادة والنوم والعمل، فهذا يؤشر إلى حاجة لمساعدة مختصة وليس إلى حكم على إيمانك.",
    details: [
      { heading: "لا تشخيص ولا حكم", body: "هذه العبارة لا تشخّص حالة فردية ولا تحل محل التقييم النفسي. من يعاني ضيقًا مستمرًا يستطيع أن يجمع بين سؤال جهة علمية موثوقة ومراجعة مختص نفسي." },
      { heading: "لغة الملحق", body: "يصف الملحق الوسواس القهري الديني بأنه أمر يحتاج طبيبًا أو معالجًا نفسيًا مختصًا، ويذكر أن طلب العلاج لا يتعارض مع التوكل." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا طبيًا.",
  },
  {
    id: "intrusive-when-help",
    category: INTRUSIVE_CATEGORY,
    question: "متى ينبغي أن أطلب مساعدة مختصة؟",
    answer: "إذا كانت الأفكار أو الشكوك تتكرر بشكل يرهقك، أو تعطّل عبادتك ونومك وعملك، أو تجعلك تعيد الطقوس والأسئلة طلبًا لطمأنينة لا تتحقق، فالأفضل مراجعة مختص نفسي مؤهل إلى جانب البحث عن إرشاد ديني موثوق. وإذا وردت أفكار بإيذاء النفس فاطلب مساعدة عاجلة من إنسان قريب أو جهة مختصة فورًا.",
    details: [
      { heading: "ما الذي يقدّمه المختص؟", body: "يذكر الملحق أن هناك أساليب علاجية معروفة لدى المختصين، منها العلاج المعرفي السلوكي مع التعرّض ومنع الاستجابة. لا تبدأ دواءً أو خطة علاج من صفحة إنترنت، بل عبر مختص مؤهل." },
      { heading: "الوقاية من الاستدراج", body: "لا تستخدم هذه الصفحة لمراقبة نفسك باستمرار أو لاختبار إيمانك. الهدف هو العودة إلى حياتك اليومية والطمأنينة العملية، لا إضافة طقس جديد من القلق." },
    ],
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا طبيًا أو نصيحة علاجية فردية.",
  },
  {
    id: "large-universe",
    category: "الأسئلة الصعبة",
    question: "لماذا الكون بهذا الحجم إذا كان الإنسان صغيرًا فيه؟",
    answer: "تتوقف الوقفة العقلية في الملحق عند هذا الاعتراض بدل اختزاله: صغر الإنسان من جهة الحجم لا يحدد قيمته من جهة المعنى، واتساع الكون لا يجعل السؤال عن الغاية بلا محل. يعرض الملحق الفكرة كتأمل مرتبط بمسار الكتاب، لا كبرهان علمي مستقل.",
    chapterIds: [chapter(40).id],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
  },
  {
    id: "brain-death-claims",
    category: "الأسئلة الصعبة",
    question: "ماذا تثبت أخبار نشاط الدماغ لحظة الموت؟",
    answer: "يتعامل الملحق بحذر مع خبر دراسة عن نشاط الدماغ لحظة الموت: يشرح ما قيل عن الدراسة وما لا يمكن أن تثبته، ويحذر من تحويل خبر علمي محدود إلى دليل على الحياة بعد الموت أو نفيها. القاعدة هنا هي الفصل بين نتيجة القياس والتأويل الذي يضاف إليها.",
    chapterIds: [],
    sectionIds: ["new-appendix"],
    answerType: "appendix-summary",
    evidenceNote: "خلاصة من ملحق الكتاب (ص 463)، وتحتاج التفاصيل العلمية إلى مراجعة الورقة الأصلية والمختص.",
  },
]

const normalizeQuestionKey = (value: string) => value
  .replace(/[؟?،,.!:؛;()"'«»]/g, "")
  .replace(/[أإآٱ]/g, "ا")
  .replace(/ى/g, "ي")
  .replace(/ة/g, "ه")
  .replace(/\s+/g, " ")
  .trim()

const bankQuestions: ReaderQuestion[] = []
const seenQuestionKeys = new Set(baseQuestions.map((item) => normalizeQuestionKey(item.question)))
questionBank.forEach((row, index) => {
  const [category, question, answer, chapterNumbers, sectionIds, featured] = row
  const key = normalizeQuestionKey(question)
  if (seenQuestionKeys.has(key)) return
  seenQuestionKeys.add(key)
  const isAppendix = Boolean(sectionIds?.includes("new-appendix"))
  bankQuestions.push({
    id: `bank-${String(index + 1).padStart(3, "0")}`,
    category,
    question,
    answer,
    chapterIds: chapterNumbers.map((number) => chapter(number).id),
    sectionIds,
    answerType: isAppendix ? "appendix-summary" : "topic-guide",
    evidenceNote: isAppendix
      ? "خلاصة تحريرية مستندة إلى ملحق «وساوس العقيدة» (ص 460–463)؛ ليست تشخيصًا ولا فتوى."
      : "خلاصة تحريرية مرتبطة بموضوعات الفصول المذكورة؛ ليست نصًا حرفيًا من المخطوط، والتفصيل في الفصول والمصادر.",
    featured: featured === true,
    popular: false,
    addedOrder: baseQuestions.length + index + 1,
  })
})

export const readerQuestions: ReaderQuestion[] = [
  ...baseQuestions.map((item, index) => ({
    ...item,
    featured: item.featured === true || featuredQuestionIds.has(item.id),
    popular: item.popular === true || popularQuestionIds.has(item.id),
    addedOrder: index + 1,
  })),
  ...bankQuestions.map((item, index) => ({
    ...item,
    popular: item.popular === true || item.featured === true || (index + 1) % 10 === 0,
  })),
]

export function topicsForQuestion(question: ReaderQuestion): QuestionTopic[] {
  const numbers = question.chapterIds
    .map((id) => chapters.find((item) => item.id === id)?.number)
    .filter((number): number is number => typeof number === "number")
  const has = (predicate: (number: number) => boolean) => numbers.some(predicate)
  const topics = new Set<QuestionTopic>()
  if (question.category === INTRUSIVE_CATEGORY) {
    topics.add("الوسواس والطمأنينة")
    return [...topics]
  }
  if (question.category === "الشكوك والإلحاد") {
    if (has((n) => n >= 39 && n <= 59)) topics.add("الوجود والكون")
    if (has((n) => [5, 6, 7, 8, 10, 11, 12, 13, 31].includes(n))) topics.add("العلم والحياة")
    if (has((n) => [3, 4, 9, 17, 36, 37].includes(n)) || topics.size === 0) topics.add("الإلحاد والعقل")
    if (has((n) => [14, 15, 67].includes(n))) topics.add("الفلسفة والمنطق")
    if (has((n) => [1, 69, 70].includes(n))) topics.add("الوجود والكون")
  } else if (question.category === "العقيدة والإيمان") {
    if (has((n) => [23, 30].includes(n))) topics.add("الغاية والمعنى")
    if (has((n) => [30, 32, 33, 34, 35].includes(n))) topics.add("الغيب والجزاء")
    if (has((n) => [14, 15, 16].includes(n))) topics.add("الفلسفة والمنطق")
    if (has((n) => [25, 66].includes(n))) topics.add("التشريع والحياة")
  } else if (question.category === "القرآن الكريم") {
    if (has((n) => n >= 39 && n <= 59)) topics.add("القرآن والعلم")
    if (has((n) => n <= 38 || n >= 60)) topics.add("علوم القرآن")
    if (has((n) => n === 24)) topics.add("النبي والرسالة")
    if (has((n) => n === 66)) topics.add("التشريع والحياة")
  } else if (question.category === "الإسلام والأديان") {
    if (has((n) => n >= 18 && n <= 22)) topics.add("الأديان المقارنة")
    if (has((n) => [16, 17, 23, 24, 25, 26, 27, 28, 29].includes(n))) topics.add("النبي والرسالة")
    if (has((n) => [25, 30, 66].includes(n))) topics.add("التشريع والحياة")
    if (has((n) => [23, 26, 29].includes(n))) topics.add("الأديان المقارنة")
  } else {
    if (has((n) => [33, 34, 35].includes(n)) || question.id === "suffering") topics.add("الألم والشر")
    if (has((n) => [1, 8, 9, 30, 68, 69, 70].includes(n))) topics.add("الغاية والمعنى")
    if (has((n) => [14, 15, 16, 17, 22, 23, 67].includes(n))) topics.add("الفلسفة والمنطق")
    if (has((n) => [35, 36].includes(n))) topics.add("الغيب والجزاء")
    if (has((n) => [24, 31].includes(n))) topics.add("العلم والحياة")
  }
  if (topics.size === 0) topics.add("الفلسفة والمنطق")
  return [...topics]
}

export function questionChapters(question: ReaderQuestion): Chapter[] {
  return question.chapterIds.flatMap((id) => {
    const found = chapters.find((chapter) => chapter.id === id)
    return found ? [found] : []
  })
}

export function questionSections(question: ReaderQuestion): BookSection[] {
  return (question.sectionIds ?? []).flatMap((id) => {
    const section = [...frontMatter, ...stageOpenings, ...stageSupplements, ...backMatter].find((item) => item.id === id)
    return section ? [section] : []
  })
}

export function relatedQuestions(question: ReaderQuestion, limit = 3): ReaderQuestion[] {
  const questionTopics = new Set(topicsForQuestion(question))
  const sameAppendix = Boolean(question.sectionIds?.includes("new-appendix"))
  const scored = readerQuestions
    .filter((item) => item.id !== question.id)
    .map((item) => {
      const sharedChapters = item.chapterIds.filter((id) => question.chapterIds.includes(id)).length
      const sharedTopics = topicsForQuestion(item).filter((topic) => questionTopics.has(topic)).length
      const sameCategory = item.category === question.category ? 1 : 0
      const appendixMatch = sameAppendix && item.sectionIds?.includes("new-appendix") ? 2 : 0
      const score = sharedChapters * 4 + sharedTopics * 2 + sameCategory + appendixMatch
      return { item, score, sharedChapters, sameCategory }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (a.item.addedOrder ?? 0) - (b.item.addedOrder ?? 0))
  const picked: ReaderQuestion[] = []
  const crossCategory = scored.find((entry) => entry.sameCategory === 0 && entry.sharedChapters > 0)
  if (crossCategory) picked.push(crossCategory.item)
  for (const entry of scored) {
    if (picked.length >= limit) break
    if (!picked.includes(entry.item)) picked.push(entry.item)
  }
  if (picked.length < limit) {
    for (const item of readerQuestions) {
      if (picked.length >= limit) break
      if (item.id !== question.id && !picked.includes(item)) picked.push(item)
    }
  }
  return picked.slice(0, limit)
}

export function answerTypeLabel(question: ReaderQuestion) {
  switch (question.answerType ?? "book-summary") {
    case "appendix-summary":
      return "ملخص من ملحق الكتاب"
    case "editorial-explanation":
      return "شرح تحريري"
    case "topic-guide":
      return "خلاصة تحريرية تحيل إلى الكتاب"
    default:
      return "ملخص يعيد إلى فصول الكتاب"
  }
}
