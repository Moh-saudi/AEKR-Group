import catalog from "./catalog.json";
import { english, tr } from "./language.js";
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
export function services(groups, icon) {
  return `<div id="services">
<div class="serviceHead"><h2>${tr("خدماتنا")}</h2><button class="customize" aria-expanded="false" aria-controls="settings">${tr("تغيير التصميم والحركة")}　＋</button></div>
<div id="settings" hidden><div><b>${tr("التصميم")}</b>${options(layouts, "layout")}</div><div><b>${tr("حركة النص")}</b>${options(motions, "motion")}</div><small>${tr("اختيارك محفوظ على هذا الجهاز فقط")}</small></div>
<div class="groups">${groups.map(([ar, , i], n) => `<button data-group="${n}" aria-label="${ar}"><div class="shot" style="background-image:url(/platforms/${catalog[n].key}.webp)"></div><div class="symbol">${icon(i)}</div><strong>${ar.split(" ").map((word,index)=>`<span style="--i:${index}">${word}</span>`).join(" ")}</strong><small>${catalog[n].items.length} ${english ? "services" : "خدمات"}</small></button>`).join("")}</div>
</div>`;
}
export function setup(root) {
  const section = root.querySelector("#services"),
    q = (s) => section.querySelector(s);
  const settings = q("#settings"),
    toggle = q(".customize");
  function style(key, i) {
    section.dataset[key] = i;
    settings
      .querySelectorAll("[data-" + key + "]")
      .forEach((el, n) => el.setAttribute("aria-pressed", i === n));
    localStorage["aekr-" + key] = i;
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
  q(".groups").onclick = (event) => {
    const card = event.target.closest("[data-group]");
    if (card) location.hash = catalog[card.dataset.group].key;
  };
}
