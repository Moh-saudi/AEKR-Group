// Talks to the same server as the site and the console. In a store build the
// server's address is set by VITE_API_ORIGIN; on the site it is the same origin.
const origin = import.meta.env.VITE_API_ORIGIN || "";
export const site = origin || location.origin;

export async function api(path, body, { timeout = 45000 } = {}) {
  let res;
  try {
    res = await fetch(origin + "/api/" + path, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw Object.assign(Error("offline"), { offline: true });
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data) return data;
  // The private preview ended: its page asks for the code, then returns here.
  if (data?.code === "preview_required") location.reload();
  throw Object.assign(Error(data?.error || ""), { status: res.status });
}

// Server messages are "Arabic / English", or Arabic only.
export function explain(e, en, t) {
  if (e.offline) return t("offline");
  const [ar, english] = String(e.message || "").split(" / ");
  if (en) return english || t("failed");
  return e.status && e.status < 500 && ar ? ar : t("failed");
}

const base64 = (blob) =>
  new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = fail;
    r.readAsDataURL(blob);
  });
const LIMIT = 1800000;
// Phone photos are several megabytes: shrink them so they send on a weak signal.
export async function prepare(file, t) {
  if (file.type === "application/pdf") {
    if (file.size > LIMIT) throw Error(t("fileBig"));
    return { data: await base64(file) };
  }
  if (!file.type.startsWith("image/")) throw Error(t("fileType"));
  const img = await createImageBitmap(file).catch(() => {
    throw Error(t("fileType"));
  });
  let side = 2000;
  for (const quality of [0.85, 0.75, 0.65, 0.55]) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", quality));
    if (blob && blob.size <= LIMIT) {
      img.close();
      const data = await base64(blob);
      return { data, preview: "data:image/jpeg;base64," + data };
    }
    side *= 0.8;
  }
  throw Error(t("fileBig"));
}
