// كل عبارات تطبيق AEKR Blood في هذا الملف: السطر الأول عربي والثاني إنجليزي.
// Every phrase in the AEKR Blood app lives here as [Arabic, English]. Change the
// wording, the About page, the copyright line or the client's logo in this file only.

// The client's official logo above the copyright line. Put the image in mobile/img,
// then: import officialLogo from "./img/official.png"; export const OFFICIAL_LOGO = officialLogo;
export const OFFICIAL_LOGO = "";

// Turn on only once phone notifications are really sent (needs the client's store accounts).
export const PUSH = false;

export const TEXT = {
  appName: ["AEKR Blood", "AEKR Blood"],
  slogan: ["كل نقطة بتفرق", "Every drop counts"],
  rights: ["جميع الحقوق محفوظة لشركة أيكر جروب", "© AEKR Group. All rights reserved."],

  // عام
  next: ["التالي", "Next"],
  back: ["رجوع", "Back"],
  close: ["إغلاق", "Close"],
  retry: ["حاول تاني", "Try again"],
  loading: ["لحظة واحدة", "One moment"],
  offline: ["مفيش اتصال بالإنترنت. راجع الاتصال وحاول تاني.", "No internet connection. Check it and try again."],
  failed: ["حصلت مشكلة. حاول تاني.", "Something went wrong. Please try again."],
  otherLanguage: ["English", "العربية"],
  otherLanguageName: ["اللغة", "Language"],
  copied: ["اتنسخ", "Copied"],

  // شريط التنقل
  navLabel: ["التنقل", "Navigation"],
  navHome: ["الرئيسية", "Home"],
  navOrders: ["طلباتي", "Requests"],
  navNew: ["اطلب دم", "New"],
  navMessages: ["الرسائل", "Messages"],
  navAccount: ["حسابي", "Account"],

  // شاشات التعريف
  skip: ["تخطّي", "Skip"],
  needNow: ["محتاج دم حالًا؟ ابدأ الطلب", "Need blood now? Start a request"],
  start1Title: ["اطلب دم في 3 خطوات", "Request blood in 3 steps"],
  start1Text: ["حدّد الفصيلة والمستشفى وابعت طلب الطبيب، من غير ما تعمل حساب.", "Blood type, hospital, your details. No account needed."],
  start1a: ["الاحتياج", "Blood type"],
  start1b: ["المكان", "Hospital"],
  start1c: ["بياناتك", "Your details"],
  start2Title: ["تابع طلبك خطوة بخطوة", "Follow every step"],
  start2Text: PUSH
    ? ["يوصلك إشعار مع كل مرحلة، والمنسق معاك في محادثة واحدة.", "A notification at each stage, and an AEKR coordinator in chat."]
    : ["كل مرحلة بتظهر لك في التطبيق، والمنسق معاك في محادثة واحدة.", "See each stage in the app, with an AEKR coordinator in chat."],
  start2a: ["استلمنا طلبك", "Request received"],
  start2aText: ["المنسق بيراجعه", "Being reviewed"],
  start2b: ["عند مركز الدم", "With the blood center"],
  start2bText: ["بيراجع التوافر", "Checking availability"],
  start2c: ["كلّم المنسق", "Message coordinator"],
  start2cText: ["على نفس الطلب", "In the same request"],
  start3Title: ["فصيلتك ممكن تفرق", "Your blood type matters"],
  start3Text: ["سجّل كمتبرع، ونكلمك لما نحتاج فصيلتك في مدينتك.", "Register as a donor and we’ll call when your type is needed in your city."],
  start: ["ابدأ", "Get started"],

  // الرئيسية
  homeTitle: ["محتاج دم، ولا عايز تتبرع؟", "Need blood, or want to donate?"],
  photoAlt: ["متبرع بالدم مبتسم مع ممرضة", "A smiling blood donor with a nurse"],
  request: ["اطلب دم", "Request blood"],
  requestText: ["في 3 خطوات", "In 3 steps"],
  donate: ["اتبرع بالدم", "Donate blood"],
  donateText: ["سجّل فصيلتك", "Add your blood type"],
  current: ["طلبك الحالي", "Your request"],
  haveNumber: ["معاك رقم طلب؟", "Have a request number?"],
  haveNumberText: ["تابعه برقم الطلب والموبايل", "Track it with your mobile number"],
  care: ["خدمات بتساعدك", "Help around blood care"],
  careNurse: ["تمريض منزلي", "Home nursing"],
  careHospitals: ["مستشفيات", "Hospitals"],
  careCenters: ["مراكز الدم", "Blood centers"],
  careLearn: ["توعية", "Learn"],
  sectors: ["خدمات أيكر التانية", "More from AEKR"],

  // الخطوة 1
  step: ["خطوة {n} من 3", "Step {n} of 3"],
  needTitle: ["محتاج إيه؟", "What do you need?"],
  needText: ["انقل البيانات من طلب الطبيب.", "Copy the details from the doctor’s request."],
  type: ["النوع", "Type"],
  specs: ["مواصفات مكتوبة في الطلب (اختياري)", "Specifications on the request (optional)"],
  bloodType: ["الفصيلة", "Blood type"],
  positive: ["موجب +", "Positive +"],
  negative: ["سالب −", "Negative −"],
  notSure: ["لا أعرف", "Not sure"],
  units: ["عدد الوحدات", "Number of units"],
  measure: ["وحدة القياس", "Measured in"],
  more: ["زوّد", "More"],
  less: ["قلّل", "Less"],
  pickType: ["اختار النوع.", "Choose a type."],
  pickBlood: ["اختار الفصيلة، أو «لا أعرف».", "Choose the blood type, or “Not sure”."],
  pickRh: ["اختار موجب أو سالب، أو «لا أعرف».", "Choose positive or negative, or “Not sure”."],

  // الخطوة 2
  placeTitle: ["فين وإمتى؟", "Where and when?"],
  placeText: ["المستشفى اللي فيها المريض.", "The hospital where the patient is."],
  hospital: ["اسم المستشفى", "Hospital name"],
  change: ["تغيير", "Change"],
  urgency: ["درجة الاستعجال", "How urgent is it?"],
  // العنوان ثم الشرح لكل درجة
  priorities: {
    emergency: [["طارئ", "Emergency"], ["المريض محتاج الدم دلوقتي", "The patient needs blood now"]],
    urgent: [["خلال 24 ساعة", "Within 24 hours"], ["النهارده أو بكرة", "Today or tomorrow"]],
    scheduled: [["عملية بموعد", "Scheduled surgery"], ["تختار اليوم والساعة", "Choose the day and time"]],
    normal: [["عادي", "Not urgent"], ["مفيش موعد محدد", "No set date"]],
  },
  appointment: ["اليوم والساعة", "Day and time"],
  emergencyNote: ["في الطوارئ، كلّم المستشفى كمان. تسجيل الطلب لا يضمن توافر الدم.", "In an emergency, call the hospital too. A request does not guarantee that blood is available."],
  needHospital: ["اكتب اسم المستشفى.", "Enter the hospital name."],
  needPriority: ["اختار درجة الاستعجال.", "Choose how urgent it is."],
  needDate: ["اختار يوم وساعة لسه ما جوش.", "Choose a day and time in the future."],

  // الخطوة 3
  detailsTitle: ["بيانات التواصل", "Contact details"],
  detailsText: ["المنسق هيكلمك على الرقم ده.", "The coordinator will call you on this number."],
  patient: ["اسم المريض", "Patient’s name"],
  patientHint: ["الاسم زي ما هو في المستشفى", "As registered at the hospital"],
  yourName: ["اسمك", "Your name"],
  nameHint: ["الاسم", "Name"],
  relation: ["صلتك بالمريض", "Relationship"],
  // الأول معناه أن مقدم الطلب هو المريض نفسه
  relations: [
    ["أنا المريض", "I am the patient"],
    ["أب أو أم", "Parent"],
    ["ابن أو بنت", "Son or daughter"],
    ["أخ أو أخت", "Sibling"],
    ["زوج أو زوجة", "Spouse"],
    ["قريب", "Relative"],
    ["صديق", "Friend"],
  ],
  choose: ["اختار", "Choose"],
  mobile: ["رقم موبايلك", "Your mobile number"],
  doctor: ["اسم الطبيب", "Doctor’s name"],
  photo: ["صوّر طلب الطبيب", "Photograph the doctor’s request"],
  photoText: ["بيساعد المنسق يراجع أسرع", "Helps the coordinator review faster"],
  photoPick: ["أو اختار صورة أو ملف من الهاتف", "Or choose a photo or file from the phone"],
  photoReady: ["اتضاف، اضغط لو عايز تغيّره", "Added. Tap to change it"],
  required: ["مطلوب", "Required"],
  optional: ["اختياري", "Optional"],
  privacyLine: ["بياناتك بيشوفها المنسق ومركز الدم المسؤول بس.", "Only your coordinator and the blood center in charge can see your details."],
  agree: ["أنا مخوّل أبعت بيانات المريض، وموافق على حفظها ومراجعتها لتنسيق الطلب.", "I am allowed to share the patient’s details, and I agree to them being stored and reviewed to coordinate this request."],
  privacyLink: ["سياسة الخصوصية", "Privacy policy"],
  feeLine: ["رسوم التنسيق {fee} جنيه، بتتدفع بعد موافقة المركز بس.", "Coordination fee: EGP {fee}, paid only after a center accepts."],
  send: ["ابعت الطلب", "Send request"],
  sending: ["بنبعت الطلب", "Sending"],
  fillThis: ["كمّل الخانة دي.", "Fill this in."],
  badPhone: ["راجع رقم الموبايل.", "Check the mobile number."],
  mustAgree: ["لازم توافق علشان نقدر نبعت الطلب.", "You need to agree before we can send the request."],
  fileType: ["اختار صورة أو ملف PDF.", "Choose a photo or a PDF."],
  fileBig: ["الملف كبير. اختار ملف أقل من 1.8 ميجابايت.", "The file is too large. Choose one under 1.8 MB."],

  // تم
  doneTitle: ["طلبك وصل", "Request received"],
  doneText: PUSH
    ? ["المنسق هيراجع البيانات ويكلمك. وهيوصلك إشعار مع كل خطوة.", "A coordinator will review the details and call you. You’ll get a notification at every step."]
    : ["المنسق هيراجع البيانات ويكلمك. وهتلاقي كل خطوة هنا في التطبيق.", "A coordinator will review the details and call you. You’ll see every step here in the app."],
  number: ["رقم الطلب", "Request number"],
  keepNumber: ["احتفظ بيه علشان تتابع من غير حساب", "Keep it to track without an account"],
  donorsTitle: ["محتاج متبرعين؟", "Need donors?"],
  donorsText: ["ابعت الرابط على واتساب", "Share the link on WhatsApp"],
  donorsMessage: ["نحتاج متبرعين بالدم للطلب AK-{id}. للتسجيل: {link}", "Blood donors are needed for request AK-{id}. Sign up: {link}"],
  track: ["تابع طلبك", "Track your request"],
  backHome: ["ارجع للرئيسية", "Back to home"],

  // المتابعة
  requestWord: ["طلب", "Request"],
  oneUnit: ["وحدة واحدة", "1 unit"],
  twoUnits: ["وحدتين", "2 units"],
  fewUnits: ["{n} وحدات", "{n} units"],
  manyUnits: ["{n} وحدة", "{n} units"],
  today: ["النهارده", "Today"],
  yesterday: ["امبارح", "Yesterday"],
  // كل مرحلة: العنوان، ثم الشرح وهي شغالة، ثم الشرح قبل ما تبدأ، ثم عنوان مختلف وهي شغالة (اختياري)
  steps: [
    [["استلمنا طلبك", "Request received"], ["", ""], ["", ""]],
    [["المنسق راجع البيانات", "Details reviewed"], ["المنسق بيراجعها دلوقتي", "A coordinator is reviewing them"], ["", ""], ["مراجعة البيانات", "Reviewing the details"]],
    [["عند مركز الدم", "With the blood center"], ["المركز بيراجع التوافر دلوقتي", "The center is checking availability"], ["بعد مراجعة المنسق", "After the coordinator’s review"]],
    [["تأكيد التوافر", "Availability confirmed"], ["مستنيين تأكيد المركز", "Waiting for the center to confirm"], PUSH ? ["هيوصلك إشعار", "You’ll get a notification"] : ["هيظهر لك هنا", "It will show here"]],
    [["تم التنسيق", "Coordinated"], ["المنسق بيرتب مع المستشفى", "The coordinator is arranging it with the hospital"], ["استلام المستشفى", "Received by the hospital"], ["ترتيب الاستلام", "Arranging the handover"]],
  ],
  // الحالة المختصرة في «طلباتي» والرئيسية
  states: {
    received: ["المنسق بيراجع البيانات", "A coordinator is reviewing it"],
    missing: ["محتاجين منك بيانات", "We need more details from you"],
    reviewed: ["المنسق راجع البيانات", "Details reviewed"],
    technical: ["عند مركز الدم للمراجعة", "Under review at the blood center"],
    verified: ["مستنيين تأكيد المركز", "Waiting for the center to confirm"],
    accepted: ["المركز أكد التوافر", "Center confirmed availability"],
    declined: ["المركز اعتذر، والمنسق بيتابع", "The center declined. Your coordinator is following up"],
    done: ["تم التنسيق", "Coordinated"],
    cancelled: ["الطلب اتلغى", "Request cancelled"],
    closed: ["الطلب اتقفل", "Request closed"],
  },
  missingTitle: ["محتاجين منك:", "We need from you:"],
  missingAction: ["ابعتها للمنسق", "Send it to the coordinator"],
  restTitle: ["باقي الكمية", "The rest of the units"],
  restText: { waiting: ["بندوّر عليها عند مركز تاني", "We are looking at another center"], declined: ["بندوّر عليها عند مركز تاني", "We are looking at another center"], accepted: ["مركز تاني أكد توافرها", "Another center confirmed them"], done: ["تم تنسيقها", "Coordinated"], cancelled: ["اتلغت", "Cancelled"] },
  refundDue: ["الطلب اتلغى. رسوم التنسيق اللي دفعتها هترجع لك، وهنكلمك لترتيب ده.", "The request was cancelled. We will return the fee you paid and call you to arrange it."],
  refundDone: ["رسوم التنسيق رجعت لك.", "Your coordination fee was returned."],
  chatTitle: ["كلّم المنسق", "Message coordinator"],
  chatText: ["اسأل أو ابعت مستند ناقص", "Ask, or send a missing document"],
  callUs: ["اتصل بأيكر", "Call AEKR"],
  statusOnly: ["دي حالة الطلب بس. المحادثة وباقي البيانات على الموبايل اللي اتبعت منه الطلب.", "This is the status only. The chat and full details are on the phone that sent the request."],

  // المحادثة
  coordinator: ["منسق أيكر", "AEKR coordinator"],
  about: ["بخصوص طلب", "About request"],
  write: ["اكتب رسالتك", "Write a message"],
  sendMessage: ["إرسال", "Send"],
  attach: ["إرفاق صورة أو ملف", "Attach a photo or file"],
  attachment: ["صورة أو ملف", "Photo or file"],
  chatEmpty: ["اكتب سؤالك هنا، والمنسق هيرد عليك في نفس المحادثة.", "Write your question here. The coordinator replies in this chat."],
  chatClosed: ["المحادثة اتقفلت مع الطلب ده.", "This chat closed with the request."],
  notSent: ["ما اتبعتتش. اضغط علشان تبعت تاني.", "Not sent. Tap to send again."],
  sendingMessage: ["بتتبعت", "Sending"],
  call: ["اتصل بالمنسق", "Call the coordinator"],
  noMessages: ["مفيش محادثات لسه", "No chats yet"],
  noMessagesText: ["أول ما تبعت طلب، هتلاقي المنسق هنا.", "Once you send a request, your coordinator will be here."],

  // الدفع
  payTitle: ["رسوم التنسيق", "Coordination fee"],
  confirmed: ["المركز أكد التوافر", "Center confirmed availability"],
  amount: ["{n} جنيه", "EGP {n}"],
  payText: ["مقابل خدمة التنسيق والمتابعة من أيكر، وليس ثمنًا للدم.", "For AEKR’s coordination and follow-up. It is not a price for blood."],
  how: ["هتدفع إزاي؟", "How will you pay?"],
  ways: {
    instapay: [["إنستاباي", "InstaPay"], ["حوّل وابعت رقم العملية", "Transfer, then send the reference"], ["كمّل بإنستاباي", "Continue with InstaPay"], ["حوّل المبلغ على العنوان ده", "Transfer the amount to this address"]],
    wallet: [["محفظة موبايل", "Mobile wallet"], ["من أي محفظة على موبايلك", "From any mobile wallet"], ["كمّل بالمحفظة", "Continue with wallet"], ["حوّل المبلغ على الرقم ده", "Transfer the amount to this number"]],
    cash: [["كاش", "Cash"], ["في المكان اللي تحدده أيكر", "At the place AEKR specifies"], ["كمّل بالكاش", "Continue with cash"], ["الدفع كاش", "Paying in cash"]],
  },
  copy: ["نسخ", "Copy"],
  reference: ["رقم العملية", "Transfer reference"],
  referenceHint: ["هتلاقيه في رسالة التحويل", "You’ll find it in the transfer message"],
  confirmPay: ["ابعت رقم العملية", "Send the reference"],
  confirmCash: ["هدفع كاش", "I’ll pay cash"],
  cashChosen: ["اخترت الدفع كاش", "You chose cash"],
  cashChosenText: ["بعد الاستلام، الحسابات هتأكد الدفع وهيظهر هنا.", "Once accounts receives it, the payment shows here."],
  otherWay: ["اختار طريقة تانية", "Choose another way"],
  payRejected: ["العملية السابقة ما اتأكدتش. راجع الرقم وابعته تاني.", "We could not confirm the last transfer. Check the reference and send it again."],
  payPending: ["بنراجع الدفع", "We’re checking your payment"],
  payPendingText: ["استلمنا رقم العملية، والحسابات بتراجعه.", "We have your reference and accounts is checking it."],
  payDone: ["الرسوم اتدفعت", "Fee paid"],
  payDoneText: ["شكرًا، الدفع اتأكد.", "Thank you. Your payment is confirmed."],
  payLater: ["الدفع هيفتح بعد موافقة المركز.", "Payment opens after a center accepts."],
  payAction: ["ادفع رسوم التنسيق", "Pay coordination fee"],

  // التبرع
  donateTitle: ["سجّل كمتبرع", "Become a donor"],
  donateLead: ["نكلمك لما نحتاج فصيلتك في مدينتك.", "We’ll call when your type is needed in your city."],
  yourType: ["فصيلتك", "Your blood type"],
  city: ["المدينة", "City"],
  cityHint: ["القاهرة", "Cairo"],
  last: ["آخر تبرع (اختياري)", "Last donation (optional)"],
  donorAgree: ["عندي 18 سنة أو أكتر، وموافق على حفظ بياناتي والتواصل معايا ومشاركتها مع مركز الدم. المركز هو اللي يقرر إن كنت أقدر أتبرع.", "I’m 18 or older, and I agree to my details being stored, shared with the blood center and used to contact me. The center decides if I can donate."],
  register: ["سجّلني", "Register me"],
  pickYours: ["اختار فصيلتك، أو «لا أعرف».", "Choose your blood type, or “Not sure”."],
  thanks: ["شكرًا ليك", "Thank you"],
  thanksText: ["اتسجلت كمتبرع. هنكلمك لما نحتاج فصيلتك في مدينتك.", "You are registered as a donor. We’ll call when your type is needed in your city."],

  // طلباتي
  ordersTitle: ["طلباتي", "My requests"],
  all: ["الكل", "All"],
  active: ["جارية", "Active"],
  finished: ["منتهية", "Completed"],
  noOrders: ["مفيش طلبات هنا", "No requests here"],
  noOrdersText: ["الطلبات اللي بتبعتها من الموبايل ده بتظهر هنا.", "Requests you send from this phone appear here."],
  find: ["تابع طلب برقمه", "Track by request number"],
  findTitle: ["تابع طلبك", "Track a request"],
  findText: ["اكتب رقم الطلب ورقم الموبايل اللي اتسجل بيه.", "Enter the request number and the mobile number used for it."],
  show: ["اعرض الحالة", "Show status"],

  // التحديثات
  updates: ["التحديثات", "Updates"],
  noUpdates: ["مفيش تحديثات لسه", "No updates yet"],
  noUpdatesText: ["كل خطوة في طلبك هتظهر هنا.", "Every step of your request appears here."],
  newMessage: ["رسالة من المنسق", "Message from the coordinator"],
  paidEvent: ["الدفع اتأكد", "Payment confirmed"],
  unpaidEvent: ["رقم العملية محتاج مراجعة", "The transfer reference needs checking"],

  // حسابي
  accountTitle: ["حسابي", "Account"],
  accountText: ["طلباتك محفوظة على الموبايل ده، من غير حساب ولا كلمة سر.", "Your requests are kept on this phone. No account or password."],
  whatsapp: ["كلمنا على واتساب", "Message us on WhatsApp"],
  whatsappMessage: ["مرحبًا، عندي استفسار من تطبيق AEKR Blood", "Hello, I have a question from the AEKR Blood app"],
  aboutTitle: ["عننا", "About us"],
  forget: ["امسح طلباتي من الموبايل", "Remove my requests from this phone"],
  forgetText: ["الطلبات هتفضل شغالة عند أيكر، بس مش هتقدر تفتح محادثاتها من هنا.", "AEKR keeps working on them, but you will no longer be able to open their chats here."],
  forgetYes: ["امسحها", "Remove them"],
  cancel: ["إلغاء", "Cancel"],
  forgotten: ["اتمسحت من الموبايل", "Removed from this phone"],

  // خدمة من خدمات أيكر
  sectorsNames: {
    healthcare: ["الرعاية الصحية", "Healthcare"],
    tourism: ["السياحة", "Tourism"],
    living: ["السكن", "Living"],
    energy: ["الطاقة", "Energy"],
  },
  // التمريض المنزلي
  nurseText: ["احكيلنا محتاج إيه، والمنسق يكلمك بالمواعيد والسعر.", "Tell us what you need. A coordinator calls with times and prices."],
  nurseType: ["محتاج إيه؟", "What do you need?"],
  nurseTypes: {
    injection: ["حقن أو محاليل", "Injections or IV"],
    wound: ["تغيير على جرح", "Wound dressing"],
    surgery: ["رعاية بعد عملية", "After surgery"],
    elderly: ["رعاية كبير سن", "Elderly care"],
    blood: ["متابعة مريض دم", "Blood patient care"],
    other: ["حاجة تانية", "Something else"],
  },
  nurseWhen: ["إمتى؟", "When?"],
  nurseTimes: { today: ["النهارده", "Today"], days: ["خلال أيام", "In a few days"], regular: ["بانتظام", "Regularly"] },
  nurseArea: ["المنطقة والعنوان", "Area and address"],
  nurseNotes: ["تفاصيل (اختياري)", "Details (optional)"],
  nurseNote: ["الحقن والمحاليل بروشتة الطبيب. نقل الدم بيتم في المستشفى بس. في الطوارئ اتصل بالإسعاف 123.", "Injections and IV need a doctor’s prescription. Transfusions are done in hospital only. In an emergency, call an ambulance on 123."],
  nurseSend: ["اطلب ممرض", "Request a nurse"],
  nursePick: ["اختار الخدمة والموعد.", "Choose the service and the time."],

  // المستشفيات والمراكز
  governorate: ["المحافظة", "Governorate"],
  allAreas: ["كل المحافظات", "All governorates"],
  chooseArea: ["اختار المحافظة", "Choose a governorate"],
  onMap: ["الأقرب ليك على الخريطة", "Nearest to you on the map"],
  onMapText: ["بيفتح خرائط جوجل", "Opens Google Maps"],
  placesListed: ["أماكن اتأكدنا من أرقامها", "Places we have called"],
  call: ["اتصل", "Call"],
  directions: ["الطريق", "Directions"],
  checkedOn: ["اتأكدنا من الرقم {d}", "Number checked {d}"],
  noPlaces: ["لسه مفيش أماكن مؤكدة هنا. استخدم الخريطة فوق.", "No confirmed places here yet. Use the map above."],
  placesFailed: ["القائمة ما فتحتش. الخريطة شغالة.", "The list did not load. The map still works."],
  placesNote: ["اتصل قبل ما تروح. نتايج الخريطة من جوجل، ومش معناها تعاقد مع أيكر. في الطوارئ اتصل بالإسعاف 123.", "Call before you go. Map results come from Google and are not AEKR partners. In an emergency, call an ambulance on 123."],

  // التوعية
  learnTitle: ["توعية بالدم", "About blood"],
  learnNote: ["معلومات عامة، ومش بديل عن كلام الطبيب.", "General information. It does not replace your doctor."],
  source: ["المصدر: منظمة الصحة العالمية", "Source: World Health Organization"],
  learnDonate: ["سجّل كمتبرع", "Register as a donor"],

  serviceText: ["سيب بياناتك، وفريق أيكر يكلمك.", "Leave your details and AEKR will call you."],
  service: ["الخدمة", "Service"],
  message: ["محتاج إيه بالظبط؟ (اختياري)", "What do you need? (optional)"],
  ask: ["ابعت", "Send"],
  asked: ["رسالتك وصلت", "Message received"],
  askedText: ["فريق أيكر هيكلمك على الرقم اللي كتبته.", "AEKR will call you on the number you gave."],
};

