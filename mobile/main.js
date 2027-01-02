// AEKR Blood, the phone app: request blood, follow it, talk to the coordinator,
// pay the coordination fee, and register as a donor. No account is needed; each
// request is opened by a key made on this phone.
import "@fontsource-variable/cairo";
import catalog from "../catalog.json";
import dictionary from "../translations.json";
import company from "../about.json";
import { TEXT, ABOUT, PRIVACY, OFFICIAL_LOGO } from "./text.js";
import { logo, mark, drop, bag, pulse, dot, wave, icon, opening } from "./art.js";
import { api, explain, prepare, site } from "./api.js";
import { language, started, saved, cache, seen, draft, hex, nearby, area } from "./store.js";
import { LEARN } from "./learn.mjs";
import { governorates } from "../governorates.mjs";
import { statusBar, onBack, asksForCamera } from "./native.js";
import donor from "./img/donor.webp";
import nursePhoto from "./img/nurse.webp";
import hospitalsPhoto from "./img/hospitals.webp";
import centersPhoto from "./img/centers.webp";
import learnPhoto from "./img/learn.webp";
import healthcare from "./img/healthcare.webp";
import tourism from "./img/tourism.webp";
import living from "./img/living.webp";
import energy from "./img/energy.webp";

const photos = { healthcare, tourism, living, energy };
const app = document.querySelector("#app");
const toastBox = document.querySelector("#toast");
const AMBER = "var(--plasma)";

/* ---------- language and formatting ---------- */
let en, locale;
const pick = (pair) => (pair ? pair[en ? 1 : 0] : "");
const t = (key, values = {}) => pick(TEXT[key]).replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m);
const named = (r) => (r ? (en ? r.en : r.ar) : "");
function setLanguage(lang) {
  en = lang === "en";
  locale = en ? "en-GB" : "ar-EG-u-nu-latn";
  document.documentElement.lang = lang;
  document.documentElement.dir = en ? "ltr" : "rtl";
}
setLanguage(language.get());

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ref = (id) => `<bdi dir="ltr">AK-${id}</bdi>`;
const date = (s) => new Date(String(s).replace(" ", "T") + "Z");
const clock = (d) => d.toLocaleTimeString(en ? "en-US" : locale, { hour: "numeric", minute: "2-digit" });
function day(d) {
  const at = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ago = Math.round((at(new Date()) - at(d)) / 86400000);
  return ago === 0 ? t("today") : ago === 1 ? t("yesterday") : d.toLocaleDateString(locale, { day: "numeric", month: "long" });
}
const when = (s) => `${day(date(s))}${en ? ", " : "، "}${clock(date(s))}`;
const units = (n) => t(n === 1 ? "oneUnit" : n === 2 ? "twoUnits" : n <= 10 ? "fewUnits" : "manyUnits", { n });
const quantity = (r) => (!r.unit || ["وحدة", "وحدات"].includes(r.unit.ar) ? units(r.units) : `${r.units} ${named(r.unit)}`);
const money = (cents) => t("amount", { n: (cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) });
const type = (s) => {
  const [abo, rh] = String(s || "").split(" ");
  return !abo || abo === "?" ? "" : abo + (rh === "-" ? "−" : rh === "?" ? "" : rh);
};
const digits = (s) => String(s).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
const goodPhone = (s) => /^\d{8,15}$/.test(digits(s).replace(/[\s()+-]/g, ""));

/* ---------- state ---------- */
const state = { components: null, requests: cache.get(), number: "", filter: "all", chats: {}, failed: false };
const blank = () => ({ key: hex(32), product: 0, variants: [], abo: "", rh: "", units: 1, unit: "", priority: "", appointment: "", hospital: "", patient: "", contactName: "", relation: "", phone: "", doctor: "", extra: {}, agree: false });
let form = { ...blank(), ...(draft.get() || {}) };
let photo = null; // The doctor's request: kept in memory only.
let gift = { abo: "", rh: "" };
let paying = null;

const stage = (r) => (["done", "cancelled", "declined"].includes(r.status) ? r.status : r.stage) || "received";
const over = (r) => ["done", "cancelled", "closed"].includes(stage(r));
const mine = () => saved.all().map((s) => state.requests[s.id]).filter(Boolean);
const level = (r) => ({ received: 0.2, missing: 0.2, reviewed: 0.4, technical: 0.55, verified: 0.7, declined: 0.4, accepted: 0.85, done: 1, cancelled: 0.1, closed: 1 })[stage(r)] ?? 0.2;
const liquid = (r) => (/بلازما|صفائح|كرايو/.test(r.product?.ar || "") ? { liquid: AMBER } : {});
const owes = (r) => r.client?.due && r.client.remaining > 0;

async function loadComponents() {
  if (!state.components) {
    state.components = await api("components");
    state.number ||= state.components.number || "";
  }
  return state.components;
}
async function refresh() {
  const list = saved.all();
  const keyed = list.filter((x) => x.key),
    others = list.filter((x) => !x.key);
  const next = {};
  if (keyed.length) {
    const r = await api("app", { keys: keyed.map((x) => x.key) });
    state.number = r.number;
    r.requests.forEach((x, i) => x && (next[keyed[i].id] = { ...x, keyed: true }));
  }
  // Followed by number only: status, without the chat. Asked for less often.
  for (const x of others) {
    const old = state.requests[x.id];
    if (old && (over(old) || Date.now() - (old.at || 0) < 60000)) next[x.id] = old;
    else {
      const r = await api("receipt", { ref: String(x.id), phone: x.phone }).catch((e) => {
        if (e.offline) throw e;
      });
      if (r) next[x.id] = { ...r, at: Date.now() };
      else if (old) next[x.id] = old;
    }
  }
  const changed = JSON.stringify(next) !== JSON.stringify(state.requests);
  state.requests = next;
  cache.set(next);
  return changed;
}
function eventList() {
  return mine()
    .flatMap((r) => (r.events || []).map((e) => ({ ...e, r })))
    .filter((e) => e.kind !== "received")
    .sort((a, b) => b.id - a.id);
}
const freshEvents = () => eventList().some((e) => e.id > seen.get().events);
const freshChat = (r) => (r.chat?.replies || 0) > (seen.get().chats[r.id] || 0);
const anyFreshChat = () => mine().some(freshChat);

/* ---------- pieces ---------- */
const backIcon = () => icon(en ? "backLtr" : "back", 22, 2.4);
const backButton = (to = "", light = false) => `<button type="button" class="round${light ? " grey" : ""}" data-back="${to}" aria-label="${t("back")}">${backIcon()}</button>`;
const closeButton = () => `<a class="round" href="#home" aria-label="${t("close")}">${icon("x", 20, 2.4)}</a>`;
const forward = () => icon(en ? "goLtr" : "go", 20);
const bell = () => `<a class="round" href="#updates" aria-label="${t("updates")}">${icon("bell")}${freshEvents() ? '<i class="badge"></i>' : ""}</a>`;
const button = (label, attrs = "") => `<button class="cta" ${attrs}>${label}</button>`;
const link = (label, href, cls = "cta") => `<a class="${cls}" href="${href}">${label}</a>`;
const head = (title, back) => `<header class="head">${backButton(back)}<h1>${title}</h1></header>`;
const choice = (group, value, label, on, cls = "") => `<button type="button" class="choice ${cls}" data-pick="${group}" data-value="${esc(value)}" aria-pressed="${on}">${label}</button>`;
const input = (name, label, attrs = "", value = "") =>
  `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" ${attrs}><small class="error" hidden></small></label>`;
const empty = (art, title, text, action = "") => `<div class="empty">${art}<h2>${title}</h2><p>${text}</p>${action}</div>`;
function nav(on) {
  const item = (key, to, name, label, flag) =>
    `<a href="#${to}"${on === key ? ' aria-current="page"' : ""}>${icon(name, 24, on === key ? 2.4 : 1.8)}${flag ? '<i class="badge"></i>' : ""}<span>${label}</span></a>`;
  return `<nav class="nav" aria-label="${t("navLabel")}">${item("home", "home", "home", t("navHome"))}${item("orders", "orders", "list", t("navOrders"))}<a href="#need" class="main"><b>${pulse}</b><span>${t("navNew")}</span></a>${item("messages", "messages", "chat", t("navMessages"), anyFreshChat())}${item("account", "account", "user", t("navAccount"))}</nav>`;
}
function footer() {
  return `<footer class="rights">${OFFICIAL_LOGO ? `<img src="${OFFICIAL_LOGO}" alt="AEKR Group">` : ""}<span>${t("rights")}</span></footer>`;
}

