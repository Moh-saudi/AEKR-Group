// The client's side of paying the coordination fee: what is due, how to pay it,
// and telling us it was paid. Plain markup; main.js handles the submit.
import "./client-pay.css";
export function payBox(c, { t, esc, id = 0, contact = "" }) {
  if (!c) return "";
  const money = (n) => (n / 100).toLocaleString(document.documentElement.lang === "en" ? "en-EG" : "ar-EG") + " " + t("ج.م", "EGP");
  const head = `<div class="payHead"><span>${t("رسوم التنسيق", "Coordination fee")}</span><strong>${money(c.fee)}</strong></div>`;
  const box = (tone, text, more = "") => `<div class="payBox ${tone}">${head}<p>${text}</p>${more}</div>`;
  if (c.paid >= c.fee) return box("good", t("تم استلام الرسوم. شكرًا لك.", "Fee received. Thank you."));
  if (!c.due) return box("", t("لا تدفع الآن. يفتح الدفع هنا بعد موافقة المركز.", "Nothing to pay yet. Payment opens here once a center accepts."));
  if (c.remaining <= 0) return box("wait", t("وصلنا بلاغ الدفع، ونراجعه الآن.", "We have your payment details and are checking them."));
  const w = c.ways || {};
  const report = (method, target, label, note) => `<details name="pay"><summary>${label}</summary>
    <p>${note}</p><b class="payTo" dir="ltr">${esc(target)}</b>
    <form data-act="payFee" data-id="${id}"><input type="hidden" name="method" value="${method}">
    <label>${t("رقم العملية بعد التحويل", "Reference after the transfer")}<input name="reference" required maxlength="64" dir="ltr" autocomplete="off"></label>
    <button>${t("أرسلت المبلغ", "I sent the payment")}</button></form></details>`;
  const send = t(`حوّل ${money(c.remaining)} إلى:`, `Send ${money(c.remaining)} to:`);
  const ways =
    (w.instapay ? report("instapay", w.instapay, t("إنستاباي", "InstaPay"), send) : "") +
    (w.wallet ? report("wallet", "0" + w.wallet.replace(/^20/, ""), t("محفظة إلكترونية", "Mobile wallet"), send) : "") +
    (w.cash
      ? `<details name="pay" ${c.method === "cash" ? "open" : ""}><summary>${t("نقدي", "Cash")}</summary><p>${esc(w.cash)}</p>${
          c.method === "cash"
            ? `<p class="payChosen">${t("سجلنا اختيارك للدفع النقدي.", "Your choice to pay in cash is recorded.")}</p>`
            : `<form data-act="payFee" data-id="${id}"><input type="hidden" name="method" value="cash"><button>${t("سأدفع نقدًا", "I will pay in cash")}</button></form>`
        }</details>`
      : "");
  return box(
    c.rejected ? "bad" : "due",
    c.rejected
      ? t("لم نتمكن من مطابقة آخر عملية. راجع رقمها وأرسله من جديد، أو تواصل معنا.", "We could not match your last payment. Check the reference and send it again, or contact us.")
      : t("وافق المركز على طلبك. اختر طريقة الدفع.", "A center accepted your request. Choose how to pay."),
    `<div class="payWays">${ways || contact}</div>`,
  );
}
export function findForm({ t, form, input }) {
  return `<div class="auth"><div><h1>${t("متابعة طلب دم", "Track a blood request")}</h1><p>${t("اكتب رقم الطلب والهاتف المسجل عليه.", "Enter the request number and the phone on it.")}</p>${form(
    "findOrder",
    input("ref", t("رقم الطلب", "Request number"), "text", 'dir="ltr" placeholder="AK-12" autocomplete="off"') +
      input("phone", t("رقم الهاتف", "Phone"), "tel", 'dir="ltr" autocomplete="tel"'),
    t("عرض الطلب", "Show request"),
  )}</div></div>`;
}
