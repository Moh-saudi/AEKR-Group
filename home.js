import { partnerStrip } from "./partners.js";
import { shortcuts, bindLookup, highlights } from "./discover.js";
import catalog from "./catalog.json";
import { Plane } from "lucide";
import { english, tr, localTopic } from "./language.js";
import { services, setup } from "./services.js";
import {
  createElement,
  HeartPulse,
  House,
  ShoppingBag,
  Zap,
  Droplet,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ArrowLeft,
} from "lucide";

import "./home.css";
const icon = (i) => createElement(i).outerHTML;
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paths = Object.keys(
  import.meta.glob("/public/client/{partners,founder}/*", { query: "?url" }),
).filter((p) => /\.(png|webp|jpe?g|svg|avif)$/i.test(p));
const files = (dir) =>
  paths
    .filter((p) => p.includes("/" + dir + "/"))
    .sort()
    .map(
      (p) => "/client/" + dir + "/" + encodeURIComponent(p.split("/").pop()),
    );
const logos = files("partners"),
  photo = files("founder")[0];
let info = {};
export const waIcon =
  '<img class="waIcon" src="/social/whatsapp.svg" alt="" width="26" height="26">';
const channel = document.createElement("dialog");
channel.className = "channels";
channel.innerHTML = `<button class="close">${tr("إغلاق")}</button><h2></h2><div class="contact"></div>`;
document.body.append(channel);
channel.querySelector("button").onclick = () => channel.close();
export function bindContact(fetchNumber) {
  document.addEventListener("click", async (e) => {
    const trigger = e.target.closest("[data-service]");
    if (!trigger) return;
    e.preventDefault();
    const topic = trigger.dataset.service;
    sessionStorage.service = topic;
    channel.querySelector("h2").textContent = topic;
    channel.querySelector(".contact").textContent =
      `${tr("جارٍ تحميل طرق التواصل")}…`;
    channel.showModal();
    let number = "";
    try {
      number = (await fetchNumber()).number;
    } catch {}
    if (!channel.open || channel.querySelector("h2").textContent !== topic)
      return;

    const valid = /^[1-9]\d{7,14}$/.test(number);
    const url =
      "https://wa.me/" +
      number +
      "?text=" +
      encodeURIComponent(`${tr("مرحبًا، أرغب في الاستفسار عن")} ` + topic);
    const label = waIcon + `${tr("تواصل عبر واتساب")}`;
    channel.querySelector(".contact").innerHTML =
      (valid
        ? '<a class="waLink" target="_blank" rel="noopener noreferrer" href="' +
          url +
          '">' +
          label +
          "</a>"
        : '<button class="waLink" disabled>' +
          label +
          `</button><small>${tr("رقم واتساب الإدارة غير متاح حاليًا")}</small>`) +
      `<a class="internal" href="#contact">${tr("سجّل طلب تواصل مع الإدارة")} ${tr("←")}</a>`;
    channel.querySelector(".internal").onclick = () => channel.close();
  });
}
window.addEventListener("hashchange", () => channel.close());

const groups = catalog.map((c, i) => [
  tr(c.name),
  english ? "AEKR " + c.brand : c.brandAr,
  [Plane, Zap, ShoppingBag, HeartPulse, House, Droplet][i],
  c.items.map((item) => tr(item.label)),
]);
const slides = catalog.map((c) => [
  c.key,
  ...c.headline[Number(english)],
  tr(c.lead),
]);
const menu = document.querySelector("#sectorMenu");
const toggle = document.querySelector("#sectorToggle");
menu.innerHTML = slides
  .map(
    ([key, title, accent], i) =>
      `<a href="#${key}">${icon(groups[i][2])}${groups[i][0]}</a>`,
  )
  .join("");
function openMenu(open) {
  menu.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
}
toggle.onclick = () => openMenu(menu.hidden);
document.addEventListener("click", (e) => {
  if (!toggle.contains(e.target)) openMenu(false);
});
document.addEventListener("focusin", (e) => {
  if (!e.target.closest(".sectorNav")) openMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menu.hidden) {
    openMenu(false);
    toggle.focus();
  }
});
toggle.onkeydown = (e) => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    openMenu(true);
    menu.firstElementChild.focus();
  }
};
window.addEventListener("hashchange", () => openMenu(false));
let timer;
export function stopSlides() {
  clearInterval(timer);
}