/* ---------- introduction ---------- */
const cityTypes = [["A+", 12, 24], ["B+", 12, 62], ["O−", 28, 6], ["AB+", 28, 80], ["A−", 47, 5], ["B−", 47, 80], ["AB−", 67, 14], ["O+", 67, 70]];
function start(n) {
  const step = (i, label) => `<div class="tag t${i}"><b>${i}</b>${label}</div>`;
  const card = (i, name, title, text) => `<div class="tag card c${i}"><b class="${i === 1 ? "dark" : ""}">${icon(name, 19, 2.6)}</b><span><strong>${title}</strong><small>${text}</small></span></div>`;
  const art = {
    1: bag(296, 0.35, "A+", { frame: "#4A4E52" }) + step(1, t("start1a")) + step(2, t("start1b")) + step(3, t("start1c")),
    2: bag(296, 0.68, "", { frame: "#C9CCCF" }) + card(1, "check", t("start2a"), t("start2aText")) + card(2, "clock", t("start2b"), t("start2bText")) + card(3, "chat", t("start2c"), t("start2cText")),
    3: drop(262) + cityTypes.map(([x, top, side]) => `<span class="tag blood${x === "O+" ? " on" : ""}" dir="ltr" style="top:${top}%;left:${side}%">${x}</span>`).join(""),
  }[n];
  return `<section class="start s${n}"><div class="stage"><div class="startBar">${n === 1 ? `<button type="button" data-do="language">${t("otherLanguage")}</button>` : "<span></span>"}<button type="button" data-do="begin">${t("skip")}</button></div><div class="art">${art}</div>
    <svg class="edge" aria-hidden="true" viewBox="0 0 390 64" preserveAspectRatio="none"><path d="M0 64V2C90 50 230 58 390 12V64Z" fill="#8A8E92"/><path d="M0 64V14C100 60 240 60 390 25V64Z" fill="#fff"/></svg></div>
    <div class="startText"><div class="dots" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}">${dot}</i>`).join("")}</div><h1>${t(`start${n}Title`)}</h1><p>${t(`start${n}Text`)}</p></div>
    <div class="startEnd">${n < 3 ? link(t("next"), `#start/${n + 1}`) : button(t("start"), 'type="button" data-do="begin"')}<button type="button" class="plain" data-do="beginNeed">${t("needNow")}</button></div></section>`;
}

/* ---------- home ---------- */
function home() {
  const r = mine().find((x) => !over(x));
  const card = r
    ? `<a class="line" href="#track/${r.id}">${bag(62, level(r), "", liquid(r))}<span><strong>${t("current")} ${ref(r.id)}</strong><small>${pick(TEXT.states[stage(r)])}</small></span>${forward()}</a>`
    : `<a class="line" href="#find"><b class="tile">${icon("list", 24)}</b><span><strong>${t("haveNumber")}</strong><small>${t("haveNumberText")}</small></span>${forward()}</a>`;
  return `<section class="home"><header class="top">${logo(66)}${bell()}</header>
    <div class="photo"><img src="${donor}" alt="${t("photoAlt")}"><svg aria-hidden="true" viewBox="0 0 390 54" preserveAspectRatio="none"><path d="M0 54V6C90 50 230 56 390 18V54Z" fill="#8A8E92"/><path d="M0 54V18C100 58 240 58 390 28V54Z" fill="#D0080F"/></svg></div>
    <div class="panel"><h1>${t("homeTitle")}</h1><div class="two">
      <a href="#need">${bag(66, 0.8)}<strong>${t("request")}</strong><small>${t("requestText")}</small></a>
      <a href="#donate">${drop(66)}<strong>${t("donate")}</strong><small>${t("donateText")}</small></a></div></div>
    <div class="body">${card}<div class="sectors" role="group" aria-label="${t("care")}">${[["nurse", nursePhoto, "careNurse"], ["near/hospital", hospitalsPhoto, "careHospitals"], ["near/center", centersPhoto, "careCenters"], ["learn", learnPhoto, "careLearn"]].map(([to, src, label]) => `<a href="#${to}"><img src="${src}" alt=""><span>${t(label)}</span></a>`).join("")}</div><div class="sectors" role="group" aria-label="${t("sectors")}">${Object.entries(photos).map(([k, src]) => `<a href="#service/${k}"><img src="${src}" alt=""><span>${pick(TEXT.sectorsNames[k])}</span></a>`).join("")}</div></div>${nav("home")}</section>`;
}

/* ---------- a new request ---------- */
const steps = (n, back, title, text) => `<header class="steps"><div>${backButton(back)}<span>${t("step", { n })}</span>${closeButton()}</div><div class="meter" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div><h1>${title}</h1><p>${text}</p></header>`;
const actions = (inner) => `<div class="actions"><p class="error" role="alert" hidden></p>${inner}</div>`;
function product() {
  const all = state.components.products;
  return all.find((p) => p.id === form.product) || all[0];
}
function need() {
  const c = state.components,
    p = product();
  form.product = p?.id;
  form.variants = form.variants.filter((v) => p.options.some((o) => o.id === v));
  if (!c.config.units.some((u) => u.id === form.unit)) form.unit = c.config.units[0].id;
  const presets = String(p.presets || "").split(",").filter(Boolean).map(Number);
  return `<section class="flow">${steps(1, "home", t("needTitle"), t("needText"))}<div class="fields">
    <fieldset><legend>${t("type")}</legend><div class="grid g2">${c.products.map((x) => choice("product", x.id, esc(named(x)), x.id === p.id)).join("")}</div></fieldset>
    ${p.options.length ? `<details class="specs"${form.variants.length ? " open" : ""}><summary>${t("specs")}</summary><div class="wrap">${p.options.map((o) => choice("variants", o.id, esc(named(o)), form.variants.includes(o.id), "small")).join("")}</div></details>` : ""}
    <fieldset><legend>${t("bloodType")}</legend><div class="grid g4">${["A", "B", "AB", "O"].map((x) => choice("abo", x, `<bdi dir="ltr">${x}</bdi>`, form.abo === x, "big")).join("")}</div>
    <div class="grid g3">${[["+", t("positive")], ["-", t("negative")], ["?", t("notSure")]].map(([v, l]) => choice("rh", v, l, form.rh === v)).join("")}</div></fieldset>
    ${c.config.units.length > 1 ? `<fieldset><legend>${t("measure")}</legend><div class="wrap">${c.config.units.map((u) => choice("unit", u.id, esc(named(u)), u.id === form.unit, "small")).join("")}</div></fieldset>` : ""}
    <div><div class="counter"><strong id="unitsLabel">${t("units")}</strong><div dir="ltr"><button type="button" data-step="-1" aria-label="${t("less")}">${icon("minus", 20, 2.6)}</button><output aria-labelledby="unitsLabel" aria-live="polite">${form.units}</output><button type="button" class="dark" data-step="1" aria-label="${t("more")}">${icon("plus", 20, 2.6)}</button></div></div>
    ${presets.length ? `<div class="wrap presets" dir="ltr">${presets.map((n) => choice("units", n, n, form.units === n, "small")).join("")}</div>` : ""}</div>
    </div>${actions(button(t("next"), 'type="button" data-do="toPlace"'))}</section>`;
}
function place() {
  const c = state.components.config;
  const chosen = c.priorities.find((p) => p.id === form.priority);
  const list = [...c.priorities].sort((a, b) => a.rank - b.rank);
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return `<section class="flow">${steps(2, "need", t("placeTitle"), t("placeText"))}<div class="fields">
    <div class="hospital">${icon("pin", 22)}<input name="hospital" value="${esc(form.hospital)}" maxlength="90" autocomplete="off" aria-label="${t("hospital")}" placeholder="${t("hospital")}" ${c.hospitals.length ? 'list="hospitals"' : ""}><datalist id="hospitals">${c.hospitals.map((h) => `<option value="${esc(named(h))}"></option>`).join("")}</datalist></div>
    <fieldset><legend>${t("urgency")}</legend><div class="radios" role="radiogroup">${list
      .map((p) => {
        const [title, text] = TEXT.priorities[p.id] || [];
        const on = p.id === form.priority;
        return `<button type="button" role="radio" aria-checked="${on}" data-pick="priority" data-value="${esc(p.id)}"><i></i><span><strong>${title ? pick(title) : esc(named(p))}</strong>${text ? `<small>${pick(text)}</small>` : ""}</span></button>`;
      })
      .join("")}</div></fieldset>
    ${chosen?.mode === "date" ? input("appointment", t("appointment"), `type="datetime-local" min="${now}"`, form.appointment) : ""}
    <p class="note">${t("emergencyNote")}</p></div>${actions(button(t("next"), 'type="button" data-do="toDetails"'))}</section>`;
}
const known = ["patient", "contactName", "relationship", "doctor"];
function details() {
  const c = state.components.config;
  const has = (id) => c.fields.find((f) => f.id === id);
  const need = (f) => (f?.required ? "required" : "");
  const doc = c.docs[0];
  // Anything else the company made compulsory in its settings is asked here too.
  const more = c.fields.filter((f) => f.required && !known.includes(f.id) && !["donors", "sample", "delivered", "donorCount"].includes(f.id));
  const extra = (f) => input("x_" + f.id, esc(named(f)), `required maxlength="${f.id === "diagnosis" ? 500 : 90}"${f.id === "age" ? ' inputmode="numeric" pattern="[0-9٠-٩]{1,3}"' : ""}${f.id === "backup" ? ' type="tel" dir="ltr"' : ""}`, form.extra[f.id]);
  return `<section class="flow">${steps(3, "place", t("detailsTitle"), t("detailsText"))}<div class="fields">
    ${has("patient") ? input("patient", t("patient"), `maxlength="90" placeholder="${t("patientHint")}" autocomplete="off" ${need(has("patient"))}`, form.patient) : ""}
    <div class="pair">${has("contactName") ? input("contactName", t("yourName"), `maxlength="90" placeholder="${t("nameHint")}" autocomplete="name" ${need(has("contactName"))}`, form.contactName) : ""}
    <label class="field"><span>${t("relation")}</span><select name="relation" required><option value="">${t("choose")}</option>${TEXT.relations.map((r, i) => `<option value="${i}"${String(i) === form.relation ? " selected" : ""}>${pick(r)}</option>`).join("")}</select><small class="error" hidden></small></label></div>
    ${input("phone", t("mobile"), 'type="tel" dir="ltr" required maxlength="32" placeholder="01xxxxxxxxx" autocomplete="tel"', form.phone)}
    ${has("doctor") ? input("doctor", t("doctor") + (has("doctor").required ? "" : ` (${t("optional")})`), `maxlength="90" autocomplete="off" ${need(has("doctor"))}`, form.doctor) : ""}
    ${more.map(extra).join("")}
    ${doc ? `<label class="upload${photo ? " ready" : ""}">${photo?.preview ? `<img src="${photo.preview}" alt="">` : `<b>${icon(photo ? "check" : "cam", 24)}</b>`}<span><strong>${t("photo")}${doc.required ? " *" : ""}</strong><small>${t(photo ? "photoReady" : "photoText")}</small></span><input type="file" name="photo" ${asksForCamera ? 'accept="image/*" capture="environment"' : 'accept="image/*,application/pdf"'}></label>${asksForCamera ? `<label class="plain pickFile">${t("photoPick")}<input type="file" name="photo" accept="image/*,application/pdf"></label>` : ""}` : ""}
    <label class="tick"><input type="checkbox" name="agree"${form.agree ? " checked" : ""}><span>${t("agree")}</span></label>
    <p class="soft">${t("privacyLine")} <a href="#privacy">${t("privacyLink")}</a></p>
    ${state.components.fee ? `<p class="soft">${t("feeLine", { fee: (state.components.fee / 100).toLocaleString("en-US") })}</p>` : ""}
    </div>${actions(button(t("send"), 'type="button" data-do="send"'))}</section>`;
}
function done(id) {
  const share = t("donorsMessage", { id, link: `${site}/#donate/${id}` });
  return `<section class="done"><header>${closeButton()}</header><div class="center"><div class="doneArt">${bag(150, 0.35, "", { rise: true })}<b>${icon("check", 26, 3)}</b></div><h1>${t("doneTitle")}</h1><p>${t("doneText")}</p></div>
    <div class="number"><span>${t("number")}</span><strong dir="ltr">AK-${id}</strong><small>${t("keepNumber")}</small></div>
    <a class="line grey" target="_blank" rel="noreferrer" href="https://wa.me/?text=${encodeURIComponent(share)}"><b class="tile">${icon("share", 22)}</b><span><strong>${t("donorsTitle")}</strong><small>${t("donorsText")}</small></span>${forward()}</a>
    <div class="end">${link(t("track"), "#track/" + id)}${link(t("backHome"), "#home", "cta ghost")}</div></section>`;
}

