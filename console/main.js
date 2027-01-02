// AEKR control console: one place to run every sector the company serves.
// Built on Apple's interface guidance: instant press feedback, a material
// sidebar and toolbar that content scrolls under, sheets that are springs
// (interruptible, velocity-aware, drag-to-dismiss on phones), and clear
// wayfinding (where am I, where can I go, how do I get out).
import "@fontsource-variable/cairo";
import "@fontsource-variable/manrope";
import catalog from "../catalog.json";
import dictionary from "../translations.json";
import { spring, rubberband, project, reducedMotion } from "../fluid.js";
import {
  createElement,
  LayoutDashboard,
  LayoutGrid,
  Plane,
  Sun,
  ShoppingBag,
  HeartPulse,
  Building2,
  Droplet,
  Inbox,
  Users,
  MessageSquareQuote,
  Settings,
  LogOut,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  X,
  RefreshCw,
  Search,
  Mail,
  Trash2,
  Globe,
  Hospital,
  Activity,
  Handshake,
  KeyRound,
  Phone,
  FileDown,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Receipt,
  Printer,
  UserPlus,
  WandSparkles,
  Pencil,
  Wallet,
  Store,
  ChartColumn,
  History,
} from "lucide";
import { field, area, select, sheetForm, inlineForm, password, preparePhoto, prepareLogo, encodeFile } from "./forms.js";
import { bloodTools } from "./blood.js";
import { jobTools } from "./jobs.js";
import { placeTools } from "./places.js";
import { reportTools } from "./reports.js";
import "./style.css";

/* ---------- language ---------- */
const en = localStorage.getItem("aekr-language") === "en";
const rtl = !en;
document.documentElement.lang = en ? "en" : "ar";
document.documentElement.dir = rtl ? "rtl" : "ltr";
document.title = en ? "Control console · AEKR Group" : "لوحة التحكم · AEKR Group";
const t = (ar, english) => (en ? english : ar);
const tr = (s) => (en && Object.hasOwn(dictionary, s) ? dictionary[s] : s);
const locale = en ? "en-EG" : "ar-EG";
const num = (n) => Number(n || 0).toLocaleString(locale);
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const when = (s) =>
  s
    ? new Date(String(s).replace(" ", "T") + "Z").toLocaleString(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
const icon = (I, size = 20) =>
  createElement(I, {
    width: size,
    height: size,
    "stroke-width": 1.75,
    "aria-hidden": "true",
  }).outerHTML;
const forward = rtl ? ChevronLeft : ChevronRight;

/* ---------- sectors ---------- */
const look = {
  tourism: [Plane, "#0a84ff"],
  energy: [Sun, "#f59e0b"],
  marketplace: [ShoppingBag, "#5e5ce6"],
  healthcare: [HeartPulse, "#14a3b8"],
  living: [Building2, "#2fb15d"],
  blood: [Droplet, "#ca153e"],
};
const sectors = catalog.map((c) => ({
  key: c.key,
  name: en ? c.brand : c.brandAr,
  title: tr(c.name),
  lead: tr(c.lead),
  items: c.items,
  icon: look[c.key][0],
  tint: look[c.key][1],
}));
const sector = (key) => sectors.find((s) => s.key === key);
// An inquiry stores the topic the visitor tapped (a sector name or a service,
// in the language they browsed in). Map every spelling back to its sector.
const topicSector = new Map();
for (const c of catalog)
  for (const v of [c.name, c.brandAr, c.brand, ...c.items.map((i) => i.label)])
    for (const s of [v, dictionary[v]]) if (s) topicSector.set(s.trim(), c.key);
const sectorOf = (service) => topicSector.get(String(service || "").trim()) || "general";

const roles = {
  member: t("مستخدم", "Member"),
  coordinator: t("منسق", "Coordinator"),
  bank: t("موظف مركز", "Center staff"),
  provider: t("تاجر أو مقدم خدمة", "Merchant or provider"),
  finance: t("محاسب", "Finance"),
  admin: t("مدير", "Admin"),
};
const auditText = {
  register: t("حساب جديد", "New account"),
  inquiry: t("طلب تواصل جديد", "New inquiry"),
  resolve: t("تم التواصل مع عميل", "Inquiry resolved"),
  user: t("إضافة مستخدم", "User added"),
  editUser: t("تعديل مستخدم", "User edited"),
  resetPassword: t("إعادة تعيين كلمة مرور", "Password reset"),
  endSessions: t("إنهاء جلسات", "Sessions ended"),
  toggleUser: t("تغيير حالة مستخدم", "User status changed"),
  role: t("تغيير دور", "Role changed"),
  bank: t("تحديث مركز", "Center updated"),
  toggleBank: t("تغيير حالة مركز", "Center status changed"),
  addTestimonial: t("إضافة تجربة عميل", "Story added"),
  toggleTestimonial: t("نشر أو إخفاء تجربة", "Story visibility changed"),
  deleteTestimonial: t("حذف تجربة", "Story deleted"),
  addPartner: t("إضافة شريك", "Partner added"),
  deletePartner: t("حذف شريك", "Partner removed"),
  setWhatsApp: t("تحديث رقم واتساب", "WhatsApp number updated"),
  password: t("تغيير كلمة المرور", "Password changed"),
  config: t("تحديث إعدادات الطلب", "Request settings updated"),
  route: t("تحويل طلب دم", "Blood request routed"),
  accept: t("قبول طلب دم", "Blood request accepted"),
  decline: t("اعتذار عن طلب دم", "Blood request declined"),
  finish: t("اكتمال تنسيق", "Coordination completed"),
  cancel: t("إلغاء طلب", "Request cancelled"),
  request: t("طلب دم جديد", "New blood request"),
  pay: t("تسجيل دفعة", "Payment recorded"),
  approve: t("اعتماد دفعة", "Payment approved"),
  reject: t("رفض دفعة", "Payment rejected"),
  donorAdd: t("تسجيل متبرع", "Donor registered"),
  donorLink: t("ترشيح متبرع لطلب", "Donor linked"),
  donorStatus: t("تحديث حالة متبرع", "Donor status updated"),
  donorGave: t("تسجيل تبرع", "Donation recorded"),
  donorToggle: t("إيقاف أو تفعيل متبرع", "Donor paused or reactivated"),
  billing: t("تحديث رسوم التنسيق", "Coordination fee updated"),
  clientPay: t("تسجيل دفعة عميل", "Client payment recorded"),
  clientApprove: t("اعتماد دفعة عميل", "Client payment approved"),
  clientReject: t("رفض دفعة عميل", "Client payment rejected"),
  clientRefund: t("رد مبلغ لعميل", "Client refunded"),
  withdraw: t("تعذّر التوفير بعد القبول", "Accepted request fell through"),
  case: t("إجراء على طلب دم", "Blood request step"),
  chat: t("رد على عميل في التطبيق", "Reply to a client in the app"),
  record: t("تسجيل طلب يدوي", "Request recorded by staff"),
  inquiryStatus: t("تحديث حالة طلب", "Request status updated"),
  document: t("فتح مستند", "Document opened"),
  saveProduct: t("تعديل مكون دم", "Component edited"),
  toggleProduct: t("تغيير حالة مكون دم", "Component status changed"),
  addOption: t("إضافة مواصفة", "Specification added"),
  toggleOption: t("تغيير حالة مواصفة", "Specification status changed"),
  provider: t("حفظ بيانات مقدم خدمة", "Provider saved"),
  toggleProvider: t("تغيير حالة مقدم خدمة", "Provider status changed"),
  place: t("حفظ مكان في التطبيق", "App place saved"),
  togglePlace: t("إظهار أو إخفاء مكان في التطبيق", "App place visibility changed"),
  deletePlace: t("حذف مكان من التطبيق", "App place deleted"),
  jobSend: t("إرسال طلب لمقدم خدمة", "Request sent to a provider"),
  jobOffer: t("عرض سعر", "Offer made"),
  jobAgree: t("اتفاق مع عميل", "Offer agreed"),
  jobDone: t("تنفيذ خدمة", "Service completed"),
  jobDecline: t("اعتذار مقدم خدمة", "Provider declined"),
  jobCancel: t("سحب طلب من مقدم خدمة", "Request withdrawn from a provider"),
  jobNote: t("رسالة بخصوص طلب", "Message about a request"),
};

/* ---------- api ---------- */
async function api(path, body) {
  let r;
  try {
    r = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (sessionStorage.aekrKey || ""),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(body?.file ? 90000 : 25000),
    });
  } catch {
    throw Error(t("تعذر الاتصال بالخادم", "Can't reach the server"));
  }
  if (r.status === 401 && r.headers.get("content-type")?.includes("text/html")) {
    location.reload(); // preview gate expired: the gate page takes over
    throw Error("");
  }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "login") {
    sessionStorage.removeItem("aekrKey");
    state.me = null;
  }
  if (!r.ok) throw Object.assign(Error(tr(data.error || "") || t("تعذر إتمام الطلب", "Request failed")), { status: r.status });
  return data;
}

const state = { me: null, data: null, stories: [], partners: [], ui: {} };
async function load() {
  const data = await api("data");
  // Stories and partners are admin content; other roles never load them.
  const [stories, partners] =
    data.me.role === "admin" ? await Promise.all([api("testimonials/all"), api("partners")]) : [[], []];
  Object.assign(state, { me: data.me, data, stories, partners });
}
const team = ["admin", "coordinator", "bank", "provider", "finance"];
const isAdmin = () => state.me?.role === "admin";

/* ---------- derived ---------- */
// Older rows only had a service name and a done flag; newer ones carry their own sector and status.
const inquiries = () =>
  state.data.inquiries.map((q) => ({ ...q, sector: q.sector || sectorOf(q.service), status: q.status || (q.done ? "done" : "new"), done: Boolean(q.done) }));
const sourceName = { web: t("الموقع", "Website"), phone: t("مكالمة", "Phone call"), whatsapp: t("واتساب", "WhatsApp"), visit: t("زيارة", "Visit"), email: t("بريد", "Email") };
const statusName = { new: [t("جديد", "New"), "warn"], progress: [t("جاري المتابعة", "In progress"), "info"], done: [t("تم", "Done"), "good"], lost: [t("لم يتم", "Not completed"), "mute"] };
const statusPill = (q) => pill(...statusName[q.status]);
const telLink = (p) => "+" + String(p).replace(/^\+/, "");
const localPhone = (p) => (String(p).startsWith("20") ? "0" + String(p).slice(2) : "+" + p);
const recordButton = (sectorKey = "") =>
  `<button class="pillButton" data-sheet="record"${sectorKey ? ` data-sector="${sectorKey}"` : ""}>${icon(Plus, 16)} ${t("تسجيل طلب يدوي", "Record a request")}</button>`;
