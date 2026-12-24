// Donor sign-up on the site: general standby, or for one request via #donate/12.
import "./client-pay.css";
export function donateForm({ t, esc, ref = "" }) {
  const pick = (name, label, options) =>
    `<label>${label}<select name="${name}" required><option value="">—</option>${options.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>`;
  const unknown = t("لا أعرف", "I don't know");
  const today = new Date().toLocaleDateString("en-CA");
  return `<div class="donate"><h1>${t("التبرع بالدم", "Donate blood")}</h1>
  <p>${ref ? t(`تسجيلك مرتبط بالطلب <bdi dir="ltr">AK-${ref}</bdi>. سنتواصل معك لترتيب التبرع.`, `You are signing up for request AK-${ref}. We will contact you to arrange the donation.`) : t("سجّل بياناتك في قائمة المتبرعين، ونتواصل معك عند الحاجة لفصيلتك.", "Join the donor list and we will contact you when your blood type is needed.")}</p>
  <form data-act="donate">
  <label>${t("الاسم", "Name")}<input name="name" required maxlength="90" autocomplete="name"></label>
  <label>${t("رقم الهاتف", "Phone")}<input name="phone" type="tel" dir="ltr" required maxlength="32" autocomplete="tel"></label>
  <div class="pair">${pick("abo", t("الفصيلة", "Blood group"), [["A", "A"], ["B", "B"], ["AB", "AB"], ["O", "O"], ["?", unknown]])}
  ${pick("rh", t("العامل الريسوسي", "Rh factor"), [["+", t("موجب +", "Positive +")], ["-", t("سالب −", "Negative −")], ["?", unknown]])}</div>
  <label>${t("المدينة", "City")}<input name="city" required maxlength="90" autocomplete="address-level2"></label>
  <label>${t("تاريخ آخر تبرع (اختياري)", "Last donation date (optional)")}<input name="last" type="date" min="1940-01-01" max="${today}"></label>
  ${ref ? `<input type="hidden" name="ref" value="${esc(ref)}">` : `<label class="wide">${t("رقم طلب معين (اختياري)", "A specific request number (optional)")}<input name="ref" dir="ltr" maxlength="20" placeholder="AK-12" autocomplete="off"></label>`}
  <label class="tick"><input type="checkbox" name="adult" value="yes" required><span>${t("أتممت 18 سنة.", "I am 18 or older.")}</span></label>
  <label class="tick"><input type="checkbox" name="consent" value="yes" required><span>${t("أوافق على حفظ بياناتي والتواصل معي بشأن التبرع، ومشاركة اسمي وهاتفي وفصيلتي مع مركز الدم الذي سأتبرع فيه.", "I agree to my details being stored, to being contacted about donating, and to my name, phone and blood type being shared with the center where I donate.")}</span></label>
  <p class="small">${t("المركز هو من يقرر أهلية التبرع بعد الكشف. ويمكنك طلب إيقاف التواصل في أي وقت.", "The center decides eligibility after its own check. You can ask us to stop contacting you at any time.")}</p>
  <button>${t("سجّلني متبرعًا", "Sign me up")}</button></form></div>`;
}
export const donateThanks = ({ t }) =>
  `<div class="donate"><h1>${t("شكرًا لك", "Thank you")}</h1><p>${t("تم تسجيلك في قائمة المتبرعين. سيتواصل معك المنسق على الهاتف الذي سجلته.", "You are on the donor list. A coordinator will contact you on the phone number you gave.")}</p><p><a class="cta" href="#home">${t("العودة إلى الرئيسية", "Back to home")}</a></p></div>`;
// Families often bring their own donors: a ready message they can forward.
export function inviteLink({ t, id, status, site }) {
  if (!["waiting", "accepted", "declined"].includes(status)) return "";
  const text = t(`نحتاج متبرعين بالدم للطلب AK-${id}. للتسجيل: ${site}/#donate/${id}`, `Blood donors are needed for request AK-${id}. Sign up: ${site}/#donate/${id}`);
  return `<a class="invite" target="_blank" rel="noreferrer" href="https://wa.me/?text=${encodeURIComponent(text)}">${t("أرسل رابط التبرع لمعارفك", "Send friends the donation link")} ↗</a>`;
}
