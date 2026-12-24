import { partnerStrip } from "./partners.js";
import { spring, horizontalDrag, project, reducedMotion } from "./fluid.js";
import { testimonialShell, testimonialSlider } from "./testimonials.js";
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
  X,
} from "lucide";

import "./home.css";
import "./footer.css";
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
channel.setAttribute("aria-labelledby", "channelTitle");
channel.innerHTML = `<div class="callHead"><h2 id="channelTitle" tabindex="-1" autofocus></h2><button type="button" class="close" aria-label="${tr("إغلاق")}">${icon(X)}</button></div>
<div class="callBody"><div class="contact"></div>
<form class="callback" novalidate><p>${english ? "Or leave your details and we will call you." : "أو اترك بياناتك ونتصل بك."}</p>
<label>${english ? "Name" : "الاسم"}<input name="name" autocomplete="name" maxlength="90" required></label>
<label>${english ? "Phone" : "رقم الهاتف"}<input name="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="32" required></label>
<label class="wide">${english ? "Your request (optional)" : "طلبك (اختياري)"}<textarea name="message" rows="3" maxlength="1000"></textarea></label>
<div class="callFoot"><p class="formNote" role="status"></p><button class="send">${english ? "Request a call" : "اطلب اتصال"}</button></div></form></div>`;
document.body.append(channel);
channel.querySelector(".close").onclick = () => channel.close();
// A press that starts and ends on the dimmed page closes the dialog.
let pressedOutside = false;
channel.addEventListener("pointerdown", (e) => (pressedOutside = e.target === channel));
channel.addEventListener("click", (e) => pressedOutside && e.target === channel && channel.close());
export function bindContact(fetchNumber, send) {
  const callback = channel.querySelector(".callback");
  callback.addEventListener("submit", async (e) => {
    e.preventDefault();
    const note = callback.querySelector(".formNote"),
      button = callback.querySelector(".send");
    const d = Object.fromEntries(new FormData(callback));
    if (!d.name.trim() || !d.phone.trim()) {
      note.textContent = english ? "Enter your name and phone number." : "اكتب اسمك ورقم هاتفك.";
      return;
    }
    button.disabled = true;
    try {
      const r = await send({ ...d, service: channel.querySelector("h2").textContent, sector: callback.dataset.sector || "" });
      callback.reset();
      callback.classList.add("sent");
      note.textContent = english
        ? `Request #${r.id} recorded. Our team will call you soon.`
        : `تم تسجيل طلبك رقم ${r.id}. فريقنا هيتواصل معاك قريبًا.`;
    } catch (err) {
      note.textContent = err.message || (english ? "Could not send. Try again." : "تعذّر الإرسال. حاول مرة أخرى.");
    } finally {
      button.disabled = false;
    }
  });
  document.addEventListener("click", async (e) => {
    const trigger = e.target.closest("[data-service]");
    if (!trigger) return;
    e.preventDefault();
    const topic = trigger.dataset.service;
    sessionStorage.service = topic;
    channel.querySelector("h2").textContent = topic;
    callback.dataset.sector = trigger.closest("[data-sector]")?.dataset.sector || "";
    callback.querySelector(".formNote").textContent = "";
    callback.classList.remove("sent");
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
      `<p>${english ? "The fastest way to reach us" : "أسرع طريقة للتواصل معنا"}</p>` +
      (valid
        ? '<a class="waLink" target="_blank" rel="noopener noreferrer" href="' +
          url +
          '">' +
          label +
          "</a>"
        : '<button class="waLink" disabled>' +
          label +
          `</button><small>${tr("رقم واتساب الإدارة غير متاح حاليًا")}</small>`);
  });
}
window.addEventListener("hashchange", () => channel.close());

