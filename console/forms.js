// Form pieces and file preparation for the console. Pure helpers: no global DOM.
export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const field = (name, label, attrs = "", hint = "") =>
  `<label class="field"><span>${label}</span><input name="${name}" ${attrs}>${hint ? `<small>${hint}</small>` : ""}</label>`;
export const area = (name, label, attrs = "", value = "", hint = "") =>
  `<label class="field"><span>${label}</span><textarea name="${name}" ${attrs}>${esc(value)}</textarea>${hint ? `<small>${hint}</small>` : ""}</label>`;
// Options as an object, or as [value, label] pairs when order matters (numeric ids).
export const select = (name, label, options, selected = "", attrs = "required") =>
  `<label class="field"><span>${label}</span><select name="${name}" ${attrs}>${(Array.isArray(options) ? options : Object.entries(options))
    .map(([v, l]) => `<option value="${esc(v)}" ${String(selected) === String(v) ? "selected" : ""}>${esc(l)}</option>`)
    .join("")}</select></label>`;
export const hidden = (name, value) => `<input type="hidden" name="${name}" value="${esc(value)}">`;

// A form that lives in a sheet. data-reopen keeps the sheet open (refreshed) after saving.
export function sheetForm(act, title, body, submit, { id = 0, version = "", note = "", reopen = "", danger = false } = {}) {
  return `<h2 id="sheetTitle">${title}</h2>${note ? `<p class="sheetNote">${note}</p>` : ""}
    <form class="sheetForm" data-form="${act}" data-id="${id}" data-version="${esc(version)}"${reopen ? ` data-reopen="${reopen}"` : ""}>${body}
    <div class="formEnd"><p class="formError" role="alert"></p><div class="sheetActions"><button class="${danger ? "destructiveButton" : "primary"}">${submit}</button></div></div></form>`;
}
// A compact form inside a detail sheet (one action, a few fields).
export function inlineForm(act, body, submit, { id = 0, version = "", reopen = "", tone = "secondary", confirm = "" } = {}) {
  return `<form class="inlineForm" data-form="${act}" data-id="${id}" data-version="${esc(version)}"${reopen ? ` data-reopen="${reopen}"` : ""}${confirm ? ` data-confirm="${esc(confirm)}"` : ""}>${body}<button class="${tone}">${submit}</button></form>`;
}

export function password() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, (b) => abc[b % abc.length])
    .join("")
    .replace(/(.{6})(?=.)/g, "$1-");
}

// Square-crops and compresses a portrait so the API stores a small JPEG.
export async function preparePhoto(file, t) {
  if (!file) throw Error(t("اختر صورة صاحب التجربة.", "Choose the client's photo."));
  if (file.size > 31457280) throw Error(t("الصورة أكبر من ٣٠ ميجابايت.", "The photo is over 30 MB."));
  const img = await createImageBitmap(file).catch(() => {
    throw Error(t("تعذر فتح هذه الصورة. احفظها بصيغة JPG وأعد المحاولة.", "This photo could not be opened. Save it as JPG and try again."));
  });
  const side = Math.min(img.width, img.height),
    size = Math.min(480, side);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 4, side, side, 0, 0, size, size);
  img.close();
  for (const q of [0.86, 0.78, 0.68, 0.58]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= 230000) return url;
  }
  throw Error(t("اختر صورة أصغر.", "Choose a smaller image."));
}

// Scales a partner logo and optionally turns its white background transparent.
export async function prepareLogo(file, clear, t) {
  const error = Error(t("اختر صورة PNG أو WebP أو JPG حتى ٥ ميجابايت.", "Choose a PNG, WebP or JPG up to 5 MB."));
  if (!file || file.size > 5242880 || !["image/png", "image/webp", "image/jpeg"].includes(file.type)) throw error;
  const img = await createImageBitmap(file).catch(() => {
    throw error;
  });
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  const scale = Math.min(1, 400 / img.width, 180 / img.height);
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  if (clear) {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height),
      d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const min = Math.min(d[i], d[i + 1], d[i + 2]);
      if (min > 230) d[i + 3] *= Math.max(0, (250 - min) / 20);
    }
    ctx.putImageData(pixels, 0, 0);
  }
  const image = canvas.toDataURL();
  if (image.length > 160000) throw Error(t("اختر شعارًا أصغر.", "Choose a smaller logo."));
  return image;
}

// Base64 of an attachment for a blood case (image or PDF, max 3 MB).
export async function encodeFile(file, t) {
  if (!file) throw Error(t("اختر ملفًا.", "Choose a file."));
  if (file.size > 3145728) throw Error(t("حجم الملف كبير (الحد ٣ ميجابايت).", "File too large (3 MB max)."));
  return new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).split(",")[1]);
    reader.onerror = fail;
    reader.readAsDataURL(file);
  });
}
