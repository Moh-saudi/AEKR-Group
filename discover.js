import { english, tr } from "./language.js";
import dictionary from "./translations.json";
import catalog from "./catalog.json";
import { Search, ClipboardList, Droplet, HeartPulse, createElement } from "lucide";
import "./discover.css";
const t = (ar, en) => (english ? en : ar);
const svg = (i) => createElement(i).outerHTML;
const arrow = t("←", "→");
export function shortcuts() {
  return `<div class="quickAccess">
 <label>${svg(Search)}<input type="search" aria-label="${t("ابحث في كل الخدمات", "Search all services")}" placeholder="${t("ابحث عن خدمة", "Find a service")}"></label>
 <a href="#new">${svg(Droplet)} ${t("طلب تنسيق دم", "Request blood")}</a>
 <button type="button" class="donateSoon" disabled aria-disabled="true">${svg(HeartPulse)} ${t("التبرع بالدم", "Donate blood")}<small>${t("قريبًا", "Coming soon")}</small></button>
 <a href="#track">${svg(ClipboardList)} ${tr("طلباتي")}</a>
 </div><div class="matches" hidden aria-live="polite"></div>`;
}
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|ـ/gu, "")
    .trim();
export function bindLookup(root) {
  const input = root.querySelector(".quickAccess input"),
    list = root.querySelector(".matches");
  const entries = catalog.flatMap((c) =>
    c.items.map(({ id, label, detail }) => ({
      text: norm(
        [
          label,
          detail,
          c.name,
          dictionary[label],
          dictionary[detail],
          dictionary[c.name],
          c.brand,
          id === 38 ? "طلب دم طلب الدم request blood blood request" : "",
        ].join(" "),
      ),
      html: `<a href="#${c.key}" data-result="${id}"><img loading="lazy" alt="" src="/platforms/service-${id}.webp"><span>${id === 38 ? tr("طلب الدم") : tr(label)}<small>${tr(c.name)}</small></span>${arrow}</a>`,
    })),
  );
  input.oninput = () => {
    const query = norm(input.value);
    list.hidden = !query;
    list.innerHTML = query
      ? entries
          .filter((e) =>
            query.split(/\s+/).every((word) => e.text.includes(word)),
          )
          .map((e) => e.html)
          .join("") ||
        t(
          "لم نجد خدمة بهذا الاسم. جرّب كلمة أخرى.",
          "No services found. Try another word.",
        )
      : "";
  };
  input.onkeydown = (e) => {
    if (e.key === "Escape") {
      input.value = "";
      input.oninput();
    }
  };
  list.onclick = (e) => {
    const link = e.target.closest("[data-result]");
    if (link) sessionStorage.setItem("highlightService", link.dataset.result);
  };
}
export function highlights() {
  const steps = [
    t(
      "اختر نوع الدم أو المشتق والفصيلة والكمية دون تسجيل دخول.",
      "Select the component, blood group and quantity without signing in.",
    ),
    t(
      "أدخل اسم المستشفى والطبيب وبيانات التواصل.",
      "Enter hospital, doctor and contact details.",
    ),
    t(
      "احتفظ برقم الطلب لمتابعته مع فريق التنسيق.",
      "Keep your reference to follow up with the coordination team.",
    ),
  ];
  const questions = [
    [
      t("من يمكنه تقديم طلب دم؟", "Who can submit a blood request?"),
      t(
        "يمكن للمريض أو أحد أفراد أسرته تقديم الطلب دون حساب.",
        "Patients and family members can request without an account.",
      ),
    ],
    [
      t(
        "هل إرسال الطلب يضمن توافر الدم؟",
        "Does sending a request guarantee availability?",
      ),
      t(
        "يعتمد التوافر على ردّ المركز. يمكنك متابعة حالة طلبك برقم الطلب مع فريق التنسيق.",
        "Availability depends on the center’s response. Contact the team with your reference for updates.",
      ),
    ],
    [
      t("كيف أستفسر عن باقي الخدمات؟", "How do I ask about another service?"),
      t(
        "اختر القطاع ثم الخدمة. من زر التواصل مع الإدارة يمكنك فتح واتساب أو تسجيل استفسار بحسابك.",
        "Select a sector and service. Choose Contact management to open WhatsApp or send an inquiry from your account.",
      ),
    ],
    [
      t(
        "أين يصل الرد على الاستفسار المسجّل؟",
        "Where will I receive a reply to a submitted inquiry?",
      ),
      t(
        "تتواصل الإدارة معك عبر البريد الإلكتروني المرتبط بحسابك.",
        "Management will contact you at the email address linked to your account.",
      ),
    ],
  ];
  const contact = tr("تواصل مع الإدارة");
  return `<div class="bloodGuide">
 <img loading="lazy" src="/photos/blood.webp" alt="">
 <div><b>${t("تنسيق الدم ومشتقاته","AEKR BLOOD")}</b><h2>${t("كيف تنسّق طلب الدم؟", "How to request blood")}</h2>
 <ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol>
 <div class="guideLinks"><a href="#new">${t("ابدأ طلب الدم", "Start a request")} ${arrow}</a><a href="#track">${t("تابع طلبك", "Track your request")}</a></div></div></div>
 <div class="groupIntro"><div><b>${t("أيكر جروب","AEKR GROUP")}</b>
 <h2>${t("من نحن", "About us")}</h2>
 <p>${t("تجمع المجموعة ست منصات في مكان واحد. يمكنك تنسيق طلب دم ومتابعته، أو التواصل مع فريقنا بشأن الرعاية الطبية والسكن والسفر والتجارة ومشروعات الطاقة.", "AEKR brings six platforms together. Coordinate a blood request and follow its progress, or speak with our team about healthcare, housing, travel, commerce and energy projects.")}</p>
 <a href="#about">${t("تعرّف على المجموعة", "Meet AEKR Group")} ${arrow}</a></div>
 <img loading="lazy" src="/photos/about.webp" alt=""></div>
 <div class="homeFaq"><div><h2>${t("أسئلة شائعة", "Frequently asked questions")}</h2>
 <a href="#contact" data-service="${tr("استفسار عام")}"><img src="/social/whatsapp.svg" alt="" width="23" height="23">${contact}</a></div>
 <div>${questions.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div>`;
}