const groups = catalog.map((c, i) => [
  tr(c.name),
  english ? "AEKR " + c.brand : c.brandAr,
  [Plane, Zap, ShoppingBag, HeartPulse, House, Droplet][i],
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
    `<div class="siteFoot">
      <div class="footTop">
        <a href="#home" class="footLogo"><img src="/logo.webp" alt="${english ? "AEKR Group" : "أيكر جروب"}" width="74" height="48"></a>
        <nav class="footerLinks" aria-label="${english ? "Footer" : "روابط"}"><a href="#about">${tr("من نحن")}</a><a href="#services">${tr("خدماتنا")}</a><a href="#new">${tr("طلب الدم")}</a><a href="#track">${tr("طلباتي")}</a><a href="#contact" data-service="${tr("استفسار عام")}">${tr("تواصل معنا")}</a></nav>
        <div class="networks" dir="ltr">${icons}</div>
      </div>
      <div class="footBar"><span>© ${new Date().getFullYear()} ${tr("أيكر جروب")}</span>
        <span class="footCredit">${english ? "Designed by" : "تصميم وتطوير"}<img src="/preview/mesk-vlab.png" alt="Mesk | Vlab AI Qatar"></span></div>
    </div>`;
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
export const donateLink = () =>
  `<a class="donateLink" href="#donate">${icon(HeartPulse)} ${english ? "Donate blood" : "التبرع بالدم"}</a>`;
export function home(main, loadPartners, loadStories = async () => []) {
  main.innerHTML = `<div class="landing">
<div class="hero" aria-label="${tr("عن المجموعة")}" role="region"><div class="scene"></div><div class="controls"><button aria-label="${tr("السابق")}">${icon(ChevronRight)}</button>${slides.map((_, i) => `<button class="dot" aria-label="${slides[i][1]} ${slides[i][2]}"></button>`).join("")}<button aria-label="${tr("التالي")}">${icon(ChevronLeft)}</button><button class="pause"></button></div></div>
<div class="mobileBloodRow"><a class="mobileBlood" href="#new">${icon(Droplet)} ${tr("طلب الدم")} ${icon(ArrowLeft)}</a>${donateLink()}</div>
${shortcuts()}<section class="partnerRail" hidden><div><h2>${tr("شركاؤنا")}</h2><button type="button"></button></div><div class="logoWindow"><div class="logoTrack" dir="ltr"></div></div></section>
${services(groups, icon)}
${highlights()}
${testimonialShell()}<div id="founder"></div></div>`;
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
  loadStories().catch(() => []).then((items) => {
    if (root.isConnected) testimonialSlider(q(".clientStories"), items);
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
          !dragging &&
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

  // Hero pager: the slide follows the finger 1:1, then a spring finishes the move
  // with the finger's velocity. Grabbing it mid-flight picks it up where it is.
  const scene = q(".scene"),
    slide = spring((x) => {
      scene.style.transform = x ? `translateX(${x}px)` : "";
      scene.style.opacity = x ? String(1 - Math.min(0.35, Math.abs(x) / q(".hero").offsetWidth)) : "";
    }, { damping: 1, response: 0.35 });
  let dragging = false,
    base = 0;
  horizontalDrag(q(".hero"), {
    onStart() {
      dragging = true;
      stopSlides();
      slide.stop();
      scene.style.animation = "none";
      base = slide.value;
    },
    onMove(dx) {
      slide.set(base + dx);
    },
    onEnd(dx, velocity) {
      dragging = false;
      const width = q(".hero").offsetWidth,
        x = base + dx,
        landing = x + project(velocity);
      // Arabic: pulling right shows the next slide; English mirrors it.
      if (Math.abs(landing) < width / 2 || reducedMotion()) {
        if (reducedMotion() && Math.abs(landing) >= width / 2) {
          slide.set(0);
          show(current + (landing > 0 !== english ? 1 : -1));
        } else slide.to(0, { initialVelocity: velocity });
        run();
        return;
      }
      const side = Math.sign(landing);
      slide.to(side * width, { initialVelocity: velocity }, () => {
        show(current + (side > 0 !== english ? 1 : -1));
        scene.style.animation = "none";
        // The new slide arrives from the opposite edge, continuing the same motion.
        slide.to(0, { from: -side * width * 0.35, initialVelocity: velocity * 0.4 });
        run();
      });
    },
  });
  show(5);
  run();
  setup(root);
  if (
    location.hash === "#services" ||
    (location.hash === "#founder" && !q("#founder").hidden)
  )
    requestAnimationFrame(() =>
      document.getElementById(location.hash.slice(1))?.scrollIntoView(),
    );
}
