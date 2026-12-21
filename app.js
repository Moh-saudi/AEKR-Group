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
import { spring, reducedMotion } from "./fluid.js";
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
  // A blood request is a focused task: the tab bar steps aside for its own actions.
  document.body.classList.toggle("focusFlow", page === "new");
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

// Steps slide in from the side they are heading to (forward = reading direction),
// starting from wherever the previous motion left them.
let stepSpring, stepEl;
export function enterStep(el, delta) {
  stepSpring?.stop();
  if (stepEl) stepEl.style.transform = stepEl.style.opacity = "";
  stepEl = el;
  if (reducedMotion() || !matchMedia("(max-width: 850px)").matches) return;
  const from = delta * (english ? 1 : -1) * 36;
  stepSpring = spring(
    (x) => {
      el.style.transform = x ? `translateX(${x}px)` : "";
      el.style.opacity = x ? String(1 - Math.min(0.6, Math.abs(x) / 60)) : "";
    },
    { damping: 1, response: 0.32 },
  );
  stepSpring.to(0, { from });
}