const socialAssets = {
  Facebook: "facebook.png",
  Instagram: "instagram.svg",
  LinkedIn: "linkedin.svg",
  YouTube: "youtube.svg",
};
function footer() {
  const icons = Object.entries(socialAssets)
    .map(([name, file]) => {
      const url = info.social?.[name];
      const image = `<img src="/social/${file}" alt="${name}" width="26" height="26">`;
      return /^https:\/\//i.test(url)
        ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${image}</a>`
        : `<span>${image}</span>`;
    })
    .join("");
  document.querySelector("#social").innerHTML =
    `<div class="footGrid">
      <div class="footBrand"><a href="#home" class="logo"><img src="/mark.svg" alt="" width="44" height="44">${english ? "AEKR <small>Group</small>" : "أيكر جروب"}</a>
      <div class="networks" dir="ltr">${icons}</div></div>
      <div class="footerLinks"><strong>${english?"Explore":"اكتشف أيكر"}</strong><a href="#about">${tr("من نحن")}</a><a href="#services">${tr("خدماتنا")}</a><a href="#contact" data-service="${tr("استفسار عام")}">${waIcon} ${tr("تواصل معنا")}</a></div>
      <div class="footerLinks"><strong>${english?"Blood coordination":"تنسيق الدم"}</strong><a href="#new">${tr("طلب الدم")}</a><a href="#track">${tr("طلباتي")}</a></div>
    </div>
    <div class="footEnd"><span>© ${new Date().getFullYear()} ${tr("أيكر جروب")}</span>
    <span>${english?"Designed by":"تصميم وتطوير"}<img src="/preview/mesk-vlab.png" alt="Mesk | Vlab AI Qatar"></span></div>`;
  document.querySelector(".footerLinks [data-service]").onclick = () =>
    sessionStorage.removeItem("service");
}
function founder() {
  const el = document.querySelector("#founder");
  const visible = !!(
    (english ? info.founderMessageEn : info.founderMessage)?.trim() || photo
  );
  document.querySelector('nav a[href="#founder"]').hidden = !visible;
  if (!el) return;
  el.hidden = !visible;
  if (!visible) return;
  el.innerHTML = `${photo ? `<div class="portrait"><img src="${photo}" alt="${tr("مؤسس المجموعة")}"></div>` : ""}<div><b class="tag">${(english ? info.founderMessageEn : info.founderMessage) ? `${tr("كلمة المؤسس")}` : `${tr("المؤسس")}`}</b>${(english ? info.founderNameEn : info.founderName) ? `<h2>${esc(english ? info.founderNameEn : info.founderName)}</h2>` : ""}<p>${esc(english ? info.founderMessageEn : info.founderMessage)}</p></div>`;
  if (location.hash === "#founder") el.scrollIntoView();
}
fetch("/client/info.json", { cache: "no-store" })
  .then((r) => r.json())
  .then((data) => {
    info = data;
    footer();
    founder();
  })
  .catch(() => console.warn(`${tr("راجع ملف بيانات الشركة")}`));
footer();
export function home(main, loadPartners) {
  main.innerHTML = `<div class="landing">
<div class="hero" aria-label="${tr("عن المجموعة")}" role="region"><div class="scene"></div><div class="controls"><button aria-label="${tr("السابق")}">${icon(ChevronRight)}</button>${slides.map((_, i) => `<button class="dot" aria-label="${slides[i][1]} ${slides[i][2]}"></button>`).join("")}<button aria-label="${tr("التالي")}">${icon(ChevronLeft)}</button><button class="pause"></button></div></div>
<a class="mobileBlood" href="#new">${icon(Droplet)} ${tr("طلب الدم")} ${icon(ArrowLeft)}</a>
${shortcuts()}<section class="partnerRail" hidden><div><h2>${tr("شركاؤنا")}</h2><button type="button"></button></div><div class="logoWindow"><div class="logoTrack" dir="ltr"></div></div></section>
${services(groups, icon)}
${highlights()}<div id="founder"></div></div>`;
  const root = main.firstElementChild,
    q = (s) => root.querySelector(s);
  founder();
  bindLookup(root);
  const local = logos.map(image=>{
    const name=decodeURIComponent(image.split("/").pop()).replace(/\.[^.]+$/, "");
    return {image,ar:name,en:name};
  });
  loadPartners().catch(()=>[]).then(items=>{
    if(root.isConnected) partnerStrip(q(".partnerRail"),local.concat(items));
  });
  let current = 0,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function show(n) {
    current = (n + slides.length) % slides.length;
    const [key, title, accent, copy] = slides[current];
    q(".hero").dataset.sector = key;
    q(".scene").innerHTML =
      `<div><b class="tag">${groups[current][1]}</b><h1>${accent ? title + "<br>" : ""}<u>${accent || title}</u></h1><p>${copy}</p><a class="cta" href="#${key}" aria-label="${tr("اعرف المزيد عن")} ${title} ${accent}">${tr("اعرف المزيد")}　${tr("←")}</a></div><img class="campaign" src="/platforms/${key}.webp" alt="" fetchpriority="high">`;
    root
      .querySelectorAll(".dot")
      .forEach((el, i) => el.setAttribute("aria-current", i === current));
  }
  function run() {
    stopSlides();
    root.classList.toggle("paused", paused);
    q(".pause").innerHTML = icon(paused ? Play : Pause);
    q(".pause").setAttribute(
      "aria-label",
      paused ? `${tr("تشغيل الحركة")}` : `${tr("إيقاف الحركة")}`,
    );
    if (!paused)
      timer = setInterval(() => {
        if (
          !document.hidden &&
          !q(".scene").matches(":focus-within") &&
          menu.hidden
        )
          show(current + 1);
      }, 6200);
  }
  root.querySelectorAll(".controls button").forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i === slides.length + 2) paused = !paused;
        else
          show(
            i === 0
              ? current - 1
              : i === slides.length + 1
                ? current + 1
                : i - 1,
          );
        run();
      }),
  );

  let start;
  q(".hero").addEventListener(
    "touchstart",
    (e) => {
      start = e.touches[0];
    },
    { passive: true },
  );
  q(".hero").addEventListener(
    "touchend",
    (e) => {
      if (!start) return;
      const end = e.changedTouches[0],
        dx = end.clientX - start.clientX;
      if (
        Math.abs(dx) > 55 &&
        Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.5
      ) {
        show(current + (dx > 0 !== english ? 1 : -1));
        run();
      }
      start = null;
    },
    { passive: true },
  );
  show(5);
  run();
  function choose(n) {
    root
      .querySelectorAll("[data-group]")
      .forEach((b, i) => b.setAttribute("aria-pressed", n === i));
    q("#sub").innerHTML = groups[n][3]
      .map((s, i) =>
        catalog[n].key === "blood" && i === 3
          ? `<a class="blood" href="#track">${s}<small>${tr("طلباتي")} ${tr("←")}</small></a>`
          : catalog[n].key === "blood" && (i === 2 || i === 5)
            ? `<a class="blood" href="#new">${icon(Droplet)} ${i === 5 ? (english ? "Request components" : "طلب مشتقات الدم") : tr("طلب الدم")} <small>${s} ${tr("←")}</small></a>`
            : `<button data-service="${s}">${s}<small>${waIcon} ${tr("تواصل مع الإدارة")}</small></button>`,
      )
      .join("");
    if (catalog[n].key === "blood")
      q("#sub").prepend(...q("#sub").querySelectorAll("a.blood"));
  }
  setup(root, groups, choose);
  if (
    location.hash === "#services" ||
    (location.hash === "#founder" && !q("#founder").hidden)
  )
    requestAnimationFrame(() =>
      document.getElementById(location.hash.slice(1))?.scrollIntoView(),
    );
}
