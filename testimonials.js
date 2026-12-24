import { english } from "./language.js";
import catalog from "./catalog.json";
import "./testimonials.css";
const t = (ar, en) => (english ? en : ar);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const sectorName = (key) => {
  const c = catalog.find((x) => x.key === key);
  return c ? (english ? "AEKR " + c.brand : c.brandAr) : "";
};
export const INTERVAL = 30000;

export function testimonialPanel(items, form) {
  const options = catalog
    .map((c) => `<option value="${c.key}">${esc(sectorName(c.key))}</option>`)
    .join("");
  return (
    `<h1>${t("تجارب العملاء", "Client stories")}</h1>
    <p>${t("تظهر التجارب المفعّلة في الصفحة الرئيسية، وتتبدّل كل 30 ثانية. استخدم صورًا وتجارب حقيقية بعد موافقة أصحابها.", "Active stories appear on the home page and rotate every 30 seconds. Use real photos and stories with their owners' consent.")}</p>` +
    form(
      "addTestimonial",
      `<label>${t("الاسم بالعربية", "Arabic name")}<input name="name_ar" required maxlength="90" dir="rtl"></label>
      <label>${t("الاسم بالإنجليزية", "English name")}<input name="name_en" required maxlength="90" dir="ltr"></label>
      <label>${t("المجال", "Sector")}<select name="sector" required><option value="">${t("اختر المجال", "Choose a sector")}</option>${options}</select></label>
      <label>${t("التجربة بالعربية", "Arabic story")}<textarea name="quote_ar" required minlength="40" maxlength="600" rows="4" dir="rtl"></textarea></label>
      <label>${t("التجربة بالإنجليزية", "English story")}<textarea name="quote_en" required minlength="40" maxlength="700" rows="4" dir="ltr"></textarea></label>
      <label>${t("صورة صاحب التجربة", "Client photo")}
      <input required type="file" accept="image/*"></label>
      <div class="storySample" aria-live="polite"></div>
      <label class="permission"><input type="checkbox" required>${t("أقر بأن التجربة حقيقية وأن صاحبها وافق على نشر اسمه وصورته", "I confirm this story is real and its owner consented to publishing their name and photo")}</label>
      <p class="formError" role="alert"></p>`,
      t("إضافة التجربة", "Add story"),
    ) +
    (items.length
      ? items
          .map(
            (s) =>
              `<div class="storyRow${s.active ? "" : " off"}"><img width="72" height="72" src="${esc(s.image)}" alt=""><div><b>${esc(s.name_ar)} · ${esc(s.name_en)}</b><small>${esc(sectorName(s.sector))}${s.active ? "" : " · " + t("مخفية", "Hidden")}</small><p>${esc(english ? s.quote_en : s.quote_ar)}</p></div>` +
              form("toggleTestimonial", "", s.active ? t("إخفاء", "Hide") : t("إظهار", "Show"), s.id) +
              form("deleteTestimonial", "", t("حذف", "Remove"), s.id) +
              "</div>",
          )
          .join("")
      : `<p class="empty">${t("لا توجد تجارب بعد. لن يظهر القسم في الرئيسية حتى تضيف تجربة.", "No stories yet. The home section stays hidden until you add one.")}</p>`)
  );
}