/* ---------- following a request ---------- */
function progress(r) {
  const s = stage(r);
  const now = { received: 1, missing: 1, declined: 2, reviewed: 2, technical: 2, verified: 3, accepted: 4, done: 5 }[s];
  if (now === undefined) return `<div class="block"><strong>${pick(TEXT.states[s])}</strong></div>`;
  const last = (...kinds) => (r.events || []).filter((e) => kinds.includes(e.kind)).at(-1)?.created;
  const times = [r.created || last("received"), last("reviewed", "technical"), last("verified", "accepted"), last("accepted"), last("done")];
  return `<ol class="progress">${TEXT.steps
    .map(([title, doing, before, current], i) => {
      const cls = i < now ? "past" : i === now ? "now" : "";
      const sub = i < now ? (times[i] ? when(times[i]) : "") : i === now ? (s === "declined" ? pick(TEXT.states.declined) : pick(doing)) : pick(before);
      return `<li class="${cls}"${i === now ? ' aria-current="step"' : ""}><i>${i < now ? icon("check", 18, 3) : ""}</i><div><strong>${pick(i === now && current ? current : title)}</strong><span>${sub}</span></div></li>`;
    })
    .join("")}</ol>`;
}
function track(id) {
  const r = state.requests[id];
  if (!r) return missingRequest();
  const missing = stage(r) === "missing" ? (r.events || []).filter((e) => e.kind === "missing").at(-1)?.note : "";
  const chips = [r.product && named(r.product), r.units && quantity(r)].filter(Boolean).join(" · ");
  const urgency = r.priority && (r.urgent ? pick(TEXT.priorities.emergency[0]) : named(r.priority));
  return `<section class="page">${head(`${t("requestWord")} ${ref(r.id)}`, "orders")}<div class="body">
    ${r.keyed ? `<div class="summary">${bag(84, level(r), type(r.blood), { ...liquid(r), frame: "#C9CCCF" })}<div><strong>${esc(chips)}</strong><span>${esc(r.hospital)}</span><b class="${r.urgent ? "hot" : ""}">${esc(urgency)}</b></div></div>` : ""}
    ${missing ? `<div class="need"><strong>${t("missingTitle")} ${esc(missing)}</strong><a href="#chat/${r.id}">${t("missingAction")}</a></div>` : ""}
    ${progress(r)}
    ${(r.rest || []).map((x) => `<div class="line"><b class="tile pink">${icon("clock", 22)}</b><span><strong>${t("restTitle")}: ${x.units} · <bdi dir="ltr">AK-${x.id}</bdi></strong><small>${pick(TEXT.restText[x.status])}</small></span></div>`).join("")}
    ${feeCard(r)}
    ${r.keyed ? `<a class="line" href="#chat/${r.id}"><b class="tile pink">${icon("chat", 22)}</b><span><strong>${t("chatTitle")}${freshChat(r) ? '<i class="badge flat"></i>' : ""}</strong><small>${t("chatText")}</small></span>${forward()}</a>` : `<p class="soft">${t("statusOnly")}</p>`}
    ${callLine()}</div>${nav("orders")}</section>`;
}
function feeCard(r) {
  const k = r.client;
  if (k?.refund || k?.refunded) return `<div class="need"><strong>${t(k.refund ? "refundDue" : "refundDone")}</strong></div>`;
  if (!k?.fee || !["accepted", "done"].includes(r.status)) return "";
  if (k.remaining > 0 && k.method !== "cash") return link(t("payAction"), `#pay/${r.id}`);
  const [title, name] = k.paid >= k.fee ? ["payDone", "check"] : k.pending ? ["payPending", "clock"] : ["cashChosen", "cash"];
  return `<a class="line" href="#pay/${r.id}"><b class="tile">${icon(name, 22, 2.2)}</b><span><strong>${t(title)}</strong><small>${money(k.fee)}</small></span>${forward()}</a>`;
}
const callLine = () => (state.number ? `<a class="line" href="tel:+${state.number}"><b class="tile">${icon("phone", 22)}</b><span><strong>${t("callUs")}</strong><small dir="ltr">${localPhone(state.number)}</small></span></a>` : "");
const localPhone = (p) => (p.startsWith("20") ? "0" + p.slice(2) : "+" + p);
const missingRequest = () => `<section class="page">${head(t("ordersTitle"), "orders")}${empty(bag(110, 0.12), t("noOrders"), t("noOrdersText"), link(t("find"), "#find"))}</section>`;

