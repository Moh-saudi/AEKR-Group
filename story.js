import dictionary from "./translations.json";
import { english, tr } from "./language.js";
import catalog from "./catalog.json";
import "./story.css";
import { createElement, Search, ArrowUpRight, ArrowUpLeft } from "lucide";
const arrow = () =>
  createElement(english ? ArrowUpRight : ArrowUpLeft).outerHTML;
const say = (ar, en) => (english ? en : ar);
const about = [
  tr("من نحن"),
  tr("مجموعة واحدة،"),
  say("ست منصات", "six platforms"),
  say(
    "تجمع المجموعة بين السياحة والطاقة والتجارة والخدمات الطبية والسكن وتنسيق الدم. اختر المنصة التي تناسب احتياجك للوصول إلى خدماتها.",
    "AEKR brings together travel, energy, commerce, healthcare, living and blood coordination. Explore each platform to find the service you need.",
  ),
  tr("كيف نعمل معك؟"),
  tr(
    "بدأنا بتنسيق طلبات الدم بين مقدّمي الطلبات وبنوك الدم. لكل طلب رقم تتابع به ردّ المركز. وفي القطاعات الأخرى، تختار موضوع استفسارك ليصل إلى الإدارة مع بريد حسابك",
  ) + ".",
];
export const stories = {
  about,
  ...Object.fromEntries(
    catalog.map((c) => [
      c.key,
      [tr(c.name), ...c.headline[Number(english)], tr(c.lead)],
    ]),
  ),
};
const photo = (k) =>
  `<img src="/${k === "about" ? "photos" : "platforms"}/${k}.webp" alt="">`;
const contact = (topic) =>
  `<a href="#contact" data-service="${topic}"><img class="waIcon" src="/social/whatsapp.svg" alt=""> ${tr("تواصل مع الإدارة")}</a>`;
function itemCard({ label, detail, id }) {
  const action =
    id === 38 || id === 41
      ? `<a href="#new">${id === 41 ? say("طلب مشتقات الدم", "Request components") : tr("طلب تنسيق دم")} ${tr("←")}</a>`
      : id === 39
        ? `<a href="#track">${tr("طلباتي")} ${tr("←")}</a>`
        : id === 36
          ? `<a href="#donate">${say("سجّل متبرعًا", "Sign up to donate")} ${tr("←")}</a>`
          : contact(tr(label));
  return `<div class="serviceItem${id === 38 ? " requestRow" : ""}"><img loading="lazy" src="/platforms/service-${id}.webp" alt=""><div><h3>${id === 38 ? tr("طلب الدم") : tr(label)}</h3>${id === 38 ? `<p>${tr(label)}</p>` : ""}${detail ? "<p>" + tr(detail) + "</p>" : ""}${action}</div>${arrow()}</div>`;
}
export function story(main, key) {
  const [name, title, end, lead] = stories[key],
    sector = catalog.find((c) => c.key === key),
    blood = key === "blood";
  const items = sector?.items
    .slice()
    .sort((a, b) => Number(b.id === 38) - Number(a.id === 38));
  const action = !sector
    ? `<a href="#services">${tr("استكشف القطاعات")} ${tr("←")}</a>`
    : blood
      ? `<a href="#new">${tr("طلب تنسيق دم")} ${tr("←")}</a><a href="#track">${tr("طلباتي")}</a>`
      : contact(name);
  main.innerHTML = `<div class="story ${key}">
<div class="trail"><a href="#home">${tr("الرئيسية")}</a> / ${sector ? `<a href="#services">${tr("خدماتنا")}</a> / ` : ""}${name}</div>
<div class="cover"><div class="copy"><h1 tabindex="-1">${title}<br><span>${end}</span></h1><p>${lead}</p><div class="storyAction">${action}</div></div>${photo(key)}</div>
${sector ? `<div class="directory"><div class="directoryHead"><h2>${say("اختر الخدمة", "Find a service")}</h2><label class="lookup">${createElement(Search).outerHTML}<input type="search" placeholder="${say("ابحث في الخدمات", "Search services")}" aria-label="${say("ابحث في الخدمات", "Search services")}"></label></div><p class="noMatch" role="status" hidden>${say("لم نجد خدمة بهذا الاسم. جرّب كلمة أخرى.", "No services found. Try another keyword.")}</p>${blood ? `<p>${say("يمكنك طلب الدم أو التسجيل للتبرع دون تسجيل الدخول. بقية الموضوعات للاستفسار فقط. لا تعتمد على المنصة في حالات الطوارئ.", "Request blood or sign up to donate without signing in. Other topics are for inquiries only. Do not rely on this platform for emergencies.")}</p>` : ""}<div class="serviceGrid">${items.map(itemCard).join("")}</div></div>` : `<div class="chapter"><h2>${about[4]}</h2><p>${about[5]}</p></div>`}
<h2>${tr(sector ? "استكشف أيضًا" : "قطاعات المجموعة")}</h2><div class="more">${catalog
    .filter((c) => c.key !== key)
    .map(
      (c) =>
        `<a href="#${c.key}">${photo(c.key)}<span>${tr(c.name)} ${tr("←")}</span></a>`,
    )
    .join("")}</div></div>`;
  if (sector) {
    const input = main.querySelector(".lookup input"),
      cards = [...main.querySelectorAll(".serviceItem")];
    const selected = sessionStorage.getItem("highlightService");
    sessionStorage.removeItem("highlightService");
    const card = cards[items.findIndex((item) => String(item.id) === selected)];
    if (card) {
      card.classList.add("chosen");
      requestAnimationFrame(() => {
        card.scrollIntoView({ block: "center" });
        card.querySelector("a").focus({ preventScroll: true });
      });
      input.addEventListener("input", () => card.classList.remove("chosen"), {
        once: true,
      });
    }
    const normalize = (value) =>
      value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").trim();
    input.oninput = () => {
      const term = normalize(input.value);
      cards.forEach((card, index) => {
        const { label, detail } = items[index];
        card.hidden = !normalize(
          [
            label,
            detail,
            dictionary[label],
            dictionary[detail],
            items[index].id === 38
              ? "طلب الدم طلب دم blood request request blood"
              : "",
          ].join(" "),
        ).includes(term);
      });
      main.querySelector(".noMatch").hidden = cards.some(
        (card) => !card.hidden,
      );
    };
  }
  main.querySelector("h1").focus({ preventScroll: true });
}
