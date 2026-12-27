import { registerAPI, email } from "./api.mjs";
import express from "express";
import helmet from "helmet";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";

function check(ok, message = "بيانات غير صالحة", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export function createApp({ folder = join(homedir(), ".aekr") } = {}) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, "group.sqlite"));
  const app = express();
  app.locals.db = db;
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          "connect-src": ["'self'"],
          "upgrade-insecure-requests": null,
        },
      },
      strictTransportSecurity: false,
    }),
  );
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      const origin = req.headers.origin;
      if (origin) {
        const origins = [
          "capacitor://localhost",
          "https://localhost",
          process.env.WEB_ORIGIN,
          "http://localhost:5187",
          "http://127.0.0.1:5187",
          "http://127.0.0.1:5190",
          "http://localhost:5190",
        ];
        if (!origins.includes(origin)) return res.sendStatus(403);
        res.set("Access-Control-Allow-Origin", origin).vary("Origin");
        res.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
        res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
        if (req.method === "OPTIONS") return res.sendStatus(204);
      }
      next();
    },
    (req, res, next) =>
      express.json({
        limit: ["/intake", "/action", "/chat"].includes(req.path) ? "9mb" : "32kb",
      })(req, res, next),
  );
  app.use(
    ["/api/login", "/api/register"],
    rateLimit({
      windowMs: 60000,
      limit: 20,
      message: { error: "حاول بعد دقيقة" },
    }),
  );
  registerAPI(app, db, (perMinute = 12) =>
    rateLimit({
      windowMs: 60000,
      limit: perMinute,
      keyGenerator: (req) =>
        req.me?.active ? "user:" + req.me.id : ipKeyGenerator(req.ip),
      message: { error: "حاول بعد دقيقة" },
    }),
  );
  app.use("/api", (req, res) => res.sendStatus(404));
  app.use(express.static("dist", { dotfiles: "deny", extensions: ["html"] }));
  app.use((err, req, res, next) => {
    if (err.message.includes("UNIQUE constraint"))
      return res
        .status(409)
        .json({ error: "البريد أو اسم المركز أو مرجع الدفع مسجل بالفعل" });
    if (!err.status) console.error(err.code);
    res.status(err.status || 500).json({
      error: err.status && !err.type ? err.message : "تعذر إتمام العملية",
    });
  });
  return app;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const app = createApp();
  if (process.argv[2] === "--first-admin") {
    const db = app.locals.db;
    const result = db
      .prepare(
        "UPDATE users SET role='admin' WHERE active=1 AND id=? AND email=? AND role='member' AND NOT EXISTS(SELECT 1 FROM users WHERE role='admin')",
      )
      .run(Number(process.argv[3]), email(process.argv[4]));
    check(result.changes === 1, "راجع رقم الحساب والبريد أو وجود مدير بالفعل");
    db.prepare("DELETE FROM sessions WHERE uid=?").run(Number(process.argv[3]));
    db.close();
    console.log("تم تعيين المدير. سجّل الدخول من جديد.");
  } else {
    check(!process.argv[2], "خيار تشغيل غير معروف");
    const port = Number(process.env.PORT || 5190);
    app.listen(port, "127.0.0.1", () =>
      console.log("AEKR http://127.0.0.1:" + port),
    );
  }
}