function sectorStats(key) {
  const qs = inquiries().filter((q) => q.sector === key);
  const st = state.stories.filter((s) => s.sector === key);
  const orders = key === "blood" ? state.data.orders : [];
  return {
    open: qs.filter((q) => !q.done).length,
    done: qs.filter((q) => q.done).length,
    stories: st.filter((s) => s.active).length,
    storiesAll: st.length,
    waiting: orders.filter((o) => o.status === "waiting").length,
    action: orders.filter((o) => blood.needsMe(o)).length,
    messages: orders.filter(blood.unanswered).length,
    orders: orders.length,
  };
}

/* ---------- pieces ---------- */
const pill = (text, tone = "mute") => `<span class="pill ${tone}">${text}</span>`;
const chip = (s, size = 18) =>
  `<span class="chip" style="--tint:${s.tint}">${icon(s.icon, size)}</span>`;
const initials = (name, email) =>
  esc(
    String(name || email || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase(),
  );
const empty = (I, title, body = "") =>
  `<div class="empty">${icon(I, 28)}<strong>${title}</strong>${body ? `<p>${body}</p>` : ""}</div>`;
const section = (title, body, extra = "") =>
  `<section class="group"><header class="groupHead"><h2>${title}</h2>${extra}</header>${body}</section>`;
function segmented(name, options, value) {
  return `<div class="segmented${options.length > 5 ? " many" : ""}" role="tablist" data-seg="${name}" style="--count:${options.length};--index:${Math.max(0, options.findIndex(([k]) => k === value))}">
    <span class="thumb" aria-hidden="true"></span>
    ${options
      .map(
        ([k, label]) =>
          `<button role="tab" aria-selected="${k === value}" data-seg-value="${k}">${label}</button>`,
      )
      .join("")}</div>`;
}
const largeTitle = (title, sub = "", aside = "") =>
  `<div class="titleRow"><div><h1 class="largeTitle">${title}</h1>${sub ? `<p class="subtitle">${sub}</p>` : ""}</div>${aside}</div>`;

function inquiryRow(q) {
  const s = sector(q.sector);
  return `<button class="row" data-open="inquiry" data-id="${q.id}">
    <span class="avatar"${s ? ` style="--tint:${s.tint}"` : ""}>${initials(q.name, q.email)}</span>
    <span class="rowMain"><strong>${esc(q.name || q.email || t("زائر", "Visitor"))}</strong>
      <small>${esc(tr(q.service) || t("استفسار عام", "General inquiry"))} · ${sourceName[q.source || "web"]} · ${when(q.created)}</small></span>
    ${work.need(q) ? pill(...work.need(q)) : statusPill(q)}
    <span class="disclosure">${icon(forward, 18)}</span></button>`;
}
function storyRow(s) {
  return `<div class="row static">
    <img class="photo" src="${esc(s.image)}" alt="" loading="lazy" width="44" height="44">
    <span class="rowMain"><strong>${esc(en ? s.name_en : s.name_ar)}</strong>
      <small class="clamp">${esc(en ? s.quote_en : s.quote_ar)}</small></span>
    <label class="switch" title="${t("منشورة في الموقع", "Visible on the site")}">
      <input type="checkbox" data-act="toggleTestimonial" data-id="${s.id}" ${s.active ? "checked" : ""}>
      <span aria-hidden="true"></span><span class="sr">${t("نشر", "Publish")}</span></label>
    <button class="iconButton danger" data-act="deleteTestimonial" data-id="${s.id}" data-confirm="${t("حذف هذه التجربة نهائيًا؟", "Delete this story permanently?")}" aria-label="${t("حذف", "Delete")}">${icon(Trash2, 18)}</button></div>`;
}
// Long lists open a hundred at a time, so years of requests never freeze a phone.
const list = (rows, fallback) => {
  const max = state.ui.rows || 100;
  return rows.length
    ? `<div class="list">${rows.slice(0, max).join("")}</div>${rows.length > max ? `<button class="pillButton more" data-more>${t("عرض المزيد", "Show more")} (${num(rows.length - max)})</button>` : ""}`
    : fallback;
};
const I = { Droplet, Hospital, Plus, Settings, Phone, FileDown, ArrowDownLeft, ArrowUpRight, Clock, Receipt, Printer, Search };
const blood = bloodTools({ state, t, tr, en, num, when, icon, pill, list, empty, I, forward, segmented, section, largeTitle });
const work = jobTools({ state, t, tr, en, num, when, icon, pill, list, empty, I: { ...I, Store, Inbox, Phone, UserPlus, Pencil, Handshake }, forward, segmented, section, largeTitle, sector, sectors: () => sectors, greeting: () => greeting() });
const nearby = placeTools({ state, t, en, num, when, icon, pill, list, empty, I: { ...I, Trash2, Pencil }, forward });
const reports = reportTools({ state, t, tr, en, num, icon, list, empty, I: { Inbox, Droplet, Clock, Wallet, FileDown }, segmented, section, largeTitle, sector, sectors: () => sectors, inquiries: () => inquiries(), jobMoney: work.money, orderStatus: (o) => blood.statusText(o), inquiryStatus: (q) => statusName[q.status][0], source: (s) => sourceName[s || "web"] });
const orderRow = (o) => blood.orderRow(o);

/* ---------- pages ---------- */
function greeting() {
  const h = new Date().getHours();
  const name = esc((state.me.name || "").split(" ")[0]);
  const hello = h < 12 ? t("صباح الخير", "Good morning") : h < 18 ? t("مساء الخير", "Good afternoon") : t("مساء الخير", "Good evening");
  return name ? `${hello}${en ? "," : "،"} ${name}` : hello;
}
function overview() {
  const qs = inquiries(),
    open = qs.filter((q) => !q.done),
    d = state.data,
    messages = d.orders.filter(blood.unanswered),
    waiting = d.orders.filter((o) => blood.needsMe(o) && !blood.unanswered(o)).sort((a, b) => blood.late(b) - blood.late(a)),
    users = d.users.filter((u) => u.active).length,
    live = state.stories.filter((s) => s.active).length;
  const tiles = [
    [Inbox, t("طلبات تواصل مفتوحة", "Open inquiries"), open.length, "#inbox", open.length ? "warn" : ""],
    [Droplet, t("طلبات دم تحتاج متابعة", "Blood requests needing action"), waiting.length + messages.length, "#sector/blood", waiting.length ? "bad" : ""],
    [Users, t("حسابات نشطة", "Active accounts"), users, "#users", ""],
    [MessageSquareQuote, t("تجارب منشورة", "Published stories"), live, "#content", ""],
  ]
    .map(
      ([I, label, n, href, tone]) =>
        `<a class="tile ${tone}" href="${href}"><span class="tileIcon">${icon(I, 20)}</span><strong>${num(n)}</strong><span>${label}</span></a>`,
    )
    .join("");
  const cards = sectors
    .map((s) => {
      const st = sectorStats(s.key);
      const metric =
        s.key === "blood"
          ? `<span><b>${num(st.waiting)}</b> ${t("بانتظار مركز", "waiting")}</span>${st.messages ? `<span><b>${num(st.messages)}</b> ${t("رسائل", "messages")}</span>` : ""}<span><b>${num(st.orders)}</b> ${t("طلب دم", "requests")}</span>`
          : `<span><b>${num(st.open)}</b> ${t("مفتوحة", "open")}</span><span><b>${num(st.stories)}</b> ${t("تجارب", "stories")}</span>`;
      const alert = (s.key === "blood" ? st.action : st.open) > 0;
      return `<a class="sectorCard" href="#sector/${s.key}" style="--tint:${s.tint}">
        <span class="cover"><img src="/platforms/${s.key}.webp" alt="" loading="lazy">${alert ? `<i class="dot" aria-label="${t("يحتاج متابعة", "Needs attention")}"></i>` : ""}</span>
        <span class="cardBody">${chip(s)}<strong>${esc(s.name)}</strong><small>${num(s.items.length)} ${t("خدمات", "services")}</small>
        <span class="metrics">${metric}</span></span></a>`;
    })
    .join("");
  const attention = [
    ...messages.slice(0, 4).map(orderRow),
    ...waiting.slice(0, 4).map(orderRow),
    ...[...open].sort((a, b) => Boolean(work.need(b)) - Boolean(work.need(a))).slice(0, 6).map(inquiryRow),
  ];
  const activity = d.audit.slice(0, 8).map(activityRow);
  return (
    largeTitle(greeting(), new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })) +
    `<div class="tiles">${tiles}</div>` +
    section(t("القطاعات", "Sectors"), `<div class="sectorGrid">${cards}</div>`) +
    `<div class="columns">` +
    section(t("يحتاج متابعة", "Needs attention"), list(attention, empty(Inbox, t("لا شيء ينتظرك الآن", "Nothing is waiting on you"), t("كل الطلبات تمت متابعتها.", "Every request has been handled.")))) +
    section(t("آخر النشاط", "Recent activity"), list(activity, empty(Activity, t("لا يوجد نشاط بعد", "No activity yet"))), `<a class="pillButton" href="#activity">${t("السجل كامل", "Full log")}</a>`) +
    `</div>`
  );
}

function activityRow(a) {
  const who = state.data.users.find((u) => u.id === a.actor);
  return `<div class="row static"><span class="avatar soft">${icon(Activity, 16)}</span>
    <span class="rowMain"><strong>${auditText[a.act] || esc(a.act)}${a.target ? ` <bdi class="muted" dir="ltr">#${num(a.target)}</bdi>` : ""}</strong><small>${esc(who?.name || who?.email || t("النظام أو زائر", "System or visitor"))} · ${when(a.created)}</small></span></div>`;
}
function activityPage() {
  const who = Number(state.ui.auditWho || 0);
  const rows = state.data.audit.filter((a) => !who || a.actor === who);
  return (
    largeTitle(t("سجل النشاط", "Activity log"), t("آخر 200 إجراء، ومين عمله وإمتى", "The last 200 actions, who and when")) +
    `<label class="search wide">${icon(Users, 17)}<select data-pick="auditWho" aria-label="${t("الشخص", "Person")}"><option value="">${t("كل الأشخاص", "Everyone")}</option>${state.data.users.filter((u) => u.role !== "member").map((u) => `<option value="${u.id}" ${u.id === who ? "selected" : ""}>${esc(u.name || u.email)}</option>`).join("")}</select></label>` +
    list(rows.map(activityRow), empty(History, t("لا يوجد نشاط", "No activity")))
  );
}

