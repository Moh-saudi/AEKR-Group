// Blood coordination, centers, components, request settings and finance —
// the operational tools that used to live only in the old portal.
import { labels, checks, events, stages } from "../workflow-schema.mjs";
import { esc, field, area, select, hidden, sheetForm, inlineForm } from "./forms.js";

export function bloodTools(c) {
  const { state, t, en, num, when, icon, pill, list, empty, I } = c;
  // Mirror the server's permissions so nobody sees a button that would be refused.
  const is = (...roles) => roles.includes(state.me?.role);
  const bi = (pair) => pair?.[en ? 1 : 0] || "";
  const name = (r) => (r ? (en ? r.en : r.ar) : "");
  const money = (cents) =>
    (Number(cents || 0) / 100).toLocaleString(en ? "en-EG" : "ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pounds = (cents) => (Number(cents || 0) / 100).toFixed(2);
  const direction = { in: t("من المركز للشركة", "Center pays company"), out: t("من الشركة للمركز", "Company pays center") };
  const statuses = {
    waiting: [t("بانتظار رد المركز", "Awaiting center"), "warn"],
    accepted: [t("وافق المركز", "Accepted"), "info"],
    declined: [t("تعذّر التوفير", "Unavailable"), "bad"],
    done: [t("اكتمل التنسيق", "Completed"), "good"],
    cancelled: [t("ملغي", "Cancelled"), "mute"],
  };
  const payStatus = { pending: [t("قيد المراجعة", "Pending"), "warn"], approved: [t("معتمدة", "Approved"), "good"], rejected: [t("مرفوضة", "Rejected"), "bad"], refunded: [t("رُدّت للعميل", "Refunded"), "mute"] };
  const methods = { نقدي: t("نقدي", "Cash"), "تحويل بنكي": t("تحويل بنكي", "Bank transfer"), "محفظة إلكترونية": t("محفظة إلكترونية", "Mobile wallet") };
  const clientWays = { instapay: t("إنستاباي", "InstaPay"), wallet: t("محفظة إلكترونية", "Mobile wallet"), cash: t("نقدي", "Cash") };
  const clientState = (k) =>
    k.refund ? [t("مطلوب ردها للعميل", "Refund due"), "bad"] : k.refunded ? [t("رُدّت للعميل", "Refunded"), "mute"] : k.paid >= k.fee ? [t("مدفوعة", "Paid"), "good"] : k.pending ? [t("بانتظار المراجعة", "To review"), "warn"] : !k.due ? [t("بعد موافقة المركز", "After acceptance"), "mute"] : k.method === "cash" ? [t("اختار النقدي", "Chose cash"), "info"] : [t("لم تُدفع", "Unpaid"), "bad"];
  const bankName = (id) => state.data.banks.find((b) => b.id === id)?.name || "";
  const unassigned = (o) => !o.bank && o.status === "waiting";
  const statusPill = (o) =>
    unassigned(o) ? pill(t("بانتظار تعيين مركز", "Needs a center"), "bad") : pill(...(statuses[o.status] || [esc(o.status), "mute"]));
  // Minutes a request may sit at one step before it is flagged, by urgency.
  const limits = { urgent: 30, date: 240, normal: 720 };
  const idle = (o) => (Date.now() - Date.parse(String(o.since || o.created).replace(" ", "T") + "Z")) / 60000;
  // Waiting on the client's papers, or on an accepted order's handover, is not lateness.
  const late = (o) => ["waiting", "declined"].includes(o.status) && o.case?.stage !== "missing" && idle(o) > (limits[o.case?.priority?.mode] || limits.normal);
  const waited = (o) => (idle(o) < 120 ? `${num(Math.round(idle(o)))} ${t("دقيقة", "min")}` : idle(o) < 2880 ? `${num(Math.round(idle(o) / 60))} ${t("ساعة", "h")}` : `${num(Math.round(idle(o) / 1440))} ${t("يوم", "days")}`);
  // Whose move is it? The center once it was asked, otherwise the coordinator.
  const needsMe = (o) => {
    const atCenter = o.bank && o.status === "waiting";
    if (is("bank")) return atCenter;
    return unanswered(o) || (["waiting", "declined"].includes(o.status) && o.case?.stage !== "missing" && (!atCenter || late(o)));
  };
  // The same phone asking for the same type again, while the first is still open.
  const twin = (o) => (o.phone ? state.data.orders.find((x) => x.id < o.id && x.phone === o.phone && x.blood === o.blood && x.hospital === o.hospital && !["done", "cancelled"].includes(x.status) && x.id !== o.parent && !(o.parent && x.parent === o.parent)) : null);
  const statusText = (o) => (unassigned(o) ? t("بانتظار تعيين مركز", "Needs a center") : statuses[o.status]?.[0] || o.status);
  const rank = (o) => (["done", "cancelled"].includes(o.status) ? 1000 : 0) + (o.case?.priority?.rank ?? 100);

  /* ---------- donors ---------- */
  const donorState = { asked: [t("مطلوب التواصل", "To contact"), "warn"], agreed: [t("وافق", "Agreed"), "info"], donated: [t("تبرع", "Donated"), "good"], declined: [t("اعتذر", "Declined"), "mute"] };
  const typeOf = (d) => (d.abo === "?" ? "؟" : d.abo + (d.rh === "?" ? "" : d.rh === "-" ? "−" : d.rh));
  const phoneLocal = (p) => (p.startsWith("20") ? "0" + p.slice(2) : "+" + p);
  const lastGave = (d) => (d.last_donation ? `${t("آخر تبرع", "Last donated")} <bdi dir="ltr">${esc(d.last_donation)}</bdi>` : t("لم يسجل تبرعًا سابقًا", "No past donation recorded"));
  const gifts = (test) => (state.data.donors?.donations || []).filter(test);
  function donorsTab() {
    const type = state.ui.donorType || "all",
      term = (state.ui.donorSearch || "").trim().toLowerCase();
    const every = state.data.donors.donors;
    const types = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "?"];
    const key = (d) => (d.abo === "?" || d.rh === "?" ? "?" : d.abo + d.rh);
    const rows = every
      .filter((d) => (type === "all" || key(d) === type) && (!term || `${d.name} ${d.city} ${d.phone} ${phoneLocal(d.phone)}`.toLowerCase().includes(term)))
      .sort((a, b) => b.active - a.active)
      .map((d) => `<button class="row" data-open="donor" data-id="${d.id}"><span class="avatar blood" dir="ltr">${typeOf(d)}</span>
        <span class="rowMain"><strong>${esc(d.name)}</strong><small>${esc(d.city)} · ${lastGave(d)}</small></span>
        ${d.active ? "" : pill(t("موقوف", "Paused"), "mute")}<span class="disclosure">${icon(c.forward, 18)}</span></button>`);
    const chips = [["all", t("كل الفصائل", "All types")], ...types.map((x) => [x, x === "?" ? t("غير معلومة", "Unknown") : `<bdi dir="ltr">${x}</bdi>`])]
      .map(([k, l]) => `<button class="filterChip" aria-pressed="${k === type}" data-donor-type="${k}">${l}</button>`)
      .join("");
    return (
      `<div class="tabTools"><button class="pillButton" data-sheet="donorAdd">${icon(I.Plus, 16)} ${t("إضافة متبرع", "Add a donor")}</button></div>
      <label class="search wide">${icon(I.Search, 17)}<input type="search" data-search="donorSearch" value="${esc(state.ui.donorSearch || "")}" placeholder="${t("ابحث بالاسم أو المدينة أو الهاتف", "Search name, city or phone")}"></label>
      <div class="chips">${chips}</div>` +
      list(rows, empty(I.Droplet, every.length ? t("لا توجد نتائج", "No results") : t("لا يوجد متبرعون بعد", "No donors yet"), every.length ? "" : t("يظهر هنا من يسجل من صفحة «التبرع بالدم» أو من تضيفه بنفسك.", "People who sign up on the donation page, or whom you add, appear here.")))
    );
  }
  const donorName = (id) => state.data.donors.donors.find((d) => d.id === id);
  // Actions on one donor-request link, from either the donor's or the request's sheet.
  function giftActions(g, reopen) {
    const go = (status, label, tone) => inlineForm("donorStatus", hidden("status", status), label, { id: g.id, reopen, tone, confirm: status === "donated" ? t("تأكيد أن التبرع تم اليوم؟", "Confirm the donation happened today?") : "" });
    if (is("bank")) return g.status === "agreed" ? go("donated", t("تم التبرع", "Donated"), "textButton") : "";
    if (!is("admin", "coordinator") || !["asked", "agreed"].includes(g.status)) return "";
    return (g.status === "asked" ? go("agreed", t("وافق", "Agreed"), "textButton") : go("donated", t("تم التبرع", "Donated"), "textButton")) + go("declined", t("اعتذر", "Declined"), "textButton danger");
  }
  function donorSheet(id) {
    const d = donorName(id);
    if (!d) return "";
    const reopen = "donor:" + id;
    const past = gifts((g) => g.donor === id).map((g) => `<div class="row static payRow"><span class="rowMain"><strong>${g.oid ? `<bdi dir="ltr">AK-${g.oid}</bdi>` : t("تبرع عام", "General donation")}</strong><small>${g.donated_on ? `<bdi dir="ltr">${esc(g.donated_on)}</bdi>` : when(g.created)}</small></span>${pill(...donorState[g.status])}${giftActions(g, reopen)}</div>`);
    return `<h2 id="sheetTitle">${esc(d.name)}</h2><p class="sheetSub">${pill(`<bdi dir="ltr">${typeOf(d)}</bdi>`, "bad")} ${d.active ? pill(t("متاح للتواصل", "Can be contacted"), "good") : pill(t("موقوف", "Paused"), "mute")}</p>
      <dl class="facts"><div><dt>${t("المدينة", "City")}</dt><dd>${esc(d.city)}</dd></div><div><dt>${t("الهاتف", "Phone")}</dt><dd dir="ltr">${esc(phoneLocal(d.phone))}</dd></div><div><dt>${t("آخر تبرع", "Last donation")}</dt><dd dir="ltr">${esc(d.last_donation || "—")}</dd></div><div><dt>${t("تاريخ التسجيل", "Registered")}</dt><dd>${when(d.created)}</dd></div></dl>
      ${d.active ? `<div class="sheetActions"><a class="secondary" href="tel:+${esc(d.phone)}">${icon(I.Phone, 17)} ${t("اتصال", "Call")}</a><a class="secondary" target="_blank" rel="noreferrer" href="https://wa.me/${esc(d.phone)}">${t("واتساب", "WhatsApp")} ↗</a></div>` : ""}
      <h3 class="sheetHead3">${t("التبرعات والطلبات", "Donations and requests")}</h3>${list(past, `<p class="note">${t("لا يوجد سجل بعد.", "Nothing recorded yet.")}</p>`)}
      <h3 class="sheetHead3">${t("الإجراءات", "Actions")}</h3><div class="actionStack">
      ${inlineForm("donorGave", field("on", t("تبرع عام بتاريخ", "General donation on"), `type="date" required max="${new Date().toLocaleDateString("en-CA")}" dir="ltr"`), t("تسجيل", "Record"), { id, reopen })}
      ${inlineForm("donorToggle", "", d.active ? t("إيقاف التواصل معه", "Stop contacting") : t("إعادة التفعيل", "Reactivate"), { id, reopen, tone: d.active ? "destructiveButton" : "secondary" })}</div>`;
  }
  function donorAddSheet() {
    const pair = (name, label, values) => select(name, label, [["", "—"], ...values]);
    return sheetForm(
      "donorAdd",
      t("إضافة متبرع", "Add a donor"),
      select("source", t("المصدر", "Source"), { phone: t("مكالمة", "Phone call"), whatsapp: t("واتساب", "WhatsApp"), visit: t("زيارة", "Visit") }) +
        field("name", t("الاسم", "Name"), "required maxlength=90") +
        field("phone", t("الهاتف", "Phone"), 'type="tel" dir="ltr" required maxlength=32') +
        pair("abo", t("الفصيلة", "Blood group"), [["A", "A"], ["B", "B"], ["AB", "AB"], ["O", "O"], ["?", t("غير معلومة", "Unknown")]]) +
        pair("rh", t("العامل الريسوسي", "Rh factor"), [["+", "+"], ["-", "−"], ["?", t("غير معلوم", "Unknown")]]) +
        field("city", t("المدينة", "City"), "required maxlength=90") +
        field("last", t("آخر تبرع (اختياري)", "Last donation (optional)"), `type="date" dir="ltr" max="${new Date().toLocaleDateString("en-CA")}"`) +
        `<label class="check"><input type="checkbox" name="adult" value="yes" required><span>${t("أتم 18 سنة", "Is 18 or older")}</span></label><label class="check"><input type="checkbox" name="consent" value="yes" required><span>${t("وافق على حفظ بياناته والتواصل معه ومشاركتها مع المركز", "Agreed to storage, contact and sharing with the center")}</span></label>`,
      t("إضافة", "Add"),
    );
  }
  // Same blood type first, then those who have gone longest without donating.
  function matchSheet(id) {
    const o = state.data.orders.find((x) => x.id === id);
    if (!o) return "";
    const taken = new Set(gifts((g) => g.oid === id && g.status !== "declined").map((g) => g.donor));
    const same = (d) => `${d.abo} ${d.rh}` === o.blood;
    const pool = state.data.donors.donors.filter((d) => d.active && !taken.has(d.id)).sort((a, b) => same(b) - same(a));
    const rows = pool.slice(0, 60).map((d) => `<div class="row static payRow"><span class="avatar blood" dir="ltr">${typeOf(d)}</span><span class="rowMain"><strong>${esc(d.name)}</strong><small>${esc(d.city)} · ${lastGave(d)}</small></span>${same(d) ? pill(t("نفس الفصيلة", "Same type"), "good") : ""}${inlineForm("donorLink", hidden("donor", d.id), t("ترشيح", "Link"), { id, reopen: "order:" + id, tone: "textButton" })}</div>`);
    return `<h2 id="sheetTitle">${t("متبرع للطلب", "Donor for")} <bdi dir="ltr">AK-${id}</bdi></h2><p class="sheetNote">${t("فصيلة الطلب", "Requested type")} <b dir="ltr">${esc(o.blood)}</b>. ${t("المركز هو من يقرر التوافق والأهلية.", "The center decides compatibility and eligibility.")}</p>${list(rows, `<p class="note">${t("لا يوجد متبرعون متاحون في القائمة.", "No available donors on the list.")}</p>`)}`;
  }
  function orderDonors(o) {
    if (!is("admin", "coordinator", "bank")) return "";
    const rows = gifts((g) => g.oid === o.id).map((g) => {
      const d = g.name ? g : donorName(g.donor);
      return `<div class="row static payRow"><span class="avatar blood" dir="ltr">${typeOf(d)}</span><span class="rowMain"><strong>${esc(d.name)}</strong><small><a dir="ltr" href="tel:+${esc(d.phone)}">${esc(phoneLocal(d.phone))}</a></small></span>${pill(...donorState[g.status])}${giftActions(g, "order:" + o.id)}</div>`;
    });
    const open = is("admin", "coordinator") && ["waiting", "declined", "accepted"].includes(o.status);
    if (!rows.length && !open) return "";
    return `<h3 class="sheetHead3">${t("المتبرعون للطلب", "Donors for this request")}</h3>${list(rows, "")}${open ? `<div class="sheetActions"><button class="secondary" data-sheet="donorMatch" data-id="${o.id}">${icon(I.Plus, 17)} ${t("ترشيح متبرع من القائمة", "Link a donor from the list")}</button></div>` : ""}`;
  }

  /* ---------- chat with the client's app ---------- */
  const unanswered = (o) => o.chat?.length > 0 && !o.chat.at(-1).staff && !["done", "cancelled"].includes(o.status);
  function orderChat(o, reopen) {
    if (!o.chat || !o.phone) return "";
    if (o.parent) return `<h3 class="sheetHead3">${t("محادثة العميل في التطبيق", "Chat with the client’s app")}</h3><p class="note">${t("المحادثة على الطلب الأصلي.", "The chat is on the original request.")} <button class="textButton" data-open="order" data-id="${o.parent}"><bdi dir="ltr">AK-${o.parent}</bdi></button></p>`;
    const rows = o.chat.map((m) => `<li class="${m.staff ? "mine" : ""}"><p>${m.file ? `<b>${t("مرفق، ستجده في المستندات", "Attachment, listed under Documents")}</b>` : ""}${esc(m.body)}</p><small>${m.staff ? t("المنسق", "Coordinator") : t("العميل", "Customer")} · ${when(m.created)}</small></li>`).join("");
    const open = o.status !== "cancelled" && o.case?.stage !== "closed";
    return `<h3 class="sheetHead3">${t("محادثة العميل في التطبيق", "Chat with the client’s app")}</h3>${rows ? `<ol class="chat">${rows}</ol>` : `<p class="note">${t("لا توجد رسائل. ردك يظهر للعميل في التطبيق.", "No messages yet. Your reply appears in the client’s app.")}</p>`}${open ? `<div class="actionStack">${inlineForm("chat", area("text", t("رسالة للعميل", "Message to the client"), 'required maxlength="1000" rows="2"'), t("إرسال", "Send"), { id: o.id, reopen })}</div>` : ""}`;
  }

  /* ---------- requests ---------- */
  function orderRow(o) {
    const product = [name(o), en ? o.variant_en : o.variant_ar].filter(Boolean).join(" · ");
    return `<button class="row" data-open="order" data-id="${o.id}">
      <span class="avatar blood">${esc(o.blood || "—")}</span>
      <span class="rowMain"><strong><bdi dir="ltr">AK-${o.id}</bdi> · ${esc(o.hospital || "—")}</strong>
        <small>${esc(product || t("طلب دون نوع مسجل", "No component recorded"))}${o.units ? ` · ${num(o.units)} ${esc(name(o.case?.unit) || t("وحدة", "units"))}` : ""}${o.case?.priority ? ` · ${esc(name(o.case.priority))}` : ""} · ${when(o.created)}</small></span>
      ${unanswered(o) ? pill(t("رسالة جديدة", "New message"), "bad") : ""}${late(o) ? pill(`${t("متأخر", "Late")} ${waited(o)}`, "bad") : ""}${statusPill(o)}<span class="disclosure">${icon(c.forward, 18)}</span></button>`;
  }
  function ordersTab() {
    const f = state.ui.orders || "open";
    const all = [...state.data.orders].sort((a, b) => unanswered(b) - unanswered(a) || late(b) - late(a) || rank(a) - rank(b) || a.id - b.id);
    const digits = (s) => String(s).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).toLowerCase();
    const term = digits(state.ui.orderSearch || "").trim();
    const hit = (o) => digits(`ak-${o.id} ${o.phone ? `${o.phone} ${phoneLocal(o.phone)}` : ""} ${o.hospital || ""} ${bankName(o.bank)}`).includes(term);
    const rows = all.filter((o) => (term ? hit(o) : f === "all" ? true : f === "open" ? !["done", "cancelled"].includes(o.status) : ["done", "cancelled"].includes(o.status)));
    const waiting = is("admin", "coordinator") ? all.filter(unassigned).length : 0;
    return (
      c.segmented("orders", [["open", t("قيد العمل", "In progress")], ["closed", t("منتهية", "Finished")], ["all", t("الكل", "All")]], f) +
      `<label class="search wide">${icon(I.Search, 17)}<input type="search" data-search="orderSearch" value="${esc(state.ui.orderSearch || "")}" placeholder="${is("admin", "coordinator") ? t("ابحث في كل الطلبات: الرقم أو الهاتف أو المستشفى", "Search all requests: number, phone or hospital") : t("ابحث برقم الطلب أو المستشفى", "Search by number or hospital")}"></label>` +
      (waiting ? `<p class="callout bad">${icon(I.Droplet, 18)} ${t("طلبات بانتظار تعيين مركز:", "Requests waiting for a center:")} <b>${num(waiting)}</b></p>` : "") +
      (is("admin", "coordinator") ? `<div class="tabTools"><a class="pillButton" href="/#new">${icon(I.Plus, 16)} ${t("طلب دم يدوي (تليفون أو واتساب)", "Manual blood request (phone or WhatsApp)")}</a></div>` : "") +
      `<div class="spaced">${list(rows.map(orderRow), empty(I.Droplet, t("لا توجد طلبات هنا", "No requests here")))}</div>`
    );
  }
  function orderSheet(id) {
    const o = state.data.orders.find((x) => x.id === id);
    if (!o) return "";
    const x = o.case,
      reopen = "order:" + o.id,
      v = o.version;
    const fact = (k, val, ltr) => (val || val === 0 ? `<div><dt>${k}</dt><dd${ltr ? ' dir="ltr"' : ""}>${esc(val)}</dd></div>` : "");
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(String(o.created).replace(" ", "T") + "Z")) / 60000));
    let html = `<h2 id="sheetTitle">${t("طلب دم", "Blood request")} <bdi dir="ltr">AK-${o.id}</bdi></h2>
      <p class="sheetSub">${statusPill(o)} ${x ? pill(bi(stages[x.stage]), "mute") : ""}</p>
      <dl class="facts">${fact(t("المستشفى", "Hospital"), o.hospital)}${fact(t("الفصيلة", "Blood type"), o.blood, true)}
      ${fact(t("المنتج", "Component"), [name(o), en ? o.variant_en : o.variant_ar].filter(Boolean).join(" · "))}
      ${fact(t("الكمية", "Quantity"), o.units ? `${num(o.units)} ${name(x?.unit) || ""}` : "")}${fact(t("الاستعجال", "Priority"), name(x?.priority))}
      ${fact(t("الموعد", "Appointment"), x?.appointment?.replace("T", " "))}${fact(t("المركز", "Center"), bankName(o.bank) || t("لم يُحدَّد بعد", "Not assigned"))}
      ${fact(t("وقت الاستلام", "Received"), `${when(o.created)} · ${num(minutes)} ${t("دقيقة", "min")}`)}
      ${o.source && o.source !== "web" ? fact(t("المصدر", "Source"), { phone: t("مكالمة", "Phone call"), whatsapp: t("واتساب", "WhatsApp"), visit: t("زيارة", "Visit"), email: t("بريد", "Email") }[o.source]) : ""}</dl>`;
    const go = (id) => `<button class="textButton" data-open="order" data-id="${id}"><bdi dir="ltr">AK-${id}</bdi></button>`;
    if (late(o)) html += `<p class="callout bad">${icon(I.Clock, 18)} ${t("واقف عند هذه الخطوة منذ", "Stuck at this step for")} <b>${waited(o)}</b></p>`;
    if (twin(o)) html += `<p class="callout">${t("ممكن يكون مكرر: نفس الهاتف والفصيلة والمستشفى في", "Possible duplicate: same phone, type and hospital as")} ${go(twin(o).id)}</p>`;
    const rest = state.data.orders.filter((r) => r.parent === o.id);
    if (rest.length) html += `<p class="callout">${t("المركز وفّر جزء من الكمية، والباقي في", "The center supplied part. The rest is in")} ${rest.map((r) => go(r.id)).join(" ")}</p>`;
    // Contact
    if (o.phone) {
      const msg = state.data.config?.messages?.[0]?.[o.lang || "ar"]?.replaceAll("{ref}", "AK-" + o.id) || "";
      html += `<h3 class="sheetHead3">${t("مقدم الطلب", "Requester")}</h3><dl class="facts">
        ${fact(t("الطبيب", "Doctor"), o.doctor)}${fact(t("الصلة", "Relationship"), o.requester === "self" ? t("المريض", "Patient") : o.relationship)}
        ${fact(t("المتبرعون", "Donors"), o.donors === -1 ? t("غير معلوم", "Unknown") : o.donors ? t("معه متبرعون", "Has donors") : t("دون متبرعين", "No donors"))}</dl>
        <div class="sheetActions"><a class="secondary" dir="ltr" href="tel:+${esc(o.phone)}">${icon(I.Phone, 17)} +${esc(o.phone)}</a>
        ${o.consent ? `<a class="secondary" target="_blank" rel="noreferrer" href="https://wa.me/${esc(o.phone)}?text=${encodeURIComponent(msg)}">WhatsApp ↗</a>` : ""}</div>`;
    }
    if (o.client) {
      const k = o.client,
        wa = t(`طلبك AK-${o.id} وافق عليه المركز. رسوم التنسيق ${money(k.remaining)} ج.م. للدفع افتح ${location.origin}/#find واكتب رقم الطلب ورقم هاتفك.`, `A center accepted your request AK-${o.id}. The coordination fee is EGP ${money(k.remaining)}. To pay, open ${location.origin}/#find and enter the request number and your phone.`);
      html += `<h3 class="sheetHead3">${t("رسوم العميل", "Client fee")}</h3><dl class="facts"><div><dt>${t("رسوم التنسيق", "Coordination fee")}</dt><dd>${money(k.fee)} ${t("ج.م", "EGP")} ${pill(...clientState(k))}</dd></div></dl>`;
      if (k.due && k.remaining > 0 && is("admin", "coordinator"))
        html += `<div class="sheetActions">${o.consent && o.phone ? `<a class="secondary" target="_blank" rel="noreferrer" href="https://wa.me/${esc(o.phone)}?text=${encodeURIComponent(wa)}">${t("إرسال رابط الدفع واتساب", "Send payment link")} ↗</a>` : ""}<button class="secondary" data-sheet="clientPay" data-id="${o.id}">${t("تسجيل مبلغ مستلم", "Record a payment")}</button></div>`;
    }
    if (x?.sampleInfo?.length) {
      const yes = { yes: t("نعم", "Yes"), no: t("لا", "No"), unknown: t("غير معلوم", "Unknown") };
      html += `<h3 class="sheetHead3">${t("العينة", "Sample")}</h3><dl class="facts">${x.sampleInfo.map((r) => fact(name(r), yes[r.value] || r.value)).join("")}
        <div><dt>${t("التحقق", "Verification")}</dt><dd>${bi(checks[x.verification])}</dd></div></dl>`;
    }
    if (x?.fields) {
      const yes = { yes: t("نعم", "Yes"), no: t("لا", "No"), unknown: t("غير معلوم", "Unknown") };
      const show = (r) =>
        ["sample", "delivered", "donors"].includes(r.id) ? yes[r.value] || r.value : r.value + (r.id === "age" ? " " + (en ? x.ageUnit : { years: "سنة", months: "شهر", days: "يوم" }[x.ageUnit] || "") : "");
      html += `<h3 class="sheetHead3">${t("بيانات الطلب", "Request details")}</h3><dl class="facts">${x.fields.map((r) => fact(name(r), show(r))).join("")}
        <div><dt>${t("التحقق", "Verification")}</dt><dd>${bi(checks[x.verification])}</dd></div></dl>`;
    }
    if (x && is("admin", "coordinator")) {
      html += `<h3 class="sheetHead3">${t("المستندات", "Documents")}</h3>` +
        (x.files?.length ? `<div class="fileList">${x.files.map((f) => `<button class="secondary" data-download="${f.id}">${icon(I.FileDown, 17)} ${esc(name(f.label))}</button>`).join("")}</div>` : `<p class="note">${t("لا توجد مرفقات.", "No attachments.")}</p>`);
      if (x.docs?.length && x.stage !== "closed")
        html += inlineForm("case", hidden("kind", "file") + select("document", t("نوع المستند", "Document"), Object.fromEntries(x.docs.map((d) => [d.id, name(d)]))) + field("file", t("صورة أو PDF", "Image or PDF"), 'type="file" accept="image/jpeg,image/png,application/pdf" required'), t("رفع", "Upload"), { id: o.id, version: v, reopen });
    }
    html += orderChat(o, reopen);
    html += orderDonors(o);
    // Actions, following the same rules as the server.
    const acts = [];
    const others = state.data.banks.filter((b) => b.active && (b.id !== o.bank || o.status === "declined"));
    const ops = is("admin", "coordinator"),
      center = is("admin", "bank");
    if (center && o.bank && o.status === "waiting" && (!x || x.stage === "verified"))
      acts.push(inlineForm("accept", o.units > 1 ? field("units", t("الكمية المتاحة", "Quantity available"), `type="number" min="1" max="${o.units}" step="1" required dir="ltr" value="${o.units}"`, t("لو المتاح أقل، الباقي يتحول لطلب جديد عند المنسق.", "If less is available, the rest becomes a new request for the coordinator.")) : "", t("تأكيد قبول المركز", "Confirm center accepted"), { id: o.id, version: v, reopen, tone: "primary" }));
    if (center && o.bank && o.status === "waiting") acts.push(inlineForm("decline", "", t("تعذّر التوفير", "Mark unavailable"), { id: o.id, version: v, reopen }));
    if (o.status === "accepted" && (ops || (is("bank") && !x))) acts.push(inlineForm("finish", "", t("إتمام التنسيق", "Complete coordination"), { id: o.id, version: v, reopen, tone: "primary", confirm: t("تأكيد إتمام التنسيق؟", "Confirm coordination is complete?") }));
    if (o.status === "accepted" && (ops || is("bank")))
      acts.push(inlineForm("withdraw", field("note", t("سبب التعذّر بعد القبول", "Why it fell through after acceptance"), 'required maxlength="400"'), t("تعذّر بعد القبول، ابحث عن مركز آخر", "Fell through, find another center"), { id: o.id, version: v, reopen, tone: "destructiveButton", confirm: t("تأكيد؟ الطلب يرجع للمنسق ليحوّله لمركز آخر.", "Confirm? The request goes back to the coordinator for another center.") }));
    if (ops && ["waiting", "declined"].includes(o.status) && others.length && (!x || ["reviewed", "technical", "verified", "declined"].includes(x.stage)))
      acts.push(inlineForm("route", select("bank", o.bank ? t("مركز بديل", "Alternative center") : t("تحويل إلى مركز", "Route to center"), [["", t("اختر المركز", "Choose a center")], ...others.map((b) => [b.id, `${b.name} · ${b.city || ""}`])]), t("تحويل", "Route"), { id: o.id, version: v, reopen, tone: "primary" }));
    if (x && x.stage !== "closed") {
      if (ops && ["received", "missing", "declined", "reviewed"].includes(x.stage)) {
        if (x.stage !== "reviewed") acts.push(inlineForm("case", hidden("kind", "reviewed"), t("اعتماد مراجعة المنسق", "Confirm coordinator review"), { id: o.id, version: v, reopen, tone: "primary" }));
        acts.push(inlineForm("case", hidden("kind", "missing") + field("note", t("البيانات الناقصة", "Missing details"), "required maxlength=128", t("تظهر للعميل في التطبيق", "Shown to the client in the app")), t("طلب استكمال", "Ask for missing details"), { id: o.id, version: v, reopen }));
      }
      if (center && o.bank && o.status === "waiting" && ["technical", "verified"].includes(x.stage))
        acts.push(inlineForm("case", hidden("kind", "verified") + select("verification", t("قرار المركز بشأن التحقق", "Center verification decision"), Object.fromEntries(Object.entries(checks).map(([k, p]) => [k, bi(p)])), x.verification), t("تسجيل المراجعة", "Record review"), { id: o.id, version: v, reopen }));
      if (ops) acts.push(inlineForm("case", hidden("kind", "note") + field("note", t("ملاحظة تواصل", "Contact note"), "required maxlength=128"), t("تسجيل", "Record"), { id: o.id, version: v, reopen }));
    }
    if (ops && ["waiting", "declined", "accepted"].includes(o.status))
      acts.push(inlineForm("cancel", field("note", t("سبب الإلغاء", "Reason for cancelling"), `maxlength="400" ${o.status === "accepted" ? "required" : ""}`, o.client?.paid ? t("العميل دفع. بعد الإلغاء يظهر المبلغ للحسابات لرده.", "The client has paid. After cancelling, finance will see the amount to refund.") : ""), t("إلغاء الطلب", "Cancel request"), { id: o.id, version: v, reopen, tone: "destructiveButton", confirm: t("إلغاء هذا الطلب؟", "Cancel this request?") }));
    if (acts.length) html += `<h3 class="sheetHead3">${t("الإجراءات", "Actions")}</h3><div class="actionStack">${acts.join("")}</div>`;
    if (x?.history?.length)
      html += `<h3 class="sheetHead3">${t("السجل", "History")}</h3><ol class="timeline">${x.history
        .map((h) => `<li><strong>${bi(events[h.kind]) || esc(h.kind)}</strong> ${h.note ? esc(Object.hasOwn(checks, h.note) ? bi(checks[h.note]) : h.note) : ""}<small>${esc(h.name || t("العميل", "Customer"))} · ${when(h.created)}</small></li>`)
        .join("")}</ol>`;
    return html;
  }

  /* ---------- centers ---------- */
  function centersTab() {
    return (
      (is("admin") ? `<div class="tabTools"><button class="pillButton" data-sheet="center">${icon(I.Plus, 16)} ${t("إضافة مركز", "Add center")}</button></div>` : "") +
      list(
        state.data.banks.map(
          (b) => `<${is("admin") ? "button" : "div"} class="row${is("admin") ? "" : " static"}" data-sheet="center" data-id="${b.id}"><span class="avatar soft">${icon(I.Hospital, 18)}</span>
            <span class="rowMain"><strong>${esc(b.name)}</strong><small>${esc(b.city || "")}${b.direction ? ` · ${direction[b.direction]} · ${money(b.fee)} ${t("ج.م", "EGP")}` : ""}</small></span>
            ${b.active ? pill(t("نشط", "Active"), "good") : pill(t("موقوف", "Paused"), "mute")}${is("admin") ? `<span class="disclosure">${icon(c.forward, 18)}</span></button>` : "</div>"}`,
        ),
        empty(I.Hospital, t("لا توجد مراكز مسجلة", "No centers yet"), t("أضف مركزًا واتفاقه المالي لتبدأ تحويل الطلبات.", "Add a center and its fee agreement to start routing requests.")),
      )
    );
  }
  function centerSheet(id) {
    const b = state.data.banks.find((x) => x.id === id) || {};
    const val = (s) => `value="${esc(s ?? "")}"`;
    const body =
      field("name", t("اسم المركز", "Center name"), `required maxlength=120 ${val(b.name)}`) +
      field("city", t("المدينة", "City"), `required maxlength=120 ${val(b.city)}`) +
      field("contact", t("تواصل المركز", "Center contact"), `maxlength=60 dir="ltr" ${val(b.contact)}`) +
      select("direction", t("اتجاه الرسوم", "Fee direction"), direction, b.direction || "in") +
      field("fee", t("رسوم الطلب بالجنيه", "Fee per request (EGP)"), `type="number" step=".01" min="0" required dir="ltr" ${val(pounds(b.fee))}`, b.id ? t("يسري التعديل على الطلبات الجديدة فقط.", "Changes apply to new requests only.") : "");
    return (
      sheetForm("bank", b.id ? esc(b.name) : t("مركز جديد", "New center"), body, t("حفظ الاتفاق", "Save agreement"), { id: b.id || 0 }) +
      (b.id
        ? `<div class="sheetActions single">${inlineForm("toggleBank", "", b.active ? t("إيقاف المركز", "Pause center") : t("تفعيل المركز", "Activate center"), { id: b.id, tone: b.active ? "destructiveButton" : "primary", confirm: b.active ? t("إيقاف هذا المركز؟ لن تُحوَّل إليه طلبات جديدة.", "Pause this center? No new requests will be routed to it.") : "" })}</div>`
        : "")
    );
  }

  /* ---------- components (blood types) ---------- */
  function productsTab() {
    return (
      `<p class="note">${t("الحذف يخفي الاختيار من الطلبات الجديدة ويحتفظ بسجل الطلبات السابقة.", "Removing hides a choice from new requests and keeps past orders intact.")}</p>
       <div class="tabTools"><button class="pillButton" data-sheet="product">${icon(I.Plus, 16)} ${t("إضافة نوع", "Add component")}</button></div>` +
      list(
        state.data.products.map(
          (p) => `<button class="row" data-sheet="product" data-id="${p.id}"><span class="avatar blood">${icon(I.Droplet, 17)}</span>
            <span class="rowMain"><strong>${esc(name(p))}</strong><small>${num(p.options.filter((o) => o.active).length)} ${t("مواصفات", "specifications")}${p.presets ? ` · ${t("كميات سريعة", "Shortcuts")} ${esc(p.presets)}` : ""}</small></span>
            ${p.active ? "" : pill(t("محذوف", "Removed"), "mute")}<span class="disclosure">${icon(c.forward, 18)}</span></button>`,
        ),
        empty(I.Droplet, t("لا توجد أنواع بعد", "No components yet")),
      )
    );
  }
  function productSheet(id) {
    const p = state.data.products.find((x) => x.id === id);
    const names = (r = {}) =>
      field("ar", t("الاسم بالعربية", "Arabic name"), `required maxlength=80 dir="rtl" value="${esc(r.ar || "")}"`) +
      field("en", t("الاسم بالإنجليزية", "English name"), `required maxlength=80 dir="ltr" value="${esc(r.en || "")}"`);
    const editor =
      names(p) +
      field("presets", t("كميات سريعة بالوحدات (اختياري)", "Unit shortcuts (optional)"), `dir="ltr" placeholder="1, 2, 4" value="${esc(p?.presets || "")}"`, t("افصل الأرقام بفاصلة.", "Separate numbers with commas."));
    if (!p) return sheetForm("saveProduct", t("نوع جديد", "New component"), editor, t("إضافة", "Add"));
    const reopen = "product:" + p.id;
    return (
      (p.active ? sheetForm("saveProduct", esc(name(p)), editor, t("حفظ", "Save"), { id: p.id, version: p.version, reopen }) : `<h2 id="sheetTitle">${esc(name(p))}</h2><p class="sheetSub">${pill(t("محذوف", "Removed"), "mute")}</p>`) +
      (p.active
        ? `<h3 class="sheetHead3">${t("المواصفات الاختيارية", "Optional specifications")}</h3>` +
          (p.options.length
            ? `<div class="list flat">${p.options
                .map((o) => `<div class="row static"><span class="rowMain"><strong>${esc(o.ar)}</strong><small dir="ltr">${esc(o.en)}</small></span>${o.active ? "" : pill(t("محذوفة", "Removed"), "mute")}${inlineForm("toggleOption", "", o.active ? t("حذف", "Remove") : t("استعادة", "Restore"), { id: o.id, version: o.active, reopen, tone: "textButton" })}</div>`)
                .join("")}</div>`
            : "") +
          inlineForm("addOption", hidden("parent", p.id) + names(), t("إضافة مواصفة", "Add specification"), { reopen })
        : "") +
      `<div class="sheetActions single">${inlineForm("toggleProduct", "", p.active ? t("حذف من قائمة الطلب", "Remove from request form") : t("استعادة", "Restore"), { id: p.id, version: p.active, reopen, tone: p.active ? "destructiveButton" : "primary", confirm: p.active ? t("إخفاء هذا النوع من الطلبات الجديدة؟", "Hide this component from new requests?") : "" })}</div>`
    );
  }

  /* ---------- request settings ---------- */
  const fixed = ["messages", "templates", "core"];
  function settingsTab() {
    const cfg = state.data.config;
    if (!cfg) return empty(I.Settings, t("الإعدادات غير متاحة", "Settings unavailable"));
    return (
      `<p class="note">${t("تسري التغييرات على الطلبات الجديدة. تبقى بيانات الطلبات السابقة كما سُجّلت.", "Changes apply to new requests. Past requests keep their original details.")}</p>` +
      Object.entries(labels)
        .map(([k, title]) => {
          const rows = (cfg[k] || []).map(
            (r) => `<button class="row" data-sheet="config" data-group="${k}" data-item="${esc(r.id)}"><span class="rowMain"><strong>${esc(r.ar || "—")}</strong><small dir="ltr">${esc(r.en || "")}</small></span>
              ${r.required ? pill(t("مطلوب", "Required"), "info") : ""}${k === "priorities" ? pill(`${num(r.rank)}`, "mute") : ""}${r.active === false ? pill(t("مخفي", "Hidden"), "mute") : ""}<span class="disclosure">${icon(c.forward, 18)}</span></button>`,
          );
          const add = fixed.includes(k) ? "" : `<button class="pillButton" data-sheet="config" data-group="${k}">${icon(I.Plus, 15)} ${t("إضافة", "Add")}</button>`;
          return c.section(bi(title), list(rows, empty(I.Settings, t("لا توجد بنود", "No entries"))), add);
        })
        .join("")
    );
  }
  function configSheet(group, item) {
    const cfg = state.data.config,
      r = (cfg[group] || []).find((x) => x.id === item) || {};
    const msg = group === "messages";
    const body =
      hidden("group", group) +
      hidden("item", r.id || "") +
      ["ar", "en"]
        .map((l) => field(l, l === "ar" ? t("بالعربية", "Arabic") : t("بالإنجليزية", "English"), `dir="${l === "ar" ? "rtl" : "ltr"}" maxlength="${msg ? 400 : 120}" value="${esc(r[l] || "")}" ${group === "templates" ? "" : "required"}`))
        .join("") +
      (["fields", "docs"].includes(group) ? select("required", t("الإلزام", "Requirement"), { no: t("اختياري", "Optional"), yes: t("مطلوب", "Required") }, r.required ? "yes" : "no") : "") +
      (group === "priorities"
        ? field("rank", t("الترتيب", "Rank"), `type="number" min="1" max="99" required value="${r.rank || 5}"`) +
          select("mode", t("السلوك", "Behavior"), { normal: t("عادي", "Standard"), date: t("موعد محدد", "Appointment"), urgent: t("تنبيه طوارئ", "Emergency notice") }, r.mode || "normal")
        : "");
    const note = msg ? t("استخدم {ref} لرقم الطلب.", "Use {ref} for the request reference.") : group === "templates" ? t("اسم القالب المعتمد لكل لغة، أو اتركه فارغًا لإعداد الخادم.", "Approved template name per language, or blank for the server default.") : "";
    return (
      sheetForm("config", bi(labels[group]), body, r.id ? t("حفظ", "Save") : t("إضافة", "Add"), { version: cfg.version, note }) +
      (r.id && !fixed.includes(group)
        ? `<div class="sheetActions single">${inlineForm("config", hidden("group", group) + hidden("item", r.id) + hidden("toggle", "1"), r.active === false ? t("استعادة", "Restore") : t("إخفاء من النموذج", "Hide from the form"), { version: cfg.version, tone: r.active === false ? "primary" : "destructiveButton" })}</div>`
        : "")
    );
  }

  /* ---------- finance ---------- */
  function ledgerOrders() {
    return state.data.orders
      .filter((o) => o.status === "done")
      .map((o) => {
        const paid = state.data.payments.filter((p) => p.oid === o.id);
        const sum = (s) => paid.filter((p) => p.status === s).reduce((n, p) => n + p.amount, 0);
        return { ...o, due: o.fee - sum("approved"), pending: sum("pending") };
      });
  }
  const due = (oid) => state.data.clients?.orders.find((o) => o.id === oid) || state.data.orders.find((o) => o.id === oid)?.client;
  function clientPaySheet(id) {
    const k = due(id);
    if (!k) return "";
    return sheetForm(
      "clientPay",
      `${t("مبلغ من العميل", "Client payment")} · <bdi dir="ltr">AK-${id}</bdi>`,
      field("amount", t("المبلغ بالجنيه", "Amount (EGP)"), `type="number" min="0.01" max="${pounds(k.remaining)}" step=".01" required dir="ltr" value="${pounds(k.remaining)}"`) +
        select("method", t("الطريقة", "Method"), clientWays, "cash") +
        field("ref", t("رقم الإيصال أو العملية", "Receipt or reference number"), 'required maxlength=64 dir="ltr"'),
      t("إرسال للمراجعة", "Send for review"),
      { id, note: t("يعتمد المبلغ حساب آخر غير الذي سجله.", "Someone other than the recorder approves it.") },
    );
  }
  function refundSheet(id) {
    const p = state.data.clients.payments.find((x) => x.id === id);
    if (!p) return "";
    return sheetForm("clientRefund", `${t("رد مبلغ للعميل", "Refund the client")} · <bdi dir="ltr">AK-${p.oid}</bdi>`, field("ref", t("رقم عملية الرد أو الإيصال", "Refund reference or receipt"), 'required maxlength="64" dir="ltr"'), t("تأكيد أن المبلغ رُد", "Confirm the refund"), { id, note: `${money(p.amount)} ${t("ج.م", "EGP")} · ${clientWays[p.method]}. ${t("حوّل المبلغ للعميل أولًا، ثم سجّل الرقم هنا.", "Send the money first, then record its reference here.")}` });
  }
  function clientSection() {
    const { orders, payments, ledger } = state.data.clients;
    const back = payments.filter((p) => p.status === "approved" && orders.find((o) => o.id === p.oid)?.refund);
    const refunds = back.map((p) => `<div class="row static payRow"><span class="avatar soft">${icon(I.ArrowUpRight, 17)}</span><span class="rowMain"><strong><bdi dir="ltr">AK-${p.oid}</bdi> · ${money(p.amount)} ${t("ج.م", "EGP")}</strong><small>${clientWays[p.method]} · <bdi dir="ltr">${esc(p.ref)}</bdi></small></span>${pill(t("الطلب اتلغى", "Request cancelled"), "bad")}<button class="textButton" data-sheet="refund" data-id="${p.id}">${t("تسجيل الرد", "Record refund")}</button></div>`);
    const review = payments.map((p) => `<div class="row static payRow"><span class="avatar soft">${icon(I.Receipt, 17)}</span>
        <span class="rowMain"><strong><bdi dir="ltr">AK-${p.oid}</bdi> · ${money(p.amount)} ${t("ج.م", "EGP")}</strong>
        <small>${clientWays[p.method]} · <bdi dir="ltr">${esc(p.ref)}</bdi> · ${esc(p.author_name || t("أرسلها العميل", "Sent by the client"))} · ${when(p.created)}</small></span>
        ${pill(...(payStatus[p.status] || [esc(p.status), "mute"]))}
        ${p.status === "pending" ? (p.author === state.me.id ? `<small class="muted">${t("بانتظار مراجعة حساب آخر", "Needs another reviewer")}</small>` : `<button class="textButton" data-act="clientApprove" data-id="${p.id}" data-confirm="${t("هل وصل المبلغ فعلًا؟ سيتم اعتماده وترحيله.", "Has the money arrived? It will be approved and posted.")}">${t("اعتماد", "Approve")}</button><button class="textButton danger" data-act="clientReject" data-id="${p.id}" data-confirm="${t("رفض هذه الدفعة؟", "Reject this payment?")}">${t("رفض", "Reject")}</button>`) : ""}</div>`);
    const open = orders.filter((o) => o.due && o.remaining > 0).map((o) => `<div class="row static payRow"><span class="rowMain"><strong><bdi dir="ltr">AK-${o.id}</bdi> · ${money(o.remaining)} ${t("ج.م", "EGP")}</strong><small>${when(o.created)}</small></span>${pill(...clientState(o))}<button class="textButton" data-sheet="clientPay" data-id="${o.id}">${t("تسجيل مبلغ", "Record")}</button></div>`);
    const entries = ledger.map((l) => `<li>#${l.id} · <bdi dir="ltr">AK-${l.oid}</bdi> · ${when(l.created)} · ${t("مدين", "Dr")} ${esc(c.tr(l.debit))} · ${t("دائن", "Cr")} ${esc(c.tr(l.credit))} · <b>${money(l.amount)}</b></li>`).join("");
    return (
      (refunds.length ? c.section(t("مبالغ مطلوب ردها", "Refunds due"), list(refunds, "")) : "") +
      c.section(t("مدفوعات العملاء", "Client payments"), list(review, empty(I.Receipt, t("لا توجد مدفوعات عملاء بعد", "No client payments yet")))) +
      (open.length ? c.section(t("رسوم لم تُحصّل", "Fees to collect"), list(open, "")) : "") +
      (entries ? `<details class="statement"><summary><strong>${t("قيود رسوم العملاء", "Client fee ledger")}</strong></summary><ol class="ledger">${entries}</ol></details>` : "")
    );
  }
  function billingSection() {
    const b = state.data.billing;
    return c.section(
      t("رسوم التنسيق وطرق الدفع", "Coordination fee and payment methods"),
      `<form class="list form sheetForm billing" data-form="billing">` +
        field("fee", t("رسوم التنسيق بالجنيه", "Coordination fee (EGP)"), `type="number" min="0" step=".01" max="9999999" required dir="ltr" value="${pounds(b.fee)}"`, t("صفر يوقف الدفع. السعر الجديد يسري على الطلبات الجديدة فقط.", "Zero turns payment off. A new price applies to new requests only.")) +
        field("instapay", t("عنوان إنستاباي", "InstaPay address"), `maxlength="80" dir="ltr" placeholder="name@instapay" value="${esc(b.instapay)}"`) +
        field("wallet", t("رقم المحفظة الإلكترونية", "Mobile wallet number"), `maxlength="32" inputmode="tel" dir="ltr" value="${b.wallet ? "+" + esc(b.wallet) : ""}"`) +
        field("cash", t("تعليمات الدفع النقدي", "Cash instructions"), `maxlength="200" value="${esc(b.cash)}"`, t("مثال: مكان ومواعيد الدفع. اترك أي طريقة فارغة لإخفائها عن العميل.", "For example, where and when to pay. Leave a method blank to hide it.")) +
        `<p class="formError" role="alert"></p><div class="formFoot"><button class="primary">${t("حفظ", "Save")}</button></div></form>`,
    );
  }
  function financePage() {
    const clients = state.data.clients.orders;
    const orders = ledgerOrders(),
      total = (arr, k) => arr.reduce((s, o) => s + o[k], 0);
    const tiles = [
      [I.Receipt, t("مستحق من العملاء", "Owed by clients"), clients.filter((o) => o.due).reduce((s, o) => s + o.fee - o.paid, 0), ""],
      [I.ArrowDownLeft, t("مستحق من المراكز", "Owed by centers"), total(orders.filter((o) => o.direction === "in"), "due"), ""],
      [I.ArrowUpRight, t("مستحق للمراكز", "Owed to centers"), total(orders.filter((o) => o.direction === "out"), "due"), ""],
      [I.Clock, t("دفعات قيد المراجعة", "Payments in review"), total(orders, "pending") + total(clients, "pending"), "warn"],
    ]
      .map(([Ic, l, n, tone]) => `<div class="tile ${tone}"><span class="tileIcon">${icon(Ic, 20)}</span><strong>${money(n)}</strong><span>${l} · ${t("ج.م", "EGP")}</span></div>`)
      .join("");
    const closable = orders.filter((o) => !o.due && !(due(o.id) && due(o.id).paid < due(o.id).fee) && (o.case?.stage || o.stage) === "done");
    const payments = state.data.payments.map((p) => {
      const o = orders.find((x) => x.id === p.oid) || {};
      const mine = p.author === state.me.id;
      return `<div class="row static"><span class="avatar soft">${icon(I.Receipt, 17)}</span>
        <span class="rowMain"><strong>${esc(bankName(o.bank))} · <bdi dir="ltr">AK-${p.oid}</bdi> · ${money(p.amount)} ${t("ج.م", "EGP")}</strong>
        <small>${direction[o.direction] || ""} · ${methods[p.method] || esc(p.method)} · ${esc(p.ref)} · ${when(p.created)}</small></span>
        ${pill(...(payStatus[p.status] || [esc(p.status), "mute"]))}
        ${p.status === "pending" ? (mine ? `<small class="muted">${t("بانتظار مراجعة حساب آخر", "Needs another reviewer")}</small>` : `<button class="textButton" data-act="approve" data-id="${p.id}" data-confirm="${t("اعتماد هذه الدفعة وترحيلها؟", "Approve and post this payment?")}">${t("اعتماد", "Approve")}</button><button class="textButton danger" data-act="reject" data-id="${p.id}" data-confirm="${t("رفض هذه الدفعة؟", "Reject this payment?")}">${t("رفض", "Reject")}</button>`) : ""}</div>`;
    });
    const statements = state.data.banks
      .map((b) => {
        const set = orders.filter((o) => o.bank === b.id);
        if (!set.length) return "";
        const rows = set.map(
          (o) => `<div class="row static"><span class="rowMain"><strong><bdi dir="ltr">AK-${o.id}</bdi> · ${direction[o.direction]}</strong>
            <small>${t("الرسوم", "Fee")} ${money(o.fee)} · ${t("المتبقي", "Remaining")} ${money(o.due)} · ${t("معلق", "Pending")} ${money(o.pending)}</small></span>
            ${o.due > o.pending ? `<button class="textButton" data-sheet="pay" data-id="${o.id}">${t("تسجيل دفعة", "Record payment")}</button>` : pill(t("مسدد", "Settled"), "good")}</div>`,
        );
        const entries = state.data.ledger
          .filter((l) => set.some((o) => o.id === l.oid))
          .map((l) => `<li>#${l.id} · <bdi dir="ltr">AK-${l.oid}</bdi> · ${when(l.created)} · ${t("مدين", "Dr")} ${esc(c.tr(l.debit))} · ${t("دائن", "Cr")} ${esc(c.tr(l.credit))} · <b>${money(l.amount)}</b></li>`)
          .join("");
        return `<details class="statement" open><summary><strong>${esc(b.name)}</strong><span>${t("للشركة", "To company")} ${money(set.filter((o) => o.direction === "in").reduce((s, o) => s + o.due, 0))} · ${t("للمركز", "To center")} ${money(set.filter((o) => o.direction === "out").reduce((s, o) => s + o.due, 0))}</span></summary>
          <div class="list">${rows.join("")}</div>${entries ? `<ol class="ledger">${entries}</ol>` : ""}</details>`;
      })
      .join("");
    return (
      c.largeTitle(t("الحسابات", "Finance"), t("بالجنيه المصري · تُرحَّل الدفعات بعد اعتمادها من حساب آخر", "In EGP · payments post after another account approves them"), `<button class="pillButton" data-print>${icon(I.Printer, 15)} ${t("طباعة الكشف", "Print statement")}</button>`) +
      `<div class="tiles">${tiles}</div>` +
      (closable.length
        ? c.section(t("طلبات جاهزة للإغلاق", "Ready to close"), list(closable.map((o) => `<div class="row static"><span class="rowMain"><strong><bdi dir="ltr">AK-${o.id}</bdi> · ${esc(o.hospital || bankName(o.bank))}</strong><small>${t("تم السداد بالكامل", "Fully settled")}</small></span>${inlineForm("case", hidden("kind", "closed"), t("إغلاق الطلب", "Close request"), { id: o.id, version: o.version, tone: "textButton" })}</div>`), ""))
        : "") +
      clientSection() +
      c.section(t("تسويات المراكز", "Center settlements"), list(payments, empty(I.Receipt, t("لا توجد دفعات بعد", "No payments yet")))) +
      c.section(t("كشوف المراكز", "Center statements"), statements || empty(I.Hospital, t("لا توجد طلبات مكتملة بعد", "No completed requests yet")))
    );
  }
  function paySheet(id) {
    const o = ledgerOrders().find((x) => x.id === id);
    if (!o) return "";
    const max = pounds(o.due - o.pending);
    return sheetForm(
      "pay",
      `${t("تسجيل دفعة", "Record payment")} · <bdi dir="ltr">AK-${o.id}</bdi>`,
      field("amount", t("المبلغ بالجنيه", "Amount (EGP)"), `type="number" min="0.01" max="${max}" step=".01" required dir="ltr" value="${max}"`) +
        select("method", t("الطريقة", "Method"), methods) +
        field("ref", t("مرجع الإيصال", "Receipt reference"), "required maxlength=128 dir=\"ltr\""),
      t("إرسال للمراجعة", "Send for review"),
      { id: o.id, note: `${esc(bankName(o.bank))} · ${direction[o.direction]} · ${t("المتبقي", "Remaining")} ${money(o.due - o.pending)} ${t("ج.م", "EGP")}` },
    );
  }

  return { unanswered, late, needsMe, statusText, refundSheet, donorsTab, donorSheet, donorAddSheet, matchSheet, orderRow, ordersTab, orderSheet, centersTab, centerSheet, productsTab, productSheet, settingsTab, configSheet, financePage, paySheet, clientPaySheet, billingSection, statusPill };
}
