import catalog from "./catalog.json";
import { english, tr, localTopic } from "./language.js";
import "./services.css";
const layouts = [
  `${tr("صور متوسّعة")}`,
  `${tr("دليل القطاعات")}`,
  `${tr("بطاقات ملوّنة")}`,
];
const motions = [
  `${tr("تتابع")}`,
  `${tr("كشف")}`,
  `${tr("موجة")}`,
  `${tr("بدون حركة")}`,
];
const options = (list, key) =>
  list.map((name, i) => `<button data-${key}="${i}">${name}</button>`).join("");
const animateText = (value, letters = false) =>
  value
    .split(letters ? "" : " ")
    .map((v, i) => `<span style="--i:${i}">${v}</span>`)
    .join(letters ? "" : " ");
export function services(groups, icon) {
  return `<div id="services">
<div class="serviceHead"><h2>${tr("خدماتنا")}</h2><button class="customize" aria-expanded="false" aria-controls="settings">${tr("تغيير التصميم والحركة")}　＋</button></div>
<div id="settings" hidden><div><b>${tr("التصميم")}</b>${options(layouts, "layout")}</div><div><b>${tr("حركة النص")}</b>${options(motions, "motion")}</div><small>${tr("اختيارك محفوظ على هذا الجهاز فقط")}</small></div>
<div class="collection"><div class="groups">${groups.map(([ar, en, i], n) => `<button data-group="${n}" aria-label="${ar} AEKR ${en}" aria-controls="sub"><div class="shot" style="background-image:url(/platforms/${catalog[n].key}.webp)"></div><div class="symbol">${icon(i)}</div><strong>${ar}</strong><small dir="ltr">${groups[n][3].length} ${english ? "services" : "خدمات"}</small></button>`).join("")}</div>
<div class="selection"><div class="feature"></div><div class="caption" aria-live="polite"></div><div id="sub"></div></div></div></div>`;
}
export function setup(root, groups, choose) {
  const section = root.querySelector("#services"),
    q = (s) => section.querySelector(s);
  const settings = q("#settings"),
    toggle = q(".customize");
  let selected = 0;
  function replay() {
    const [ar] = groups[selected];
    q(".caption").innerHTML =
      `<h3 aria-label="${ar}">${animateText(ar)}</h3><a href="#${catalog[selected].key}">${english ? "Explore sector" : "استكشف القطاع"} ${tr("←")}</a>`;
  }
  function style(key, i) {
    section.dataset[key] = i;
    settings
      .querySelectorAll("[data-" + key + "]")
      .forEach((el, n) => el.setAttribute("aria-pressed", i === n));
    localStorage["aekr-" + key] = i;
    replay();
  }
  style("layout", Number(localStorage["aekr-layout"] || 0));
  style("motion", Number(localStorage["aekr-motion"] || 0));
  toggle.onclick = () => {
    settings.hidden = !settings.hidden;
    toggle.setAttribute("aria-expanded", !settings.hidden);
    toggle.textContent = settings.hidden
      ? `${tr("تغيير التصميم والحركة")}　＋`
      : `${tr("إغلاق الخيارات")}　−`;
  };
  settings.onclick = (e) => {
    for (const key of ["layout", "motion"])
      if (key in e.target.dataset) style(key, +e.target.dataset[key]);
  };
  function select(n) {
    selected = n;
    section.dataset.selected = n;
    section.style.setProperty(
      "--feature",
      "url(/platforms/" + catalog[n].key + ".webp)",
    );
    choose(n);
    replay();
  }
  const routes = catalog.map((c) => c.key);
  select(
    routes.includes(sessionStorage.lastSector)
      ? routes.indexOf(sessionStorage.lastSector)
      : routes.indexOf("blood"),
  );
  q(".groups").onclick = (e) => {
    const card = e.target.closest("[data-group]");
    if (card) {
      sessionStorage.lastSector = routes[+card.dataset.group];
      location.hash = sessionStorage.lastSector;
    }
  };
}