function sectorsPage() {
  return (
    largeTitle(t("القطاعات", "Sectors"), t("كل خدمات الشركة في مكان واحد", "Every company service in one place")) +
    `<div class="list">${sectors
      .map((s) => {
        const st = sectorStats(s.key);
        const n = s.key === "blood" ? st.action : st.open;
        return `<a class="row" href="#sector/${s.key}">${chip(s)}<span class="rowMain"><strong>${esc(s.name)}</strong><small>${num(s.items.length)} ${t("خدمات", "services")}</small></span>${n ? `<span class="badge">${num(n)}</span>` : ""}<span class="disclosure">${icon(forward, 18)}</span></a>`;
      })
      .join("")}</div>`
  );
}

function sectorPage(key) {
  const s = sector(key);
  if (!s) return overview();
  const st = sectorStats(key);
  const isBlood = key === "blood";
  const tabs = [
    ...(isBlood
      ? [["orders", t("طلبات الدم", "Requests")], ["donors", t("المتبرعون", "Donors")], ["centers", t("المراكز", "Centers")], ["places", t("أماكن التطبيق", "App places")], ["products", t("المكونات", "Components")], ["requestSettings", t("إعدادات الطلب", "Request form")]]
      : [["requests", t("الطلبات", "Requests")], ["providers", t("مقدمو الخدمة", "Providers")]]),
    ["services", t("الخدمات", "Services")],
    ["stories", t("تجارب العملاء", "Stories")],
  ];
  const tab = tabs.some(([k]) => k === state.ui[key]) ? state.ui[key] : tabs[0][0];
  const stats = (
    isBlood
      ? [[t("بانتظار مركز", "Waiting"), st.waiting], [t("كل الطلبات", "All requests"), st.orders], [t("مراكز نشطة", "Active centers"), state.data.banks.filter((b) => b.active).length], [t("تجارب منشورة", "Live stories"), st.stories]]
      : [[t("طلبات مفتوحة", "Open"), st.open], [t("تم التواصل", "Resolved"), st.done], [t("مقدمو خدمة نشطون", "Active providers"), state.data.providers.filter((p) => p.active && p.sector === key).length], [t("تجارب منشورة", "Live stories"), st.stories]]
  )
    .map(([l, n]) => `<div><strong>${num(n)}</strong><span>${l}</span></div>`)
    .join("");
  let body = "";
  if (tab === "requests") {
    const qs = inquiries().filter((q) => q.sector === key);
    body = `<div class="tabTools">${recordButton(key)}</div>` + list(
      [...qs.filter((q) => !q.done), ...qs.filter((q) => q.done)].map(inquiryRow),
      empty(Inbox, t("لا توجد طلبات تواصل لهذا القطاع بعد", "No inquiries for this sector yet"), t("تظهر هنا طلبات الزوار عند الضغط على «تواصل مع الإدارة» في صفحة القطاع.", "Visitors' requests appear here when they tap “Contact management” on the sector page.")),
    );
  } else if (tab === "providers") body = work.providersTab(key);
  else if (tab === "orders") body = blood.ordersTab();
  else if (tab === "donors") body = blood.donorsTab();
  else if (tab === "centers") body = blood.centersTab();
  else if (tab === "places") body = nearby.tab();
  else if (tab === "products") body = blood.productsTab();
  else if (tab === "requestSettings") body = blood.settingsTab();
  else if (tab === "services") {
    body = `<div class="serviceGrid">${s.items
      .map(
        (i) => `<a class="service" href="/#${key}" target="_blank" rel="noopener"><img src="/platforms/service-${i.id}.webp" alt="" loading="lazy"><span><strong>${esc(tr(i.label))}</strong>${i.detail ? `<small>${esc(tr(i.detail))}</small>` : ""}</span></a>`,
      )
      .join("")}</div>`;
  } else {
    const rows = state.stories.filter((x) => x.sector === key).map(storyRow);
    body = `<div class="tabTools"><button class="pillButton" data-sheet="story" data-sector="${key}">${icon(Plus, 16)} ${t("إضافة تجربة", "Add story")}</button></div>` +
      list(rows, empty(MessageSquareQuote, t("لا توجد تجارب لهذا القطاع", "No stories for this sector")));
  }
  return `<a class="back" href="#sectors">${icon(rtl ? ChevronRight : ChevronLeft, 18)}${t("القطاعات", "Sectors")}</a>
    <header class="hero" style="--tint:${s.tint}"><img src="/platforms/${key}.webp" alt=""><div class="heroText">${chip(s, 22)}<h1 class="largeTitle">${esc(s.name)}</h1><p>${esc(s.lead)}</p>
    <a class="heroLink" href="/#${key}" target="_blank" rel="noopener">${t("عرض الصفحة في الموقع", "View page on the site")} ${icon(ExternalLink, 15)}</a></div></header>
    <div class="stats">${stats}</div>
    ${segmented("sector:" + key, tabs, tab)}
    <div class="tabBody">${body}</div>`;
}

function inboxPage() {
  const f = state.ui.inbox || "open",
    where = state.ui.inboxSector || "all",
    term = (state.ui.inboxSearch || "").toLowerCase();
  const qs = inquiries().filter(
    (q) =>
      (f === "all" || (f === "open" ? !q.done : q.done)) &&
      (where === "all" || q.sector === where) &&
      (!term || [q.name, q.email, q.service, q.phone, q.message].join(" ").toLowerCase().includes(term)),
  );
  const chips = [["all", t("كل القطاعات", "All sectors")], ...sectors.map((s) => [s.key, s.name]), ["general", t("استفسار عام", "General")]]
    .map(([k, l]) => `<button class="filterChip" aria-pressed="${k === where}" data-filter="${k}">${esc(l)}</button>`)
    .join("");
  return (
    largeTitle(t("الوارد", "Inbox"), t("كل الطلبات من كل القطاعات وكل القنوات", "Every request from every sector and channel"), recordButton()) +
    `<div class="toolbar">${segmented("inbox", [["open", t("مفتوحة", "Open")], ["done", t("مقفولة", "Closed")], ["all", t("الكل", "All")]], f)}
     <label class="search">${icon(Search, 17)}<input type="search" data-search="inboxSearch" value="${esc(state.ui.inboxSearch || "")}" placeholder="${t("ابحث بالاسم أو الهاتف أو الخدمة", "Search name, phone or service")}"></label></div>
     <div class="chips">${chips}</div>` +
    list(qs.map(inquiryRow), empty(Inbox, f === "open" ? t("لا توجد طلبات مفتوحة", "No open inquiries") : t("لا توجد نتائج", "No results")))
  );
}

function usersPage() {
  const term = (state.ui.userSearch || "").toLowerCase();
  const rows = state.data.users
    .filter((u) => !term || [u.name, u.email, roles[u.role]].join(" ").toLowerCase().includes(term))
    .map(
      (u) => `<button class="row" data-open="user" data-id="${u.id}"><span class="avatar">${initials(u.name, u.email)}</span>
      <span class="rowMain"><strong>${esc(u.name || "—")}${u.id === state.me.id ? ` <em class="you">${t("أنت", "You")}</em>` : ""}</strong><small dir="ltr">${esc(u.email)}</small></span>
      ${pill(roles[u.role] || esc(u.role), u.role === "admin" ? "info" : "mute")}${u.active ? "" : pill(t("موقوف", "Suspended"), "bad")}
      <span class="disclosure">${icon(forward, 18)}</span></button>`,
    );
  const counts = Object.entries(roles)
    .map(([k, l]) => [l, state.data.users.filter((u) => u.role === k).length])
    .filter(([, n]) => n)
    .map(([l, n]) => `<div><strong>${num(n)}</strong><span>${l}</span></div>`)
    .join("");
  return (
    largeTitle(t("المستخدمون", "People"), t("الحسابات والصلاحيات", "Accounts and access"), `<button class="pillButton" data-sheet="newUser">${icon(UserPlus, 16)} ${t("إضافة مستخدم", "Add person")}</button>`) +
    `<div class="stats">${counts}</div>
     <label class="search wide">${icon(Search, 17)}<input type="search" data-search="userSearch" value="${esc(state.ui.userSearch || "")}" placeholder="${t("ابحث بالاسم أو البريد أو الدور", "Search name, email or role")}"></label>` +
    list(rows, empty(Users, t("لا توجد نتائج", "No results")))
  );
}

function contentPage() {
  const where = state.ui.storySector || "all";
  const chips = [["all", t("الكل", "All")], ...sectors.map((s) => [s.key, s.name])]
    .map(([k, l]) => `<button class="filterChip" aria-pressed="${k === where}" data-story-filter="${k}">${esc(l)}</button>`)
    .join("");
  const stories = state.stories.filter((s) => where === "all" || s.sector === where).map(storyRow);
  const partners = state.partners.map(
    (p) => `<div class="partner"><img src="${esc(p.image)}" alt="" loading="lazy"><strong>${esc(en ? p.en : p.ar)}</strong>
      <button class="iconButton danger" data-act="deletePartner" data-id="${p.id}" data-confirm="${t("حذف هذا الشريك من الموقع؟", "Remove this partner from the site?")}" aria-label="${t("حذف", "Delete")}">${icon(Trash2, 17)}</button></div>`,
  );
  return (
    largeTitle(t("المحتوى", "Content"), t("ما يراه الزوار في الصفحة الرئيسية", "What visitors see on the home page")) +
    section(t("تجارب العملاء", "Client stories"), `<div class="chips">${chips}</div>` + list(stories, empty(MessageSquareQuote, t("لا توجد تجارب", "No stories"))), `<button class="pillButton" data-sheet="story" data-sector="${where === "all" ? "" : where}">${icon(Plus, 15)} ${t("إضافة تجربة", "Add story")}</button>`) +
    section(t("شركاؤنا", "Partners"), partners.length ? `<div class="partnerGrid">${partners.join("")}</div>` : empty(Handshake, t("لم تتم إضافة شركاء بعد", "No partners yet")), `<button class="pillButton" data-sheet="partner">${icon(Plus, 15)} ${t("إضافة شريك", "Add partner")}</button>`)
  );
}

/* ---------- team pages (coordinators, center staff, finance) ---------- */
function opsOverview() {
  const d = state.data,
    me = state.me,
    staff = me.role === "bank",
    center = staff ? d.banks.find((b) => b.id === me.bank) : null;
  const live = d.orders.filter((o) => !["done", "cancelled"].includes(o.status));
  const stage = (o) => o.case?.stage;
  const tiles = (
    staff
      ? [
          [Activity, t("تحتاج مراجعتكم", "Needs your review"), live.filter((o) => o.status === "waiting" && stage(o) === "technical").length, "bad"],
          [Droplet, t("بانتظار قراركم", "Awaiting your decision"), live.filter((o) => o.status === "waiting" && (!o.case || stage(o) === "verified")).length, "warn"],
          [Clock, t("مقبولة قيد التنسيق", "Accepted, in progress"), live.filter((o) => o.status === "accepted").length, ""],
          [Receipt, t("مكتملة", "Completed"), d.orders.filter((o) => o.status === "done").length, ""],
        ]
      : [
          [Droplet, t("بانتظار تعيين مركز", "Needs a center"), live.filter((o) => !o.bank && o.status === "waiting").length, "bad"],
          [Activity, t("بانتظار رد المركز", "Awaiting a center"), live.filter((o) => o.bank && o.status === "waiting").length, "warn"],
          [Clock, t("مقبولة بانتظار الإتمام", "Accepted, to complete"), live.filter((o) => o.status === "accepted").length, ""],
          [Receipt, t("مكتملة", "Completed"), d.orders.filter((o) => o.status === "done").length, ""],
        ]
  )
    .map(([Ic, label, n, tone]) => `<a class="tile ${n ? tone : ""}" href="#requests"><span class="tileIcon">${icon(Ic, 20)}</span><strong>${num(n)}</strong><span>${label}</span></a>`)
    .join("");
  const queue = [...live].sort((a, b) => blood.unanswered(b) - blood.unanswered(a) || blood.late(b) - blood.late(a) || (a.case?.priority?.rank ?? 100) - (b.case?.priority?.rank ?? 100) || a.id - b.id).slice(0, 8);
  return (
    largeTitle(greeting(), center ? `${esc(center.name)} · ${esc(center.city || "")}` : t("تنسيق طلبات الدم", "Blood request coordination")) +
    `<div class="tiles">${tiles}</div>` +
    section(t("يحتاج متابعة الآن", "Needs attention now"), list(queue.map(orderRow), empty(Droplet, t("لا توجد طلبات مفتوحة", "No open requests"), t("ستظهر الطلبات الجديدة هنا فور وصولها.", "New requests appear here as soon as they arrive."))), `<a class="pillButton" href="#requests">${t("كل الطلبات", "All requests")}</a>`) +
    (staff ? "" : section(t("طلبات القطاعات الأخرى", "Other sectors"), list(inquiries().filter((q) => !q.done).sort((a, b) => Boolean(work.need(b)) - Boolean(work.need(a))).slice(0, 6).map(inquiryRow), empty(Inbox, t("لا توجد طلبات مفتوحة", "No open requests"))), `<a class="pillButton" href="#inbox">${t("كل الوارد", "Full inbox")}</a>`))
  );
}
const requestsPage = () =>
  largeTitle(state.me.role === "bank" ? t("طلبات مركزك", "Your center's requests") : t("طلبات الدم", "Blood requests"), t("مرتبة حسب الاستعجال", "Sorted by urgency")) +
  (state.me.role === "coordinator" ? segmented("bloodView", [["orders", t("الطلبات", "Requests")], ["donors", t("المتبرعون", "Donors")]], state.ui.bloodView || "orders") : "") +
  (state.me.role === "coordinator" && state.ui.bloodView === "donors" ? blood.donorsTab() : blood.ordersTab());
const centersPage = () => {
  const view = state.ui.partnersView || "centers";
  return largeTitle(t("المراكز والشركاء", "Centers and providers"), t("الجهات اللي بتستقبل طلبات العملاء", "Who client requests are sent to")) +
    segmented("partnersView", [["centers", t("مراكز الدم", "Blood centers")], ["providers", t("مقدمو الخدمة", "Providers")], ["places", t("أماكن التطبيق", "App places")]], view) +
    `<div class="spaced">${view === "centers" ? blood.centersTab() : view === "places" ? nearby.tab() : work.providersTab()}</div>`;
};

function settingsPage() {
  const me = state.me;
  const wa = state.data.whatsapp || "";
  return (
    largeTitle(t("الإعدادات", "Settings")) +
    (isAdmin() ? section(
      t("الإدارة", "Manage"),
      `<div class="list"><a class="row" href="#content">${chip({ icon: MessageSquareQuote, tint: "#5e5ce6" })}<span class="rowMain"><strong>${t("المحتوى", "Content")}</strong><small>${t("تجارب العملاء والشركاء", "Client stories and partners")}</small></span><span class="disclosure">${icon(forward, 18)}</span></a>
      <a class="row" href="#finance">${chip({ icon: Wallet, tint: "#2fb15d" })}<span class="rowMain"><strong>${t("الحسابات", "Finance")}</strong><small>${t("الدفعات والكشوف", "Payments and statements")}</small></span><span class="disclosure">${icon(forward, 18)}</span></a>
      <a class="row" href="#reports">${chip({ icon: ChartColumn, tint: "#0a84ff" })}<span class="rowMain"><strong>${t("التقارير", "Reports")}</strong><small>${t("الأداء وتنزيل Excel", "Performance and Excel download")}</small></span><span class="disclosure">${icon(forward, 18)}</span></a>
      <a class="row" href="#activity">${chip({ icon: History, tint: "#8e8e93" })}<span class="rowMain"><strong>${t("سجل النشاط", "Activity log")}</strong><small>${t("مين عمل إيه وإمتى", "Who did what, and when")}</small></span><span class="disclosure">${icon(forward, 18)}</span></a></div>`,
    ) +
    section(
      t("التواصل", "Contact"),
      `<form class="list form" data-form="setWhatsApp"><label class="row static field"><span class="rowMain"><strong>${t("رقم واتساب الموقع", "Site WhatsApp number")}</strong><small>${t("يظهر في كل أزرار «تواصل مع الإدارة»", "Used by every “Contact management” button")}</small></span>
      <input name="number" dir="ltr" inputmode="tel" value="${esc(wa ? "+" + wa : "")}" required></label>
      <div class="formFoot"><button class="primary">${t("حفظ", "Save")}</button></div></form>`,
    ) +
    blood.billingSection() : "") +
    section(
      t("الحساب", "Account"),
      `<div class="list"><div class="row static"><span class="avatar">${initials(me.name, me.email)}</span><span class="rowMain"><strong>${esc(me.name || "")}</strong><small dir="ltr">${esc(me.email)}</small></span>${pill(roles[me.role], "info")}</div>
      <button class="row" data-sheet="password">${chip({ icon: KeyRound, tint: "#8e8e93" })}<span class="rowMain"><strong>${t("تغيير كلمة المرور", "Change password")}</strong></span><span class="disclosure">${icon(forward, 18)}</span></button>
      <button class="row" data-lang>${chip({ icon: Globe, tint: "#0a84ff" })}<span class="rowMain"><strong>${t("اللغة", "Language")}</strong><small>${en ? "English" : "العربية"}</small></span><span class="value">${en ? "العربية" : "English"}</span></button>
      <a class="row" href="/">${chip({ icon: ExternalLink, tint: "#2fb15d" })}<span class="rowMain"><strong>${t("فتح الموقع", "Open the website")}</strong></span><span class="disclosure">${icon(forward, 18)}</span></a>
      <button class="row destructive" data-logout>${chip({ icon: LogOut, tint: "#ca153e" })}<span class="rowMain"><strong>${t("تسجيل الخروج", "Sign out")}</strong></span></button></div>`,
    )
  );
}

