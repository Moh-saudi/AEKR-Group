// Phone layer: a floating translucent tab bar within thumb reach, a material
// header that content scrolls under, and press feedback on touch-down.
import { english } from "./language.js";
import {
  createElement,
  House,
  LayoutGrid,
  Droplet,
  ClipboardList,
  CircleUserRound,
} from "lucide";
import "./app.css";

const t = (ar, en) => (english ? en : ar);
const icon = (i) => createElement(i, { "aria-hidden": "true" }).outerHTML;
const tabs = [
  ["home", House, t("الرئيسية", "Home")],
  ["services", LayoutGrid, t("خدماتنا", "Services")],
  ["new", Droplet, t("طلب دم", "Request")],
  ["track", ClipboardList, t("طلباتي", "My requests")],
  ["account", CircleUserRound, t("حسابي", "Account")],
];
const bar = document.createElement("nav");
bar.className = "tabBar";
bar.setAttribute("aria-label", t("التنقل الرئيسي", "Main navigation"));
bar.innerHTML = tabs
  .map(
    ([key, i, label]) =>
      `<a href="#${key}" data-tab="${key}"${key === "new" ? ' class="primary"' : ""}>${icon(i)}<span>${label}</span></a>`,
  )
  .join("");
document.body.append(bar);

const owners = {
  home: ["home", "about", "founder", ""],
  services: ["services", "tourism", "energy", "marketplace", "healthcare", "living", "blood"],
  new: ["new", "receipt"],
  track: ["track", "banks", "finance"],
  account: ["account", "login", "signup", "admin", "settings", "products", "partners", "testimonials", "contact"],
};
function mark() {
  const page = location.hash.slice(1).split("?")[0];
  for (const a of bar.children) {
    const on = owners[a.dataset.tab].includes(page);
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
addEventListener("hashchange", mark);
mark();

// The header only becomes a material once content actually slides under it.
const header = document.querySelector("header");
let ticking = false;
addEventListener(
  "scroll",
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      header.classList.toggle("scrolled", scrollY > 4);
      ticking = false;
    });
  },
  { passive: true },
);

// iOS Safari/WebView only applies :active styles when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });
