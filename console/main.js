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
} from "lucide";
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
  finance: t("محاسب", "Finance"),
  admin: t("مدير", "Admin"),
};
const orderStatus = {
  waiting: [t("بانتظار رد المركز", "Awaiting center"), "warn"],
  accepted: [t("وافق المركز", "Accepted"), "info"],
  declined: [t("تعذّر التوفير", "Unavailable"), "bad"],
  done: [t("اكتمل التنسيق", "Completed"), "good"],
  cancelled: [t("ملغي", "Cancelled"), "mute"],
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
  if (!r.ok) throw Error(tr(data.error || "") || t("تعذر إتمام الطلب", "Request failed"));
  return data;
}

const state = { me: null, data: null, stories: [], partners: [], ui: {} };
async function load() {
  const [data, stories, partners] = await Promise.all([
    api("data"),
    api("testimonials/all"),
    api("partners"),
  ]);
  Object.assign(state, { me: data.me, data, stories, partners });
}

/* ---------- derived ---------- */
const inquiries = () =>
  state.data.inquiries.map((q) => ({ ...q, sector: sectorOf(q.service) }));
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
  return `<div class="segmented" role="tablist" data-seg="${name}" style="--count:${options.length};--index:${Math.max(0, options.findIndex(([k]) => k === value))}">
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
      <small>${esc(tr(q.service) || t("استفسار عام", "General inquiry"))} · ${when(q.created)}</small></span>
    ${q.done ? pill(t("تم التواصل", "Resolved"), "good") : pill(t("جديد", "New"), "warn")}
    <span class="disclosure">${icon(forward, 18)}</span></button>`;
}
function orderRow(o) {
  const [label, tone] = orderStatus[o.status] || [esc(o.status), "mute"];
  return `<button class="row" data-open="order" data-id="${o.id}">
    <span class="avatar blood">${esc(o.blood || "—")}</span>
    <span class="rowMain"><strong>${t("طلب", "Request")} #${num(o.id)} · ${esc(o.hospital || "—")}</strong>
      <small>${esc((en ? o.en : o.ar) || "")}${o.units ? ` · ${num(o.units)} ${t("وحدة", "units")}` : ""} · ${when(o.created)}</small></span>
    ${pill(label, tone)}<span class="disclosure">${icon(forward, 18)}</span></button>`;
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
const list = (rows, fallback) => (rows.length ? `<div class="list">${rows.join("")}</div>` : fallback);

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
    waiting = d.orders.filter((o) => o.status === "waiting"),
    users = d.users.filter((u) => u.active).length,
    live = state.stories.filter((s) => s.active).length;
  const tiles = [
    [Inbox, t("طلبات تواصل مفتوحة", "Open inquiries"), open.length, "#inbox", open.length ? "warn" : ""],
    [Droplet, t("طلبات دم بانتظار مركز", "Blood requests waiting"), waiting.length, "#sector/blood", waiting.length ? "bad" : ""],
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
          ? `<span><b>${num(st.waiting)}</b> ${t("بانتظار مركز", "waiting")}</span><span><b>${num(st.orders)}</b> ${t("طلب دم", "requests")}</span>`
          : `<span><b>${num(st.open)}</b> ${t("مفتوحة", "open")}</span><span><b>${num(st.stories)}</b> ${t("تجارب", "stories")}</span>`;
      const alert = (s.key === "blood" ? st.waiting : st.open) > 0;
      return `<a class="sectorCard" href="#sector/${s.key}" style="--tint:${s.tint}">
        <span class="cover"><img src="/platforms/${s.key}.webp" alt="" loading="lazy">${alert ? `<i class="dot" aria-label="${t("يحتاج متابعة", "Needs attention")}"></i>` : ""}</span>
        <span class="cardBody">${chip(s)}<strong>${esc(s.name)}</strong><small>${num(s.items.length)} ${t("خدمات", "services")}</small>
        <span class="metrics">${metric}</span></span></a>`;
    })
    .join("");
  const attention = [
    ...waiting.slice(0, 4).map(orderRow),
    ...open.slice(0, 6).map(inquiryRow),
  ];
  const activity = d.audit.slice(0, 8).map((a) => {
    const who = d.users.find((u) => u.id === a.actor);
    return `<div class="row static"><span class="avatar soft">${icon(Activity, 16)}</span>
      <span class="rowMain"><strong>${auditText[a.act] || esc(a.act)}</strong><small>${esc(who?.name || who?.email || t("النظام", "System"))} · ${when(a.created)}</small></span></div>`;
  });
  return (
    largeTitle(greeting(), new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })) +
    `<div class="tiles">${tiles}</div>` +
    section(t("القطاعات", "Sectors"), `<div class="sectorGrid">${cards}</div>`) +
    `<div class="columns">` +
    section(t("يحتاج متابعة", "Needs attention"), list(attention, empty(Inbox, t("لا شيء ينتظرك الآن", "Nothing is waiting on you"), t("كل الطلبات تمت متابعتها.", "Every request has been handled.")))) +
    section(t("آخر النشاط", "Recent activity"), list(activity, empty(Activity, t("لا يوجد نشاط بعد", "No activity yet")))) +
    `</div>`
  );
}