/* ---------- sheet details ---------- */
function inquirySheet(id) {
  const q = inquiries().find((x) => x.id === id);
  if (!q) return "";
  const s = sector(q.sector);
  const subject = encodeURIComponent(`AEKR Group · ${tr(q.service) || ""}`);
  const wa = q.phone ? `https://wa.me/${q.phone}?text=${encodeURIComponent(t("مرحبًا، بخصوص طلبك عن ", "Hello, about your request for ") + (tr(q.service) || ""))}` : "";
  return `<h2 id="sheetTitle">${esc(q.name || q.email || t("زائر", "Visitor"))}</h2>
    <p class="sheetSub">${statusPill(q)} ${pill(sourceName[q.source || "web"], "mute")}</p>
    <dl class="facts">
      <div><dt>${t("القطاع", "Sector")}</dt><dd>${s ? chip(s, 15) + " " + esc(s.name) : t("استفسار عام", "General")}</dd></div>
      <div><dt>${t("الخدمة المطلوبة", "Topic")}</dt><dd>${esc(tr(q.service) || "—")}</dd></div>
      ${q.phone ? `<div><dt>${t("الهاتف", "Phone")}</dt><dd dir="ltr">${esc(localPhone(q.phone))}</dd></div>` : ""}
      ${q.email ? `<div><dt>${t("البريد", "Email")}</dt><dd dir="ltr">${esc(q.email)}</dd></div>` : ""}
      <div><dt>${t("وقت الطلب", "Received")}</dt><dd>${when(q.created)}</dd></div>
      ${q.author_name ? `<div><dt>${t("سجّله", "Entered by")}</dt><dd>${esc(q.author_name)}</dd></div>` : ""}
      <div><dt>${t("رقم الطلب", "Reference")}</dt><dd>#${num(q.id)}</dd></div>
    </dl>
    ${q.message ? `<h3 class="sheetHead3">${t("الطلب", "Request")}</h3><p class="note">${esc(q.message)}</p>` : ""}
    ${q.note ? `<h3 class="sheetHead3">${t("ملاحظة الفريق", "Team note")}</h3><p class="note">${esc(q.note)}</p>` : ""}
    <div class="actionStack">
      ${q.phone ? `<a class="secondary" href="tel:${esc(telLink(q.phone))}">${icon(Phone, 18)} ${t("اتصال", "Call")}</a><a class="secondary" href="${esc(wa)}" target="_blank" rel="noopener">${t("واتساب", "WhatsApp")}</a>` : ""}
      ${q.email ? `<a class="secondary" href="mailto:${esc(q.email)}?subject=${subject}">${icon(Mail, 18)} ${t("مراسلة بالبريد", "Email")}</a>` : ""}
      ${q.sector === "blood" && q.status !== "done" ? `<a class="secondary" href="/#new">${icon(Droplet, 18)} ${t("تحويله لطلب دم كامل", "Turn into a full blood request")}</a>` : ""}
    </div>
    ${work.inquirySection(q)}
    <h3 class="sheetHead3">${t("تحديث الحالة", "Update status")}</h3>
    ${inlineForm("inquiryStatus", select("status", t("الحالة", "Status"), Object.fromEntries(Object.entries(statusName).map(([k, [l]]) => [k, l])), q.status) + select("sector", t("القطاع", "Sector"), [...sectors.map((x) => [x.key, x.name]), ["general", t("استفسار عام", "General inquiry")]], q.sector) + area("note", t("ملاحظة (مطلوبة لو الطلب لم يتم)", "Note (needed if it was not completed)"), 'maxlength="1000" rows="2"'), t("حفظ", "Save"), { id: q.id, reopen: "inquiry:" + q.id, tone: "primary" })}`;
}
function userSheet(id) {
  const u = state.data.users.find((x) => x.id === id);
  if (!u) return "";
  const self = u.id === state.me.id;
  return `<div class="sheetHero"><span class="avatar big">${initials(u.name, u.email)}</span><h2 id="sheetTitle">${esc(u.name || "—")}</h2><p dir="ltr">${esc(u.email)}</p></div>
    <dl class="facts"><div><dt>${t("الدور", "Role")}</dt><dd>${roles[u.role] || esc(u.role)}</dd></div>
    <div><dt>${t("الحالة", "Status")}</dt><dd>${u.active ? t("نشط", "Active") : t("موقوف", "Suspended")}</dd></div>
    ${u.bank ? `<div><dt>${t("المركز", "Center")}</dt><dd>${esc(state.data.banks.find((b) => b.id === u.bank)?.name || "")}</dd></div>` : ""}
    ${u.provider ? `<div><dt>${t("النشاط", "Business")}</dt><dd>${esc(state.data.providers.find((p) => p.id === u.provider)?.name || "")}</dd></div>` : ""}
    <div><dt>${t("أُنشئ", "Created")}</dt><dd>${when(u.created)}</dd></div><div><dt>${t("آخر دخول", "Last sign-in")}</dt><dd>${when(u.last_login)}</dd></div>
    <div><dt>${t("جلسات مفتوحة", "Open sessions")}</dt><dd>${num(u.sessions)}</dd></div></dl>
    <div class="sheetActions"><button class="secondary" data-sheet="editUser" data-id="${u.id}">${icon(Pencil, 17)} ${t("تعديل البيانات", "Edit details")}</button>
      ${self ? "" : `<button class="secondary" data-sheet="resetPassword" data-id="${u.id}">${icon(KeyRound, 17)} ${t("كلمة مرور جديدة", "New password")}</button>`}</div>
    ${self ? `<p class="note">${t("لا يمكنك إيقاف حسابك أو إنهاء جلستك من هنا.", "You can't suspend or sign out your own account here.")}</p>` : `<div class="sheetActions">
      ${u.sessions ? `<button class="secondary" data-act="endSessions" data-id="${u.id}" data-close data-confirm="${t("تسجيل خروج هذا المستخدم من كل الأجهزة؟", "Sign this person out on every device?")}">${t("إنهاء الجلسات", "End sessions")}</button>` : ""}
      <button class="${u.active ? "destructiveButton" : "primary"}" data-act="toggleUser" data-id="${u.id}" data-close ${u.active ? `data-confirm="${t("إيقاف هذا الحساب؟ لن يستطيع تسجيل الدخول.", "Suspend this account? They won't be able to sign in.")}"` : ""}>${u.active ? t("إيقاف الحساب", "Suspend") : t("إعادة التفعيل", "Reactivate")}</button></div>`}`;
}

/* ---------- form sheets ---------- */
const genButton = `<button type="button" class="textButton" data-generate>${icon(WandSparkles, 15)} ${t("توليد كلمة مرور قوية", "Generate a strong password")}</button>`;
const passField = (label) => field("password", label, 'type="text" dir="ltr" minlength="12" maxlength="128" required autocomplete="new-password"', t("12 حرفًا على الأقل. انسخها وأرسلها لصاحب الحساب بطريقة آمنة.", "At least 12 characters. Copy it and share it with the person securely.")) + genButton;
const bankChoices = () => [["", t("اختر المركز", "Choose a center")], ...state.data.banks.filter((b) => b.active).map((b) => [b.id, b.name])];
// Only the choice that fits the role is shown (and sent).
const workplaceFields = (role, bank = "", provider = "") =>
  `<div data-for="bank" ${role === "bank" ? "" : "hidden"}>${select("bank", t("المركز", "Center"), bankChoices(), bank, role === "bank" ? "required" : "disabled")}</div>` +
  `<div data-for="provider" ${role === "provider" ? "" : "hidden"}>${select("provider", t("التاجر أو مقدم الخدمة", "Merchant or provider"), [["", t("اختر", "Choose")], ...state.data.providers.filter((p) => p.active).map((p) => [p.id, `${p.name} · ${sector(p.sector)?.name}`])], provider, role === "provider" ? "required" : "disabled")}</div>`;
const forms = {
  record: (_id, el) => {
    const chosen = el?.dataset.sector || "";
    const options = [["", t("اختر القطاع", "Choose a sector")], ...sectors.map((x) => [x.key, x.name]), ["general", t("استفسار عام", "General inquiry")]];
    const topics = sectors.flatMap((x) => (x.items || []).map((i) => tr(i.label)));
    return sheetForm("record", t("تسجيل طلب يدوي", "Record a request"),
      `<p class="hint">${t("لأي طلب وصل بالتليفون أو واتساب أو زيارة، علشان يتسجل ويتابَع زي طلبات الموقع.", "For any request that came by phone, WhatsApp or a visit, so it is recorded and followed like site requests.")}</p>` +
      select("source", t("وصل عن طريق", "Came by"), [["phone", sourceName.phone], ["whatsapp", sourceName.whatsapp], ["visit", sourceName.visit], ["email", sourceName.email]], "phone") +
      select("sector", t("القطاع", "Sector"), options, chosen) +
      field("service", t("الخدمة المطلوبة (اختياري)", "Service (optional)"), 'maxlength="90" list="recordTopics"') + `<datalist id="recordTopics">${topics.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>` +
      field("name", t("اسم العميل", "Client name"), 'required maxlength="90" autocomplete="off"') +
      field("phone", t("رقم الهاتف", "Phone"), 'required type="tel" dir="ltr" inputmode="tel" maxlength="32" autocomplete="off"') +
      area("message", t("تفاصيل الطلب", "Request details"), 'maxlength="1000" rows="4"') +
      `<p class="hint">${t("طلب الدم؟ سجّله هنا للمتابعة، أو افتح", "A blood request? Record it here, or open")} <a href="/#new">${t("نموذج طلب الدم الكامل", "the full blood form")}</a> ${t("علشان يمشي على المنسق والمراكز.", "so it goes through coordinators and centers.")}</p>`,
      t("تسجيل الطلب", "Record request"));
  },
  newUser: (_id, el) =>
    sheetForm("user", t("مستخدم جديد", "New person"),
      field("name", t("الاسم", "Name"), "required maxlength=128") + field("email", t("البريد الإلكتروني", "Email"), 'type="email" dir="ltr" required maxlength=128') +
      passField(t("كلمة المرور", "Password")) + select("role", t("الدور", "Role"), roles, el?.dataset.provider ? "provider" : "member") + workplaceFields(el?.dataset.provider ? "provider" : "member", "", el?.dataset.provider),
      t("إنشاء الحساب", "Create account")),
  editUser: (id) => {
    const u = state.data.users.find((x) => x.id === id);
    const self = u.id === state.me.id;
    return sheetForm("editUser", esc(u.name || u.email),
      field("name", t("الاسم", "Name"), `required maxlength=128 value="${esc(u.name)}"`) + field("email", t("البريد الإلكتروني", "Email"), `type="email" dir="ltr" required maxlength=128 value="${esc(u.email)}"`) +
      (self ? `<p class="hint">${t("لا يمكنك تغيير دور حسابك.", "You can't change your own role.")}</p>` + `<input type="hidden" name="role" value="${u.role}">` : select("role", t("الدور", "Role"), roles, u.role)) +
      (self ? "" : workplaceFields(u.role, u.bank || "", u.provider || "")),
      t("حفظ", "Save"), { id: u.id, reopen: "user:" + u.id, note: self ? "" : t("تغيير الدور أو البريد يُخرج المستخدم من كل الأجهزة.", "Changing the role or email signs the person out everywhere.") });
  },
  resetPassword: (id) => {
    const u = state.data.users.find((x) => x.id === id);
    return sheetForm("resetPassword", t("كلمة مرور جديدة", "New password"), passField(`${t("لـ", "For")} ${esc(u.name || u.email)}`), t("تعيين كلمة المرور", "Set password"),
      { id: u.id, reopen: "user:" + u.id, note: t("سيُسجَّل خروج المستخدم من كل الأجهزة.", "The person will be signed out everywhere.") });
  },
  password: () =>
    sheetForm("password", t("تغيير كلمة المرور", "Change password"),
      field("old", t("كلمة المرور الحالية", "Current password"), 'type="password" dir="ltr" required autocomplete="current-password"') +
      field("password", t("كلمة المرور الجديدة", "New password"), 'type="password" dir="ltr" minlength="12" maxlength="128" required autocomplete="new-password"', t("12 حرفًا على الأقل. ستبقى مسجلًا هنا وتخرج من الأجهزة الأخرى.", "At least 12 characters. You stay signed in here and are signed out elsewhere.")),
      t("حفظ", "Save")),
  story: (_, el) =>
    sheetForm("addTestimonial", t("تجربة عميل جديدة", "New client story"),
      field("name_ar", t("الاسم بالعربية", "Arabic name"), 'required maxlength=90 dir="rtl"') + field("name_en", t("الاسم بالإنجليزية", "English name"), 'required maxlength=90 dir="ltr"') +
      select("sector", t("القطاع", "Sector"), { "": t("اختر القطاع", "Choose a sector"), ...Object.fromEntries(sectors.map((x) => [x.key, x.name])) }, el?.dataset.sector || "") +
      area("quote_ar", t("التجربة بالعربية", "Arabic story"), 'required minlength=40 maxlength=600 rows=4 dir="rtl"') + area("quote_en", t("التجربة بالإنجليزية", "English story"), 'required minlength=40 maxlength=700 rows=4 dir="ltr"') +
      field("photo", t("صورة صاحب التجربة", "Client photo"), 'type="file" accept="image/*" required data-preview="photo"') + `<div class="preview round" aria-live="polite"></div>` +
      `<label class="check"><input type="checkbox" required><span>${t("أقر بأن التجربة حقيقية وأن صاحبها وافق على نشر اسمه وصورته", "I confirm this story is real and its owner consented to publishing their name and photo")}</span></label>`,
      t("إضافة التجربة", "Add story"), { note: t("تظهر التجارب المفعّلة في الصفحة الرئيسية وتتبدل كل 30 ثانية.", "Active stories appear on the home page and rotate every 30 seconds.") }),
  partner: () =>
    sheetForm("addPartner", t("شريك جديد", "New partner"),
      field("ar", t("اسم الشريك بالعربية", "Arabic name"), 'required maxlength=90 dir="rtl"') + field("en", t("اسم الشريك بالإنجليزية", "English name"), 'required maxlength=90 dir="ltr"') +
      field("logo", t("الشعار · PNG / WebP / JPG", "Logo · PNG / WebP / JPG"), 'type="file" accept="image/png,image/webp,image/jpeg" required data-preview="logo"') +
      `<label class="check"><input type="checkbox" name="clear" data-preview="logo"><span>${t("إزالة الخلفية البيضاء", "Remove white background")}</span></label><div class="preview" aria-live="polite"></div>`,
      t("إضافة الشريك", "Add partner")),
  center: (id) => blood.centerSheet(id),
  provider: (id, el) => work.providerForm(id, el),
  place: (id) => nearby.form(id),
  refund: (id) => blood.refundSheet(id),
  product: (id) => blood.productSheet(id),
  pay: (id) => blood.paySheet(id),
  clientPay: (id) => blood.clientPaySheet(id),
  donorAdd: () => blood.donorAddSheet(),
  donorMatch: (id) => blood.matchSheet(id),
  config: (_, el) => blood.configSheet(el.dataset.group, el.dataset.item),
};
const sheets = { place: (id) => nearby.sheet(id), inquiry: (id) => inquirySheet(id), order: (id) => blood.orderSheet(id), donor: (id) => blood.donorSheet(id), user: (id) => userSheet(id), product: (id) => blood.productSheet(id), center: (id) => blood.centerSheet(id), job: (id) => work.jobSheet(id), provider: (id) => work.providerSheet(id) };

