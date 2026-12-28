export const fields = {
  patient: ["اسم المريض", "Patient name"],
  age: ["العمر", "Age"],
  diagnosis: [
    "التشخيص أو سبب الطلب كما كتبه الطبيب",
    "Indication as written by the doctor",
  ],
  region: ["المحافظة", "Governorate"],
  city: ["المدينة", "City"],
  department: ["القسم", "Department"],
  doctor: ["الطبيب المعالج", "Treating doctor"],
  sample: ["هل توجد عينة للمريض؟", "Is a sample available?"],
  delivered: [
    "هل سُلّمت العينة للمستشفى أو البنك؟",
    "Was the sample handed to the hospital or center?",
  ],
  donors: ["هل يوجد متبرعون؟", "Are donors available?"],
  donorCount: ["عدد المتبرعين", "Number of donors"],
  contactName: ["اسم مقدّم الطلب", "Requester name"],
  backup: ["هاتف احتياطي", "Alternate phone"],
  relationship: ["صلة القرابة", "Relationship to patient"],
};
export const labels = {
  core: ["مسميات الحقول الأساسية", "Core field labels"],
  fields: ["حقول الطلب", "Form fields"],
  priorities: ["درجات الاستعجال", "Priorities"],
  hospitals: ["دليل المستشفيات", "Hospital directory"],
  units: ["وحدات القياس", "Quantity units"],
  docs: ["المستندات", "Documents"],
  messages: ["رسالة المتابعة اليدوية", "Manual follow-up message"],
  templates: ["اسم قالب واتساب المعتمد", "Approved WhatsApp template name"],
};
export const stages = {
  received: ["وارد", "Received"],
  missing: ["بانتظار الاستكمال", "Missing information"],
  reviewed: ["راجعه المنسق", "Coordinator reviewed"],
  technical: ["قيد المراجعة بالمركز", "Center review"],
  verified: ["تمت مراجعة المركز", "Center reviewed"],
  accepted: ["تأكيد التوافر", "Availability confirmed"],
  declined: ["تعذّر التوفير", "Unavailable"],
  done: ["تم التنسيق", "Completed"],
  cancelled: ["ملغي", "Cancelled"],
  closed: ["مغلق", "Closed"],
};
export const events = {
  ...stages,
  note: ["تواصل", "Contact"],
  split: ["توفير جزء، والباقي في طلب", "Part supplied, the rest is request"],
  clientRefund: ["رد مبلغ للعميل", "Client refunded"],
  file: ["إضافة مستند", "Document added"],
  pay: ["تسجيل دفعة", "Payment recorded"],
  approve: ["اعتماد دفعة", "Payment approved"],
  reject: ["رفض دفعة", "Payment rejected"],
  donor: ["ترشيح متبرع", "Donor linked"],
  donated: ["تم تبرع", "Donation completed"],
  clientPay: ["تسجيل دفعة العميل", "Client payment recorded"],
  clientApprove: ["اعتماد دفعة العميل", "Client payment approved"],
  clientReject: ["رفض دفعة العميل", "Client payment rejected"],
};
export const checks = {
  pending: ["بانتظار قرار المركز", "Pending center decision"],
  complete: ["أكّد المركز اكتمال التحقق", "Verification confirmed by center"],
  na: ["غير مطلوب حسب المركز", "Not required by center"],
  hold: ["معلّق لدى المركز", "On hold at center"],
};
export function initial() {
  const row = (id, ar, en, extra = {}) => ({
    id,
    ar,
    en,
    active: true,
    ...extra,
  });
  return {
    version: 1,
    core: [
      row("product", "اختر الدم أو أحد مشتقاته", "Select blood or a component"),
      row("abo", "ABO", "ABO"),
      row("rh", "Rh", "Rh"),
      row("unit", "وحدة القياس", "Unit"),
      row("units", "الكمية", "Quantity"),
      row("hospital", "اسم المستشفى", "Hospital name"),
      row("priority", "متى تحتاج الطلب؟", "When is it needed?"),
      row("requester", "مقدّم الطلب", "Requester"),
      row(
        "phone",
        "رقم الهاتف مع مفتاح الدولة أو رقم مصري",
        "Phone with country code or Egyptian mobile",
      ),
    ],
    fields: Object.entries(fields).map(([id, n]) =>
      row(id, ...n, {
        required: ["doctor", "donors", "relationship"].includes(id),
      }),
    ),
    priorities: [
      row("emergency", "طارئ", "Emergency", { rank: 1, mode: "urgent" }),
      row("urgent", "خلال 24 ساعة", "Within 24 hours", {
        rank: 2,
        mode: "normal",
      }),
      row("scheduled", "عملية بموعد", "Scheduled surgery", {
        rank: 3,
        mode: "date",
      }),
      row("normal", "عادي", "Routine", { rank: 4, mode: "normal" }),
    ],
    units: [row("unit", "وحدة", "Units")],
    hospitals: [],
    docs: [
      row("order", "طلب الطبيب المختوم", "Stamped doctor’s request", {
        required: false,
      }),
    ],
    messages: [
      row(
        "follow",
        "نتواصل معك لمتابعة الطلب {ref}",
        "We are following up on request {ref}",
      ),
    ],
    templates: [row("receipt", "", "")],
  };
}
