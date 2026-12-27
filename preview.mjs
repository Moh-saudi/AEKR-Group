export function previewPage(en, error, toApp) {

  const t = (ar, english) => en ? english : ar;
  const message = error === "blocked"
    ? t("تعذّر التحقق من طلب الدخول. افتح الموقع في متصفحك وحاول مجددًا.", "We couldn’t verify your request. Open the site in your browser and try again.")
    : t("رمز الدخول غير صحيح. راجع الرمز وحاول مجددًا.", "Incorrect access code. Check your code and try again.");
  const lang = t("ar","en");
  return `<!doctype html>
<html lang="${lang}" dir="${t("rtl","ltr")}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="same-origin">
<title>AEKR · Staging</title>
<link rel="icon" type="image/png" href="/favicon-32.png">
<script defer src="/preview/request.js"></script>
<style>
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at top,#fff,#edf3f8);color:#102945;font:16px/1.65 "Segoe UI",Tahoma,Arial,sans-serif;min-height:100svh;display:grid;place-items:center;padding:5vw}
main{display:grid;grid-template-columns:1fr 1.08fr;width:min(100%,1000px);background:white;box-shadow:0 22px 65px #0c284313;border-radius:28px;overflow:hidden}
header,section{padding:clamp(30px,4vw,60px)}
header{display:flex;flex-direction:column;justify-content:space-between;gap:42px;background:radial-gradient(circle at 0% 80%,#155378,transparent 60%),#102945;color:white;position:relative;isolation:isolate;overflow:hidden}
header:before{content:"";position:absolute;inset:auto -170px -230px auto;width:450px;height:450px;border-radius:50%;border:1px solid #ffffff20;box-shadow:0 0 0 36px #ffffff07,0 0 0 76px #ffffff06,0 0 0 125px #ffffff04;z-index:-1}
nav,b,button,summary{display:flex;align-items:center;gap:10px}
nav{justify-content:space-between}
b{font:700 21px Arial}
nav a{color:white;text-decoration:none;border:1px solid #ffffff50;border-radius:22px;padding:5px 15px;font-size:14px}
h1,h2,p{margin:0}
h1{font-size:clamp(30px,3vw,43px);line-height:1.35;margin:12px 0}
h2{font-size:27px}
small{color:#ffbac8;font-weight:bold}
header p{color:#d2e3ef}
section{align-self:center}
p{color:#52677c;margin:6px 0 16px}
footer{font-size:14px;color:#e0ebf4}
footer img{display:block;background:white;border-radius:10px;width:205px;max-width:100%;padding:0 12px;margin:0 0 12px}
label{display:block;font-weight:600;font-size:15px;margin-top:12px}
input,button,summary{font:inherit;width:100%;border-radius:12px;padding:12px 15px;min-height:50px}
input{border:1px solid #c7d4df;margin-top:5px;color:inherit;background:#fafcfe}
button,summary{cursor:pointer;justify-content:center;font-weight:600}
button{margin-top:16px;color:white;background:#b61440;border:0}
button:hover{filter:brightness(.92)}
details{margin-top:24px;padding-top:22px;border-top:1px solid #dfe8ef}
summary{color:#076747;background:#ebfaf2;list-style:none}
summary::-webkit-details-marker{display:none}
summary:after{content:"+";margin-inline-start:auto}
details[open] summary:after{content:"−"}
details button{background:#087450}
aside{text-align:center;margin-top:12px;color:#536a7b;font-size:14px}
[role=alert]{margin-top:12px;padding:12px 15px;border-inline-start:4px solid #b61440;border-radius:8px;background:#fff2f5;color:#85102f;font-size:15px}
[role=alert] strong{display:block}
[role=alert] a{color:inherit;font-weight:600;text-underline-offset:3px}
details{scroll-margin-top:18px}
:focus-visible{outline:3px solid #439ddd;outline-offset:3px}
@media(max-width:760px){body{padding:14px}main{grid-template-columns:100%;max-width:490px;border-radius:20px}header,section{padding:23px;gap:18px}header p{margin-bottom:0}footer img{width:153px;margin-bottom:6px}footer{font-size:13px}h1{margin:4px 0;font-size:28px}h2{font-size:23px}input{font-size:16px}}
</style>
<main>
<header>
<nav><b dir="ltr" style="display:inline-flex;padding:6px 10px;border-radius:12px;background:#fff"><img src="/logo.webp" style="display:block;height:44px;width:auto" alt="${t("أيكر جروب","AEKR Group")}"></b><a href="/?lang=${t("en","ar")}" lang="${t("en","ar")}">${t("English","العربية")}</a></nav>
<div><small>${t("معاينة خاصة","Private preview")}</small>
<h1>${t("الموقع تحت الإنشاء","Site under construction")}</h1>
<p>${t("نعمل على تجهيز منصة أيكر جروب. يمكنك استكشاف النسخة الحالية قبل الإطلاق باستخدام رمز الدخول.","We’re preparing the AEKR Group platform for launch. Use your access code to explore the current version.")}</p></div>
<footer><img src="/preview/mesk-vlab.png" alt="Mesk | vlab AI">
${t("تتولى مسك وVlab AI في قطر تصميم تجربة المستخدم وتطوير موقع المجموعة وتطبيقات الهاتف.","Mesk and Vlab AI in Qatar design the user experience and develop the group’s website and mobile apps.")}</footer>
</header>
<section>
<h2>${t("دخول المعاينة","Open preview")}</h2>
<p>${t("للاختبار فقط. رجاءً لا تُدخل بيانات مرضى حقيقية.","For testing only. Please use fictional patient data.")}</p>
<form method="post" action="/unlock?lang=${lang}${toApp ? "&next=app" : ""}">
<label>${t("رمز الدخول","Access code")}<input type="password" required name="code" dir="ltr" autocomplete="current-password" ${error ? 'aria-describedby="access-error"' : ""}></label>
${error ? `<div role="alert" id="access-error"><strong>${message}</strong><a href="#contact">${t("تواصل مع الإدارة عبر واتساب للحصول على رمز الدخول","Contact management on WhatsApp for an access code")}</a></div>` : ""}
<button>${t("دخول الموقع","Enter site")}</button></form>
<details id="contact" ${error ? "open" : ""}>
<summary><img width="24" src="/social/whatsapp.svg" alt="">${t("تواصل مع الإدارة عبر واتساب","Contact management via WhatsApp")}</summary>
<form id="request" method="post">
<label>${t("الاسم الكامل","Full name")}<input required autocomplete="name" maxlength="80" id="person" pattern=".*\\S.*"></label>
<label>${t("رقم الهاتف مع كود الدولة","Phone with country code")}<input required type="tel" autocomplete="tel" dir="ltr" maxlength="22" id="phone"></label>
<label>${t("جهة العمل (اختياري)","Organization (optional)")}<input autocomplete="organization" maxlength="90" id="company"></label>
<p>${t("ستفتح الرسالة في واتساب لمراجعتها وإرسالها بنفسك.","Review and send your message in WhatsApp.")}</p>
<button><img width="23" src="/social/whatsapp.svg" alt="">${t("متابعة إلى واتساب","Continue to WhatsApp")}</button>
</form></details>
<aside>${t("لطلب الرمز","Access requests")} · <bdi dir="ltr">+20 120 898 3666</bdi></aside>
</section></main></html>`;
}
