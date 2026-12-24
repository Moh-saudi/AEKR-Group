import { labels, checks, events, stages } from "./workflow-schema.mjs";
import { english, tr, localTopic } from "./language.js";
import { story, stories } from "./story.js";
import "@fontsource-variable/cairo";
import "@fontsource-variable/manrope";
import "./style.css";
import { home, stopSlides, bindContact } from "./home.js";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import "./portal.css";
import "./finish.css";
import { payBox, findForm } from "./client-pay.js";
import { donateForm, donateThanks, inviteLink } from "./donate.js";
import {partnerPanel, prepareLogo, logoPreview} from "./partners.js";
import {testimonialPanel, preparePhoto, photoPreview} from "./testimonials.js";
import { enterStep } from "./app.js";
import { userDirectory, applyUserFilter, bindUserDirectory } from "./users.js";
import "./forms.css";
localStorage.removeItem("aekrDemo");
bindContact(() => api("whatsapp"), (d) => api("inquire", d));
document.addEventListener("change", logoPreview);
document.addEventListener("change", photoPreview);
const main = document.querySelector("main"),
  account = document.querySelector("#account"),
  notice = document.querySelector("#notice");
const native = Capacitor.isNativePlatform();
const endpoint = native
  ? import.meta.env.VITE_API_ORIGIN || "http://127.0.0.1:5190"
  : "";
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const page = () => location.hash.slice(1) || "home";
const money = (n) => (n / 100).toFixed(2);
const time = (s) =>
  new Date(s.replace(" ", "T") + "Z").toLocaleString(
    english ? "en-EG" : "ar-EG",
    {
      dateStyle: "short",
      timeStyle: "short",
    },
  );
const statuses = {
  waiting: `${tr("بانتظار رد المركز")}`,
  accepted: `${tr("وافق المركز")}`,
  declined: `${tr("تعذّر التوفير")}`,
  done: `${tr("اكتمل التنسيق")}`,
  cancelled: `${tr("ملغي")}`,
  pending: `${tr("قيد المراجعة")}`,
  approved: `${tr("معتمدة")}`,
  rejected: `${tr("مرفوضة")}`,
};
const roles = {
  member: `${tr("مستخدم")}`,
  coordinator: `${tr("منسق")}`,
  bank: `${tr("موظف مركز")}`,
  finance: `${tr("محاسب")}`,
  admin: `${tr("مدير")}`,
};
const direction = {
  in: `${tr("من المركز للشركة")}`,
  out: `${tr("من الشركة للمركز")}`,
};
const input = (name, title, type = "text", extra = "") =>
  `<label>${title}<input type="${type}" name="${name}" required maxlength="128" ${extra}></label>`;
