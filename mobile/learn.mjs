// صفحة التوعية: كل معلومة هنا من صفحات منظمة الصحة العالمية المكتوبة تحت المقال.
// Every fact here comes from the WHO page named under it. A doctor reviews this
// file before launch and after any change.
const WHO = "https://www.who.int/";
const donor = WHO + "campaigns/world-blood-donor-day/who-can-give-blood";
const faq = WHO + "news-room/questions-and-answers/item/blood-products-why-should-i-donate-blood";
const safety = WHO + "news-room/fact-sheets/detail/blood-safety-and-availability";

export const LEARN = [
  {
    id: "who", icon: "heart", source: donor, donate: true,
    title: ["مين يقدر يتبرع بالدم؟", "Who can give blood?"],
    text: ["السن والوزن والحالات اللي بتستنى", "Age, weight and when to wait"],
    intro: ["معظم الناس اللي صحتهم كويسة يقدروا يتبرعوا. دي شروط منظمة الصحة العالمية العامة، والقرار الأخير لطبيب المركز.", "Most healthy people can give blood. These are WHO’s general conditions; the center’s doctor decides."],
    parts: [
      [["الشروط الأساسية", "The basics"], [
        ["سنك من 18 لـ65 سنة.", "You are aged 18 to 65."],
        ["وزنك 50 كيلو على الأقل.", "You weigh at least 50 kg."],
        ["صحتك كويسة يوم التبرع.", "You are in good health on the day."],
        ["نسبة الهيموجلوبين مناسبة. المركز بيقيسها قبل التبرع.", "Your haemoglobin is high enough. The center tests it first."],
      ]],
      [["استنى شوية لو", "Wait if"], [
        ["عندك برد أو إنفلونزا أو التهاب في الزور أو أي عدوى.", "You have a cold, flu, a sore throat or any infection."],
        ["عملت وشم أو ثقب في الجسم: استنى 6 شهور.", "You had a tattoo or piercing: wait 6 months."],
        ["عملت حاجة بسيطة عند دكتور الأسنان: استنى 24 ساعة. ولو شغل كبير: شهر.", "You had minor dental work: wait 24 hours. Major work: a month."],
        ["حامل أو بترضّعي أو ولدتِ قريب. اسألي المركز عن المدة.", "You are pregnant, breastfeeding or gave birth recently. Ask the center how long."],
      ]],
      [["قول للمركز", "Tell the center"], [
        ["أي مرض مزمن، أو دوا بتاخده، أو سفر قريب.", "Any long-term illness, medicine you take or recent travel."],
        ["آخر مرة اتبرعت فيها، علشان يقولك تقدر تتبرع تاني إمتى.", "When you last gave blood, so they can tell you when you can give again."],
      ]],
    ],
  },
  {
    id: "day", icon: "clock", source: faq, donate: true,
    title: ["يوم التبرع خطوة بخطوة", "Donation day, step by step"],
    text: ["بيحصل إيه قبل السحب وبعده", "What happens before and after"],
    intro: ["سحب الدم نفسه بياخد حوالي 10 دقايق.", "Giving the blood itself takes about 10 minutes."],
    parts: [
      [["قبل السحب", "Before"], [
        ["هيسألوك عن صحتك وأدويتك. جاوب بصراحة، لأن التحاليل ممكن ما تكشفش عدوى لسه جديدة.", "They ask about your health and medicines. Answer honestly: tests can miss a very recent infection."],
        ["ممكن يقيسوا النبض والضغط ويتأكدوا من الوزن.", "They may check your pulse, blood pressure and weight."],
        ["هياخدوا نقطة دم من صباعك، علشان يتأكدوا إن التبرع مش هيسببلك أنيميا.", "A drop from your fingertip shows that giving blood will not make you anaemic."],
      ]],
      [["بعد السحب", "After"], [
        ["ارتاح من 10 لـ15 دقيقة، وكُل واشرب حاجة خفيفة.", "Rest for 10 to 15 minutes and have a light snack and a drink."],
        ["بلاش مجهود شديد بقية اليوم.", "Avoid strenuous activity for the rest of the day."],
        ["اشرب سوايل كتير لمدة 24 ساعة.", "Drink plenty of fluids for 24 hours."],
        ["لو حسيت بتعب، بلّغ المركز.", "If you feel unwell, tell the center."],
      ]],
    ],
  },
  {
    id: "parts", icon: "list", source: safety,
    title: ["الدم ومشتقاته", "Blood and its components"],
    text: ["ليه الكيس الواحد بيساعد أكتر من مريض", "Why one donation can help several people"],
    intro: ["الدم المتبرع بيه ممكن يتفصل لمكونات، وكل مكون يروح للمريض اللي محتاجه.", "Donated blood can be separated, so each component goes to the patient who needs it."],
    parts: [
      [["المكونات", "The components"], [
        ["كرات الدم الحمراء.", "Red blood cells."],
        ["الصفائح الدموية.", "Platelets."],
        ["البلازما.", "Plasma."],
        ["الكرايو، وبيتحضّر من البلازما.", "Cryoprecipitate, which is prepared from plasma."],
      ]],
      [["مين بيحتاجها؟", "Who needs them?"], [
        ["مرضى الأنيميا الشديدة والثلاسيميا والأنيميا المنجلية.", "People with severe anaemia, thalassaemia or sickle cell disease."],
        ["المصابين في الحوادث ومرضى العمليات والأورام.", "People injured in accidents, and surgery and cancer patients."],
        ["ستات عندهم مضاعفات في الحمل أو الولادة.", "Women with complications in pregnancy or childbirth."],
      ]],
      [["مين يحدد النوع؟", "Who decides the type?"], [
        ["الطبيب المعالج بس. انقل النوع والكمية زي ما مكتوبين في طلبه.", "Only the treating doctor. Copy the type and amount exactly from the doctor’s request."],
      ]],
    ],
  },
  {
    id: "ask", icon: "chat", source: safety,
    title: ["أسئلة قبل نقل الدم", "Questions before a transfusion"],
    text: ["اسألها للطبيب أو المستشفى", "To ask the doctor or hospital"],
    intro: ["من حقك تفهم. دي أسئلة تساعدك تتكلم مع الفريق المعالج.", "You have the right to understand. These questions help you talk to the medical team."],
    parts: [
      [["اسأل الطبيب", "Ask the doctor"], [
        ["المريض محتاج نقل الدم ليه؟ وفيه بديل؟", "Why is the transfusion needed? Is there an alternative?"],
        ["محتاجين أنهي مكون بالظبط وكام وحدة؟", "Exactly which component, and how many units?"],
        ["إيه الأعراض اللي لازم أبلغكم بيها فورًا أثناء النقل أو بعده؟", "Which symptoms should I report at once during or after it?"],
      ]],
      [["اسأل المستشفى أو المركز", "Ask the hospital or center"], [
        ["الدم اتحلل للفيروسات؟ وجاي من مركز مرخّص؟", "Was the blood screened for infections, and is the center licensed?"],
        ["اتعمل اختبار توافق مع دم المريض؟", "Was compatibility with the patient’s blood tested?"],
      ]],
    ],
  },
  {
    id: "myths", icon: "info", source: faq, donate: true,
    title: ["معلومات غلط عن التبرع", "Myths about giving blood"],
    text: ["والصح حسب منظمة الصحة العالمية", "And what WHO says"],
    intro: ["الخوف من التبرع ساعات بيكون سببه معلومة مش صحيحة.", "Sometimes people are afraid to donate because of something that is not true."],
    parts: [
      [["«هيسحبوا مني دم كتير»", "“They take too much blood”"], [["الكمية في معظم الدول 450 مللي، أقل من 10% من دمك. والجسم بيعوّض السوايل في حوالي 36 ساعة.", "In most countries it is 450 ml, less than 10% of your blood. Your body replaces the fluid in about 36 hours."]]],
      [["«ممكن أتعدي من الإبرة»", "“I could catch something from the needle”"], [["الإبرة والكيس بييجوا معقمين وبيتستخدموا مرة واحدة بس.", "The needle and bag come sterile and are used once only."]]],
      [["«التبرع بيوجع»", "“It hurts”"], [["شكة بسيطة للحظة. والمشاكل أثناء التبرع أو بعده نادرة جدًا.", "A brief pinprick. Problems during or after donating are very uncommon."]]],
      [["«مش محتاجين متبرعين دلوقتي»", "“They don’t need donors now”"], [["الدم بيتحفظ لمدة محدودة، فالاحتياج ليه مستمر.", "Blood keeps for a limited time, so it is always needed."]]],
    ],
  },
];
