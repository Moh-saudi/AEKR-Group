// What the management asks at the end of a week: how many requests came, how
// fast they were answered, who delivered, and what was collected.
import { esc } from "./forms.js";
export function reportTools(c) {
  const { state, t, en, num, icon, list, empty, I } = c;
  const stamp = (s) => Date.parse(String(s).replace(" ", "T") + "Z");
  const money = (x) => (x / 100).toLocaleString(en ? "en-EG" : "ar-EG", { maximumFractionDigits: 0 });
  const periods = [["7", t("7 أيام", "7 days")], ["30", t("30 يومًا", "30 days")], ["90", t("90 يومًا", "90 days")], ["all", t("كل الفترة", "All time")]];
  const inside = (at) => (state.ui.report || "30") === "all" || stamp(at) > Date.now() - Number(state.ui.report || 30) * 86400000;
  const median = (a) => (a.length ? a.sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] : null);
  const span = (ms) => (ms === null ? "—" : ms < 3600000 ? `${num(Math.max(1, Math.round(ms / 60000)))} ${t("دقيقة", "min")}` : ms < 172800000 ? `${num(Math.round(ms / 3600000))} ${t("ساعة", "h")}` : `${num(Math.round(ms / 86400000))} ${t("يوم", "days")}`);
  const row = (name, sub, value) => `<div class="row static"><span class="rowMain"><strong>${esc(name)}</strong><small>${sub}</small></span><span class="value">${value}</span></div>`;

  function rows() {
    const orders = state.data.orders.filter((o) => inside(o.created));
    const inquiries = c.inquiries().filter((q) => inside(q.created));
    return { orders, inquiries };
  }
  // From the moment a center was asked until it said yes or no.
  function replies(o) {
    const out = [];
    let asked = null;
    for (const h of [...(o.case?.history || [])].reverse()) {
      if (h.kind === "technical" && h.note?.startsWith("#")) asked = { bank: Number(h.note.slice(1)), at: stamp(h.created) };
      else if (asked && ["accepted", "declined"].includes(h.kind)) {
        out.push({ bank: asked.bank, ms: stamp(h.created) - asked.at, yes: h.kind === "accepted" });
        asked = null;
      }
    }
    return out;
  }
  function page() {
    const { orders, inquiries } = rows();
    const jobs = state.data.jobs.filter((j) => inside(j.created));
    const all = orders.flatMap(replies);
    const collected = state.data.clients.payments.filter((p) => p.status === "approved" && inside(p.reviewed)).reduce((s, p) => s + p.amount, 0);
    const finished = orders.filter((o) => o.status === "done").length;
    const tiles = [[I.Inbox, t("كل الطلبات", "All requests"), num(orders.length + inquiries.length)], [I.Droplet, t("طلبات دم اكتملت", "Blood requests completed"), `${num(finished)} / ${num(orders.length)}`], [I.Clock, t("متوسط رد المراكز", "Typical center reply"), span(median(all.map((r) => r.ms)))], [I.Wallet, t("محصّل من العملاء (ج.م)", "Collected from clients (EGP)"), money(collected)]]
      .map(([Ic, l, v]) => `<div class="tile"><span class="tileIcon">${icon(Ic, 20)}</span><strong>${v}</strong><span>${l}</span></div>`).join("");
    const bySector = c.sectors().map((s) => {
      if (s.key === "blood") return row(s.name, `${t("اكتمل", "Completed")} ${num(finished)} · ${t("ملغي", "Cancelled")} ${num(orders.filter((o) => o.status === "cancelled").length)}`, num(orders.length));
      const qs = inquiries.filter((q) => q.sector === s.key), deals = jobs.filter((j) => j.sector === s.key && ["agreed", "done"].includes(j.status));
      return row(s.name, `${t("تم", "Done")} ${num(qs.filter((q) => q.status === "done").length)} · ${t("لم يتم", "Not completed")} ${num(qs.filter((q) => q.status === "lost").length)}${deals.length ? ` · ${t("اتفاقات", "Agreed")} ${num(deals.length)} (${c.jobMoney(deals.reduce((n, j) => n + j.price, 0))})` : ""}`, num(qs.length));
    });
    const centers = state.data.banks.map((b) => {
      const r = all.filter((x) => x.bank === b.id);
      return r.length ? row(b.name, `${t("قبل", "Accepted")} ${num(r.filter((x) => x.yes).length)} · ${t("اعتذر", "Declined")} ${num(r.filter((x) => !x.yes).length)}`, span(median(r.map((x) => x.ms)))) : "";
    }).filter(Boolean);
    const people = state.data.providers.map((p) => {
      const r = jobs.filter((j) => j.provider === p.id);
      if (!r.length) return "";
      const first = r.map((j) => j.events.find((e) => ["offered", "declined"].includes(e.kind))).map((e, i) => e && stamp(e.created) - stamp(r[i].created)).filter((x) => x !== undefined);
      return row(p.name, `${t("طلبات", "Requests")} ${num(r.length)} · ${t("اتفاقات", "Agreed")} ${num(r.filter((j) => ["agreed", "done"].includes(j.status)).length)} · ${t("نفّذ", "Completed")} ${num(r.filter((j) => j.status === "done").length)}`, span(median(first)));
    }).filter(Boolean);
    const none = (text) => `<p class="note">${text}</p>`;
    return c.largeTitle(t("التقارير", "Reports"), t("أرقام فعلية من الطلبات المسجلة", "Real figures from recorded requests"), `<button class="pillButton" data-csv>${icon(I.FileDown, 16)} ${t("تنزيل Excel", "Download for Excel")}</button>`) +
      c.segmented("report", periods, state.ui.report || "30") + `<div class="tiles spaced">${tiles}</div>` +
      c.section(t("حسب القطاع", "By sector"), list(bySector, "")) +
      `<div class="columns">${c.section(t("المراكز وسرعة الرد", "Centers and reply time"), list(centers, none(t("لا توجد ردود مراكز في هذه الفترة.", "No center replies in this period."))))}${c.section(t("مقدمو الخدمة وسرعة الرد", "Providers and reply time"), list(people, none(t("لا توجد طلبات محوّلة في هذه الفترة.", "No requests sent in this period."))))}</div>`;
  }
  // Opens in Excel with Arabic intact. A leading = + - @ would run as a formula, so it is quoted.
  function csv() {
    const { orders, inquiries } = rows();
    const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
    const lines = [[t("النوع", "Type"), t("الرقم", "Number"), t("التاريخ (UTC)", "Date (UTC)"), t("القطاع", "Sector"), t("الخدمة", "Service"), t("الحالة", "Status"), t("المصدر", "Source"), t("المركز أو مقدم الخدمة", "Center or provider"), t("القيمة ج.م", "Value EGP")],
      ...orders.map((o) => [t("دم", "Blood"), "AK-" + o.id, o.created, c.sector("blood").name, en ? o.en : o.ar, c.orderStatus(o), c.source(o.source), state.data.banks.find((b) => b.id === o.bank)?.name, (o.client?.fee || 0) / 100]),
      ...inquiries.map((q) => {
        const j = state.data.jobs.find((x) => x.inquiry === q.id && ["agreed", "done"].includes(x.status));
        return [t("خدمة", "Service"), q.id, q.created, c.sector(q.sector)?.name || t("عام", "General"), c.tr(q.service), c.inquiryStatus(q), c.source(q.source), j && state.data.providers.find((p) => p.id === j.provider)?.name, j ? j.price / 100 : ""];
      })];
    return "\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\r\n");
  }
  return { page, csv };
}
