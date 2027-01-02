// Hospitals and blood centers shown in the app. Each stays hidden until someone
// on the team has called its number.
import { governorates } from "../governorates.mjs";
import { esc, field, select, sheetForm, inlineForm } from "./forms.js";

export function placeTools({ state, t, en, icon, pill, list, empty, I, forward }) {
  const all = () => state.data.places || [];
  const of = (id) => all().find((p) => p.id === Number(id));
  const gov = (k) => governorates[k]?.[en ? 1 : 0] || "";
  const name = (p) => (en ? p.en : p.ar);
  const kinds = { hospital: t("مستشفى", "Hospital"), center: t("مركز دم", "Blood center") };
  const shown = (p) => (p.active ? pill(t("ظاهر", "Visible"), "good") : pill(t("مخفي", "Hidden"), "mute"));

  function tab() {
    const rows = all().map((p) => `<button class="row" data-open="place" data-place data-id="${p.id}"><span class="avatar soft">${icon(p.kind === "center" ? I.Droplet : I.Hospital, 18)}</span><span class="rowMain"><strong>${esc(name(p))}</strong>
      <small>${kinds[p.kind]} · ${gov(p.gov)} · <bdi dir="ltr">${esc(p.phone)}</bdi></small></span>${shown(p)}<span class="disclosure">${icon(forward, 18)}</span></button>`);
    return `<div class="tabTools"><button class="pillButton" data-sheet="place">${icon(I.Plus, 16)} ${t("إضافة مستشفى أو مركز", "Add a hospital or center")}</button></div>
      <p class="note">${t("المستشفيات ومراكز الدم اللي بتظهر في التطبيق. اتصل بالرقم الأول، وبعد ما تتأكد أظهره.", "Hospitals and blood centers shown in the app. Call the number first, then make it visible.")}</p>` +
      list(rows, empty(I.Hospital, t("لا توجد أماكن بعد", "No places yet"), ""));
  }
  function sheet(id) {
    const p = of(id);
    if (!p) return "";
    const o = { id: p.id, reopen: "place:" + p.id };
    return `<h2 id="sheetTitle" class="placeName">${esc(name(p))}</h2><p class="sheetSub">${shown(p)}</p>
      <dl class="facts"><div><dt>${t("النوع", "Type")}</dt><dd>${kinds[p.kind]}</dd></div><div><dt>${t("المحافظة", "Governorate")}</dt><dd>${gov(p.gov)}</dd></div>
      ${p.address ? `<div><dt>${t("العنوان", "Address")}</dt><dd>${esc(p.address)}</dd></div>` : ""}<div><dt>${t("الهاتف", "Phone")}</dt><dd><a href="tel:${esc(p.phone)}" dir="ltr">${esc(p.phone)}</a></dd></div>
      <div><dt>${t("آخر تأكيد", "Last confirmed")}</dt><dd>${p.checked || t("لم يؤكد بعد", "Not confirmed yet")}</dd></div></dl>
      <div class="actionStack">${inlineForm("togglePlace", "", p.active ? t("إخفاء من التطبيق", "Hide from the app") : t("أكدت الرقم، أظهره", "Number confirmed, show it"), { ...o, tone: p.active ? "destructiveButton" : "primary", confirm: p.active ? "" : t("اتصلت بالرقم واتأكدت إنه صحيح؟", "Did you call this number and confirm it is right?") })}</div>
      <div class="sheetActions"><button class="secondary" data-sheet="place" data-id="${p.id}">${icon(I.Pencil, 17)} ${t("تعديل", "Edit")}</button>
      ${state.me.role === "admin" ? `<button class="destructiveButton" data-act="deletePlace" data-id="${p.id}" data-close data-confirm="${t("حذف هذا المكان نهائيًا؟", "Delete this place permanently?")}">${icon(I.Trash2, 17)} ${t("حذف", "Delete")}</button>` : ""}</div>`;
  }
  function form(id) {
    const p = of(id) || {};
    const val = (s) => `value="${esc(s ?? "")}"`;
    return sheetForm("place", p.id ? esc(name(p)) : t("مستشفى أو مركز جديد", "New hospital or center"),
      select("kind", t("النوع", "Type"), kinds, p.kind || "hospital") +
        field("ar", t("الاسم بالعربية", "Arabic name"), `required maxlength="90" dir="rtl" ${val(p.ar)}`) +
        field("en", t("الاسم بالإنجليزية", "English name"), `required maxlength="90" dir="ltr" ${val(p.en)}`) +
        select("gov", t("المحافظة", "Governorate"), [["", t("اختر المحافظة", "Choose a governorate")], ...Object.keys(governorates).map((k) => [k, gov(k)])], p.gov || "") +
        field("address", t("العنوان (اختياري)", "Address (optional)"), `maxlength="200" ${val(p.address)}`) +
        field("phone", t("الهاتف", "Phone"), `required type="tel" dir="ltr" inputmode="tel" maxlength="24" ${val(p.phone)}`),
      t("حفظ", "Save"), { id: p.id || 0, note: t("يُحفظ مخفيًا لحد ما تأكد الرقم بمكالمة.", "Saved hidden until the number is confirmed by a call."), reopen: p.id ? "place:" + p.id : "" });
  }
  return { tab, sheet, form };
}
