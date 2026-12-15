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
      return this.router.handle({
        path,
        method: request.method,
        headers: { authorization: request.headers.get("authorization") },
        body,
      });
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
async function handle(r, env) {
  const url = new URL(r.url);
  if (
    r.method === "POST" &&
    r.headers.get("origin") &&
    r.headers.get("origin") !== url.origin
  )
    return new Response("Forbidden", { status: 403 });
  if (url.pathname === "/unlock" && r.method === "POST") {
    const code = String((await r.formData()).get("code") || "");
    if (authorized(code))
      return new Response(null, {
        status: 303,
        headers: {
          Location: "/",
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
    return new Response(
      `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AEKR · Staging</title><style>body{font:18px/1.8 system-ui;color:#102945;background:#edf4fa;margin:12vh auto;width:min(88%,420px)}input,button{box-sizing:border-box;width:100%;padding:14px;border:1px solid #ccdae5;border-radius:12px;font:inherit;margin:6px 0}button{background:#ad123b;color:white;cursor:pointer}</style><h1>AEKR Group</h1><p>نسخة اختبار خاصة · استخدم بيانات وهمية فقط</p><form action="/unlock" method="post"><label>رمز المعاينة · Preview code<input type="password" required name="code" dir="ltr"></label><button>دخول · Open preview</button></form>${r.method === "POST" ? "رمز غير صحيح · Invalid code" : ""}</html>`,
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
