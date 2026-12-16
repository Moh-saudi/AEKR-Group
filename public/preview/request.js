// Fragments are only visible to the browser. Preserve the request route across unlock.
const unlock = document.querySelector('form[action^="/unlock"]');
if (unlock && (location.hash === "#new" || new URLSearchParams(location.search).get("next") === "new")) {
  const target = new URL(unlock.action);
  target.searchParams.set("next", "new");
  unlock.action = target.href;
  document.querySelector("nav a").hash = "new";
}
const form = document.querySelector("#request");
const phone = form.querySelector("#phone");
const ar = document.documentElement.lang === "ar";
phone.addEventListener("input", () => phone.setCustomValidity(""));
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = form.querySelector("#person").value.trim();
  const company = form.querySelector("#company").value.trim();
  const number = phone.value.replace(/[٠-٩]/g, d => d.charCodeAt(0)-1632)
    .replace(/[ ()-]/g, "").replace(/^00/, "+");
  if (!/^\+?[1-9][0-9]{6,14}$/.test(number)) {
    phone.setCustomValidity(ar ? "أدخل رقم الهاتف مع كود الدولة." : "Include your country code.");
    phone.reportValidity();
    return;
  }
  const message = [
    ar ? "مرحبًا مسك وVlab AI، أود الحصول على رمز معاينة موقع AEKR Group." : "Hello Mesk and Vlab AI, I’d like an access code for the AEKR Group preview.",
    (ar ? "الاسم: " : "Name: ") + name,
    (ar ? "الهاتف: " : "Phone: ") + number,
    company && (ar ? "جهة العمل: " : "Organization: ") + company
  ].filter(Boolean).join("\n");
  window.open("https://wa.me/97470542458?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
});

document.querySelector("#access-error a")?.addEventListener("click", () => {
  document.querySelector("#contact").open = true;
  form.querySelector("#person").focus({ preventScroll: true });
});