const list = (name, title, values, selected) =>
  `<label>${title}<select name="${name}" required>${Object.entries(values)
    .map(
      ([v, t]) =>
        `<option value="${esc(v)}" ${String(selected) === v ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("")}</select></label>`;
const form = (act, body, label, id = 0, version = 0, disabled = false) =>
  `<form data-act="${act}" data-id="${id}" data-version="${version}">${body}<button ${disabled ? "disabled" : ""}>${label}</button></form>`;
const button = (act, title, id, version) => form(act, "", title, id, version);
const block = (title, contents) =>
  `<details><summary>${title}</summary>${contents}</details>`;
const empty = `<p class="empty">${tr("لا توجد سجلات حاليًا")}</p>`;
const metric = (n, t) => `<div><strong>${n}</strong>${t}</div>`;
const pass = input(
  "password",
  `${tr("كلمة المرور")}`,
  "password",
  'minlength="12"',
);
const identity =
  input("name", `${tr("الاسم")}`) +
  input("email", `${tr("البريد الإلكتروني")}`, "email") +
  pass;
let db,
  me,
  revision = 0,
  returnPage = "",
  busy = false,
  timeout;
function notify(msg) {
  notice.hidden = false;
  notice.textContent = msg;
  clearTimeout(timeout);
  timeout = setTimeout(() => (notice.hidden = true), 5200);
}

class PreviewExpired extends Error {}
function renewPreview() {
  if (document.getElementById("renewPreview")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "renewPreview";
  const text = (ar, en) => english ? en : ar;
  dialog.innerHTML = `<form>
    <h2>${text("تجديد المعاينة", "Renew preview")}</h2>
    <p>${text("أدخل رمز المعاينة للمتابعة. ستبقى بيانات النموذج في هذه الصفحة.", "Enter your preview code to continue. Your form stays on this page.")}</p>
    <label>${text("رمز المعاينة", "Preview code")}<input required name="code" type="password" dir="ltr" autocomplete="current-password"></label>
    <p role="alert"></p>
    <button>${text("متابعة", "Continue")}</button>
    <button type="button">${text("إلغاء", "Cancel")}</button>
  </form>`;
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('[type="button"]').onclick = () => dialog.close();
  dialog.querySelector("form").onsubmit = async event => {
    event.preventDefault();
    const form = event.target;
    const alert = form.querySelector("[role=alert]");
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      await fetch("/unlock", {method:"POST", body:new FormData(form), redirect:"manual"});
      const check = await fetch("/api/me", { cache:"no-store" });
      if (check.status === 401) {
        alert.textContent = text("تعذر فتح المعاينة. تحقق من الرمز وحاول مجددًا.", "Check your preview code and try again.");
        return;
      }
      if (!check.ok) throw Error();
      dialog.close();
      if (main.querySelector("#refresh")) await render();
      else notify(text("تم تجديد المعاينة. راجع البيانات وأعد الإرسال.", "Preview renewed. Review and submit again."));
    } catch {
      alert.textContent = tr("تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة");
    } finally {
      submit.disabled = false;
    }
  };
  dialog.showModal();
}

async function api(path, body) {
  const url = endpoint + "/api/" + path,
    headers = {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (sessionStorage.aekrKey || ""),
    },
    method = body ? "POST" : "GET";
  let data, status;
  try {
    if (native) {
      const r = await CapacitorHttp.request({
        url,
        headers,
        method,
        data: body,
        connectTimeout: 8000,
        readTimeout: 10000,
      });
      data = r.data;
      status = r.status;
    } else {
      const r = await fetch(url, {
        headers,
        method,

        body: body ? JSON.stringify(body) : undefined,
        signal: globalThis.AbortSignal?.timeout?.(12000),
      });
      status = r.status;
      data = status === 401 && r.headers.get("content-type")?.includes("text/html")
        ? { code: "preview_required" } : await r.json();
    }
  } catch {
    throw Error(
      `${tr("تعذر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة")}.`,
    );
  }
  if (status === 401 && data?.code === "preview_required")
    throw new PreviewExpired(english ? "Enter your preview code to continue." : "أدخل رمز المعاينة للمتابعة.");
  if (status === 401 && path !== "login") {
    sessionStorage.removeItem("aekrKey");
    me = null;
  }
  if (status >= 400) throw Error(tr(data.error) || `${tr("تعذر إتمام الطلب")}`);
  return data;
}
const bankName = (id) => esc(db.banks.find((b) => b.id === id)?.name);
const bankOptions = (omit = 0) =>
  Object.fromEntries(
    db.banks
      .filter((b) => b.active && b.id !== omit)
      .map((b) => [b.id, b.name + " · " + b.city]),
  );
const is = (...r) => r.includes(me?.role);
const canRequest = () => is("member", "coordinator", "admin");
function profile() {
  account.innerHTML = me
    ? '<a href="#account">' + esc(me.name) + "</a>"
    : `<a href="#login">${tr("تسجيل الدخول")}</a>`;
}
function login(signup = false) {
  return `<div class="auth"><div><h1>${signup ? `${tr("إنشاء حساب")}` : `${tr("تسجيل الدخول")}`}</h1>${form(signup ? "register" : "login", signup ? identity : input("email", `${tr("البريد الإلكتروني")}`, "email") + pass, signup ? `${tr("إنشاء حساب")}` : `${tr("دخول")}`)}<div class="authLinks"><a href="#${signup ? "login" : "signup"}">${signup ? `${tr("عندي حساب بالفعل")}` : `${tr("مستخدم جديد؟ إنشاء حساب")}`}</a> <a href="#find">${sayBlood("متابعة طلب دم برقم الطلب", "Track a blood request by number")}</a></div></div></div>`;
}
const auditLabels = {
  config: ["إعدادات الطلب", "Request settings"],
  case: ["متابعة الطلب", "Request update"],
  document: ["تنزيل مرفق", "Attachment download"],
  saveProduct: ["حفظ نوع", "Save component"],
  addOption: ["إضافة مواصفة", "Add specification"],
  toggleOption: ["تغيير حالة مواصفة", "Toggle specification"],
  toggleProduct: ["تغيير حالة نوع", "Toggle component"],
  register: ["تسجيل حساب", "Registration"],
  password: ["تغيير كلمة المرور", "Password change"],
  inquiry: ["استفسار", "Inquiry"],
  resolve: ["متابعة استفسار", "Inquiry follow-up"],
  user: ["إضافة مستخدم", "User added"],
  toggleUser: ["تغيير حالة المستخدم", "User status change"],
  role: ["تعديل الدور", "Role change"],
  bank: ["حفظ اتفاق مركز", "Center agreement saved"],
  toggleBank: ["تغيير حالة المركز", "Center status change"],
  request: ["طلب دم", "Blood request"],
  pay: ["تسجيل دفعة", "Payment recorded"],
  approve: ["اعتماد دفعة", "Payment approved"],
  reject: ["رفض دفعة", "Payment rejected"],
  route: ["تحويل طلب", "Request transferred"],
  accept: ["قبول طلب", "Request accepted"],
  decline: ["تعذّر التوفير", "Unavailable"],
  finish: ["إتمام التنسيق", "Coordination completed"],
  cancel: ["إلغاء الطلب", "Request canceled"],
  addPartner: ["إضافة شريك","Partner added"],
  deletePartner: ["حذف شريك","Partner removed"],
  addTestimonial: ["إضافة تجربة عميل", "Client story added"],
  toggleTestimonial: ["إظهار أو إخفاء تجربة", "Client story visibility"],
  deleteTestimonial: ["حذف تجربة عميل", "Client story removed"],
  setWhatsApp: ["تغيير رقم واتساب", "WhatsApp number changed"],
  editUser: ["تعديل بيانات حساب", "Account edited"],
  resetPassword: ["إعادة تعيين كلمة مرور", "Password reset"],
  endSessions: ["تسجيل خروج من كل الأجهزة", "Signed out everywhere"],
};
function admin() {
  return (
    `<h1>${tr("إدارة المستخدمين")}</h1><div class="metrics">` +
    metric(db.users.filter((x) => x.active).length, `${tr("حساب نشط")}`) +
    metric(db.banks.length, `${tr("مركز")}`) +
    metric(
      db.inquiries.filter((x) => !x.done).length,
      `${tr("استفسار مفتوح")}`,
    ) +
    "</div>" +
    userDirectory({ db, me, tr, esc, roles, form, input, list, block, button, bankName, bankOptions, time }) +
    `<h2>${tr("إعدادات التواصل")}</h2>` +
    form(
      "setWhatsApp",
      input(
        "number",
        `${tr("رقم واتساب الإدارة")}`,
        "tel",
        'dir="ltr" value="+' + esc(db.whatsapp) + '"',
      ),
      `${tr("حفظ رقم واتساب")}`,
    ) +
    `<h2>${tr("طلبات التواصل")}</h2>` +
    (db.inquiries
      .map(
        (i) =>
          `<article><strong>${esc(localTopic(i.service))}</strong>${i.email ? esc(i.name) + " · " + esc(i.email) : `${tr("زائر غير مسجل")}`} · ${time(i.created)}${i.done ? `${tr("تمت المتابعة")}` : button("resolve", `${tr("تمت المتابعة")}`, i.id)}</article>`,
      )
      .join("") || empty) +
    block(
      `${tr("آخر ٢٠٠ إجراء")}`,
      db.audit
        .map(
          (x) =>
            `<article>${time(x.created)} · ${tr("مستخدم")} #${x.actor} <bdi>${esc(auditLabels[x.act]?.[english ? 1 : 0] || x.act)} #${x.target} ${esc(roles[x.detail] || x.detail)}</bdi></article>`,
        )
        .join("") || empty,
    )
  );
}
function bankForm(b = {}) {
  const val = (v) => 'value="' + esc(v) + '"';
  return form(
    "bank",
    input("name", `${tr("اسم المركز")}`, "text", val(b.name)) +
      input("city", `${tr("المدينة")}`, "text", val(b.city)) +
      `<label>${tr("تواصل المركز")}<input name="contact" maxlength="60" ${val(b.contact)}></label>` +
      list("direction", `${tr("اتجاه الرسوم")}`, direction, b.direction) +
      input(
        "fee",
        `${tr("رسوم الطلب بالجنيه")}`,
        "number",
        'step=".01" min="0" ' + val(money(b.fee || 0)),
      ),
    `${tr("حفظ الاتفاق")}`,
    b.id,
  );
}
function centers() {
  return (
    (is("admin") ? block(`${tr("إضافة مركز واتفاق مالي")}`, bankForm()) : "") +
    block(
      `${tr("المراكز واتفاقاتها")}`,
      db.banks
        .map(
          (b) =>
            `<article><strong>${esc(b.name)} · ${esc(b.city)}</strong>${b.active ? `${tr("نشط")}` : `${tr("متوقف")}`} ${esc(b.contact)} ${b.direction ? direction[b.direction] + " · " + money(b.fee) + ` ${tr("ج.م")}` : ""}${is("admin") ? button("toggleBank", b.active ? `${tr("إيقاف")}` : `${tr("تفعيل")}`, b.id) + block(`${tr("تعديل الاتفاق للطلبات الجديدة")}`, bankForm(b)) : ""}</article>`,
        )
        .join("") || empty,
    )
  );
}
const sayBlood = (ar, en) => (english ? en : ar);
const productName = (p) => (english ? p.en : p.ar);
function productAdmin() {
  const names = (p = {}) =>
    input(
      "ar",
      "الاسم بالعربية",
      "text",
      'dir="rtl" value="' + esc(p.ar || "") + '"',
    ) +
    input(
      "en",
      "English name",
      "text",
      'dir="ltr" value="' + esc(p.en || "") + '"',
    );
  const editor = (p = {}) =>
    form(
      "saveProduct",
      names(p) +
        `<label>${sayBlood("كميات سريعة بالوحدات، افصل بفاصلة (اختياري)", "Unit shortcuts, comma-separated (optional)")}<input name="presets" dir="ltr" value="${esc(p.presets || "")}"></label>`,
      p.id ? tr("تحديث") : sayBlood("إضافة نوع", "Add type"),
      p.id,
      p.version,
    );
  const toggle = (p, act) =>
    button(
      act,
      p.active
        ? sayBlood("حذف من القائمة", "Remove from list")
        : sayBlood("استعادة", "Restore"),
      p.id,
      p.active,
    );
  return (
    `<h1>${sayBlood("الدم ومشتقاته", "Blood components")}</h1>
 <p>${sayBlood("الحذف يخفي الاختيار من الطلبات الجديدة ويحتفظ بسجل الطلبات السابقة. أضف المواصفات داخل كل نوع.", "Removal hides choices on new requests while preserving existing orders. Add specifications under each type.")}</p>` +
    block(sayBlood("إضافة نوع جديد", "New component"), editor()) +
    db.products
      .map((p) =>
        block(
          esc(productName(p)) +
            (p.active ? "" : sayBlood(" — محذوف", " — Removed")),
          toggle(p, "toggleProduct") +
            (p.active
              ? editor(p) +
                `<h3>${sayBlood("المواصفات الاختيارية", "Optional specifications")}</h3>` +
                p.options
                  .map(
                    (o) =>
                      `<article>${esc(o.ar)} · ${esc(o.en)}${toggle(o, "toggleOption")}</article>`,
                  )
                  .join("") +
                form(
                  "addOption",
                  `<input type="hidden" name="parent" value="${p.id}">` +
                    names(),
                  sayBlood("إضافة مواصفة", "Add specification"),
                )
              : ""),
        ),
      )
      .join("")
  );
}
const coreName = (k) => productName(db.config.core.find((r) => r.id === k));
function productFields() {
  const choices = db.products.filter((p) => p.active);
  if (!choices.length)
    return `<p role="status">${sayBlood("لا توجد أنواع متاحة حاليًا", "No components are currently available")}</p>`;
  return `<fieldset class="components"><legend>${esc(coreName("product"))}</legend>
 ${choices.map((p) => `<label><input type="radio" required name="product" value="${p.id}"><span>${esc(productName(p))}</span></label>`).join("")}</fieldset>
 <div class="variantFields"></div>`;
}
main.addEventListener("change", (e) => {
  if (!e.target.matches('form[data-act="request"] input[name="product"]'))
    return;
  const f = e.target.form,
    p = db.products.find((x) => x.id === Number(e.target.value));
  const opts = p.options.filter((o) => o.active);
  f.querySelector(".variantFields").innerHTML =
    `<input type="hidden" name="productVersion" value="${p.version}">` +
    (opts.length
      ? `<fieldset class="components spec"><legend>${sayBlood("اختر المواصفات كما وردت في طلب الطبيب", "Only select specifications on the doctor’s request")}</legend>${opts.map((o) => `<label><input type="checkbox" name="variants" value="${o.id}"><span>${esc(productName(o))}</span></label>`).join("")}</fieldset>`
      : "");
  f.elements.units.value = "";
  f.querySelector(".unitChoices").innerHTML = p.presets
    ? p.presets
        .split(",")
        .map((n) => `<button type="button" data-units="${n}">${n}</button>`)
        .join("")
    : "";
});
main.addEventListener("click", (e) => {
  const b = e.target.closest("[data-units],[data-step]");
  if (!b) return;
  const field = b.form.elements.units;
  field.value =
    b.dataset.units ||
    Math.min(999, Math.max(1, Number(field.value) + Number(b.dataset.step)));
});

const refKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
const unassigned = () =>
  sayBlood("بانتظار تعيين مركز", "Awaiting center assignment");
const bi = (pair) => pair?.[english ? 1 : 0] || "";
const hiddenField = (k, v) =>
  `<input type="hidden" name="${k}" value="${esc(v)}">`;
const mapped = (arr) =>
  Object.fromEntries(arr.map((r) => [r.id, productName(r)]));
function configure() {
  const t = sayBlood,
    c = db.config;
  return (
    `<h1>${t("إعدادات طلب الدم", "Blood request settings")}</h1><p>${t("تسري التغييرات على الطلبات الجديدة. تبقى بيانات الطلبات السابقة كما سُجّلت.", "Changes apply to new requests. Existing orders retain their original details.")}</p>
<a class="cta" href="#products">${t("الأنواع والمواصفات والكميات", "Components, specifications and quantities")}</a> <a href="#banks">${t("المراكز والاتفاقيات", "Centers and agreements")} ↗</a>` +
    Object.entries(labels)
      .map(([k, title]) => {
        const base = (r) =>
          hiddenField("group", k) + hiddenField("item", r.id || "");
        const editor = (r) =>
          form(
            "config",
            base(r) +
              ["ar", "en"]
                .map(
                  (l) =>
                    `<label>${l === "ar" ? "العربية" : "English"}<input name="${l}" dir="${l === "ar" ? "rtl" : "ltr"}" maxlength="${k === "messages" ? 400 : 120}" value="${esc(r[l])}" ${k === "templates" ? "" : "required"}></label>`,
                )
                .join("") +
              (["fields", "docs"].includes(k)
                ? list(
                    "required",
                    t("الإلزام", "Requirement"),
                    {
                      no: t("اختياري", "Optional"),
                      yes: t("مطلوب", "Required"),
                    },
                    r.required ? "yes" : "no",
                  )
                : "") +
              (k === "priorities"
                ? input(
                    "rank",
                    t("الترتيب", "Rank"),
                    "number",
                    `min="1" max="99" value="${r.rank || 5}"`,
                  ) +
                  list(
                    "mode",
                    t("السلوك", "Behavior"),
                    {
                      normal: t("عادي", "Standard"),
                      date: t("موعد محدد", "Appointment"),
                      urgent: t("تنبيه طوارئ", "Emergency notice"),
                    },
                    r.mode,
                  )
                : ""),
            r.id ? t("حفظ", "Save") : t("إضافة", "Add"),
            0,
            c.version,
          );
        return block(
          bi(title),
          (k === "messages"
            ? "<p>" +
              t(
                "استخدم {ref} لرقم الطلب فقط.",
                "Use {ref} for the request reference only.",
              ) +
              "</p>"
            : "") +
            (k === "templates"
              ? "<p>" +
                t(
                  "أدخل اسم القالب المعتمد لكل لغة. اتركه فارغًا لاستخدام إعداد الخادم.",
                  "Use approved template names. Leave blank for server defaults.",
                ) +
                "</p>"
              : "") +
            c[k]
              .map(
                (r) =>
                  `<div class="cfg">${editor(r)}${["messages", "templates", "core"].includes(k) ? "" : form("config", base(r) + hiddenField("toggle", "1"), r.active ? t("إخفاء", "Hide") : t("استعادة", "Restore"), 0, c.version)}</div>`,
              )
              .join("") +
            (["messages", "templates", "core"].includes(k)
              ? ""
              : block(t("إضافة بند", "Add entry"), editor({}))),
        );
      })
      .join("")
  );
}
const yesNo = () => ({
  yes: sayBlood("نعم", "Yes"),
  no: sayBlood("لا", "No"),
  unknown: sayBlood("غير معلوم", "Unknown"),
});
function newOrder() {
  const c = db.config,
    t = sayBlood;
  const steps = [
    t("الاحتياج", "Component"),
    t("بيانات المريض", "Patient"),
    t("الاستعجال", "Priority"),
    t("العينة والمتبرعون", "Sample & donors"),
    t("التواصل", "Contact"),
    t("المراجعة", "Review"),
  ];
  const options = (name, title, values, required = true) =>
    `<label>${esc(title)}${required ? " *" : ""}<select name="${name}" ${required ? "required" : ""}><option value="">—</option>${Object.entries(
      values,
    )
      .map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`)
      .join("")}</select></label>`;
  const field = (k) => {
    const r = c.fields.find((x) => x.id === k);
    if (!r) return "";
    if (["sample", "delivered", "donors"].includes(k))
      return options(k, productName(r), yesNo(), r.required);
    return `<label>${esc(productName(r))}${r.required ? " *" : ""}<input name="${k}" ${r.required ? "required" : ""} maxlength="${k === "diagnosis" ? 500 : 90}" ${["age", "donorCount"].includes(k) ? 'type="number" max="999" min="' + (k === "age" ? 0 : 1) + '"' : k === "backup" ? 'type="tel" dir="ltr"' : 'type="text"'}></label>`;
  };
  const upload = (r) =>
    `<label>${esc(productName(r))}${r.required ? " *" : ""}<input type="file" accept="image/png,image/jpeg,application/pdf" name="file_${r.id}" ${r.required ? "required" : ""}></label>`;
  return `<div class="intake"><h1>${t("طلب الدم ومشتقاته", "Request blood or components")}</h1>