function orders() {
  const list = mine().filter((r) => state.filter === "all" || over(r) === (state.filter === "finished"));
  const row = (r) => `<article><a href="#track/${r.id}">${bag(66, level(r), type(r.blood), liquid(r))}<span><strong>${r.product ? esc(named(r.product)) + " · " : ""}${ref(r.id)}</strong>${r.keyed ? `<small>${esc(quantity(r))} · ${esc(r.hospital)}</small>` : ""}</span></a><p>${pick(TEXT.states[stage(r)])}</p>${owes(r) && r.client.method !== "cash" ? link(t("payAction"), `#pay/${r.id}`, "cta slim") : ""}</article>`;
  return `<section class="page"><header class="title"><h1>${t("ordersTitle")}</h1>${bell()}</header><div class="tabs">${["all", "active", "finished"].map((f) => `<button type="button" data-filter="${f}" aria-pressed="${state.filter === f}">${t(f)}</button>`).join("")}</div>
    <div class="body orders">${list.length ? list.map(row).join("") : empty(bag(110, 0.12), t("noOrders"), t("noOrdersText"))}<a class="plain" href="#find">${icon("search", 20)} ${t("find")}</a></div>${nav("orders")}</section>`;
}
const find = () => `<section class="page">${head(t("findTitle"), "orders")}<form class="body" data-form="find" novalidate><p class="soft">${t("findText")}</p>${input("ref", t("number"), 'required dir="ltr" maxlength="20" placeholder="AK-128" autocomplete="off"')}${input("phone", t("mobile"), 'required type="tel" dir="ltr" maxlength="32" placeholder="01xxxxxxxxx" autocomplete="tel"')}<p class="error" role="alert" hidden></p>${button(t("show"))}</form></section>`;

function updates() {
  const rows = [
    ...eventList().map((e) => ({ at: e.created, href: `#track/${e.r.id}`, r: e.r, title: e.kind === "clientApprove" ? t("paidEvent") : e.kind === "clientReject" ? t("unpaidEvent") : pick(TEXT.states[e.kind]), pay: e.kind === "clientReject" })),
    ...mine().filter((r) => r.chat?.last?.staff).map((r) => ({ at: r.chat.last.created, href: `#chat/${r.id}`, r, title: t("newMessage") })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));
  const top = eventList()[0]?.id || 0;
  if (top > seen.get().events) seen.set({ ...seen.get(), events: top });
  return `<section class="page">${head(t("updates"), "home")}<div class="body">${rows.length ? rows.map((x) => `<a class="line" href="${x.pay ? `#pay/${x.r.id}` : x.href}"><b class="tile pink">${icon(x.href.startsWith("#chat") ? "chat" : "bell", 22)}</b><span><strong>${x.title}</strong><small>${ref(x.r.id)} · ${when(x.at)}</small></span>${forward()}</a>`).join("") : empty(drop(96), t("noUpdates"), t("noUpdatesText"))}</div></section>`;
}

/* ---------- messages ---------- */
function messages() {
  const list = mine().filter((r) => r.keyed);
  const at = (r) => r.chat?.last?.created || r.created;
  return `<section class="page"><header class="title"><h1>${t("navMessages")}</h1>${bell()}</header><div class="body">${
    list.length
      ? list
          .sort((a, b) => (at(a) < at(b) ? 1 : -1))
          .map((r) => {
            const m = r.chat?.last;
            return `<a class="line" href="#chat/${r.id}"><b class="tile pink">${mark(30)}</b><span><strong>${t("coordinator")} · ${ref(r.id)}${freshChat(r) ? '<i class="badge flat"></i>' : ""}</strong><small class="cut">${m ? esc(m.body) || t("attachment") : t("chatText")}</small></span>${forward()}</a>`;
          })
          .join("")
      : empty(mark(110), t("noMessages"), t("noMessagesText"), link(t("request"), "#need"))
  }</div>${nav("messages")}</section>`;
}
function thread(id) {
  const c = state.chats[id];
  if (!c) return `<p class="soft mid">${t("loading")}</p>`;
  let last = "";
  const all = [...c.messages, ...c.waiting];
  if (!all.length) return `<p class="soft mid">${t("chatEmpty")}</p>`;
  return all
    .map((m, i) => {
      const d = m.created ? date(m.created) : new Date();
      const label = day(d);
      const split = label !== last ? `<span class="dayMark">${label}</span>` : "";
      last = label;
      const meta = m.failed ? t("notSent") : m.created ? clock(d) : t("sendingMessage");
      const inner = m.file ? `<b class="file">${icon("file", 24)}</b><span><strong>${t("attachment")}</strong>${m.body ? esc(m.body) : ""}<small>${meta}</small></span>` : `${esc(m.body)}<small>${meta}</small>`;
      const tag = m.failed ? "button" : "div";
      return `${split}<${tag} class="bubble ${m.staff ? "them" : "me"}${m.file ? " withFile" : ""}${m.failed ? " failed" : ""}"${m.failed ? ` type="button" data-resend="${i - c.messages.length}"` : ""}>${inner}</${tag}>`;
    })
    .join("");
}
function chat(id) {
  const r = state.requests[id];
  if (!saved.get(id)?.key) return missingRequest();
  const closed = state.chats[id] ? !state.chats[id].open : r && r.chat && !r.chat.open;
  return `<section class="chat"><header>${backButton("track/" + id, true)}<b class="tile pink">${mark(30)}</b><div><strong>${t("coordinator")}</strong><small>${t("about")} ${ref(id)}</small></div>${state.number ? `<a class="round grey" href="tel:+${state.number}" aria-label="${t("call")}">${icon("phone", 21)}</a>` : ""}</header>
    <div class="thread" aria-live="polite">${thread(id)}</div>
    ${closed ? `<p class="closed">${t("chatClosed")}</p>` : `<form data-form="message" data-id="${id}"><label class="round grey" aria-label="${t("attach")}">${icon("clip", 22)}<input type="file" name="attach" accept="image/*,application/pdf"></label><textarea name="text" rows="1" maxlength="1000" aria-label="${t("write")}" placeholder="${t("write")}"></textarea><button class="sendButton" aria-label="${t("sendMessage")}">${icon("send", 22)}</button></form>`}</section>`;
}
async function syncChat(id) {
  const key = saved.get(id)?.key;
  if (!key) return;
  const r = await api("chat", { key });
  const old = state.chats[id];
  state.chats[id] = { ...r, waiting: old?.waiting || [] };
  const top = Math.max(0, ...r.messages.filter((m) => m.staff).map((m) => m.id));
  const s = seen.get();
  if (top > (s.chats[id] || 0)) seen.set({ ...s, chats: { ...s.chats, [id]: top } });
  if (!old || old.open !== r.open) {
    if (route()[0] === "chat" && Number(route()[1]) === id && !document.activeElement?.matches("textarea")) return paint();
  }
  showThread(id, !old || old.messages.length !== r.messages.length);
}
function showThread(id, toEnd) {
  const box = app.querySelector(".thread");
  if (!box || Number(route()[1]) !== id) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  const html = thread(id);
  if (box.dataset.html !== html) {
    box.innerHTML = html;
    box.dataset.html = html;
  }
  if (toEnd && near) box.scrollTop = box.scrollHeight;
}
async function post(id, m) {
  const c = state.chats[id];
  m.failed = false;
  showThread(id, true);
  try {
    // The same nonce on a retry: the server never stores a message twice.
    const r = await api("chat", { key: saved.get(id).key, nonce: m.nonce, text: m.body || undefined, file: m.data });
    c.waiting = c.waiting.filter((x) => x !== m);
    state.chats[id] = { ...r, waiting: c.waiting };
  } catch (e) {
    m.failed = true;
    if (!e.offline) toast(explain(e, en, t));
  }
  showThread(id, true);
}
async function sendMessage(id, body, file) {
  state.chats[id] ||= { open: true, messages: [], waiting: [] };
  const m = { body, nonce: hex(16) };
  if (file) {
    try {
      m.data = (await prepare(file, t)).data;
    } catch (e) {
      return toast(e.message);
    }
    m.file = 1;
  }
  state.chats[id].waiting.push(m);
  const box = app.querySelector(".thread");
  await Promise.all([post(id, m), box && requestAnimationFrame(() => (box.scrollTop = box.scrollHeight))]);
}