/* ---------- shell ---------- */
const root = document.querySelector("#console");
const nav = () => [
  ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
  ["inbox", Inbox, t("الوارد", "Inbox"), inquiries().filter((q) => !q.done).length],
];
const admin = () => [
  ["users", Users, t("المستخدمون", "People")],
  ["content", MessageSquareQuote, t("المحتوى", "Content")],
  ["finance", Wallet, t("الحسابات", "Finance")],
  ["reports", ChartColumn, t("التقارير", "Reports")],
  ["activity", History, t("سجل النشاط", "Activity log")],
  ["settings", Settings, t("الإعدادات", "Settings")],
];
// What each role sees. Admins get everything; the team gets their own work only.
const teamNav = {
  coordinator: [
    ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
    ["requests", Droplet, t("طلبات الدم", "Blood requests"), () => state.data.orders.filter((o) => blood.needsMe(o)).length],
    ["inbox", Inbox, t("الوارد", "Inbox"), () => inquiries().filter((q) => !q.done).length],
    ["centers", Hospital, t("الشركاء", "Partners")],
    ["settings", Settings, t("الإعدادات", "Settings")],
  ],
  bank: [
    ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
    ["requests", Droplet, t("طلبات المركز", "Center requests"), () => state.data.orders.filter((o) => blood.needsMe(o)).length],
    ["settings", Settings, t("الإعدادات", "Settings")],
  ],
  provider: [
    ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
    ["requests", Inbox, t("الطلبات", "Requests"), () => work.waiting()],
    ["settings", Settings, t("الإعدادات", "Settings")],
  ],
  finance: [
    ["finance", Wallet, t("الحسابات", "Finance"), () => [...state.data.payments, ...state.data.clients.payments].filter((p) => p.status === "pending").length],
    ["requests", Droplet, t("الطلبات", "Requests")],
    ["settings", Settings, t("الإعدادات", "Settings")],
  ],
};
const home = () => (state.me?.role === "finance" ? "finance" : "overview");
const allowed = (r) => isAdmin() || teamNav[state.me.role].some(([k]) => k === r);
const route = () => {
  const h = location.hash.slice(1) || home();
  return h.startsWith("sector/") ? ["sector", h.slice(7)] : [h, null];
};
function navLink([key, I, label, badge], current) {
  return `<a href="#${key}" class="navItem" ${current ? 'aria-current="page"' : ""}>${icon(I, 19)}<span>${label}</span>${badge ? `<span class="badge">${num(badge)}</span>` : ""}</a>`;
}
function teamShell(r) {
  const items = teamNav[state.me.role].map(([k, I, l, b]) => [k, I, l, b?.()]);
  const titles = Object.fromEntries(items.map(([k, , l]) => [k, l]));
  const side = `<aside class="sidebar" aria-label="${t("التنقل", "Navigation")}">
    <a class="brand" href="#${home()}"><img src="/logo.webp" alt="AEKR Group" width="74" height="48"><span>${t("لوحة التحكم", "Console")}</span></a>
    <nav>${items.map((n) => navLink(n, r === n[0])).join("")}</nav>
    <div class="sideFoot"><span class="avatar small">${initials(state.me.name, state.me.email)}</span><span class="who"><strong>${esc(state.me.name || "")}</strong><small>${roles[state.me.role]}</small></span>
      <button class="iconButton" data-logout aria-label="${t("تسجيل الخروج", "Sign out")}" title="${t("تسجيل الخروج", "Sign out")}">${icon(LogOut, 18)}</button></div></aside>`;
  const tabbar = `<nav class="tabbar" aria-label="${t("التنقل", "Navigation")}">${items
    .map(([k, I, l, b]) => `<a href="#${k}" ${r === k ? 'aria-current="page"' : ""}>${icon(I, 22)}<span>${l}</span>${b ? `<i class="badge">${num(b)}</i>` : ""}</a>`)
    .join("")}</nav>`;
  const merchant = state.me.role === "provider";
  const page = r === "requests" ? (merchant ? work.page() : requestsPage()) : r === "inbox" ? inboxPage() : r === "centers" ? centersPage() : r === "finance" ? blood.financePage() : r === "settings" ? settingsPage() : merchant ? work.home() : opsOverview();
  return `${side}<div class="stage"><header class="bar"><strong class="barTitle">${esc(titles[r] || "")}</strong>
    <button class="iconButton" data-refresh aria-label="${t("تحديث البيانات", "Refresh data")}" title="${t("تحديث", "Refresh")}">${icon(RefreshCw, 18)}</button></header>
    <main class="page" id="page">${page}</main></div>${tabbar}`;
}
function shell() {
  const [r, key] = route();
  if (!isAdmin()) return teamShell(allowed(r) ? r : home());
  const side = `<aside class="sidebar" aria-label="${t("التنقل", "Navigation")}">
    <a class="brand" href="#overview"><img src="/logo.webp" alt="AEKR Group" width="74" height="48"><span>${t("لوحة التحكم", "Console")}</span></a>
    <nav>${nav().map((n) => navLink(n, r === n[0])).join("")}
      <p class="navHead">${t("القطاعات", "Sectors")}</p>
      ${sectors
        .map((s) => {
          const st = sectorStats(s.key);
          const n = s.key === "blood" ? st.action : st.open;
          return `<a href="#sector/${s.key}" class="navItem" ${r === "sector" && key === s.key ? 'aria-current="page"' : ""}>${chip(s, 15)}<span>${esc(s.name)}</span>${n ? `<span class="badge">${num(n)}</span>` : ""}</a>`;
        })
        .join("")}
      <p class="navHead">${t("الإدارة", "Manage")}</p>${admin().map((n) => navLink(n, r === n[0])).join("")}</nav>
    <div class="sideFoot"><span class="avatar small">${initials(state.me.name, state.me.email)}</span><span class="who"><strong>${esc(state.me.name || "")}</strong><small>${roles[state.me.role]}</small></span>
      <button class="iconButton" data-logout aria-label="${t("تسجيل الخروج", "Sign out")}" title="${t("تسجيل الخروج", "Sign out")}">${icon(LogOut, 18)}</button></div></aside>`;
  const tabs = [
    ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
    ["sectors", LayoutGrid, t("القطاعات", "Sectors")],
    ["inbox", Inbox, t("الوارد", "Inbox"), inquiries().filter((q) => !q.done).length],
    ["users", Users, t("الأشخاص", "People")],
    ["settings", Settings, t("الإعدادات", "Settings")],
  ];
  const tabbar = `<nav class="tabbar" aria-label="${t("التنقل", "Navigation")}">${tabs
    .map(([k, I, l, b]) => `<a href="#${k}" ${r === k || (k === "sectors" && r === "sector") || (k === "settings" && ["content", "finance", "reports", "activity"].includes(r)) ? 'aria-current="page"' : ""}>${icon(I, 22)}<span>${l}</span>${b ? `<i class="badge">${num(b)}</i>` : ""}</a>`)
    .join("")}</nav>`;
  const page =
    r === "sector" ? sectorPage(key) : r === "sectors" ? sectorsPage() : r === "inbox" ? inboxPage() : r === "users" ? usersPage() : r === "content" ? contentPage() : r === "settings" ? settingsPage() : r === "finance" ? blood.financePage() : r === "reports" ? reports.page() : r === "activity" ? activityPage() : overview();
  const compact =
    r === "sector" ? sector(key)?.name : { overview: t("نظرة عامة", "Overview"), sectors: t("القطاعات", "Sectors"), inbox: t("الوارد", "Inbox"), users: t("المستخدمون", "People"), content: t("المحتوى", "Content"), settings: t("الإعدادات", "Settings"), finance: t("الحسابات", "Finance"), reports: t("التقارير", "Reports"), activity: t("سجل النشاط", "Activity log") }[r] || t("نظرة عامة", "Overview");
  return `${side}<div class="stage"><header class="bar"><strong class="barTitle">${esc(compact || "")}</strong>
    <button class="iconButton" data-refresh aria-label="${t("تحديث البيانات", "Refresh data")}" title="${t("تحديث", "Refresh")}">${icon(RefreshCw, 18)}</button></header>
    <main class="page" id="page">${page}</main></div>${tabbar}`;
}