<p>${t("انقل البيانات من طلب الطبيب. الحقول المعلّمة بنجمة مطلوبة. لا يضمن الطلب التوافر.", "Use the doctor’s request. Required fields are marked with an asterisk. Availability is not guaranteed.")}</p>
<ol>${steps.map((s, i) => `<li ${i === 0 ? 'aria-current="step"' : ""}>${i + 1} · ${s}</li>`).join("")}</ol>
<div class="stepMeter" style="--done:${1 / steps.length}"><p aria-live="polite">${english ? "Step" : "الخطوة"} <b>1</b> ${english ? "of" : "من"} ${steps.length} · <span>${steps[0]}</span></p><i></i></div>
<form data-act="request" novalidate>${hiddenField("key", refKey())}${hiddenField("configVersion", c.version)}
${is("admin", "coordinator") ? `<div class="staffSource">${options("source", t("مصدر الطلب (يظهر لفريق العمل فقط)", "Request source (team only)"), { phone: t("مكالمة هاتفية", "Phone call"), whatsapp: t("واتساب", "WhatsApp"), visit: t("زيارة", "Visit"), email: t("بريد إلكتروني", "Email"), web: t("الموقع", "Website") }).replace('value="phone"', 'value="phone" selected')}</div>` : ""}
<div class="intakeStep">${productFields()}
<div class="duo">${options("abo", coreName("abo"), { A: "A", B: "B", AB: "AB", O: "O", "?": t("غير معلوم", "Unknown") })}${options("rh", coreName("rh"), { "+": t("موجب +", "Positive +"), "-": t("سالب −", "Negative −"), "?": t("غير معلوم", "Unknown") })}</div>
${list("unit", esc(coreName("unit")), mapped(c.units))}
<div class="quantity"><label for="unitCount">${esc(coreName("units"))} *</label><div dir="ltr"><button type="button" aria-label="${t("تقليل", "Decrease")}" data-step="-1">−</button><input id="unitCount" required name="units" type="number" min="1" max="999"><button type="button" aria-label="${t("زيادة", "Increase")}" data-step="1">+</button></div><div class="unitChoices" dir="ltr"></div></div></div>
<div class="intakeStep" hidden>${field("patient")}${field("age") ? '<div class="duo">' + field("age") + list("ageUnit", t("وحدة العمر", "Age unit"), { years: t("سنة", "Years"), months: t("شهر", "Months"), days: t("يوم", "Days") }) + "</div>" : ""}
${field("diagnosis")}${field("region")}${field("city")}
${input("hospital", esc(coreName("hospital")) + " *", "text", 'list="hospitalNames"')}<datalist id="hospitalNames">${c.hospitals.map((h) => `<option value="${esc(productName(h))}"></option>`).join("")}</datalist>
${field("department")}${field("doctor")}${c.fields
    .filter((r) => r.extra)
    .map((r) => field(r.id))
    .join("")}