// Square-crops and compresses the photo in the browser so the API only stores a small JPEG.
export async function preparePhoto(form) {
  const file = form.querySelector("[type=file]").files[0];
  if (!file) throw Error(t("اختر صورة صاحب التجربة.", "Choose the client's photo."));
  if (file.size > 31457280) throw Error(t("الصورة أكبر من ٣٠ ميجابايت. اختر صورة أصغر.", "The photo is over 30 MB. Choose a smaller one."));
  // Phones may send HEIC or other formats; anything the browser can decode is accepted,
  // then re-encoded here as a small JPEG.
  const img = await createImageBitmap(file).catch(() => {
    throw Error(t("تعذر فتح هذه الصورة. صوّرها أو احفظها بصيغة JPG ثم أعد المحاولة.", "This photo could not be opened. Save it as JPG and try again."));
  });
  const side = Math.min(img.width, img.height),
    size = Math.min(480, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  // Keep faces: centre horizontally, bias towards the top for portrait photos.
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 4, side, side, 0, 0, size, size);
  img.close();
  for (const q of [0.86, 0.78, 0.68, 0.58]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= 230000) return url;
  }
  throw Error(t("اختر صورة أصغر.", "Choose a smaller image."));
}
export async function photoPreview({ target }) {
  const f = target.closest('form[data-act="addTestimonial"]');
  if (!f || !target.matches("[type=file]")) return;
  const sample = f.querySelector(".storySample");
  try {
    const img = new Image();
    img.src = await preparePhoto(f);
    sample.replaceChildren(img);
  } catch (e) {
    sample.textContent = e.message;
  }
}

export const testimonialShell = () =>
  `<section class="clientStories" hidden aria-roledescription="carousel" aria-label="${t("تجارب العملاء", "Client stories")}">
  <div class="storiesHead"><div><b class="tag">${t("تجارب العملاء", "Client stories")}</b><h2>${t("قصص من عملائنا", "In our clients' words")}</h2></div>
  <div class="storyControls"><button type="button" data-step="-1" aria-label="${t("السابق", "Previous")}">${english ? "‹" : "›"}</button><button type="button" class="storyPause"></button><button type="button" data-step="1" aria-label="${t("التالي", "Next")}">${english ? "›" : "‹"}</button></div></div>
  <div class="storyStage" aria-live="polite"></div><div class="storyDots"></div></section>`;

function media(s) {
  // A video can be attached later; it replaces the photo when present.
  if (s.video && /^https:\/\//.test(s.video))
    return `<video src="${esc(s.video)}" poster="${esc(s.image)}" controls preload="none" playsinline></video>`;
  return `<img src="${esc(s.image)}" alt="${esc(english ? s.name_en : s.name_ar)}" loading="lazy">`;
}

export function testimonialSlider(section, items) {
  if (!section || !items.length) return;
  section.hidden = false;
  const stage = section.querySelector(".storyStage"),
    dots = section.querySelector(".storyDots"),
    pause = section.querySelector(".storyPause");
  section.querySelector(".storyControls").hidden = items.length < 2;
  dots.innerHTML =
    items.length > 1
      ? items.map((s, i) => `<button type="button" aria-label="${i + 1} / ${items.length}"></button>`).join("")
      : "";
  let current = 0,
    timer,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function show(n) {
    current = (n + items.length) % items.length;
    const s = items[current];
    stage.innerHTML = `<figure class="clientStory"><div class="storyMedia">${media(s)}</div>
      <blockquote><p>${esc(english ? s.quote_en : s.quote_ar)}</p>
      <figcaption><strong>${esc(english ? s.name_en : s.name_ar)}</strong><span>${esc(sectorName(s.sector))}</span></figcaption></blockquote></figure>`;
    dots.querySelectorAll("button").forEach((d, i) => d.setAttribute("aria-current", i === current));
  }
  function run() {
    clearInterval(timer);
    pause.textContent = paused ? t("تشغيل", "Play") : t("إيقاف مؤقت", "Pause");
    if (!paused && items.length > 1)
      timer = setInterval(() => {
        if (!section.isConnected) return clearInterval(timer);
        if (!document.hidden && !section.matches(":hover,:focus-within") && ![...stage.querySelectorAll("video")].some((v) => !v.paused))
          show(current + 1);
      }, INTERVAL);
  }
  section.querySelectorAll("[data-step]").forEach(
    (b) => (b.onclick = () => (show(current + Number(b.dataset.step)), run())),
  );
  dots.querySelectorAll("button").forEach((b, i) => (b.onclick = () => (show(i), run())));
  pause.onclick = () => ((paused = !paused), run());
  show(0);
  run();
}