/* ---------- payment ---------- */
const wayIcon = { instapay: "bank", wallet: "wallet", cash: "cash" };
function pay(id) {
  const r = state.requests[id];
  const k = r?.client;
  if (!r) return missingRequest();
  const top = head(t("payTitle"), "track/" + id);
  const status = (name, title, text, more = "") => `<section class="page">${top}<div class="body">${empty(`<b class="tile huge">${icon(name, 40, 2.2)}</b>`, title, text, more)}</div></section>`;
  if (!k?.due) return status("clock", t("payTitle"), t("payLater"));
  if (k.paid >= k.fee) return status("check", t("payDone"), t("payDoneText"));
  if (k.remaining <= 0) return status("clock", t("payPending"), t("payPendingText"));
  const ways = Object.keys(TEXT.ways).filter((w) => k.ways?.[w]);
  if (k.method === "cash" && !paying) return status("cash", t("cashChosen"), `${esc(k.ways?.cash || "")}<br>${t("cashChosenText")}`, ways.length > 1 ? `<button type="button" class="plain" data-do="otherWay">${t("otherWay")}</button>` : "");
  if (!paying || paying.id !== id) paying = { id, way: ways.includes(k.method) ? k.method : ways[0], open: false };
  const w = TEXT.ways[paying.way];
  const card = `<div class="fee"><div><b>${icon("check", 18, 3)}</b>${t("confirmed")}</div><strong>${money(k.remaining)}</strong><p>${t("payText")}</p></div>`;
  if (!paying.open)
    return `<section class="page flow">${top}<div class="body">${card}${k.rejected ? `<p class="note">${t("payRejected")}</p>` : ""}<h2>${t("how")}</h2>${ways.map((x) => `<button type="button" class="way" data-way="${x}" aria-pressed="${x === paying.way}"><b>${icon(wayIcon[x], 24)}</b><span><strong>${pick(TEXT.ways[x][0])}</strong><small>${pick(TEXT.ways[x][1])}</small></span></button>`).join("")}</div>${w ? actions(button(pick(w[2]), 'type="button" data-do="openWay"')) : ""}</section>`;
  const to = paying.way === "wallet" ? localPhone(k.ways.wallet) : k.ways[paying.way];
  return `<section class="page flow">${head(pick(w[0]), "")}<form class="body" data-form="pay" data-id="${id}" novalidate>${card}<div class="block copyBlock"><span>${pick(w[3])}</span><strong${paying.way === "cash" ? "" : ' dir="ltr"'}>${esc(to)}</strong>${paying.way === "cash" ? "" : `<button type="button" data-copy="${esc(to)}">${t("copy")}</button>`}</div>
    ${paying.way === "cash" ? "" : input("reference", t("reference"), `required dir="ltr" maxlength="64" autocomplete="off" placeholder="${t("referenceHint")}"`)}<p class="error" role="alert" hidden></p>${button(t(paying.way === "cash" ? "confirmCash" : "confirmPay"))}</form></section>`;
}

/* ---------- donating ---------- */
function donate() {
  const types = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const now = gift.abo && gift.abo + gift.rh;
  return `<section class="donate"><div class="cover"><img src="${donor}" alt="${t("photoAlt")}">${backButton("home")}</div><form class="sheet" data-form="donate" novalidate><div><h1>${t("donateTitle")}</h1><p>${t("donateLead")}</p></div>
    <fieldset><legend>${t("yourType")}</legend><div class="grid g4">${types.map((x) => choice("gift", x, `<bdi dir="ltr">${x.replace("-", "−")}</bdi>`, now === x, "mid")).join("")}</div>${choice("gift", "??", t("notSure"), now === "??", "small wide")}</fieldset>
    <div class="pair">${input("name", t("yourName"), `required maxlength="90" autocomplete="name" placeholder="${t("nameHint")}"`)}${input("phone", t("mobile"), 'required type="tel" dir="ltr" maxlength="32" autocomplete="tel" placeholder="01xxxxxxxxx"')}</div>
    <div class="pair">${input("city", t("city"), `required maxlength="90" autocomplete="address-level2" placeholder="${t("cityHint")}"`)}${input("last", t("last"), `type="date" min="1940-01-01" max="${new Date().toLocaleDateString("en-CA")}"`)}</div>
    <label class="tick"><input type="checkbox" name="agree"><span>${t("donorAgree")}</span></label><p class="soft"><a href="#privacy">${t("privacyLink")}</a></p>${actions(button(t("register")))}</form></section>`;
}
const thanks = () => `<section class="done"><header>${closeButton()}</header><div class="center"><div class="doneArt">${drop(150)}</div><h1>${t("thanks")}</h1><p>${t("thanksText")}</p></div><div class="end">${link(t("backHome"), "#home")}</div></section>`;

/* ---------- account and the rest ---------- */
function account() {
  const row = (name, label, attrs, note = "", tag = "a") => `<${tag} class="line" ${attrs}><b class="tile">${icon(name, 22)}</b><span><strong>${label}</strong>${note ? `<small>${note}</small>` : ""}</span>${forward()}</${tag}>`;
  return `<section class="page"><header class="title"><h1>${t("accountTitle")}</h1>${bell()}</header><div class="body"><p class="soft">${t("accountText")}</p>
    ${row("globe", t("otherLanguageName"), 'type="button" data-do="language"', t("otherLanguage"), "button")}
    ${row("info", t("aboutTitle"), 'href="#about"')}
    ${row("lock", t("privacyLink"), 'href="#privacy"')}
    ${callLine()}
    ${state.number ? `<a class="line" target="_blank" rel="noreferrer" href="https://wa.me/${state.number}?text=${encodeURIComponent(t("whatsappMessage"))}"><b class="tile">${icon("chat", 22)}</b><span><strong>${t("whatsapp")}</strong></span>${forward()}</a>` : ""}
    ${saved.all().length ? row("trash", t("forget"), 'type="button" data-do="forget"', "", "button") : ""}</div>${footer()}${nav("account")}</section>`;
}
const article = (x, art) => `<section class="page article">${head(pick(x.title), "account")}<div class="body">${art}${x.paragraphs.map((p) => `<p>${pick(p)}</p>`).join("")}</div>${footer()}</section>`;
const about = () => `<section class="page article about">${head(pick(ABOUT.title), "account")}<div class="body">${mark(96)}<h2 class="slogan">${pick(company.slogan).join(" ")}</h2><p class="lead2">${pick(company.lead)}</p>
    ${company.sections.map((s) => `<h2>${pick(s.title)}</h2>${s.text.map((p) => `<p>${pick(p)}</p>`).join("")}`).join("")}
    <h2>${pick(company.factsTitle)}</h2><dl>${company.facts.map(([k, v]) => `<div><dt>${pick(k)}</dt><dd><bdi dir="ltr">${v}</bdi></dd></div>`).join("")}</dl>
    <p class="note">${pick(ABOUT.care)}</p><p class="closing">${pick(company.closing)}</p></div>${footer()}</section>`;
