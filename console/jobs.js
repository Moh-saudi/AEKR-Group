// Merchants and service providers: the coordinator sends a client's request to
// them for offers, and each of them has a console with their own requests only.
import { esc, field, area, select, hidden, sheetForm, inlineForm } from "./forms.js";

export function jobTools(c) {
  const { state, t, en, num, when, icon, pill, list, empty, I } = c;
  const ops = () => ["admin", "coordinator"].includes(state.me?.role);
  const jobs = () => state.data.jobs || [];
  const providers = () => state.data.providers || [];
  const providerOf = (id) => providers().find((p) => p.id === id);
  const money = (cents) => `${(cents / 100).toLocaleString(en ? "en-EG" : "ar-EG", { maximumFractionDigits: 2 })} ${t("ج.م", "EGP")}`;
  const isLive = (j) => ["sent", "offered", "agreed"].includes(j.status);
  const names = {
    sent: [t("بانتظار العرض", "Awaiting offer"), "warn"],
    offered: [t("وصل عرض", "Offer received"), "info"],
    agreed: [t("متفق عليه", "Agreed"), "info"],
    done: [t("تم التنفيذ", "Completed"), "good"],
    declined: [t("اعتذر", "Declined"), "bad"],
    cancelled: [t("مسحوب", "Withdrawn"), "mute"],
  };
  // The same steps, worded for the merchant.
  const own = { ...names, sent: [t("طلب جديد", "New request"), "bad"], offered: [t("بانتظار رد العميل", "Awaiting the client"), "warn"], agreed: [t("نفّذ الآن", "To deliver"), "info"], cancelled: [t("لم يكتمل", "Closed"), "mute"] };
  const statusPill = (j) => pill(...(ops() ? names : own)[j.status]);
  const hours = (at) => (Date.now() - Date.parse(String(at).replace(" ", "T") + "Z")) / 3600000;
  const late = (j) => j.status === "sent" && hours(j.updated) > 24;
  const localPhone = (p) => (p.startsWith("20") ? "0" + p.slice(2) : "+" + p);

  // What a client's request needs from the coordinator right now.
  function need(q) {
    const mine = jobs().filter((j) => j.inquiry === q.id);
    if (q.done || !mine.length) return null;
    if (mine.some((j) => j.status === "agreed")) return null;
    if (mine[0].status === "done") return [t("تم التنفيذ، أكّد مع العميل", "Delivered, confirm with client"), "good"];
    if (mine.some((j) => j.status === "offered")) return [t("عرض ينتظر قرارك", "Offer to review"), "info"];
    if (mine.some(late)) return [t("مقدم الخدمة لم يرد", "Provider has not replied"), "bad"];
    if (!mine.some(isLive)) return [t("يحتاج مقدم خدمة", "Needs a provider"), "bad"];
    return null;
  }
  function jobRow(j) {
    const p = providerOf(j.provider);
    return `<button class="row" data-open="job" data-id="${j.id}"><span class="avatar soft">${icon(ops() ? I.Store : I.Inbox, 18)}</span>
      <span class="rowMain"><strong>${esc(ops() ? p?.name : c.tr(j.service) || t("طلب عميل", "Client request"))}</strong><small>${j.price ? `${money(j.price)} · ` : ""}#${num(j.inquiry)} · ${when(j.updated)}</small></span>
      ${late(j) ? pill(t("متأخر", "Late"), "bad") : ""}${statusPill(j)}<span class="disclosure">${icon(c.forward, 18)}</span></button>`;
  }

  /* ---------- inside a client's request ---------- */
  function inquirySection(q) {
    if (!ops() || q.sector === "blood") return "";
    const mine = jobs().filter((j) => j.inquiry === q.id);
    const taken = new Set(mine.filter(isLive).map((j) => j.provider));
    const free = providers().filter((p) => p.active && !taken.has(p.id) && (q.sector === "general" || p.sector === q.sector));
    const closed = q.done || mine.some((j) => j.status === "agreed");
    if (!mine.length && closed) return "";
    const form = closed ? "" : free.length
      ? `<div class="actionStack">${inlineForm("jobSend", hidden("inquiry", q.id) + select("provider", t("إرسال الطلب إلى", "Send the request to"), [["", t("اختر مقدم الخدمة", "Choose a provider")], ...free.map((p) => [p.id, `${p.name} · ${p.city}`])]) + area("brief", t("المطلوب", "What is needed"), 'required maxlength="1000" rows="3"', q.message || c.tr(q.service) || "", t("مقدم الخدمة يرى هذا النص فقط. اسم العميل ورقمه يظهران له بعد الاتفاق، فلا تكتبهما هنا.", "The provider sees only this text. The client’s name and phone appear after you agree the offer, so leave them out.")), t("إرسال لطلب عرض", "Ask for an offer"), { reopen: "inquiry:" + q.id })}</div>`
      : `<p class="note">${mine.length ? t("لا يوجد مقدم خدمة آخر في هذا القطاع.", "No other provider in this sector.") : t("لا يوجد مقدمو خدمة نشطون في هذا القطاع. أضفهم من صفحة القطاع.", "No active providers in this sector. Add them from the sector page.")}</p>`;
    return `<h3 class="sheetHead3">${t("مقدمو الخدمة", "Providers")}</h3>${list(mine.map(jobRow), "")}${form}`;
  }

  /* ---------- one request at one provider ---------- */
  const steps = { sent: t("أُرسل الطلب", "Request sent"), offered: t("عرض سعر", "Offer"), agreed: t("تم الاتفاق مع العميل", "Agreed with the client"), done: t("تم التنفيذ", "Completed"), declined: t("اعتذار", "Declined"), cancelled: t("لم يكتمل", "Closed"), note: t("رسالة", "Message") };
  function jobSheet(id) {
    const j = jobs().find((x) => x.id === id);
    if (!j) return "";
    const p = providerOf(j.provider),
      s = c.sector(j.sector),
      team = ops(),
      o = { id: j.id, version: j.version, reopen: "job:" + j.id };
    const fact = (k, v, ltr) => (v ? `<div><dt>${k}</dt><dd${ltr ? ' dir="ltr"' : ""}>${v}</dd></div>` : "");
    let html = `<h2 id="sheetTitle">${esc(c.tr(j.service) || t("طلب عميل", "Client request"))}</h2><p class="sheetSub">${statusPill(j)} ${late(j) ? pill(t("متأخر", "Late"), "bad") : ""}</p>
      <dl class="facts">${team ? fact(t("مقدم الخدمة", "Provider"), esc(p?.name)) + fact(t("هاتفه", "Phone"), p && esc(localPhone(p.phone)), true) : ""}${fact(t("القطاع", "Sector"), s && esc(s.name))}
      ${fact(t("رقم الطلب", "Reference"), "#" + num(j.inquiry))}${fact(t("وصل", "Received"), when(j.created))}${j.price ? fact(t("قيمة العرض", "Offer"), `<b>${money(j.price)}</b>`) : ""}</dl>
      <h3 class="sheetHead3">${t("المطلوب", "What is needed")}</h3><p class="note">${esc(j.brief)}</p>
      ${j.offer ? `<h3 class="sheetHead3">${t("تفاصيل العرض", "Offer details")}</h3><p class="note">${esc(j.offer)}</p>` : ""}`;
    if (j.phone && ["agreed", "done"].includes(j.status))
      html += `<h3 class="sheetHead3">${t("العميل", "Client")}</h3><dl class="facts">${fact(t("الاسم", "Name"), esc(j.client))}${fact(t("الهاتف", "Phone"), esc(localPhone(j.phone)), true)}</dl>
        <div class="sheetActions"><a class="secondary" href="tel:+${esc(j.phone)}">${icon(I.Phone, 17)} ${t("اتصال", "Call")}</a><a class="secondary" target="_blank" rel="noopener" href="https://wa.me/${esc(j.phone)}">${t("واتساب", "WhatsApp")}</a></div>`;
    else if (!team && isLive(j)) html += `<p class="hint">${t("اسم العميل ورقمه يظهران هنا بعد ما يوافق على عرضك.", "The client’s name and phone appear here once they accept your offer.")}</p>`;
    const acts = [];
    if (j.status === "offered" && team) acts.push(inlineForm("jobAgree", "", t("العميل وافق على العرض", "Client accepted the offer"), { ...o, tone: "primary", confirm: t("تأكيد الاتفاق؟ ستظهر بيانات العميل لمقدم الخدمة وتُقفل العروض الأخرى.", "Confirm? The provider will see the client’s details and other offers will close.") }));
    if (j.status === "agreed") acts.push(inlineForm("jobDone", "", t("تم التنفيذ", "Mark as completed"), { ...o, tone: "primary", confirm: t("تأكيد أن الخدمة تمت بالكامل؟", "Confirm the service is fully delivered?") }));
    if (["sent", "offered"].includes(j.status))
      acts.push(inlineForm("jobOffer", field("price", t("السعر الإجمالي بالجنيه", "Total price (EGP)"), `type="number" min="1" max="9999999999" step=".01" required dir="ltr" inputmode="decimal" value="${j.price ? j.price / 100 : ""}"`) + area("offer", t("العرض يشمل إيه، والموعد", "What it includes, and when"), 'required maxlength="1000" rows="3"', j.offer || ""), j.status === "offered" ? t("تعديل العرض", "Update the offer") : team ? t("تسجيل عرض وصل بالتليفون", "Record an offer by phone") : t("إرسال العرض", "Send the offer"), { ...o, tone: j.status === "sent" && !team ? "primary" : "secondary" }));
    if (isLive(j)) {
      acts.push(inlineForm("jobNote", area("note", team ? t("رسالة لمقدم الخدمة", "Message to the provider") : t("رسالة لمنسق أيكر", "Message to the AEKR coordinator"), 'required maxlength="1000" rows="2"'), t("إرسال", "Send"), o));
      acts.push(team
        ? inlineForm("jobCancel", field("note", t("السبب", "Reason"), 'required maxlength="400"', t("يظهر لمقدم الخدمة.", "Shown to the provider.")), t("سحب الطلب منه", "Withdraw the request"), { ...o, tone: "destructiveButton", confirm: t("سحب الطلب من مقدم الخدمة؟", "Withdraw this request?") })
        : inlineForm("jobDecline", field("note", t("سبب الاعتذار", "Reason"), 'required maxlength="400"'), j.status === "agreed" ? t("تعذّر التنفيذ", "Can’t deliver") : t("اعتذار عن الطلب", "Decline"), { ...o, tone: "destructiveButton", confirm: t("تأكيد الاعتذار؟ المنسق سيبحث عن بديل.", "Confirm? The coordinator will look for someone else.") }));
    }
    if (acts.length) html += `<h3 class="sheetHead3">${t("الإجراءات", "Actions")}</h3><div class="actionStack">${acts.join("")}</div>`;
    if (team) html += `<div class="sheetActions single"><button class="secondary" data-open="inquiry" data-id="${j.inquiry}">${t("فتح طلب العميل", "Open the client’s request")}</button></div>`;
    html += `<h3 class="sheetHead3">${t("السجل", "History")}</h3><ol class="timeline">${[...j.events].reverse().map((e) => `<li><strong>${steps[e.kind]}</strong> ${e.kind === "offered" ? money(Number(e.note) * 100) : esc(e.note)}<small>${esc(e.name || (e.provider ? p?.name : t("منسق أيكر", "AEKR coordinator")))} · ${when(e.created)}</small></li>`).join("")}</ol>`;
    return html;
  }

  /* ---------- providers ---------- */
  function providersTab(key = "") {
    const admin = state.me.role === "admin";
    const rows = providers().filter((p) => !key || p.sector === key).map((p) => {
      const mine = jobs().filter((j) => j.provider === p.id);
      return `<button class="row" data-open="provider" data-id="${p.id}"><span class="avatar soft">${icon(I.Store, 18)}</span><span class="rowMain"><strong>${esc(p.name)}</strong>
        <small>${key ? "" : esc(c.sector(p.sector)?.name) + " · "}${esc(p.city)} · ${t("طلبات مفتوحة", "Open requests")} ${num(mine.filter(isLive).length)}</small></span>
        ${p.active ? pill(t("نشط", "Active"), "good") : pill(t("موقوف", "Paused"), "mute")}<span class="disclosure">${icon(c.forward, 18)}</span></button>`;
    });
    return (admin ? `<div class="tabTools"><button class="pillButton" data-sheet="provider" data-sector="${key}">${icon(I.Plus, 16)} ${t("إضافة تاجر أو مقدم خدمة", "Add a merchant or provider")}</button></div>` : "") +
      list(rows, empty(I.Store, t("لا يوجد مقدمو خدمة بعد", "No providers yet"), t("أضف التجار والشركات اللي بتنفّذ خدمات القطاع، وبعدها حوّل لهم طلبات العملاء.", "Add the merchants and companies that deliver this sector’s services, then send them client requests.")));
  }
  function providerSheet(id) {
    const p = providerOf(id);
    if (!p) return "";
    const mine = jobs().filter((j) => j.provider === id);
    const answered = mine.filter((j) => j.events.some((e) => e.kind === "offered")).length;
    const people = (state.data.users || []).filter((u) => u.provider === id);
    return `<h2 id="sheetTitle">${esc(p.name)}</h2><p class="sheetSub">${p.active ? pill(t("نشط", "Active"), "good") : pill(t("موقوف", "Paused"), "mute")}</p>
      <dl class="facts"><div><dt>${t("القطاع", "Sector")}</dt><dd>${esc(c.sector(p.sector)?.name)}</dd></div><div><dt>${t("المدينة", "City")}</dt><dd>${esc(p.city)}</dd></div>
      ${p.contact ? `<div><dt>${t("المسؤول", "Contact")}</dt><dd>${esc(p.contact)}</dd></div>` : ""}<div><dt>${t("الهاتف", "Phone")}</dt><dd dir="ltr">${esc(localPhone(p.phone))}</dd></div>
      ${p.services ? `<div><dt>${t("الخدمات", "Services")}</dt><dd>${esc(p.services)}</dd></div>` : ""}
      <div><dt>${t("طلبات وصلته", "Requests sent")}</dt><dd>${num(mine.length)}</dd></div><div><dt>${t("قدّم فيها عروض", "Offers made")}</dt><dd>${num(answered)}</dd></div><div><dt>${t("نفّذ", "Completed")}</dt><dd>${num(mine.filter((j) => j.status === "done").length)}</dd></div></dl>
      <div class="sheetActions"><a class="secondary" href="tel:+${esc(p.phone)}">${icon(I.Phone, 17)} ${t("اتصال", "Call")}</a><a class="secondary" target="_blank" rel="noopener" href="https://wa.me/${esc(p.phone)}">${t("واتساب", "WhatsApp")}</a></div>
      ${state.me.role === "admin" ? `<h3 class="sheetHead3">${t("حسابات الدخول", "Sign-in accounts")}</h3>${list(people.map((u) => `<button class="row" data-open="user" data-id="${u.id}"><span class="rowMain"><strong>${esc(u.name)}</strong><small dir="ltr">${esc(u.email)}</small></span>${u.active ? "" : pill(t("موقوف", "Suspended"), "bad")}</button>`), `<p class="note">${t("لا يوجد حساب. أنشئ له حسابًا ليرد على الطلبات بنفسه.", "No account yet. Create one so they can answer requests themselves.")}</p>`)}
        <div class="sheetActions">${p.active ? `<button class="secondary" data-sheet="newUser" data-provider="${id}">${icon(I.UserPlus, 17)} ${t("إنشاء حساب دخول", "Create an account")}</button>` : ""}<button class="secondary" data-sheet="provider" data-id="${id}">${icon(I.Pencil, 17)} ${t("تعديل البيانات", "Edit details")}</button></div>
        <div class="sheetActions single">${inlineForm("toggleProvider", "", p.active ? t("إيقاف التعامل معه", "Pause this provider") : t("إعادة التفعيل", "Reactivate"), { id, reopen: "provider:" + id, tone: p.active ? "destructiveButton" : "primary", confirm: p.active ? t("إيقاف مقدم الخدمة؟ ستُسحب منه الطلبات غير المتفق عليها ولن يرى أي طلبات.", "Pause this provider? Requests not yet agreed are withdrawn and they will no longer see any.") : "" })}</div>` : ""}
      <h3 class="sheetHead3">${t("طلباته", "Requests")}</h3>${list(mine.slice(0, 30).map(jobRow), `<p class="note">${t("لا توجد طلبات بعد.", "No requests yet.")}</p>`)}`;
  }
  function providerForm(id, el) {
    const p = providerOf(id) || {};
    const val = (s) => `value="${esc(s ?? "")}"`;
    return sheetForm("provider", p.id ? esc(p.name) : t("تاجر أو مقدم خدمة جديد", "New merchant or provider"),
      field("name", t("اسم النشاط", "Business name"), `required maxlength="90" ${val(p.name)}`) +
        select("sector", t("القطاع", "Sector"), [["", t("اختر القطاع", "Choose a sector")], ...c.sectors().filter((s) => s.key !== "blood").map((s) => [s.key, s.name])], p.sector || el?.dataset.sector || "") +
        field("city", t("المدينة", "City"), `required maxlength="90" ${val(p.city)}`) +
        field("contact", t("اسم المسؤول (اختياري)", "Contact person (optional)"), `maxlength="90" ${val(p.contact)}`) +
        field("phone", t("الهاتف", "Phone"), `required type="tel" dir="ltr" inputmode="tel" maxlength="32" ${val(p.phone ? localPhone(p.phone) : "")}`) +
        area("services", t("الخدمات أو المنتجات (اختياري)", "Services or products (optional)"), 'maxlength="300" rows="2"', p.services || ""),
      t("حفظ", "Save"), { id: p.id || 0, reopen: p.id ? "provider:" + p.id : "" });
  }

  /* ---------- the merchant's own pages ---------- */
  function home() {
    const p = providers()[0];
    if (!p) return paused();
    const n = (s) => jobs().filter((j) => j.status === s).length;
    const tiles = [[I.Inbox, t("طلبات جديدة تنتظر عرضك", "New, awaiting your offer"), n("sent"), "bad"], [I.Clock, t("بانتظار رد العميل", "Awaiting the client"), n("offered"), ""], [I.Handshake, t("متفق عليها للتنفيذ", "Agreed, to deliver"), n("agreed"), "warn"], [I.Receipt, t("تم تنفيذها", "Completed"), n("done"), ""]]
      .map(([Ic, label, count, tone]) => `<a class="tile ${count ? tone : ""}" href="#requests"><span class="tileIcon">${icon(Ic, 20)}</span><strong>${num(count)}</strong><span>${label}</span></a>`).join("");
    const order = { sent: 0, agreed: 1, offered: 2 };
    const queue = jobs().filter(isLive).sort((a, b) => order[a.status] - order[b.status] || a.id - b.id);
    return c.largeTitle(c.greeting(), `${esc(p.name)} · ${esc(c.sector(p.sector)?.name)}`) + `<div class="tiles">${tiles}</div>` +
      c.section(t("يحتاج ردك", "Needs your reply"), list(queue.slice(0, 8).map(jobRow), empty(I.Inbox, t("لا توجد طلبات مفتوحة", "No open requests"), t("طلبات العملاء تظهر هنا أول ما المنسق يحوّلها لك.", "Client requests appear here as soon as the coordinator sends them to you."))));
  }
  const paused = () => c.largeTitle(c.greeting()) + empty(I.Store, t("الحساب موقوف مؤقتًا", "Your account is paused"), t("تواصل مع إدارة أيكر لإعادة التفعيل.", "Contact AEKR to reactivate it."));
  function page() {
    if (!providers()[0]) return paused();
    const f = state.ui.jobs || "open";
    const rows = jobs().filter((j) => f === "all" || isLive(j) === (f === "open"));
    return c.largeTitle(t("الطلبات", "Requests"), t("طلبات العملاء المحوّلة لك", "Client requests sent to you")) +
      c.segmented("jobs", [["open", t("مفتوحة", "Open")], ["closed", t("منتهية", "Finished")], ["all", t("الكل", "All")]], f) +
      `<div class="spaced">${list(rows.map(jobRow), empty(I.Inbox, t("لا توجد طلبات هنا", "No requests here")))}</div>`;
  }
  const waiting = () => jobs().filter((j) => ["sent", "agreed"].includes(j.status)).length;
  return { need, money, isLive, inquirySection, jobSheet, providersTab, providerSheet, providerForm, home, page, waiting };
}
