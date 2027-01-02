import { previewPage } from "./preview.mjs";
import { DurableObject } from "cloudflare:workers";
import { createHash } from "node:crypto";
import { registerAPI } from "./api.mjs";
import hashes from "./preview-hashes.json";

function database(storage) {
  const sql = storage.sql;
  return {
    transactionSync: (fn) => storage.transactionSync(fn),
    exec(text) {
      sql.exec(text.replace(/PRAGMA [^;]+;/g, ""));
    },
    prepare(query) {
      const execute = (...params) =>
        sql
          .exec(
            query,
            ...params.map((p) =>
              ArrayBuffer.isView(p)
                ? p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength)
                : p,
            ),
          )
          .toArray();
      return {
        get: (...p) => execute(...p)[0],
        all: execute,
        run(...p) {
          execute(...p);
          return sql
            .exec(
              "SELECT changes() changes, last_insert_rowid() lastInsertRowid",
            )
            .one();
        },
      };
    },
  };
}
function routes() {
  const handlers = new Map(),
    middleware = [];
  function add(method, paths, chain) {
    for (const path of [paths].flat())
      handlers.set(method + path, [...middleware, ...chain]);
  }
  return {
    use: (_, fn) => middleware.push(fn),
    get: (path, ...chain) => add("GET", path, chain),
    post: (path, ...chain) => add("POST", path, chain),
    handle(req) {
      const chain = handlers.get(req.method + req.path);
      if (!chain) return Response.json({ error: "Not found" }, { status: 404 });
      let response;
      const res = { json: (data) => (response = Response.json(data)) };
      let cursor = 0;
      function next() {
        chain[cursor++](req, res, next);
      }
      next();
      return response;
    },
  };
}
export class PreviewDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const db = database(ctx.storage);
    this.router = routes();
    this.rates = new Map();
    registerAPI(this.router, db, () => (_req, _res, next) => next());
    db.prepare(
      "INSERT INTO users(name,email,password,role) SELECT ?,?,?,'admin' WHERE NOT EXISTS (SELECT 1 FROM users)",
    ).run("AEKR Staging", "admin@aekr.test", hashes.admin);
    // Recovery: apply each new bootstrap admin verifier once, then leave UI password changes alone.
    db.exec("CREATE TABLE IF NOT EXISTS bootstrap_applied(verifier TEXT PRIMARY KEY)");
    if (!db.prepare("SELECT 1 FROM bootstrap_applied WHERE verifier=?").get(hashes.admin)) {
      const up = db.prepare("UPDATE users SET password=?,role='admin',active=1 WHERE email='admin@aekr.test'").run(hashes.admin);
      if (!up.changes)
        db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')").run("AEKR Staging", "admin@aekr.test", hashes.admin);
      db.prepare("DELETE FROM sessions WHERE uid=(SELECT id FROM users WHERE email='admin@aekr.test')").run();
      db.prepare("INSERT INTO bootstrap_applied(verifier) VALUES(?)").run(hashes.admin);
    }
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const key = request.headers.get("cf-connecting-ip") || "local";
    const now = Date.now();
    if (request.method === "POST") {
      for (const [ip, x] of this.rates) if (x.end < now) this.rates.delete(ip);
      const count = this.rates.get(key) || { end: now + 60000, n: 0 };
      this.rates.set(key, count);
      if (++count.n > 60)
        return Response.json({ error: "حاول بعد دقيقة" }, { status: 429 });
    }
    try {
      const body = request.method === "POST" ? await request.json() : {};
      if (
        [body.file, ...Object.values(body.files || {})].some(
          (x) => typeof x === "string" && x.length > 2400000,
        )
      )
        return Response.json(
          { error: "حد الملف التجريبي 1.8 MB" },
          { status: 413 },
        );
      const result = this.router.handle({
        path,
        method: request.method,
        headers: { authorization: request.headers.get("authorization") },
        body,
      });
      result.headers.set("X-AEKR-API", "partners-v1");
      return result;
    } catch (e) {
      if (!e.status) console.error(e.message.slice(0, 80));
      return Response.json(
        { error: e.status ? e.message : "Request failed" },
        { status: e.status || 500 },
      );
    }
  }
}
function authorized(code) {
  return (
    !!code && createHash("sha256").update(code).digest("hex") === hashes.gate
  );
}
// The preview code is for the website. The installed app opens straight away and
// reaches only what a client uses; signing in and staff data stay behind the code.
const appOrigins = ["https://localhost", "capacitor://localhost"];
const appPaths = ["components", "whatsapp", "app", "chat", "receipt", "intake", "donate", "inquire", "places"].map((x) => "/api/" + x);
async function handle(r, env) {
  const url = new URL(r.url);
  const origin = r.headers.get("origin");
  if (appOrigins.includes(origin) && appPaths.includes(url.pathname)) {
    const answer = r.method === "OPTIONS" ? new Response(null, { status: 204 }) : await env.DB.getByName("staging").fetch(r);
    const open = new Response(answer.body, answer);
    open.headers.set("Access-Control-Allow-Origin", origin);
    open.headers.set("Access-Control-Allow-Headers", "Content-Type");
    open.headers.set("Vary", "Origin");
    return open;
  }
  if (
    r.method === "POST" &&
    r.headers.get("origin") &&
    r.headers.get("origin") !== url.origin
  )
    return url.pathname === "/unlock"
      ? new Response(null, {
          status: 303,
          headers: { Location: url.searchParams.get("lang") === "en" ? "/?lang=en&access=blocked" : "/?access=blocked" },
        })
      : new Response("Forbidden", { status: 403 });
  if (r.method === "GET" && ["/mark.svg", "/logo.webp", "/logo.png", "/favicon-32.png", "/favicon-64.png", "/apple-touch-icon.png", "/social/whatsapp.svg", "/preview/mesk-vlab.png", "/preview/request.js"].includes(url.pathname)) return env.ASSETS.fetch(r);
  if (url.pathname === "/unlock" && r.method === "POST") {
    const code = String((await r.formData()).get("code") || "");
    if (authorized(code))
      return new Response(null, {
        status: 303,
        headers: {
          Location: { new: "/#new", app: "/app" }[url.searchParams.get("next")] || "/",
          "Set-Cookie":
            "__Host-aekr=" +
            code +
            "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800",
        },
      });
  }
  if (
    !authorized(
      r.headers.get("cookie")?.match(/(?:^|; *)__Host-aekr=([\w-]+)/)?.[1],
    )
  ) {
    if (url.pathname.startsWith("/api/"))
      return Response.json({
        code: "preview_required",
        error: "انتهت جلسة المعاينة. حدّث الصفحة من المتصفح وأدخل رمز المعاينة للمتابعة. / Preview expired. Reload the page and enter the preview code.",
      }, { status: 401 });
    return new Response(
      previewPage(
        url.searchParams.get("lang") === "en",
        url.pathname === "/unlock" && r.method === "POST"
          ? "invalid"
          : url.searchParams.get("access") === "blocked" ? "blocked" : null,
        url.pathname.startsWith("/app") || url.searchParams.get("next") === "app",
      ),
      { status: 401, headers: { "Content-Type": "text/html;charset=utf-8" } },
    );
  }
  if (url.pathname.startsWith("/api/"))
    return env.DB.getByName("staging").fetch(r);
  return env.ASSETS.fetch(r);
}
export default {
  async fetch(r, env) {
    const result = await handle(r, env);
    const response = new Response(result.body, result);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'",
    );
    return response;
  },
};