function service(key) {
  const c = catalog.find((x) => x.key === key);
  if (!c || !photos[key]) return home();
  const tr = (s) => (en && Object.hasOwn(dictionary, s) ? dictionary[s] : s);
  return `<section class="page">${head(pick(TEXT.sectorsNames[key]), "home")}<form class="body" data-form="ask" data-sector="${key}" novalidate><div class="lead"><img src="${photos[key]}" alt=""><p>${t("serviceText")}</p></div>
    <label class="field"><span>${t("service")}</span><select name="service">${c.items.map((i) => `<option>${esc(tr(i.label))}</option>`).join("")}</select></label>
    ${input("name", t("yourName"), 'required maxlength="90" autocomplete="name"')}${input("phone", t("mobile"), 'required type="tel" dir="ltr" maxlength="32" autocomplete="tel" placeholder="01xxxxxxxxx"')}
    <label class="field"><span>${t("message")}</span><textarea name="message" rows="3" maxlength="1000"></textarea></label><p class="error" role="alert" hidden></p>${button(t("ask"))}</form></section>`;
}

/* ---------- home nursing, places and awareness ---------- */
let care = { care: "", time: "" };
const governorateField = (attrs, first, value = area.get()) =>
  `<label class="field"><span>${t("governorate")}</span><select name="gov" ${attrs}><option value="">${first}</option>${Object.entries(governorates).map(([k, v]) => `<option value="${k}"${k === value ? " selected" : ""}>${pick(v)}</option>`).join("")}</select><small class="error" hidden></small></label>`;
function nurse() {
  return `<section class="page">${head(t("careNurse"), "home")}<form class="body" data-form="nurse" novalidate><p>${t("nurseText")}</p>
    <fieldset><legend>${t("nurseType")}</legend><div class="grid g2">${Object.entries(TEXT.nurseTypes).map(([k, v]) => choice("care", k, pick(v), care.care === k)).join("")}</div></fieldset>
    <fieldset><legend>${t("nurseWhen")}</legend><div class="grid g3">${Object.entries(TEXT.nurseTimes).map(([k, v]) => choice("time", k, pick(v), care.time === k)).join("")}</div></fieldset>
    ${input("name", t("yourName"), 'required maxlength="90" autocomplete="name"')}${input("phone", t("mobile"), 'required type="tel" dir="ltr" maxlength="32" autocomplete="tel" placeholder="01xxxxxxxxx"')}
    ${governorateField("required", t("chooseArea"))}${input("address", t("nurseArea"), 'required maxlength="200"')}
    <label class="field"><span>${t("nurseNotes")}</span><textarea name="message" rows="3" maxlength="600"></textarea></label>
    <p class="note">${t("nurseNote")}</p><p class="error" role="alert" hidden></p>${button(t("nurseSend"))}</form></section>`;
}
const maps = (q) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
function near(kind) {
  const center = kind === "center",
    gov = area.get(),
    where = gov ? pick(governorates[gov]) : "";
  const rows = (state.places || []).filter((p) => p.kind === (center ? "center" : "hospital") && (!gov || p.gov === gov));
  const query = `${center ? (en ? "blood bank" : "بنك دم") : en ? "hospital" : "مستشفى"} ${where || (en ? "near me" : "قريب مني")}`;
  const row = (p) => `<li><strong>${esc(named(p))}</strong><small>${[p.address && esc(p.address), pick(governorates[p.gov])].filter(Boolean).join(en ? ", " : "، ")}</small><small>${t("checkedOn", { d: new Date(p.checked + "T12:00:00Z").toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) })}</small>
    <div><a class="cta" href="tel:${esc(p.phone)}">${icon("phone", 20)}${t("call")}</a><a class="cta ghost" target="_blank" rel="noreferrer" href="${maps(`${named(p)} ${p.address || pick(governorates[p.gov])}`)}">${icon("pin", 20)}${t("directions")}</a></div></li>`;
  return `<section class="page">${head(t(center ? "careCenters" : "careHospitals"), "home")}<div class="body">
    ${governorateField("data-area", t("allAreas"))}
    <a class="line" target="_blank" rel="noreferrer" href="${maps(query)}"><b class="tile pink">${icon("pin", 24)}</b><span><strong>${t("onMap")}</strong><small>${t("onMapText")}</small></span>${forward()}</a>
    <p class="note">${t("placesNote")}</p>
    ${rows.length ? `<h2>${t("placesListed")}</h2><ul class="places">${rows.map(row).join("")}</ul>` : `<p class="quiet">${t(state.places ? "noPlaces" : state.placesFailed ? "placesFailed" : "loading")}</p>`}</div></section>`;
}
async function loadPlaces(at) {
  state.places ||= nearby.get();
  try {
    state.places = await api("places");
    nearby.set(state.places);
  } catch {
    state.placesFailed = true;
  }
  if (location.hash === at) paint();
}
function learn(id) {
  const x = LEARN.find((a) => a.id === id);
  if (!x) return `<section class="page">${head(t("learnTitle"), "home")}<div class="body">${LEARN.map((a) => `<a class="line" href="#learn/${a.id}"><b class="tile pink">${icon(a.icon, 24)}</b><span><strong>${pick(a.title)}</strong><small>${pick(a.text)}</small></span>${forward()}</a>`).join("")}<p class="note">${t("learnNote")}</p></div></section>`;
  return `<section class="page article learn">${head(pick(x.title), "learn")}<div class="body"><p>${pick(x.intro)}</p>
    ${x.parts.map(([title, points]) => `<h2>${pick(title)}</h2><ul>${points.map((p) => `<li>${pick(p)}</li>`).join("")}</ul>`).join("")}
    <p class="note">${t("learnNote")}</p><a class="plain" target="_blank" rel="noreferrer" href="${x.source}">${t("source")}</a>${x.donate ? link(t("learnDonate"), "#donate") : ""}</div></section>`;
}
const asked = () => `<section class="done"><header>${closeButton()}</header><div class="center"><div class="doneArt">${mark(130)}</div><h1>${t("asked")}</h1><p>${t("askedText")}</p></div><div class="end">${link(t("backHome"), "#home")}</div></section>`;