let observer;
function render() {
  if (!state.me) return signIn();
  if (!team.includes(state.me.role)) return notAdmin();
  root.className = "app";
  root.innerHTML = shell();
  // A long tab strip scrolls sideways: keep the open tab in sight after a redraw.
  for (const strip of root.querySelectorAll(".segmented.many")) {
    const tab = strip.querySelector('[aria-selected="true"]'), s = strip.getBoundingClientRect(), b = tab?.getBoundingClientRect();
    if (b) strip.scrollLeft += b.left + b.width / 2 - s.left - s.width / 2;
  }
  known = waitingOnMe();
  document.title = known ? `(${num(known)}) ${pageTitle}` : pageTitle;
  // Large title collapses into the material bar once it scrolls under it.
  observer?.disconnect();
  const title = root.querySelector(".largeTitle"),
    bar = root.querySelector(".bar");
  if (title) {
    observer = new IntersectionObserver(([e]) => bar.classList.toggle("collapsed", !e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
    observer.observe(title);
  }
}

function signIn(error = "") {
  root.className = "auth";
  root.innerHTML = `<form class="authCard" data-signin>
    <img src="/logo.webp" alt="AEKR Group" width="140" height="91">
    <h1>${t("لوحة التحكم", "Control console")}</h1><p>${t("سجّل الدخول بحساب فريق العمل للمتابعة.", "Sign in with your team account to continue.")}</p>
    <label><span>${t("البريد الإلكتروني", "Email")}</span><input name="email" type="email" dir="ltr" autocomplete="username" required></label>
    <label><span>${t("كلمة المرور", "Password")}</span><input name="password" type="password" dir="ltr" autocomplete="current-password" required></label>
    <p class="error" role="alert">${esc(error)}</p>
    <button class="primary">${t("تسجيل الدخول", "Sign in")}</button>
    <a href="/">${t("العودة إلى الموقع", "Back to the website")}</a></form>`;
  root.querySelector("input")?.focus();
}
function notAdmin() {
  root.className = "auth";
  root.innerHTML = `<div class="authCard"><img src="/logo.webp" alt="AEKR Group" width="140" height="91"><h1>${t("لفريق العمل فقط", "Team only")}</h1>
    <p>${t("لوحة التحكم لفريق الشركة والمراكز. يمكنك متابعة طلباتك من حسابك في الموقع.", "The console is for the company and center teams. Follow your requests from your account on the website.")}</p>
    <a class="primary" href="/#account">${t("الذهاب إلى حسابي", "Go to my account")}</a><button class="textButton" data-logout>${t("تسجيل الخروج", "Sign out")}</button></div>`;
}

/* ---------- toast ---------- */
const toast = document.createElement("div");
toast.className = "toast";
toast.setAttribute("role", "status");
toast.setAttribute("aria-live", "polite");
document.body.append(toast);
let toastTimer;
function say(text, tone = "good") {
  toast.textContent = text;
  toast.dataset.tone = tone;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* ---------- sheet: a spring you can grab ---------- */
const layer = document.createElement("div");
layer.className = "sheetLayer";
layer.hidden = true;
layer.innerHTML = `<div class="scrim" data-dismiss></div><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1">
  <div class="sheetHead"><span class="grabber" aria-hidden="true"></span><button class="iconButton close" data-dismiss aria-label="${t("إغلاق", "Close")}">${icon(X, 18)}</button></div>
  <div class="sheetBody"></div></section>`;
document.body.append(layer);
const sheet = layer.querySelector(".sheet"),
  scrim = layer.querySelector(".scrim"),
  sheetBody = layer.querySelector(".sheetBody");
const phone = () => matchMedia("(max-width: 759px)").matches;
// Off-screen distance: the sheet's own size along the axis it travels.
const extent = () => (phone() ? sheet.offsetHeight : sheet.offsetWidth) + 24;
// Side sheet enters from the inline end (left in Arabic, right in English).
const side = () => (rtl ? -1 : 1);
const motion = spring(
  (v) => {
    sheet.style.transform = phone() ? `translate3d(0,${v}px,0)` : `translate3d(${side() * v}px,0,0)`;
    scrim.style.opacity = String(Math.max(0, Math.min(1, 1 - v / extent())));
  },
  { damping: 1, response: 0.38 },
);
let returnFocus = null,
  sheetOpen = false;
function openSheet(html) {
  sheetBody.innerHTML = html;
  if (!sheetOpen) returnFocus = document.activeElement;
  sheetOpen = true;
  layer.hidden = false;
  document.documentElement.classList.add("locked");
  if (reducedMotion()) {
    motion.set(0);
    layer.classList.add("fade");
  } else if (motion.value === 0 && !layer.dataset.moving) {
    motion.set(extent()); // start from off-screen, or from wherever it is mid-close
    motion.to(0);
  } else motion.to(0);
  layer.dataset.moving = "1";
  sheet.focus({ preventScroll: true });
}
function closeSheet(velocity = 0) {
  if (!sheetOpen) return;
  sheetOpen = false;
  document.documentElement.classList.remove("locked");
  const finish = () => {
    layer.hidden = true;
    delete layer.dataset.moving;
    layer.classList.remove("fade");
    motion.set(0);
    returnFocus?.focus?.({ preventScroll: true });
  };
  if (reducedMotion()) return finish();
  motion.to(extent(), { initialVelocity: velocity }, finish);
}
// Drag-to-dismiss on phones: 1:1 tracking from the grab point, rubber-band
// when pulled up, and a projected release that decides close vs. settle.
(() => {
  let id = null,
    y0 = 0,
    start = 0,
    history = [];
  const head = sheet.querySelector(".sheetHead");
  head.style.touchAction = "none";
  head.addEventListener("pointerdown", (e) => {
    if (!phone() || e.target.closest("button")) return;
    id = e.pointerId;
    head.setPointerCapture(id);
    y0 = e.clientY;
    start = motion.value; // grab it wherever it is, even mid-flight
    motion.stop();
    history = [[e.clientY, e.timeStamp]];
  });
  head.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const raw = start + e.clientY - y0;
    motion.set(raw < 0 ? rubberband(raw, sheet.offsetHeight) : raw);
    history.push([e.clientY, e.timeStamp]);
    if (history.length > 6) history.shift();
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const [a, b] = [history[0], history[history.length - 1]];
    const v = b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;
    if (motion.value + project(v, 0.99) > sheet.offsetHeight * 0.45) closeSheet(v);
    else motion.to(0, { initialVelocity: v });
  };
  head.addEventListener("pointerup", end);
  head.addEventListener("pointercancel", end);
})();

/* ---------- interaction ---------- */
async function refresh(quiet = true) {
  try {
    await load();
    render();
    if (!quiet) say(t("تم تحديث البيانات", "Data refreshed"));
  } catch (e) {
    if (!state.me) return signIn();
    say(e.message, "bad");
  }
}
const done = {
  record: t("تم تسجيل الطلب", "Request recorded"),
  inquiryStatus: t("تم تحديث الحالة", "Status updated"),
  resolve: t("تم تعليم الطلب كمكتمل", "Marked as resolved"),
  toggleTestimonial: t("تم تحديث ظهور التجربة", "Story visibility updated"),
  deleteTestimonial: t("تم حذف التجربة", "Story deleted"),
  deletePartner: t("تم حذف الشريك", "Partner removed"),
  toggleUser: t("تم تحديث حالة الحساب", "Account status updated"),
  endSessions: t("تم إنهاء الجلسات", "Sessions ended"),
  toggleBank: t("تم تحديث حالة المركز", "Center status updated"),
  setWhatsApp: t("تم حفظ رقم واتساب", "WhatsApp number saved"),
  user: t("تم إنشاء الحساب", "Account created"),
  editUser: t("تم حفظ بيانات المستخدم", "Details saved"),
  resetPassword: t("تم تعيين كلمة المرور الجديدة", "New password set"),
  password: t("تم تغيير كلمة مرورك", "Your password was changed"),
  addTestimonial: t("تمت إضافة التجربة", "Story added"),
  addPartner: t("تمت إضافة الشريك", "Partner added"),
  bank: t("تم حفظ المركز", "Center saved"),
  saveProduct: t("تم حفظ النوع", "Component saved"),
  toggleProduct: t("تم تحديث النوع", "Component updated"),
  addOption: t("تمت إضافة المواصفة", "Specification added"),
  toggleOption: t("تم تحديث المواصفة", "Specification updated"),
  config: t("تم حفظ إعدادات الطلب", "Request settings saved"),
  case: t("تم تسجيل الإجراء", "Action recorded"),
  route: t("تم تحويل الطلب للمركز", "Request routed"),
  accept: t("تم تأكيد القبول", "Acceptance confirmed"),
  decline: t("تم تسجيل تعذّر التوفير", "Marked unavailable"),
  finish: t("تم إتمام التنسيق", "Coordination completed"),
  cancel: t("تم إلغاء الطلب", "Request cancelled"),
  pay: t("أُرسلت الدفعة للمراجعة", "Payment sent for review"),
  approve: t("تم اعتماد الدفعة وترحيلها", "Payment approved and posted"),
  reject: t("تم رفض الدفعة", "Payment rejected"),
  donorAdd: t("تمت إضافة المتبرع", "Donor added"),
  donorLink: t("تم ترشيح المتبرع للطلب", "Donor linked to the request"),
  donorStatus: t("تم تحديث حالة المتبرع", "Donor status updated"),
  donorGave: t("تم تسجيل التبرع", "Donation recorded"),
  donorToggle: t("تم تحديث حالة المتبرع", "Donor updated"),
  billing: t("تم حفظ الرسوم وطرق الدفع", "Fee and payment methods saved"),
  clientPay: t("أُرسل المبلغ للمراجعة", "Payment sent for review"),
  clientApprove: t("تم اعتماد دفعة العميل", "Client payment approved"),
  clientReject: t("تم رفض دفعة العميل", "Client payment rejected"),
  clientRefund: t("تم تسجيل رد المبلغ", "Refund recorded"),
  withdraw: t("رجع الطلب للبحث عن مركز آخر", "The request is back for another center"),
  provider: t("تم حفظ مقدم الخدمة", "Provider saved"),
  toggleProvider: t("تم تحديث حالة مقدم الخدمة", "Provider status updated"),
  place: t("تم حفظ المكان", "Place saved"),
  togglePlace: t("تم تحديث ظهور المكان", "Place visibility updated"),
  deletePlace: t("تم حذف المكان", "Place deleted"),
  jobSend: t("أُرسل الطلب لمقدم الخدمة", "Sent to the provider"),
  jobOffer: t("تم إرسال العرض", "Offer sent"),
  jobAgree: t("تم تسجيل الاتفاق", "Agreement recorded"),
  jobDone: t("تم تسجيل التنفيذ", "Marked as completed"),
  jobDecline: t("تم تسجيل الاعتذار", "Declined"),
  jobCancel: t("تم سحب الطلب", "Request withdrawn"),
  jobNote: t("تم إرسال الرسالة", "Message sent"),
};
// The action is already saved by now: a failed reload must not look like a
// failed action, or people do it twice.
async function reload(message) {
  try {
    await load();
    render();
    say(message);
  } catch {
    if (!state.me) return expired();
    say(t("تم الحفظ، لكن تعذر تحديث الشاشة. اضغط تحديث.", "Saved, but the screen could not refresh. Tap refresh."), "bad");
  }
}
function expired() {
  closeSheet();
  signIn(t("انتهت الجلسة. سجّل الدخول مرة أخرى.", "Your session ended. Sign in again."));
}
async function act(name, payload, control) {
  if (control) control.disabled = true;
  try {
    await api("action", { act: name, ...payload });
  } catch (e) {
    if (!state.me) return expired();
    say(e.message, "bad");
    if (control) control.disabled = false;
    return false;
  }
  await reload(done[name] || t("تم", "Done"));
  return true;
}

document.addEventListener("click", async (e) => {
  const el = e.target.closest("button, a, [data-dismiss]");
  if (!el) return;
  if (el.matches("[data-dismiss]")) return closeSheet();
  if (el.matches("[data-refresh]")) {
    el.classList.add("spin");
    await refresh(false);
    return;
  }
  if (el.matches("[data-logout]")) {
    await api("action", { act: "logout" }).catch(() => {});
    sessionStorage.removeItem("aekrKey");
    state.me = null;
    closeSheet();
    return signIn();
  }
  if (el.matches("[data-lang]")) {
    localStorage.setItem("aekr-language", en ? "ar" : "en");
    return location.reload();
  }
  if (el.dataset.open) {
    const old = el.dataset.open === "order" && state.data.orders.find((o) => o.id === Number(el.dataset.id) && o.brief);
    if (old)
      try {
        Object.assign(old, await api("order", { id: old.id }), { brief: false });
      } catch (err) {
        return state.me ? say(err.message, "bad") : expired();
      }
    const html = sheets[el.dataset.open]?.(Number(el.dataset.id));
    if (html) openSheet(html);
    return;
  }
  if (el.dataset.sheet) {
    const html = forms[el.dataset.sheet]?.(Number(el.dataset.id) || 0, el);
    if (html) openSheet(html);
    // On desktop, jump straight to the first field; on phones, don't pop the keyboard uninvited.
    if (!phone()) sheetBody.querySelector("input:not([type=hidden]), textarea")?.focus({ preventScroll: true });
    return;
  }
  if (el.matches("[data-generate]")) {
    const box = el.form.elements.password;
    box.value = password();
    box.select();
    return;
  }
  if (el.dataset.download) {
    try {
      const r = await api("document", { id: el.dataset.download });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([Uint8Array.from(atob(r.data), (ch) => ch.charCodeAt(0))], { type: r.mime }));
      a.download = "AEKR-" + el.dataset.download + "." + r.mime.split("/")[1];
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (err) {
      say(err.message, "bad");
    }
    return;
  }
  if (el.matches("[data-more]")) {
    state.ui.rows = (state.ui.rows || 100) + 200;
    const y = scrollY;
    render();
    scrollTo(0, y);
    return;
  }
  if (el.matches("[data-print]")) return print();
  if (el.matches("[data-csv]")) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([reports.csv()], { type: "text/csv;charset=utf-8" }));
    a.download = `AEKR-${new Date().toLocaleDateString("en-CA")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return;
  }
  if (el.dataset.segValue) {
    const seg = el.closest("[data-seg]");
    const [kind, key] = seg.dataset.seg.split(":");
    // Move the thumb first so the press answers instantly, then swap content.
    const index = [...seg.querySelectorAll("button")].indexOf(el);
    seg.style.setProperty("--index", index);
    seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b === el)));
    if (kind === "sector") state.ui[key] = el.dataset.segValue;
    else state.ui[kind] = el.dataset.segValue;
    const y = scrollY;
    render();
    scrollTo(0, y);
    return;
  }
  if (el.dataset.filter || el.dataset.storyFilter || el.dataset.donorType) {
    if (el.dataset.donorType) state.ui.donorType = el.dataset.donorType;
    else if (el.dataset.filter) state.ui.inboxSector = el.dataset.filter;
    else state.ui.storySector = el.dataset.storyFilter;
    const y = scrollY;
    render();
    scrollTo(0, y);
    return;
  }
  if (el.dataset.act && el.tagName === "BUTTON") {
    if (el.dataset.confirm && !confirm(el.dataset.confirm)) return;
    const ok = await act(el.dataset.act, { id: Number(el.dataset.id) }, el);
    if (ok && el.hasAttribute("data-close")) closeSheet();
  }
});
document.addEventListener("change", async (e) => {
  const box = e.target.closest("input[type=checkbox][data-act]");
  if (box) return act(box.dataset.act, { id: Number(box.dataset.id) }, box);
  const pick = e.target.closest("[data-pick]");
  if (pick) {
    state.ui[pick.dataset.pick] = pick.value;
    return render();
  }
  if (e.target.name === "role" && e.target.form) {
    for (const box of e.target.form.querySelectorAll("[data-for]")) {
      const on = box.dataset.for === e.target.value;
      box.hidden = !on;
      Object.assign(box.querySelector("select"), { disabled: !on, required: on });
    }
    return;
  }
  // Live preview of the photo or logo exactly as it will be stored.
  const src = e.target.closest("[data-preview]");
  if (!src) return;
  const f = src.form,
    out = f.querySelector(".preview");
  try {
    const url =
      src.dataset.preview === "photo"
        ? await preparePhoto(f.elements.photo.files[0], t)
        : await prepareLogo(f.elements.logo.files[0], f.elements.clear.checked, t);
    out.innerHTML = `<img src="${url}" alt="">`;
  } catch (err) {
    out.textContent = err.message;
  }
});
document.addEventListener("input", (e) => {
  const field = e.target.closest("[data-search]");
  if (!field) return;
  state.ui[field.dataset.search] = field.value;
  const pos = field.selectionStart;
  render();
  const again = root.querySelector(`[data-search="${field.dataset.search}"]`);
  again.focus();
  again.setSelectionRange(pos, pos);
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const button = f.querySelector("button.primary");
  if (f.matches("[data-signin]")) {
    button.disabled = true;
    try {
      const r = await api("login", { email: f.email.value, password: f.password.value });
      sessionStorage.aekrKey = r.token;
      await load();
      render();
    } catch (err) {
      signIn(err.message);
    }
    return;
  }
  if (!f.dataset.form) return;
  if (f.dataset.confirm && !confirm(f.dataset.confirm)) return;
  const name = f.dataset.form,
    data = Object.fromEntries(new FormData(f)),
    submit = f.querySelector("button:not([type=button])"),
    error = f.querySelector(".formError");
  submit.disabled = true;
  if (error) error.textContent = "";
  try {
    if (name === "addTestimonial") data.image = await preparePhoto(f.elements.photo.files[0], t);
    if (name === "addPartner") data.image = await prepareLogo(f.elements.logo.files[0], Boolean(data.clear), t);
    const file = name === "case" && data.kind === "file" ? await encodeFile(f.elements.file.files[0], t) : null;
    for (const [k, v] of Object.entries(data)) if (v instanceof File) delete data[k];
    if (file) data.file = file;
    delete data.clear;
    await api("action", { ...data, act: name, id: Number(f.dataset.id || 0), version: f.dataset.version });
    await reload(done[name] || t("تم الحفظ", "Saved"));
    if (!state.me) return;
    if (f.closest(".sheet")) {
      const [kind, id] = (f.dataset.reopen || "").split(":");
      const again = kind && sheets[kind]?.(Number(id));
      if (again) openSheet(again);
      else closeSheet();
    }
  } catch (err) {
    if (!state.me) return expired();
    if (error) error.textContent = err.message;
    say(err.message, "bad");
    submit.disabled = false;
    // Someone else moved this request first: show it as it is now.
    if (err.status === 409 && f.dataset.reopen) {
      await load().then(render).catch(() => {});
      const [kind, id] = f.dataset.reopen.split(":");
      const now = sheets[kind]?.(Number(id));
      if (now) {
        openSheet(now);
        say(t("الطلب اتغيّر من حساب آخر. دي حالته الآن.", "Someone else changed this request. This is its current state."), "bad");
      }
    }
  }
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sheetOpen) closeSheet();
});
addEventListener("hashchange", () => {
  delete state.ui.rows;
  closeSheet();
  render();
  scrollTo(0, 0);
});
// Work waiting on this person. A rise means something new arrived: say so out
// loud, because an emergency at night must not wait for someone to look.
function waitingOnMe() {
  const { role } = state.me;
  if (role === "provider") return work.waiting();
  if (role === "finance") return [...state.data.payments, ...state.data.clients.payments].filter((p) => p.status === "pending").length;
  const orders = state.data.orders.filter((o) => blood.needsMe(o)).length;
  return role === "bank" ? orders : orders + inquiries().filter((q) => !q.done && (q.status === "new" || work.need(q))).length;
}
let known = null,
  sound = null;
addEventListener("pointerdown", () => (sound ??= new AudioContext()), { once: true });
function ring() {
  if (sound?.state !== "running") return;
  for (const [at, hz] of [[0, 880], [0.18, 1175]]) {
    const tone = sound.createOscillator(),
      gain = sound.createGain(),
      from = sound.currentTime + at;
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0.12, from);
    gain.gain.exponentialRampToValueAtTime(0.001, from + 0.3);
    tone.connect(gain).connect(sound.destination);
    tone.start(from);
    tone.stop(from + 0.32);
  }
}
const pageTitle = document.title;
function announce() {
  const n = state.me && state.data ? waitingOnMe() : 0;
  document.title = n ? `(${num(n)}) ${pageTitle}` : pageTitle;
  if (known !== null && n > known && state.me) {
    ring();
    say(t("وصل جديد يحتاج متابعتك", "Something new needs you"));
  }
  known = state.me ? n : null;
}
// Keep the badges honest without a reload, even in a background tab.
setInterval(() => {
  if (!state.me) return;
  api("pulse").then(async ({ v }) => {
    if (v !== state.data.v) {
      await load();
      announce();
    }
    const typing = document.activeElement?.matches?.("input, textarea, select");
    if (!sheetOpen && !typing) render();
  }).catch(() => !state.me && expired());
}, 30000);

root.innerHTML = `<div class="loading" aria-busy="true"><img src="/logo.webp" alt="AEKR Group" width="120" height="78"></div>`;
if (sessionStorage.aekrKey) refresh();
else signIn();