// صفحة «عننا». نص مؤقت إلى أن يصل محتوى العميل. Placeholder until the client sends theirs.
// The company's own text is in about.json, shared with the website.
export const ABOUT = {
  title: ["من نحن", "About us"],
  care: ["AEKR BLOOD جهة تنسيق. مركز الدم هو المسؤول عن فحص الدم والتوافق وأهلية المتبرع، وتسجيل الطلب لا يضمن التوافر.", "AEKR BLOOD is a coordinator. The blood center is responsible for testing, compatibility and donor eligibility, and a request does not guarantee availability."],
};

export const PRIVACY = {
  title: ["سياسة الخصوصية", "Privacy policy"],
  paragraphs: [
    ["بنجمع البيانات اللي بتكتبها بس: بيانات الطلب، اسمك واسم المريض، رقم الموبايل، والمستندات والرسائل اللي بتبعتها. ولو سجلت كمتبرع: اسمك ورقمك وفصيلتك ومدينتك وتاريخ آخر تبرع.", "We collect only what you enter: the request details, your name and the patient’s, your mobile number, and the documents and messages you send. If you register as a donor: your name, number, blood type, city and last donation date."],
    ["بنستخدمها لتنسيق الطلب أو التبرع والتواصل معاك، ولمراجعة الرسوم.", "We use it to coordinate the request or donation, to contact you, and to review the fee."],
    ["بيشوفها فريق أيكر المسؤول، وبنشارك مع مركز الدم اللي محتاجه علشان يراجع الطلب أو التبرع.", "AEKR’s responsible team sees it, and we share with the blood center what it needs to review the request or donation."],
    ["التطبيق مفيهوش إعلانات ولا أدوات تتبع. مفتاح متابعة طلباتك محفوظ على موبايلك، وتقدر تمسحه من صفحة «حسابي».", "The app has no ads or tracking tools. The key that opens your requests is kept on your phone, and you can remove it from the Account page."],
    ["لو عايز تعدّل بياناتك أو تمسحها أو توقف التواصل، كلمنا من صفحة «حسابي».", "To correct or delete your data, or to stop being contacted, reach us from the Account page."],
  ],
};