/* ---------- routing ---------- */
const route = () => location.hash.slice(1).split("/");
const screens = {
  start: (n) => start(Number(n) || 1), home, need, place, details, done: (id) => done(Number(id)), track, chat: (id) => chat(Number(id)), pay: (id) => pay(Number(id)),
  orders, find, updates, messages, donate, thanks, account, about, privacy: () => article(PRIVACY, ""), service, asked, nurse, near, learn,
};
const flow = ["need", "place", "details"];
const trail = []; // Screens behind this one, so moving back slides the other way.
let current = "";
function paint() {
  const [name, arg] = route();
  const html = screens[name](arg);
  const y = scrollY,
    thread = app.querySelector(".thread")?.scrollTop;
  app.innerHTML = html;
  scrollTo(0, y);
  if (thread !== undefined && app.querySelector(".thread")) app.querySelector(".thread").scrollTop = thread;
}
// White clock and battery over the red and grey welcome screens, dark elsewhere.
function tint() {
  const [name, step] = route();
  statusBar(name === "start" && step !== "3" && !document.querySelector("#splash:not([hidden])"));
}
async function show() {
  let [name] = route();
  if (!screens[name]) return location.replace("#" + (started.get() ? "home" : "start/1"));
  const at = location.hash;
  const back = trail.at(-1) === at;
  if (back) trail.pop();
  else if (current && current !== at) trail.push(current);
  const moved = current && current !== at;
  current = at;
  if (flow.includes(name)) {
    if (!state.components) {
      app.innerHTML = `<section class="wait">${bag(110, 0.5, "", { rise: true })}<p>${t("loading")}</p></section>`;
      try {
        await loadComponents();
      } catch (e) {
        if (location.hash === at) app.innerHTML = `<section class="wait">${bag(110, 0.12)}<p>${explain(e, en, t)}</p>${button(t("retry"), 'type="button" data-do="retry"')}</section>`;
        return;
      }
      if (location.hash !== at) return;
    }
    // Opened part-way with nothing filled in: begin from the first step.
    if (name !== "need" && !form.product) return location.replace("#need");
  }
  if (name !== "pay") paying = null;
  paint();
  tint();
  scrollTo(0, 0);
  const section = app.firstElementChild;
  if (moved) section.classList.add(back ? "fromBack" : "fromNext");
  if (name === "near") loadPlaces(at);
  if (name === "chat") {
    const box = app.querySelector(".thread");
    if (box) box.scrollTop = box.scrollHeight;
    syncChat(Number(route()[1])).then(() => box && (box.scrollTop = box.scrollHeight)).catch(() => {});
  } else if (["home", "orders", "track", "messages", "updates", "pay", "account"].includes(name)) poll();
}
async function poll() {
  if (document.visibilityState !== "visible") return;
  const [name, arg] = route();
  try {
    if (name === "chat") return await syncChat(Number(arg));
    if (!state.number) state.number = (await api("whatsapp")).number;
    const changed = await refresh();
    const typing = app.contains(document.activeElement) && document.activeElement.matches("input,textarea,select");
    if (route()[0] === name && !typing && (changed || name === "account") && ["home", "orders", "track", "messages", "updates", "pay", "account"].includes(name)) paint();
  } catch {} // Offline: the last known state stays on screen.
}
setInterval(poll, 12000);
document.addEventListener("visibilitychange", poll);
addEventListener("online", poll);
addEventListener("hashchange", show);

/* ---------- interaction ---------- */
let toastTimer;
function toast(text) {
  toastBox.textContent = text;
  toastBox.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove("show"), 3200);
}
function complain(text, el) {
  const box = app.querySelector("p.error");
  if (box) {
    box.hidden = !text;
    box.textContent = text;
  }
  if (text) el?.scrollIntoView({ block: "center", behavior: "smooth" });
  return false;
}
// Say what is wrong next to the field, not only at the end.
function validate(scope) {
  let first;
  for (const el of scope.querySelectorAll("input:not([type=file]):not([type=checkbox]),select,textarea")) {
    const box = el.closest(".field")?.querySelector(".error");
    if (!box) continue;
    const value = el.value.trim();
    const bad = el.required && !value ? t("fillThis") : value && ((el.type === "tel" && !goodPhone(value)) || !el.validity.valid) ? (el.type === "tel" ? t("badPhone") : t("fillThis")) : "";
    box.hidden = !bad;
    box.textContent = bad;
    el.setAttribute("aria-invalid", String(!!bad));
    if (bad) first ||= el;
  }
  first?.focus();
  first?.scrollIntoView({ block: "center" });
  return !first;
}
async function busy(el, label, work) {
  const old = el.innerHTML;
  el.disabled = true;
  if (label) el.textContent = label;
  complain("");
  try {
    return await work();
  } catch (e) {
    complain(explain(e, en, t));
  } finally {
    if (el.isConnected) {
      el.disabled = false;
      el.innerHTML = old;
    }
  }
}
const keep = () => draft.set(form);
const go = (to) => (location.hash = "#" + to);

async function send(el) {
  const scope = app.querySelector(".fields");
  if (!validate(scope)) return;
  const c = state.components.config;
  if (c.docs[0]?.required && !photo) return complain(t("photo"), app.querySelector(".upload"));
  if (!form.agree) return complain(t("mustAgree"), app.querySelector(".tick"));
  const self = form.relation === "0";
  const p = product();
  const body = {
    key: form.key, configVersion: c.version, privacy: "yes", lang: en ? "en" : "ar",
    product: p.id, productVersion: p.version, variants: form.variants, abo: form.abo || "?", rh: form.rh, units: String(form.units), unit: form.unit,
    hospital: form.hospital, priority: form.priority, appointment: form.appointment || undefined,
    requester: self ? "self" : "family", relationship: self ? undefined : pick(TEXT.relations[form.relation]),
    phone: form.phone, patient: form.patient || undefined, contactName: form.contactName || undefined, doctor: form.doctor || undefined,
    ageUnit: "years", ...form.extra,
    // The coordinator asks about these on the call; the app does not guess them.
    ...Object.fromEntries(c.fields.filter((f) => f.required && ["donors", "sample"].includes(f.id)).map((f) => [f.id, "unknown"])),
    ...(form.extra.age ? { age: digits(form.extra.age) } : {}),
    files: photo && c.docs[0] ? { [c.docs[0].id]: photo.data } : {},
  };
  await busy(el, t("sending"), async () => {
    let r;
    try {
      r = await api("intake", body, { timeout: 90000 });
    } catch (e) {
      // The company changed its form meanwhile: reload it and let the person check.
      if (e.status === 409) {
        state.components = null;
        await loadComponents();
        paint();
      }
      throw e;
    }
    saved.add({ id: r.id, key: form.key });
    state.number = r.number || state.number;
    draft.clear();
    form = blank();
    photo = null;
    refresh().catch(() => {});
    location.replace("#done/" + r.id);
  });
}

// The phone's own back button does what the arrow on the screen does.
onBack(() => {
  const box = document.querySelector("dialog[open]");
  if (box) return box.close(), true;
  const arrow = app.querySelector("[data-back]");
  if (arrow) return arrow.click(), true;
  if (route()[0] === "home" || (route()[0] === "start" && !trail.length)) return false;
  if (trail.length) history.back();
  else location.replace("#home");
  return true;
});

