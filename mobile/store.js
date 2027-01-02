// What the app remembers on this phone: language, whether the introduction was
// seen, the keys that open this phone's requests, and an unfinished request.
const read = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("aekr-app-" + k)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    if (v === null) localStorage.removeItem("aekr-app-" + k);
    else localStorage.setItem("aekr-app-" + k, JSON.stringify(v));
  } catch {} // Storage can be full or blocked; the app still works for this visit.
};

export const language = {
  get: () => read("language", null) || ((navigator.language || "").toLowerCase().startsWith("ar") ? "ar" : "en"),
  set: (v) => write("language", v),
};
export const started = { get: () => read("started", false), set: () => write("started", true) };

// [{ id, key }] sent from here, or { id, phone } looked up by number.
export const saved = {
  all: () => read("requests", []),
  get: (id) => saved.all().find((r) => r.id === Number(id)),
  add(r) {
    const old = saved.get(r.id);
    write("requests", [{ ...r, ...(old?.key ? old : {}) }, ...saved.all().filter((x) => x.id !== r.id)].slice(0, 30));
  },
  remove: (id) => write("requests", saved.all().filter((x) => x.id !== id)),
  clear() {
    write("requests", null);
    write("cache", null);
    write("seen", null);
  },
};
// Last known answers, so the app opens with content even without a connection.
export const cache = { get: () => read("cache", {}), set: (v) => write("cache", v) };
// Hospitals and centers, kept so their numbers open without a connection.
export const nearby = { get: () => read("places", null), set: (v) => write("places", v) };
export const area = { get: () => read("area", ""), set: (v) => write("area", v) };
export const seen = { get: () => read("seen", { events: 0, chats: {} }), set: (v) => write("seen", v) };

// Taking a photo can make Android close the app, so the draft survives a day.
const DAY = 86400000;
export const draft = {
  get() {
    const d = read("draft", null);
    return d && Date.now() - d.at < DAY ? d : null;
  },
  set: (d) => write("draft", { ...d, at: Date.now() }),
  clear: () => write("draft", null),
};
export const hex = (bytes) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