${c.docs.length ? `<small>${t("صورة JPG أو PNG أو ملف PDF. حتى ٣ م.ب للملف و٦ م.ب إجمالًا.", "JPG, PNG or PDF. Up to 3 MB per file, 6 MB total.")}</small>` : ""}${c.docs.map(upload).join("")}</div>
<div class="intakeStep" hidden>${options("priority", coreName("priority"), mapped(c.priorities.sort((a, b) => a.rank - b.rank)))}<p role="alert" class="requestHint" hidden>${t("في الطوارئ تواصل فورًا مع المستشفى أو خدمات الطوارئ. لا تنتظر رد المنصة.", "Contact the hospital or emergency services immediately. Do not wait for this platform.")}</p>
<label hidden>${t("موعد العملية بتوقيت المستشفى", "Appointment in hospital local time")}<input name="appointment" type="datetime-local" required disabled></label></div>
<div class="intakeStep" hidden>${field("sample")}${field("delivered")}${field("donors")}${field("donorCount")}<p>${t("يتولى المركز مراجعة متطلبات التوافق.", "The center reviews compatibility requirements.")}</p></div>
<div class="intakeStep" hidden>${options("requester", coreName("requester"), { self: t("المريض", "Patient"), family: t("من الأسرة", "Family member") })}${field("relationship")}${field("contactName")}
<label>${esc(coreName("phone"))} *<input type="tel" dir="ltr" autocomplete="tel" name="phone" maxlength="32" required></label>${field("backup")}
<label class="permission"><input type="checkbox" name="consent" value="yes">${t("أوافق على المتابعة عبر واتساب.", "I agree to WhatsApp follow-up.")}</label></div>
<div class="intakeStep" hidden><div class="recap"></div>${db.fee ? `<p class="feeNote">${t(`رسوم التنسيق ${(db.fee / 100).toLocaleString("ar-EG")} ج.م، تُدفع بعد موافقة المركز فقط.`, `Coordination fee: ${(db.fee / 100).toLocaleString("en-EG")} EGP, paid only after a center accepts.`)}</p>` : ""}<label class="permission"><input type="checkbox" name="privacy" value="yes" required>${t("أؤكد أنني مخوّل بتقديم البيانات وأوافق على حفظها ومراجعة الإدارة والمنسّق للمستندات ومشاركة تفاصيل التنسيق اللازمة مع المركز.", "I am authorized to submit these details and agree to storage, document review by administrators and coordinators, and sharing necessary coordination details with the center.")}</label></div>
<div class="stepNav"><button type="button" data-back hidden>${t("السابق", "Back")}</button><button type="submit" ${db.products.some((p) => p.active) ? "" : "disabled"}>${tr("التالي")}</button></div></form></div>`;
}
function condition(f) {
  const mode = db.config.priorities.find(
    (p) => p.id === f.elements.priority.value,
  )?.mode;
  f.querySelector("[role=alert]").hidden = mode !== "urgent";
  for (const [name, visible] of Object.entries({
    appointment: mode === "date",
    relationship: f.elements.requester.value === "family",
    donorCount: f.elements.donors?.value === "yes",
    delivered: f.elements.sample?.value === "yes",
  })) {
    const el = f.elements[name];
    if (el) {
      el.disabled = el.parentElement.hidden = !visible;
      if (!visible) el.value = "";
    }
  }
}
function review(f) {
  f.querySelector(".recap").innerHTML = [...f.querySelectorAll("input,select")]
    .filter(
      (el) =>
        el.name &&
        !el.disabled &&
        el.type !== "hidden" &&
        el.name !== "privacy" &&
        el.value &&
        (!["radio", "checkbox"].includes(el.type) || el.checked),
    )
    .map((el) => {
      const name =
        el.closest("fieldset")?.querySelector("legend")?.textContent ||
        el.labels?.[0]?.firstChild.textContent;
      const value =
        el.type === "file"
          ? el.files[0].name
          : el.tagName === "SELECT"
            ? el.selectedOptions[0].textContent
            : el.type === "radio" || el.type === "checkbox"
              ? el.labels[0].textContent
              : el.value;
      return `<div><small>${esc(name)}</small><strong>${esc(value)}</strong></div>`;
    })
    .join("");
}
async function encodeFiles(f, data) {
  data.files = {};
  let total = 0;
  for (const el of f.querySelectorAll("input[type=file]")) {
    const file = el.files[0];
    if (!file) continue;
    if (file.size > 3145728 || (total += file.size) > 6291456)
      throw Error(sayBlood("حجم الملف كبير", "Attachment too large"));
    const encoded = await new Promise((ok, fail) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result.split(",")[1]);
      reader.onerror = fail;
      reader.readAsDataURL(file);
    });
    if (el.name === "file") data.file = encoded;
    else data.files[el.name.slice(5)] = encoded;
    if (el.name !== "file") delete data[el.name];
  }
}
function caseAction(o, k, body = "", label = bi(stages[k] || events[k])) {
  return form("case", hiddenField("kind", k) + body, label, o.id, o.version);
}
function casePanel(o, ops) {
  const x = o.case;
  if (!x) return "";
  const t = sayBlood;
  let content = `<div class="caseLine"><b>${esc(productName(x.priority))}</b> · ${bi(stages[x.stage])} ${esc(x.appointment?.replace("T", " "))} · ${Math.max(0, Math.floor((Date.now() - Date.parse(o.created.replace(" ", "T") + "Z")) / 60000))} ${t("دقيقة منذ الاستلام", "min since receipt")}</div>`;
  if (!ops) return content;
  if (x.sampleInfo?.length)
    content += x.sampleInfo
      .map((r) => esc(productName(r)) + " " + esc(yesNo()[r.value]))
      .join(" · ");
  content += `<small>${t("مراجعة التوافق", "Compatibility review")} · ${bi(checks[x.verification])}</small>`;
  const operational = is("admin", "coordinator");
  if (operational && x.fields) {
    const display = (r) =>
      ["sample", "delivered", "donors"].includes(r.id)
        ? yesNo()[r.value]
        : r.value +
          (r.id === "age"
            ? " " +
              (english
                ? x.ageUnit
                : { years: "سنة", months: "شهر", days: "يوم" }[x.ageUnit])
            : "");
    content += block(
      t("بيانات الطلب والمرفقات", "Details and files"),
      `<div class="recap">${x.fields.map((r) => `<div><small>${esc(productName(r))}</small>${esc(display(r))}</div>`).join("")}</div>` +
        x.files
          .map(
            (file) =>
              `<button type="button" data-download="${file.id}">${esc(productName(file.label))} ↓</button>`,
          )
          .join("") +
        (x.docs.length && x.stage !== "closed"
          ? caseAction(
              o,
              "file",
              list(
                "document",
                t("إضافة مستند", "Attach file"),
                mapped(x.docs),
              ) +
                input(
                  "file",
                  t("صورة أو PDF", "Image or PDF"),
                  "file",
                  'accept="image/jpeg,image/png,application/pdf"',
                ),
              t("رفع", "Upload"),
            )
          : ""),
    );
    content += block(
      t("سجل الإجراءات والتواصل", "Activity and contact log"),
      (x.stage !== "closed"
        ? caseAction(
            o,
            "note",
            input("note", t("ملاحظة التواصل", "Contact note")),
            t("تسجيل", "Record"),
          )
        : "") +
        x.history
          .map(
            (h) =>
              `<p>${time(h.created)} · ${esc(h.name || t("العميل", "Customer"))} · ${bi(events[h.kind])} ${esc(Object.hasOwn(checks, h.note) ? bi(checks[h.note]) : h.note)}</p>`,
          )
          .join(""),
    );
    if (["received", "missing", "declined", "reviewed"].includes(x.stage))
      content +=
        caseAction(
          o,
          "missing",
          input("note", t("البيانات الناقصة", "Missing details")),
          t("طلب استكمال", "Mark incomplete"),
        ) +
        (x.stage !== "reviewed"
          ? caseAction(
              o,
              "reviewed",
              "",
              t("اعتماد مراجعة المنسق", "Confirm coordinator review"),
            )
          : "");
  }
  if (
    is("bank", "admin") &&
    o.bank &&
    ["technical", "verified"].includes(x.stage)
  )
    content += caseAction(
      o,
      "verified",
      list(
        "verification",
        t("قرار المركز بشأن التحقق", "Center verification decision"),
        Object.fromEntries(Object.entries(checks).map(([k, v]) => [k, bi(v)])),
        x.verification,
      ),
      t("تسجيل المراجعة", "Record review"),
    );
  return content;
}
main.addEventListener("click", async (e) => {
  const id = e.target.dataset.download;
  if (!id) return;
  try {
    const r = await api("document", { id });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0))], {
        type: r.mime,
      }),
    );
    a.download = "AEKR-" + id + "." + r.mime.split("/")[1];
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch (error) {
    notify(error.message);
  }
});
function moveStep(f, delta) {
  const steps = [...f.querySelectorAll(".intakeStep")],
    i = steps.findIndex((s) => !s.hidden);
  if (delta > 0) {
    for (const field of steps[i].querySelectorAll("input,select")) {
      if (field.disabled) continue;
      if (
        field.type === "text" &&
        field.value.length > (field.name === "diagnosis" ? 500 : 90)
      ) {
        notify(sayBlood("النص أطول من المسموح", "Text exceeds limit"));
        field.focus();
        return;
      }
      if (!field.required && !field.value) {
        field.setCustomValidity("");
        continue;
      }
      if (field.type === "file" && field.files[0]?.size > 3145728) {
        notify(sayBlood("الحد ٣ م.ب", "3 MB maximum"));
        return false;
      }
      if (field.type === "tel") {
        const n = field.value
          .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
          .replace(/[\s()+-]/g, "")
          .replace(/^00/, "")
          .replace(/^01/, "201");
        field.setCustomValidity(
          /^[1-9]\d{7,14}$/.test(n)
            ? ""
            : sayBlood("راجع رقم الهاتف", "Check the phone number"),
        );
      } else if (field.type === "text")
        field.setCustomValidity(
          field.value.trim() ? "" : sayBlood("أدخل البيانات", "Enter a value"),
        );
      if (!field.reportValidity()) return false;
    }
  }
  const j = i + delta;
  if (j === 5) review(f);
  if (j === steps.length) return true;
  if (j < 0) return false;
  steps[i].hidden = true;
  steps[j].hidden = false;
  f.parentElement
    .querySelectorAll("li")
    .forEach((el, k) =>
      k === j
        ? el.setAttribute("aria-current", "step")
        : el.removeAttribute("aria-current"),
    );
  const meter = f.parentElement.querySelector(".stepMeter");
  if (meter) {
    meter.style.setProperty("--done", (j + 1) / steps.length);
    meter.querySelector("b").textContent = j + 1;
    meter.querySelector("span").textContent = f.parentElement
      .querySelectorAll("li")
      [j].textContent.replace(/^\d+ · /, "");
  }
  enterStep(steps[j], delta);
  f.querySelector("[data-back]").hidden = !j;
  f.querySelector("[type=submit]").textContent =
    j === 5 ? tr("إرسال الطلب") : tr("التالي");
  f.parentElement.scrollIntoView({ block: "start" });
  return false;
}
main.addEventListener("change", (e) => {
  if (e.target.closest(".intakeStep")) condition(e.target.form);
});
function followup(o) {
  if (!o.phone) return "";
  const t = sayBlood;
  const state = {
    manual: t("متابعة يدوية", "Manual follow-up"),
    pending: t("جارٍ الإرسال", "Sending"),
    accepted: t("قبل واتساب الرسالة", "Accepted by WhatsApp"),
    failed: t("تعذر الإرسال", "Send failed"),
    off: t("اتصال هاتفي فقط", "Phone only"),
  };
  return `<div class="followup">${t("الطبيب", "Doctor")} · ${esc(o.doctor)} | ${o.requester === "self" ? t("المريض", "Patient") : esc(o.relationship)} | ${o.donors === -1 ? t("غير معلوم", "Unknown") : o.donors ? t("معه متبرعون", "Has donors") : t("دون متبرعين", "No donors")}
 <a dir="ltr" href="tel:+${o.phone}">+${o.phone}</a> · ${state[o.wa]}
 ${o.consent ? `<a target="_blank" rel="noreferrer" href="https://wa.me/${o.phone}?text=${encodeURIComponent(db.config.messages[0][o.lang].replaceAll("{ref}", "AK-" + o.id))}">WhatsApp ↗</a>` : ""}</div>`;
}
// The receipt key from this device, or the request number and phone it was found with.
const receiptAuth = () =>
  sessionStorage.receipt.startsWith("{") ? JSON.parse(sessionStorage.receipt) : { key: sessionStorage.receipt };
function receiptView(r) {
  const t = sayBlood;
  return `<div class="intake receipt"><h1>${t("متابعة الطلب", "Track request")} <bdi>AK-${r.id}</bdi></h1>
 <p>${r.stage ? bi(stages[r.stage]) : r.unassigned && r.status === "waiting" ? unassigned() : statuses[r.status]}</p>
 <p>${t("احتفظ برقم الطلب. تقدر تتابعه في أي وقت من صفحة المتابعة برقم الطلب ورقم هاتفك.", "Keep this reference. You can return any time from the tracking page with this number and your phone.")}</p>
 ${payBox(r.client, { t, esc })}
 ${inviteLink({ t, id: r.id, status: r.status, site: endpoint || location.origin })}
 <div class="receiptNav"><button id="refresh">${tr("تحديث")}</button><a class="cta" target="_blank" rel="noreferrer" href="https://wa.me/${r.number}?text=${encodeURIComponent(t("أود متابعة الطلب ", "Please check request ") + "AK-" + r.id)}">WhatsApp ↗</a><a href="#find">${t("متابعة طلب آخر", "Track another request")}</a><a href="#new">${tr("طلب تنسيق جديد")}</a></div></div>`;
}
function caseRank(o) {
  return (
    (["done", "cancelled"].includes(o.status) ? 1000 : 0) +
    (o.case?.priority.rank ?? 100)
  );
}
function orders(ops) {
  const data = db.orders.filter((o) => ops || o.owner === me.id);
  if (ops) data.sort((a, b) => caseRank(a) - caseRank(b) || a.id - b.id);
  const rows = data
    .map((o) => {
      const action = (cmd, label) => button(cmd, label, o.id, o.version);
      let tools = "";
      if (ops && o.bank && is("bank", "admin") && o.status === "waiting")
        tools +=
          (!o.case || o.case.stage === "verified"
            ? action("accept", tr("تأكيد القبول"))
            : "") + action("decline", `${tr("تعذّر التوفير")}`);
      if (ops && is("admin", "coordinator") && o.status === "accepted")
        tools += action("finish", `${tr("إتمام التنسيق")}`);
      if (["waiting", "declined"].includes(o.status)) {
        const others = bankOptions(o.bank);
        if (
          ops &&
          is("admin", "coordinator") &&
          Object.keys(others).length &&
          (!o.case ||
            ["reviewed", "technical", "verified", "declined"].includes(
              o.case.stage,
            ))
        )
          tools += form(
            "route",
            list(
              "bank",
              o.bank ? tr("مركز بديل") : tr("مركز التنسيق"),
              { "": tr("اختر المركز"), ...others },
              "",
            ),
            `${tr("تحويل")}`,
            o.id,
            o.version,
          );
        if (!ops || is("admin"))
          tools += action("cancel", `${tr("إلغاء الطلب")}`, o.id);
      }
      return `<article data-priority="${esc(o.case?.priority.id || "")}" data-stage="${o.case?.stage || o.status}" data-status="${o.status}"><b dir="ltr">AK-${o.id}</b><strong>${esc(o.hospital)}</strong><span>${esc([productName(o), english ? o.variant_en : o.variant_ar].filter(Boolean).join(" · ") || sayBlood("طلب سابق دون نوع مسجل", "Legacy request without a component"))}</span><b dir="ltr" class="bloodType">${esc(o.blood)}</b> ${o.units} ${o.case ? esc(productName(o.case.unit)) : tr("الوحدات")} ${o.bank ? " · " + bankName(o.bank) : ""}<em>${!o.bank && o.status === "waiting" ? unassigned() : statuses[o.status]}</em>${casePanel(o, ops)}${ops ? "" : payBox(o.client, { t: sayBlood, esc, id: o.id }) + inviteLink({ t: sayBlood, id: o.id, status: o.status, site: endpoint || location.origin })}${ops ? followup(o) : ""}<small>${time(o.created)}</small>${tools}</article>`;
    })
    .join("");
  return (
    "<h1>" +
    (ops ? `${tr("شبكة بنوك الدم")}` : `${tr("طلباتي")}`) +
    "</h1>" +
    (canRequest()
      ? `<a class="cta" href="#new">${tr("طلب تنسيق جديد")} ＋</a>`
      : "") +
    (ops
      ? (is("admin", "coordinator")
          ? `<p class="requestHint">${unassigned()} · ${data.filter((o) => !o.bank && o.status === "waiting").length}</p>`
          : "") +
        centers() +
        `<h2>${english ? "Incoming blood requests" : "طلبات الدم الواردة"}</h2>`
      : "") +
    '<div class="metrics">' +
    ["waiting", "accepted", "done"]
      .map((s) =>
        metric(data.filter((o) => o.status === s).length, statuses[s]),
      )
      .join("") +
    `</div><div class="filters"><input type="search" id="query" placeholder="${tr("بحث برقم الطلب أو المركز")}">` +
    list("status", `${tr("الحالة")}`, {
      all: `${tr("الكل")}`,
      ...Object.fromEntries(Object.entries(statuses).slice(0, 5)),
    }) +
    (ops
      ? list(
          "phase",
          sayBlood("المرحلة", "Stage"),
          {
            all: tr("الكل"),
            ...Object.fromEntries(
              Object.entries(stages).map(([k, v]) => [k, bi(v)]),
            ),
          },
          "all",
        )
      : "") +
    (ops
      ? list(
          "filterPriority",
          sayBlood("الأولوية", "Priority"),
          {
            all: tr("الكل"),
            ...mapped(data.filter((o) => o.case).map((o) => o.case.priority)),
          },
          "all",
        )
      : "") +
    '</div><div id="orders">' +
    (rows || empty) +
    "</div>"
  );
}
function finance() {
  const orders = db.orders
    .filter((o) => o.status === "done")
    .map((o) => {
      const paid = db.payments.filter((p) => p.oid === o.id);
      const sum = (status) =>
        paid
          .filter((p) => p.status === status)
          .reduce((s, p) => s + p.amount, 0);
      return { ...o, due: o.fee - sum("approved"), pending: sum("pending") };
    });
  const total = (list, key) => money(list.reduce((s, o) => s + o[key], 0));
  return (
    `<h1>${tr("الحسابات والتسويات")}</h1><p>${tr("بالجنيه المصري")} · ${tr("الدفعات تُرحّل بعد اعتمادها من حساب آخر")}.</p><div class="metrics">` +
    metric(
      total(
        orders.filter((o) => o.direction === "in"),
        "due",
      ),
      `${tr("مستحق للشركة")}`,
    ) +
    metric(
      total(
        orders.filter((o) => o.direction === "out"),
        "due",
      ),
      `${tr("مستحق للمراكز")}`,
    ) +
    metric(total(orders, "pending"), `${tr("قيد المراجعة")}`) +
    "</div>" +
    orders
      .filter((o) => !o.due && (o.case?.stage || o.stage) === "done")
      .map((o) =>
        caseAction(
          o,
          "closed",
          "",
          sayBlood("إغلاق الطلب", "Close request") + " AK-" + o.id,
        ),
      )
      .join("") +
    `<h2>${tr("مراجعة الدفعات")}</h2>` +
    (db.payments
      .map((p) => {
        const o = orders.find((o) => o.id === p.oid);
        return `<article><strong>${bankName(o.bank)} · AK-${p.oid}</strong>${direction[o.direction]} · ${money(p.amount)} · ${tr(p.method)} · ${esc(p.ref)}<em>${statuses[p.status]}</em><small>${time(p.created)} · ${tr("مسجل")} #${p.author} ${p.reviewer ? ` · ${tr("مراجع")} #` + p.reviewer : ""}</small>${p.status === "pending" ? (p.author === me.id ? `${tr("بانتظار حساب آخر")}` : button("approve", `${tr("اعتماد")}`, p.id) + button("reject", `${tr("رفض")}`, p.id)) : ""}</article>`;
      })
      .join("") || empty) +
    `<h2>${tr("كشوف المراكز")}</h2><button id="print">${tr("طباعة الكشف")}</button>` +
    db.banks
      .map((b) => {
        const set = orders.filter((o) => o.bank === b.id);
        return (
          `<details class="statement" open><summary>${esc(b.name)} · ${tr("للشركة")} ${total(
            set.filter((o) => o.direction === "in"),
            "due",
          )} · ${tr("للمركز")} ${total(
            set.filter((o) => o.direction === "out"),
            "due",
          )}</summary>` +
          (set
            .map(
              (
                o,
              ) => `<article><strong>AK-${o.id} · ${direction[o.direction]}</strong>${tr("الرسوم")} ${money(o.fee)} · ${tr("المتبقي")} ${money(o.due)} · ${tr("معلق")} ${money(o.pending)}
${o.due > o.pending ? form("pay", input("amount", `${tr("المبلغ")}`, "number", `min="0.01" max="${money(o.due - o.pending)}" step=".01" value="${money(o.due - o.pending)}"`) + list("method", `${tr("الطريقة")}`, { نقدي: `${tr("نقدي")}`, "تحويل بنكي": `${tr("تحويل بنكي")}`, "محفظة إلكترونية": `${tr("محفظة إلكترونية")}` }) + input("ref", `${tr("مرجع الإيصال")}`), `${tr("إرسال للمراجعة")}`, o.id) : ""}</article>`,
            )
            .join("") || empty) +
          db.ledger
            .filter((l) => set.some((o) => o.id === l.oid))
            .map(
              (l) =>
                `<div class="entry">#${l.id} · AK-${l.oid} · ${time(l.created)} · ${tr("مدين")} ${tr(l.debit)} · ${tr("دائن")} ${tr(l.credit)} · ${money(l.amount)}</div>`,
            )
            .join("") +
          "</details>"
        );
      })
      .join("")
  );
}
function dashboard() {
  return (
    "<h1>" +
    esc(me.name) +
    "</h1><p>" +
    roles[me.role] +
    " · " +
    esc(me.email) +
    " · #" +
    me.id +
    "</p>" +
    button("logout", `${tr("تسجيل الخروج")}`) +
    block(
      `${tr("تغيير كلمة المرور")}`,
      form(
        "password",
        input("old", `${tr("الكلمة الحالية")}`, "password") + pass,
        `${tr("تحديث")}`,
      ),
    ) +
    `<h2>${tr("طلبات التواصل")}</h2>` +
    (db.inquiries
      .filter((i) => i.owner === me.id)
      .map(
        (i) =>
          `<article>${esc(localTopic(i.service))} · ${i.done ? `${tr("تمت المتابعة")}` : `${tr("قيد المتابعة")}`}</article>`,
      )
      .join("") || empty)
  );
}
function portal(p) {
  const pages = { account: [`${tr("حسابي")}`, dashboard] };
  if (canRequest()) {
    pages.track = [`${tr("طلباتي")}`, () => orders(false)];
    pages.new = [`${tr("طلب الدم")}`, newOrder];
  }
  if (is("admin"))
    pages.products = [
      sayBlood("الدم ومشتقاته", "Blood components"),
      productAdmin,
    ];
  if (is("admin"))
    pages.settings = [sayBlood("إعدادات الطلب", "Request settings"), configure];
  if (is("admin")) pages.partners = [tr("شركاؤنا"), () => partnerPanel(db.partners,form,esc)];
  if (is("admin")) pages.testimonials = [english ? "Client stories" : "تجارب العملاء", () => testimonialPanel(db.testimonials, form)];
  if (is("admin")) pages.admin = [`${tr("المستخدمون")}`, admin];
  if (is("coordinator", "admin", "bank"))
    pages.banks = [`${tr("المراكز")}`, () => orders(true)];
  if (is("admin", "finance")) pages.finance = [`${tr("الحسابات")}`, finance];
  const tabs = Object.entries(pages)
    .map(
      ([key, [title]]) =>
        `<a class="${key === p ? "active" : ""}" href="#${key}">${title}</a>`,
    )
    .join("");
  const content = Object.hasOwn(pages, p)
    ? pages[p][1]()
    : p === "contact"
      ? `<h1>${tr("تواصل مع الإدارة")}</h1>` +
        form(
          "inquiry",
          "<p>" +
            esc(localTopic(sessionStorage.service) || `${tr("استفسار عام")}`) +
            ` · ${tr("ستتابع الإدارة معك عبر بريد حسابك")}.</p>`,
          `${tr("تسجيل طلب التواصل")}`,
        )
      : p === "new"
        ? `<h1>${tr("طلب الدم")}</h1><p>${english ? "This account cannot submit blood requests." : "هذا الحساب لا يملك صلاحية تقديم طلب دم."}</p>${is("bank") ? `<a class="cta" href="#banks">${english ? "View incoming requests" : "عرض الطلبات الواردة"}</a>` : ""}`
        : dashboard();
  return (
    '<div class="workspace">' +
    tabs +
    (is("admin", "coordinator", "bank", "finance") ? `<a href="/console">${english ? "Control console ↗" : "لوحة التحكم ↗"}</a>` : "") +
    `<button id="refresh">${tr("تحديث")} ↻</button></div>` +
    (is("admin", "coordinator")
      ? `<a id="queueNotice" href="#banks" aria-live="polite">${queueText(db.orders.filter((o) => !o.bank && o.status === "waiting").length)}</a>`
      : "") +
    content
  );
}
function queueText(n) {
  return (
    sayBlood(
      "طلبات الدم بانتظار التعيين",
      "Blood requests awaiting assignment",
    ) +
    " · " +
    n +
    " " +
    tr("←")
  );
}
main.addEventListener("click", (e) => {
  if (e.target.id === "queueNotice" && page() === "banks") {
    e.preventDefault();
    render();
  }
});
setInterval(async () => {
  const badge = main.querySelector("#queueNotice");
  if (!badge || document.hidden) return;
  try {
    const q = await api("queue");
    if (!badge.isConnected) return;
    badge.textContent = queueText(q.n);
    if (
      page() === "banks" &&
      q.latest &&
      !db.orders.some((o) => o.id === q.latest) &&
      !main.querySelector("details[open]") &&
      !main.contains(document.activeElement) &&
      !busy &&
      !main.querySelector("#query")?.value &&
      !Array.from(main.querySelectorAll("select")).some(
        (el) => el.selectedIndex > 0,
      )
    )
      await render();
  } catch {}
}, 10000);
async function render() {
  const n = ++revision,
    p = page(),
    landing =
      Object.hasOwn(stories, p) || ["home", "founder", "services"].includes(p);
  stopSlides();
  document
    .querySelectorAll("nav a")
    .forEach((a) => a.classList.toggle("active", a.hash === "#" + p));
  main.classList.toggle("portal", !landing);
  document.title =
    (Object.hasOwn(stories, p) ? stories[p][0] + " | " : "") + tr("أيكر جروب");
  if (Object.hasOwn(stories, p)) {
    story(main, p);
    return;
  }
  if (landing) {
    home(main, () => api("partners"), () => api("testimonials"));
    return;
  }
  main.innerHTML = `<p>${tr("جارٍ التحميل")}…</p>`;
  try {
    if (p === "new") {
      const info = await api("components");
      if (n !== revision) return;
      db = info;
      me = info.me;
      profile();
      main.innerHTML = newOrder();
      condition(main.querySelector("form"));
      return;
    }
    if (p === "donate" || /^donate\/\d{1,9}$/.test(p)) {
      main.innerHTML = donateForm({ t: sayBlood, esc, ref: p.slice(7) });
      return;
    }
    if (p === "find" || (p === "receipt" && !sessionStorage.receipt)) {
      main.innerHTML = findForm({ t: sayBlood, form, input });
      return;
    }
    if (
      (p === "receipt" || (p === "track" && !sessionStorage.aekrKey)) &&
      sessionStorage.receipt
    ) {
      const r = await api("receipt", receiptAuth());
      if (n === revision) main.innerHTML = receiptView(r);
      return;
    }
    const session = await api("me");
    if (n !== revision) return;
    me = session.me;
    profile();
    if (!me) {
      if (!["login", "signup"].includes(p)) returnPage = p;
      main.innerHTML = login(p === "signup");
      return;
    }
    const data = await api("data");
    if (n !== revision) return;
    if (p === "partners" && data.me.role === "admin") data.partners = await api("partners");
    if (p === "testimonials" && data.me.role === "admin") data.testimonials = await api("testimonials/all");
    if (n !== revision) return;
    db = data;
    me = db.me;
    profile();
    main.innerHTML = portal(p);
    applyUserFilter(main, tr);
  } catch (e) {
    if (n === revision && e instanceof PreviewExpired) renewPreview();
    if (n === revision)
      main.innerHTML =
        "<p>" +
        esc(e.message) +
        `</p><button id="refresh">${tr("إعادة المحاولة")}</button>`;
  }
}
bindUserDirectory(main, tr);
main.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (busy) return;
  const f = e.target,
    { act, id, version } = f.dataset;
  if (act === "request" && !moveStep(f, 1)) return;
  const data = Object.fromEntries(new FormData(f));
  if (
    [
      "approve",
      "reject",
      "cancel",
      "finish",
      "toggleProduct",
      "toggleOption",
      "toggleBank",
      "deletePartner",
      "deleteTestimonial",
      "toggleUser",
      "role",
      "resetPassword",
      "endSessions",
    ].includes(act) &&
    !confirm(`${tr("تأكيد الإجراء المختار؟")}`)
  )
    return;
  busy = true;
  const submit = f.querySelector("button:not([type=button])");
  submit.disabled = true;
  try {
    if (act === "addPartner") data.image = await prepareLogo(f);
    if (act === "addTestimonial") data.image = await preparePhoto(f);
    if (act === "request") {
      await encodeFiles(f, data);
      data.variants = new FormData(f).getAll("variants");
      const result = await api("intake", {
        ...data,
        lang: english ? "en" : "ar",
      });
      sessionStorage.receipt = data.key;
      location.hash = "receipt";
      notify(tr("تم تسجيل الطلب") + " AK-" + result.id);
      return;
    }
    if (act === "donate") {
      await api("donate", data);
      main.innerHTML = donateThanks({ t: sayBlood });
      scrollTo(0, 0);
      return;
    }
    if (act === "findOrder") {
      const found = { ref: data.ref, phone: data.phone };
      await api("receipt", found);
      sessionStorage.receipt = JSON.stringify(found);
      if (page() === "receipt") await render();
      else location.hash = "receipt";
      return;
    }
    if (act === "payFee") {
      await api("client-pay", { ...(Number(id) ? { id } : receiptAuth()), method: data.method, reference: data.reference });
      await render();
      notify(data.method === "cash" ? sayBlood("تم تسجيل اختيارك", "Your choice is recorded") : sayBlood("وصلنا بلاغ الدفع وسنراجعه", "We received your payment details"));
      return;
    }
    if (act === "case" && data.kind === "file") await encodeFiles(f, data);
    const auth = ["register", "login"].includes(act);
    const result = await api(auth ? act : "action", {
      ...data,
      act,
      id,
      version,
      service: sessionStorage.service || `${tr("استفسار عام")}`,
    });
    let dest = page();
    if (auth) {
      sessionStorage.aekrKey = result.token;
      me = result.me;
      dest =
        returnPage ||
        {
          admin: "admin",
          coordinator: "banks",
          finance: "finance",
          bank: "banks",
          member: "track",
        }[me.role];
      returnPage = "";
    }
    if (act === "logout") {
      sessionStorage.removeItem("aekrKey");
      me = null;
      sessionStorage.removeItem("receipt");
      db = null;
      dest = "home";
      profile();
    }

    if (act === "inquiry") dest = "account";
    if (dest === page()) {
      await render();
      if (act === "config") {
        const index = Object.keys(labels).indexOf(data.group);
        const section = main.querySelectorAll(":scope > details")[index];
        if (section) {
          section.open = true;
          section.scrollIntoView({ block: "start" });
        }
      }
    } else location.hash = dest;
    notify(
      act === "request"
        ? `${tr("تم تسجيل الطلب")} AK-` + result.id
        : auth
          ? `${tr("مرحبًا")} ` + me.name
          : act === "logout"
            ? `${tr("تم تسجيل الخروج")}`
            : `${tr("تم حفظ الإجراء")}`,
    );
  } catch (e) {
    if (e instanceof PreviewExpired) return renewPreview();
    notify(e.message);
    const inline = f.querySelector(".formError");
    if (inline) inline.textContent = e.message;
    if (!me && !["register", "login"].includes(act)) await render();
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
main.addEventListener("click", (e) => {
  if (e.target.matches("[data-back]") && !busy) moveStep(e.target.form, -1);
  if (e.target.id === "refresh") render();
  if (e.target.id === "print") window.print();
  if (e.target.closest("[data-service]"))
    sessionStorage.service = e.target.closest("[data-service]").dataset.service;
});
main.addEventListener("input", (e) => {
  if (!e.target.closest(".filters")) return;
  const search = document.querySelector("#query").value.trim().toLowerCase(),
    s = document.querySelector("[name=status]").value;
  document
    .querySelectorAll("#orders article")
    .forEach(
      (el) =>
        (el.hidden =
          !el.textContent.toLowerCase().includes(search) ||
          (s !== "all" && s !== el.dataset.status) ||
          !["all", undefined, el.dataset.priority].includes(
            main.querySelector("[name=filterPriority]")?.value,
          ) ||
          !["all", undefined, el.dataset.stage].includes(
            main.querySelector("[name=phase]")?.value,
          )),
    );
});
window.onhashchange = () => {
  scrollTo(0, 0);
  render();
};
api("me")
  .then((data) => {
    if (
      Object.hasOwn(stories, page()) ||
      !revision ||
      ["home", "founder", "services"].includes(page())
    ) {
      me = data.me;
      profile();
    }
  })
  .catch(() => {});
render();