const commands = {
  language() {
    const next = en ? "ar" : "en";
    language.set(next);
    setLanguage(next);
    paint();
  },
  begin() {
    started.set();
    location.replace("#home");
  },
  beginNeed() {
    started.set();
    history.replaceState(null, "", "#home");
    current = "#home";
    go("need");
  },
  retry: show,
  toPlace() {
    if (!form.product) return complain(t("pickType"));
    if (!form.rh) return complain(t(form.abo ? "pickRh" : "pickBlood"));
    if (!form.abo && form.rh !== "?") return complain(t("pickBlood"));
    keep();
    go("place");
  },
  toDetails() {
    const mode = state.components.config.priorities.find((p) => p.id === form.priority)?.mode;
    if (!form.hospital.trim()) return complain(t("needHospital"), app.querySelector(".hospital"));
    if (!mode) return complain(t("needPriority"));
    if (mode !== "date") form.appointment = "";
    else if (!form.appointment || new Date(form.appointment) < new Date()) return complain(t("needDate"));
    keep();
    go("details");
  },
  send,
  otherWay() {
    paying = { id: Number(route()[1]), way: "instapay", open: false };
    const ways = state.requests[paying.id].client.ways || {};
    paying.way = Object.keys(TEXT.ways).find((w) => ways[w]);
    paint();
  },
  openWay() {
    paying.open = true;
    paint();
    scrollTo(0, 0);
  },
  forget() {
    const box = document.createElement("dialog");
    box.innerHTML = `<h2>${t("forget")}</h2><p>${t("forgetText")}</p><form method="dialog"><button class="cta" value="yes">${t("forgetYes")}</button><button class="cta ghost" value="">${t("cancel")}</button></form>`;
    document.body.append(box);
    box.addEventListener("close", () => {
      if (box.returnValue === "yes") {
        saved.clear();
        state.requests = {};
        state.chats = {};
        paint();
        toast(t("forgotten"));
      }
      box.remove();
    });
    box.showModal();
  },
};
// The phone's own list is large and unlike the app, so a tap on a list opens it
// in the app's sizes. The select stays underneath for screen readers and keys.
function openList(select) {
  const box = document.createElement("dialog");
  const options = [...select.options];
  box.className = "sheetList";
  box.tabIndex = -1;
  box.setAttribute("aria-label", select.closest(".field").querySelector("span").textContent);
  box.innerHTML = `<header><strong>${esc(box.getAttribute("aria-label"))}</strong><button type="button" class="round grey" value="" aria-label="${t("close")}">${icon("x", 18, 2.4)}</button></header>
    <div class="options${options.length > 8 ? " two" : ""}">${options.map((o, i) => (o.value || !select.required ? `<button type="button" value="${i}" aria-pressed="${o.selected}">${esc(o.textContent)}</button>` : "")).join("")}</div>`;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b && e.target !== box) return;
    if (b?.value) {
      select.selectedIndex = Number(b.value);
      for (const kind of ["input", "change"]) select.dispatchEvent(new Event(kind, { bubbles: true }));
    }
    box.close();
  });
  box.addEventListener("close", () => box.remove());
  document.body.append(box);
  box.showModal();
  box.focus({ preventScroll: true }); // Not the close button, which would show a focus ring.
  box.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
}
document.addEventListener("click", (e) => {
  const select = e.target.closest("label.field")?.querySelector("select");
  if (!select) return;
  e.preventDefault();
  openList(select);
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-do],[data-back],[data-pick],[data-step],[data-filter],[data-way],[data-copy],[data-resend]");
  if (!el) return;
  const d = el.dataset;
  if (d.do) return commands[d.do](el);
  if ("back" in d) {
    if (route()[0] === "pay" && paying?.open) {
      paying.open = false;
      return paint();
    }
    // Follow the real history when it leads there; otherwise take the parent screen.
    if (trail.length) return history.back();
    return location.replace("#" + (d.back || "home"));
  }
  if (d.filter) {
    state.filter = d.filter;
    return paint();
  }
  if (d.way) {
    paying.way = d.way;
    return paint();
  }
  if (d.copy) {
    await navigator.clipboard?.writeText(d.copy).then(() => toast(t("copied")), () => {});
    return;
  }
  if (d.resend) {
    const id = Number(route()[1]);
    return post(id, state.chats[id].waiting[Number(d.resend)]);
  }
  if (d.step) {
    form.units = Math.min(999, Math.max(1, form.units + Number(d.step)));
    app.querySelector("output").textContent = form.units;
    for (const b of app.querySelectorAll('[data-pick="units"]')) b.setAttribute("aria-pressed", String(Number(b.dataset.value) === form.units));
    return keep();
  }
  // A choice: update in place so the finger's press is not interrupted.
  const { pick: group, value } = d;
  if (group in care) care[group] = value;
  else if (group === "gift") gift = value === "??" ? { abo: "?", rh: "?" } : { abo: value.slice(0, -1), rh: value.slice(-1) };
  else if (group === "variants") form.variants = form.variants.includes(Number(value)) ? form.variants.filter((v) => v !== Number(value)) : [...form.variants, Number(value)];
  else form[group] = ["product", "units"].includes(group) ? Number(value) : value;
  complain("");
  if (group !== "gift" && !(group in care)) keep();
  if (["product", "priority"].includes(group)) return paint();
  if (group === "variants") return el.setAttribute("aria-pressed", String(form.variants.includes(Number(value))));
  for (const b of app.querySelectorAll(`[data-pick="${group}"]`)) b.setAttribute("aria-pressed", String(b === el));
  if (group === "units") app.querySelector("output").textContent = form.units;
});
document.addEventListener("input", (e) => {
  const el = e.target;
  const name = route()[0];
  if (el.name === "text") {
    el.style.height = "auto";
    el.style.height = Math.min(130, el.scrollHeight) + "px";
  }
  if (el.getAttribute("aria-invalid") === "true") {
    el.removeAttribute("aria-invalid");
    el.closest(".field").querySelector(".error").hidden = true;
  }
  if (!["place", "details"].includes(name) || !el.name || el.type === "file") return;
  if (el.name.startsWith("x_")) form.extra[el.name.slice(2)] = el.value.trim();
  else form[el.name] = el.type === "checkbox" ? el.checked : el.value.trim();
  complain("");
  keep();
});
document.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.name === "gov") area.set(el.value);
  if ("area" in el.dataset) return paint();
  if (el.type !== "file" || !el.files[0]) return;
  const file = el.files[0];
  el.value = "";
  if (el.name === "attach") return sendMessage(Number(route()[1]), "", file);
  try {
    photo = await prepare(file, t);
    paint();
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener("submit", async (e) => {
  const f = e.target;
  if (!f.dataset.form) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  const el = f.querySelector("button.cta");
  if (f.dataset.form === "message") {
    const text = v.text.trim();
    if (!text) return;
    f.elements.text.value = "";
    f.elements.text.style.height = "auto";
    return sendMessage(Number(f.dataset.id), text);
  }
  if (f.dataset.form === "donate" && !gift.abo) {
    complain(t("pickYours"));
    return f.querySelector("fieldset").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  if (f.dataset.form === "nurse" && !(care.care && care.time)) {
    complain(t("nursePick"));
    return f.querySelector("fieldset").scrollIntoView({ block: "center", behavior: "smooth" });
  }
  if (!validate(f)) return;
  if (f.dataset.form === "donate") {
    if (!f.elements.agree.checked) return complain(t("mustAgree"), f.querySelector(".tick"));
    return busy(el, t("loading"), async () => {
      await api("donate", { name: v.name, phone: v.phone, city: v.city, last: v.last || undefined, ...gift, adult: "yes", consent: "yes" });
      gift = { abo: "", rh: "" };
      location.replace("#thanks");
    });
  }
  if (f.dataset.form === "find")
    return busy(el, t("loading"), async () => {
      const r = await api("receipt", { ref: v.ref, phone: v.phone });
      saved.add({ id: r.id, phone: v.phone });
      state.requests[r.id] ||= { ...r, at: Date.now() };
      location.replace("#track/" + r.id);
    });
  if (f.dataset.form === "ask")
    return busy(el, t("loading"), async () => {
      await api("inquire", { service: v.service, name: v.name, phone: v.phone, message: v.message || undefined, sector: f.dataset.sector });
      location.replace("#asked");
    });
  // Written in Arabic for the coordinator, whatever language the client uses.
  if (f.dataset.form === "nurse")
    return busy(el, t("loading"), async () => {
      const message = [`الموعد: ${TEXT.nurseTimes[care.time][0]}`, `العنوان: ${governorates[v.gov][0]}، ${v.address.trim()}`, v.message.trim()].filter(Boolean).join("\n");
      await api("inquire", { service: `تمريض منزلي: ${TEXT.nurseTypes[care.care][0]}`, name: v.name, phone: v.phone, message, sector: "healthcare" });
      care = { care: "", time: "" };
      location.replace("#asked");
    });
  if (f.dataset.form === "pay")
    return busy(el, t("loading"), async () => {
      const id = Number(f.dataset.id);
      const s = saved.get(id);
      const way = paying.way;
      await api("client-pay", { ...(s.key ? { key: s.key } : { ref: String(id), phone: s.phone }), method: way, reference: v.reference });
      paying = null;
      if (state.requests[id]) state.requests[id].at = 0;
      await refresh();
      paint();
      scrollTo(0, 0);
    });
});
// iOS only shows :active press feedback when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });

/* ---------- opening ---------- */
function splash() {
  const box = document.querySelector("#splash");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  box.innerHTML = `<div class="splashLogo">${opening}<p aria-hidden="true">${t("slogan").split(" ").map((w, i) => `<span style="animation-delay:${3.05 + i * 0.14}s">${w}</span>`).join(" ")}</p></div><div class="dome">${wave(92)}<div>${OFFICIAL_LOGO ? `<img src="${OFFICIAL_LOGO}" alt="AEKR Group">` : ""}${t("rights")}</div></div>`;
  box.hidden = false;
  let gone = false;
  const leave = () => {
    if (gone) return;
    gone = true;
    box.classList.add("leave");
    setTimeout(() => {
      box.remove();
      tint();
    }, 380);
  };
  box.addEventListener("pointerdown", leave);
  // The full opening once; afterwards someone in a hurry gets a short one.
  const first = !started.get();
  if (!first) for (const a of box.getAnimations({ subtree: true })) a.playbackRate = 2.4;
  setTimeout(leave, still ? 1200 : first ? 5000 : 2300);
}
splash();
show();
loadComponents().catch(() => {});
poll();