function sectorsPage() {
  return (
    largeTitle(t("القطاعات", "Sectors"), t("كل خدمات الشركة في مكان واحد", "Every company service in one place")) +
    `<div class="list">${sectors
      .map((s) => {
        const st = sectorStats(s.key);
        const n = s.key === "blood" ? st.waiting : st.open;
        return `<a class="row" href="#sector/${s.key}">${chip(s)}<span class="rowMain"><strong>${esc(s.name)}</strong><small>${num(s.items.length)} ${t("خدمات", "services")}</small></span>${n ? `<span class="badge">${num(n)}</span>` : ""}<span class="disclosure">${icon(forward, 18)}</span></a>`;
      })
      .join("")}</div>`
  );
}

function sectorPage(key) {
  const s = sector(key);
  if (!s) return overview();
  const st = sectorStats(key);
  const blood = key === "blood";
  const tabs = [
    ...(blood ? [["orders", t("طلبات الدم", "Blood requests")], ["centers", t("المراكز", "Centers")]] : [["requests", t("طلبات التواصل", "Inquiries")]]),
    ["services", t("الخدمات", "Services")],
    ["stories", t("تجارب العملاء", "Stories")],
  ];
  const tab = tabs.some(([k]) => k === state.ui[key]) ? state.ui[key] : tabs[0][0];
  const stats = (
    blood
      ? [[t("بانتظار مركز", "Waiting"), st.waiting], [t("كل الطلبات", "All requests"), st.orders], [t("مراكز نشطة", "Active centers"), state.data.banks.filter((b) => b.active).length], [t("تجارب منشورة", "Live stories"), st.stories]]
      : [[t("طلبات مفتوحة", "Open"), st.open], [t("تم التواصل", "Resolved"), st.done], [t("الخدمات", "Services"), s.items.length], [t("تجارب منشورة", "Live stories"), st.stories]]
  )
    .map(([l, n]) => `<div><strong>${num(n)}</strong><span>${l}</span></div>`)
    .join("");
  let body = "";
  if (tab === "requests") {
    const qs = inquiries().filter((q) => q.sector === key);
    body = list(
      [...qs.filter((q) => !q.done), ...qs.filter((q) => q.done)].map(inquiryRow),
      empty(Inbox, t("لا توجد طلبات تواصل لهذا القطاع بعد", "No inquiries for this sector yet"), t("تظهر هنا طلبات الزوار عند الضغط على «تواصل مع الإدارة» في صفحة القطاع.", "Visitors' requests appear here when they tap “Contact management” on the sector page.")),
    );
  } else if (tab === "orders") {
    body = list(state.data.orders.map(orderRow), empty(Droplet, t("لا توجد طلبات دم بعد", "No blood requests yet"))) +
      `<a class="linkRow" href="/#banks">${t("فتح نظام تنسيق الدم لتحويل الطلبات", "Open the coordination system to route requests")} ${icon(ExternalLink, 16)}</a>`;
  } else if (tab === "centers") {
    body = list(
      state.data.banks.map(
        (b) => `<div class="row static"><span class="avatar soft">${icon(Hospital, 18)}</span><span class="rowMain"><strong>${esc(b.name)}</strong><small>${esc(b.city || "")}${b.contact ? " · " + esc(b.contact) : ""}</small></span>${b.active ? pill(t("نشط", "Active"), "good") : pill(t("موقوف", "Paused"), "mute")}
          <button class="textButton" data-act="toggleBank" data-id="${b.id}">${b.active ? t("إيقاف", "Pause") : t("تفعيل", "Activate")}</button></div>`,
      ),
      empty(Hospital, t("لا توجد مراكز مسجلة", "No centers yet")),
    );
  } else if (tab === "services") {
    body = `<div class="serviceGrid">${s.items
      .map(
        (i) => `<a class="service" href="/#${key}" target="_blank" rel="noopener"><img src="/platforms/service-${i.id}.webp" alt="" loading="lazy"><span><strong>${esc(tr(i.label))}</strong>${i.detail ? `<small>${esc(tr(i.detail))}</small>` : ""}</span></a>`,
      )
      .join("")}</div>`;
  } else {
    const rows = state.stories.filter((x) => x.sector === key).map(storyRow);
    body = list(rows, empty(MessageSquareQuote, t("لا توجد تجارب لهذا القطاع", "No stories for this sector"))) +
      `<a class="linkRow" href="/#testimonials">${t("إضافة تجربة جديدة بصورة", "Add a new story with a photo")} ${icon(ExternalLink, 16)}</a>`;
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
      (!term || [q.name, q.email, q.service].join(" ").toLowerCase().includes(term)),
  );
  const chips = [["all", t("كل القطاعات", "All sectors")], ...sectors.map((s) => [s.key, s.name]), ["general", t("استفسار عام", "General")]]
    .map(([k, l]) => `<button class="filterChip" aria-pressed="${k === where}" data-filter="${k}">${esc(l)}</button>`)
    .join("");
  return (
    largeTitle(t("الوارد", "Inbox"), t("كل طلبات التواصل من كل القطاعات", "Every inquiry from every sector")) +
    `<div class="toolbar">${segmented("inbox", [["open", t("مفتوحة", "Open")], ["done", t("تم التواصل", "Resolved")], ["all", t("الكل", "All")]], f)}
     <label class="search">${icon(Search, 17)}<input type="search" data-search="inboxSearch" value="${esc(state.ui.inboxSearch || "")}" placeholder="${t("ابحث بالاسم أو البريد أو الخدمة", "Search name, email or service")}"></label></div>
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
    largeTitle(t("المستخدمون", "People"), t("الحسابات والصلاحيات", "Accounts and access"), `<a class="pillButton" href="/#admin">${t("إضافة وتعديل متقدم", "Add & advanced edit")} ${icon(ExternalLink, 15)}</a>`) +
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
    section(t("تجارب العملاء", "Client stories"), `<div class="chips">${chips}</div>` + list(stories, empty(MessageSquareQuote, t("لا توجد تجارب", "No stories"))), `<a class="pillButton" href="/#testimonials">${t("إضافة تجربة", "Add story")} ${icon(ExternalLink, 15)}</a>`) +
    section(t("شركاؤنا", "Partners"), partners.length ? `<div class="partnerGrid">${partners.join("")}</div>` : empty(Handshake, t("لم تتم إضافة شركاء بعد", "No partners yet")), `<a class="pillButton" href="/#partners">${t("إضافة شريك", "Add partner")} ${icon(ExternalLink, 15)}</a>`)
  );
}

function settingsPage() {
  const me = state.me;
  const wa = state.data.whatsapp || "";
  return (
    largeTitle(t("الإعدادات", "Settings")) +
    section(
      t("التواصل", "Contact"),
      `<form class="list form" data-form="setWhatsApp"><label class="row static field"><span class="rowMain"><strong>${t("رقم واتساب الموقع", "Site WhatsApp number")}</strong><small>${t("يظهر في كل أزرار «تواصل مع الإدارة»", "Used by every “Contact management” button")}</small></span>
      <input name="number" dir="ltr" inputmode="tel" value="${esc(wa ? "+" + wa : "")}" required></label>
      <div class="formFoot"><button class="primary">${t("حفظ", "Save")}</button></div></form>`,
    ) +
    section(
      t("الحساب", "Account"),
      `<div class="list"><div class="row static"><span class="avatar">${initials(me.name, me.email)}</span><span class="rowMain"><strong>${esc(me.name || "")}</strong><small dir="ltr">${esc(me.email)}</small></span>${pill(roles[me.role], "info")}</div>
      <a class="row" href="/#account">${chip({ icon: KeyRound, tint: "#8e8e93" })}<span class="rowMain"><strong>${t("تغيير كلمة المرور", "Change password")}</strong></span><span class="disclosure">${icon(ExternalLink, 16)}</span></a>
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
  return `<h2 id="sheetTitle">${esc(q.name || q.email || t("زائر", "Visitor"))}</h2>
    <p class="sheetSub">${q.done ? pill(t("تم التواصل", "Resolved"), "good") : pill(t("جديد", "New"), "warn")}</p>
    <dl class="facts">
      <div><dt>${t("القطاع", "Sector")}</dt><dd>${s ? chip(s, 15) + " " + esc(s.name) : t("استفسار عام", "General")}</dd></div>
      <div><dt>${t("الخدمة المطلوبة", "Topic")}</dt><dd>${esc(tr(q.service) || "—")}</dd></div>
      <div><dt>${t("البريد", "Email")}</dt><dd dir="ltr">${esc(q.email || "—")}</dd></div>
      <div><dt>${t("وقت الطلب", "Received")}</dt><dd>${when(q.created)}</dd></div>
      <div><dt>${t("رقم الطلب", "Reference")}</dt><dd>#${num(q.id)}</dd></div>
    </dl>
    <div class="sheetActions">
      ${q.email ? `<a class="secondary" href="mailto:${esc(q.email)}?subject=${subject}">${icon(Mail, 18)} ${t("مراسلة بالبريد", "Email")}</a>` : ""}
      ${q.done ? "" : `<button class="primary" data-act="resolve" data-id="${q.id}" data-close>${t("تم التواصل", "Mark resolved")}</button>`}
    </div>`;
}
function orderSheet(id) {
  const o = state.data.orders.find((x) => x.id === id);
  if (!o) return "";
  const [label, tone] = orderStatus[o.status] || [esc(o.status), "mute"];
  const bank = state.data.banks.find((b) => b.id === o.bank);
  const fact = (k, v, ltr) => (v ? `<div><dt>${k}</dt><dd${ltr ? ' dir="ltr"' : ""}>${esc(v)}</dd></div>` : "");
  return `<h2 id="sheetTitle">${t("طلب دم", "Blood request")} #${num(o.id)}</h2><p class="sheetSub">${pill(label, tone)}</p>
    <dl class="facts">${fact(t("المستشفى", "Hospital"), o.hospital)}${fact(t("الفصيلة", "Blood type"), o.blood, true)}${fact(t("المنتج", "Component"), en ? o.en : o.ar)}${fact(t("الوحدات", "Units"), o.units && num(o.units))}
    ${fact(t("المركز", "Center"), bank?.name || t("لم يُحوَّل بعد", "Not routed yet"))}${fact(t("مقدم الطلب", "Requester"), o.requester)}${fact(t("الهاتف", "Phone"), o.phone, true)}${fact(t("الطبيب", "Doctor"), o.doctor)}${fact(t("وقت الطلب", "Received"), when(o.created))}</dl>
    <div class="sheetActions"><a class="primary" href="/#banks">${t("إدارة الطلب في نظام التنسيق", "Manage in coordination system")} ${icon(ExternalLink, 16)}</a></div>`;
}
function userSheet(id) {
  const u = state.data.users.find((x) => x.id === id);
  if (!u) return "";
  const self = u.id === state.me.id;
  return `<div class="sheetHero"><span class="avatar big">${initials(u.name, u.email)}</span><h2 id="sheetTitle">${esc(u.name || "—")}</h2><p dir="ltr">${esc(u.email)}</p></div>
    <dl class="facts"><div><dt>${t("الدور", "Role")}</dt><dd>${roles[u.role] || esc(u.role)}</dd></div>
    <div><dt>${t("الحالة", "Status")}</dt><dd>${u.active ? t("نشط", "Active") : t("موقوف", "Suspended")}</dd></div>
    ${u.bank ? `<div><dt>${t("المركز", "Center")}</dt><dd>${esc(state.data.banks.find((b) => b.id === u.bank)?.name || "")}</dd></div>` : ""}
    <div><dt>${t("أُنشئ", "Created")}</dt><dd>${when(u.created)}</dd></div><div><dt>${t("آخر دخول", "Last sign-in")}</dt><dd>${when(u.last_login)}</dd></div>
    <div><dt>${t("جلسات مفتوحة", "Open sessions")}</dt><dd>${num(u.sessions)}</dd></div></dl>
    ${self ? `<p class="note">${t("لا يمكنك إيقاف حسابك أو إنهاء جلستك من هنا.", "You can't suspend or sign out your own account here.")}</p>` : `<div class="sheetActions">
      ${u.sessions ? `<button class="secondary" data-act="endSessions" data-id="${u.id}" data-close data-confirm="${t("تسجيل خروج هذا المستخدم من كل الأجهزة؟", "Sign this person out on every device?")}">${t("إنهاء الجلسات", "End sessions")}</button>` : ""}
      <button class="${u.active ? "destructiveButton" : "primary"}" data-act="toggleUser" data-id="${u.id}" data-close ${u.active ? `data-confirm="${t("إيقاف هذا الحساب؟ لن يستطيع تسجيل الدخول.", "Suspend this account? They won't be able to sign in.")}"` : ""}>${u.active ? t("إيقاف الحساب", "Suspend") : t("إعادة التفعيل", "Reactivate")}</button></div>`}`;
}

/* ---------- shell ---------- */
const root = document.querySelector("#console");
const nav = () => [
  ["overview", LayoutDashboard, t("نظرة عامة", "Overview")],
  ["inbox", Inbox, t("الوارد", "Inbox"), inquiries().filter((q) => !q.done).length],
];
const admin = () => [
  ["users", Users, t("المستخدمون", "People")],
  ["content", MessageSquareQuote, t("المحتوى", "Content")],
  ["settings", Settings, t("الإعدادات", "Settings")],
];
const route = () => {
  const h = location.hash.slice(1) || "overview";
  return h.startsWith("sector/") ? ["sector", h.slice(7)] : [h, null];
};
function navLink([key, I, label, badge], current) {
  return `<a href="#${key}" class="navItem" ${current ? 'aria-current="page"' : ""}>${icon(I, 19)}<span>${label}</span>${badge ? `<span class="badge">${num(badge)}</span>` : ""}</a>`;
}
function shell() {
  const [r, key] = route();
  const side = `<aside class="sidebar" aria-label="${t("التنقل", "Navigation")}">
    <a class="brand" href="#overview"><img src="/logo.webp" alt="AEKR Group" width="74" height="48"><span>${t("لوحة التحكم", "Console")}</span></a>
    <nav>${nav().map((n) => navLink(n, r === n[0])).join("")}
      <p class="navHead">${t("القطاعات", "Sectors")}</p>
      ${sectors
        .map((s) => {
          const st = sectorStats(s.key);
          const n = s.key === "blood" ? st.waiting : st.open;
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
    .map(([k, I, l, b]) => `<a href="#${k}" ${r === k || (k === "sectors" && r === "sector") || (k === "settings" && r === "content") ? 'aria-current="page"' : ""}>${icon(I, 22)}<span>${l}</span>${b ? `<i class="badge">${num(b)}</i>` : ""}</a>`)
    .join("")}</nav>`;
  const page =
    r === "sector" ? sectorPage(key) : r === "sectors" ? sectorsPage() : r === "inbox" ? inboxPage() : r === "users" ? usersPage() : r === "content" ? contentPage() : r === "settings" ? settingsPage() : overview();
  const compact =
    r === "sector" ? sector(key)?.name : { overview: t("نظرة عامة", "Overview"), sectors: t("القطاعات", "Sectors"), inbox: t("الوارد", "Inbox"), users: t("المستخدمون", "People"), content: t("المحتوى", "Content"), settings: t("الإعدادات", "Settings") }[r] || t("نظرة عامة", "Overview");
  return `${side}<div class="stage"><header class="bar"><strong class="barTitle">${esc(compact || "")}</strong>
    <button class="iconButton" data-refresh aria-label="${t("تحديث البيانات", "Refresh data")}" title="${t("تحديث", "Refresh")}">${icon(RefreshCw, 18)}</button></header>
    <main class="page" id="page">${page}</main></div>${tabbar}`;
}

let observer;
function render() {
  if (!state.me) return signIn();
  if (state.me.role !== "admin") return notAdmin();
  root.className = "app";
  root.innerHTML = shell();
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
    <h1>${t("لوحة التحكم", "Control console")}</h1><p>${t("سجّل الدخول بحساب مدير للمتابعة.", "Sign in with an admin account to continue.")}</p>
    <label><span>${t("البريد الإلكتروني", "Email")}</span><input name="email" type="email" dir="ltr" autocomplete="username" required></label>
    <label><span>${t("كلمة المرور", "Password")}</span><input name="password" type="password" dir="ltr" autocomplete="current-password" required></label>
    <p class="error" role="alert">${esc(error)}</p>
    <button class="primary">${t("تسجيل الدخول", "Sign in")}</button>
    <a href="/">${t("العودة إلى الموقع", "Back to the website")}</a></form>`;
  root.querySelector("input")?.focus();
}
function notAdmin() {
  root.className = "auth";
  root.innerHTML = `<div class="authCard"><img src="/logo.webp" alt="AEKR Group" width="140" height="91"><h1>${t("للمديرين فقط", "Admins only")}</h1>
    <p>${t("هذا الحساب لا يملك صلاحية لوحة التحكم.", "This account can't open the console.")}</p>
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
  resolve: t("تم تعليم الطلب كمكتمل", "Marked as resolved"),
  toggleTestimonial: t("تم تحديث ظهور التجربة", "Story visibility updated"),
  deleteTestimonial: t("تم حذف التجربة", "Story deleted"),
  deletePartner: t("تم حذف الشريك", "Partner removed"),
  toggleUser: t("تم تحديث حالة الحساب", "Account status updated"),
  endSessions: t("تم إنهاء الجلسات", "Sessions ended"),
  toggleBank: t("تم تحديث حالة المركز", "Center status updated"),
  setWhatsApp: t("تم حفظ رقم واتساب", "WhatsApp number saved"),
};
async function act(name, payload, control) {
  if (control) control.disabled = true;
  try {
    await api("action", { act: name, ...payload });
    await load();
    render();
    say(done[name] || t("تم", "Done"));
    return true;
  } catch (e) {
    say(e.message, "bad");
    if (control) control.disabled = false;
    return false;
  }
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
    const id = Number(el.dataset.id);
    const html = { inquiry: inquirySheet, order: orderSheet, user: userSheet }[el.dataset.open](id);
    if (html) openSheet(html);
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
  if (el.dataset.filter || el.dataset.storyFilter) {
    if (el.dataset.filter) state.ui.inboxSector = el.dataset.filter;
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
document.addEventListener("change", (e) => {
  const box = e.target.closest("input[type=checkbox][data-act]");
  if (box) act(box.dataset.act, { id: Number(box.dataset.id) }, box);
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
  if (f.dataset.form) await act(f.dataset.form, Object.fromEntries(new FormData(f)), button);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sheetOpen) closeSheet();
});
addEventListener("hashchange", () => {
  closeSheet();
  render();
  scrollTo(0, 0);
});
// Keep the badges honest without a reload.
setInterval(() => {
  if (state.me && document.visibilityState === "visible" && !sheetOpen) load().then(() => {
    const active = document.activeElement?.matches?.("input") ? document.activeElement : null;
    if (!active) render();
  }).catch(() => {});
}, 60000);

root.innerHTML = `<div class="loading" aria-busy="true"><img src="/logo.webp" alt="AEKR Group" width="120" height="78"></div>`;
if (sessionStorage.aekrKey) refresh();
else signIn();
