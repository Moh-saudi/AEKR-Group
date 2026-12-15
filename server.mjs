import { workflow } from "./workflow.mjs";
import { intake } from "./intake.mjs";
import { bloodCatalog } from "./blood-catalog.mjs";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";

const token = () => randomBytes(32).toString("hex");
const digest = (v) => createHash("sha256").update(v).digest("hex");
const hash = (pass, salt = token()) =>
  salt + ":" + scryptSync(pass, salt, 64).toString("hex");
function check(ok, message = "بيانات غير صالحة", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
function str(v, max = 90) {
  check(typeof v === "string" && v.trim() && v.length <= max);
  return v.trim();
}
function email(v) {
  const s = str(v, 150).toLowerCase();
  check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s), "راجع البريد الإلكتروني");
  return s;
}
function cents(v) {
  check(/^\d{1,7}(\.\d{1,2})?$/.test(String(v)), "راجع قيمة المبلغ");
  return Math.round(Number(v) * 100);
}
const roles = ["member", "coordinator", "bank", "finance", "admin"];
const denied = "لا تملك صلاحية هذا الإجراء";
export function createApp({ folder = join(homedir(), ".aekr") } = {}) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, "group.sqlite"));
  const all = (sql, ...a) => db.prepare(sql).all(...a),
    one = (sql, ...a) => db.prepare(sql).get(...a),
    run = (sql, ...a) => db.prepare(sql).run(...a);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS banks(id INTEGER PRIMARY KEY,name TEXT UNIQUE,city TEXT,contact TEXT,direction TEXT,fee INTEGER,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,password TEXT,role TEXT,bank INTEGER REFERENCES banks,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,uid INTEGER REFERENCES users,expires INTEGER);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,bank INTEGER REFERENCES banks,hospital TEXT,blood TEXT,units INTEGER,status TEXT,direction TEXT,fee INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP,version INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,amount INTEGER,method TEXT,ref TEXT COLLATE NOCASE,author INTEGER REFERENCES users,status TEXT DEFAULT 'pending',reviewer INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP,reviewed TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS refs ON payments(method,ref) WHERE status!='rejected';
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,payment INTEGER UNIQUE REFERENCES payments,debit TEXT,credit TEXT,amount INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS accrual ON ledger(oid) WHERE payment IS NULL;
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor INTEGER REFERENCES users,act TEXT,target INTEGER,detail TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS inquiries(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,service TEXT,done INTEGER DEFAULT 0,created TEXT DEFAULT CURRENT_TIMESTAMP);`);
  db.exec(
    "CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY,value TEXT NOT NULL);INSERT OR IGNORE INTO settings VALUES('whatsapp','201001242884')",
  );
  const contactNumber = () =>
    one("SELECT value FROM settings WHERE name='whatsapp'").value;

  function tx(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const v = fn();
      db.exec("COMMIT");
      return v;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const products = bloodCatalog({ db, all, one, run, tx, check, str });
  const userCols = "id,name,email,role,bank,active";
  const user = (id) => one("SELECT " + userCols + " FROM users WHERE id=?", id);
  const bank = (id) => one("SELECT * FROM banks WHERE id=?", id);
  const log = (id, act, target, detail = "") =>
    run(
      "INSERT INTO audit(actor,act,target,detail) VALUES(?,?,?,?)",
      id,
      act,
      target,
      detail,
    );
  function create(d, role) {
    check(roles.includes(role));
    const center = role === "bank" ? Number(d.bank) : null;
    if (role === "bank") check(bank(center)?.active, "اختر مركزًا نشطًا");
    check(
      typeof d.password === "string" &&
        d.password.length >= 12 &&
        d.password.length <= 128,
      "كلمة المرور من 12 إلى 128 حرفًا",
    );
    return run(
      "INSERT INTO users(name,email,password,role,bank) VALUES(?,?,?,?,?)",
      str(d.name),
      email(d.email),
      hash(d.password),
      role,
      center,
    ).lastInsertRowid;
  }
  const flow = workflow({ one, run, all, db, check, str, log });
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
        limit: ["/intake", "/action"].includes(req.path) ? "9mb" : "32kb",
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
  app.use("/api", (req, res, next) => {
    req.key = digest((req.headers.authorization || "").replace(/^Bearer /, ""));
    const session = one(
      "SELECT uid FROM sessions WHERE key=? AND expires>?",
      req.key,
      Date.now(),
    );
    if (session) req.me = user(session.uid);
    next();
  });
  app.get("/api/whatsapp", (req, res) => res.json({ number: contactNumber() }));

  intake({
    flow,
    app,
    db,
    one,
    run,
    tx,
    check,
    str,
    products,
    digest,
    contactNumber,
    log,
  });
  app.get("/api/me", (req, res) => res.json({ me: req.me || null }));
  app.post(["/api/login", "/api/register"], (req, res) =>
    res.json(
      tx(() => {
        const d = req.body || {};
        if (req.path.endsWith("register")) logRegister(create(d, "member"));
        function logRegister(id) {
          log(id, "register", id);
        }
        const u = one("SELECT * FROM users WHERE email=?", email(d.email));
        const pass = str(d.password, 128);
        const test = hash(d.password, u?.password.split(":")[0] || token());
        check(
          u?.active &&
            timingSafeEqual(Buffer.from(test), Buffer.from(u.password)),
          "بيانات الدخول غير صحيحة أو الحساب موقوف",
          401,
        );
        const key = token();
        run("DELETE FROM sessions WHERE expires<=?", Date.now());
        run(
          "INSERT INTO sessions VALUES(?,?,?)",
          digest(key),
          u.id,
          Date.now() + 12 * 3600000,
        );
        return { token: key, me: user(u.id) };
      }),
    ),
  );
  app.use("/api", (req, res, next) => {
    check(req.me?.active, "سجّل الدخول أولًا", 401);
    next();
  });
  app.get("/api/queue", (req, res) => {
    check(["admin", "coordinator"].includes(req.me.role), denied, 403);
    res.json(
      one(
        "SELECT count(*) n, max(id) latest FROM orders WHERE bank IS NULL AND status='waiting'",
      ),
    );
  });
  app.post("/api/document", (req, res) => {
    check(["admin", "coordinator"].includes(req.me.role), denied, 403);
    const file = one(
      "SELECT * FROM case_files WHERE id=?",
      Number(req.body.id),
    );
    check(file);
    log(req.me.id, "document", file.oid, "");
    res.json({
      mime: file.mime,
      data: Buffer.from(file.content).toString("base64"),
    });
  });
  app.get("/api/data", (req, res) => {
    const u = req.me,
      a = u.role === "admin",
      ops = a || u.role === "coordinator",
      fin = a || u.role === "finance",
      staff = u.role === "bank";
    const banks = fin
      ? all("SELECT * FROM banks")
      : all(
          "SELECT id,name,city,active FROM banks " +
            (staff ? "WHERE id=?" : ""),
          ...(staff ? [u.bank] : []),
        );
    const scope = ops
      ? ""
      : staff
        ? "WHERE bank=? AND EXISTS(SELECT 1 FROM banks WHERE id=? AND active=1)"
        : fin
          ? "WHERE status='done'"
          : "WHERE owner=?";
    const orders = all(
      "SELECT " +
        (fin
          ? "id,bank,status,fee,direction,created,version"
          : "id,bank,status,hospital,blood,units,created,version,owner") +
        (a ? ",hospital,blood,units,owner" : "") +
        (fin && !a ? "" : ",ar,en,variant_ar,variant_en,type_id") +
        (ops
          ? ",doctor,requester,relationship,phone,donors,lang,wa,consent"
          : "") +
        " FROM orders LEFT JOIN order_products ON oid=orders.id " +
        (ops ? " LEFT JOIN intake ON request_id=orders.id " : "") +
        scope +
        " ORDER BY id DESC",
      ...(ops || fin ? [] : staff ? [u.bank, u.bank] : [u.id]),
    );
    if (!fin || a) for (const o of orders) flow.read(o, ops, staff);
    else
      for (const o of orders)
        o.stage = one("SELECT stage FROM cases WHERE oid=?", o.id)?.stage;
    res.json({
      config: ops ? flow.config() : null,
      me: u,
      whatsapp: contactNumber(),
      banks,
      products: fin && !a ? [] : products.catalog(a),
      orders,
      users: a ? all("SELECT " + userCols + " FROM users") : [],
      audit: a ? all("SELECT * FROM audit ORDER BY id DESC LIMIT 200") : [],
      payments: fin ? all("SELECT * FROM payments ORDER BY id DESC") : [],
      ledger: fin ? all("SELECT * FROM ledger ORDER BY id DESC") : [],
      inquiries: a
        ? all(
            "SELECT i.*,u.email,u.name FROM inquiries i LEFT JOIN users u ON u.id=i.owner ORDER BY i.id DESC",
          )
        : all("SELECT * FROM inquiries WHERE owner=?", u.id),
    });
  });
  app.post("/api/action", (req, res) =>
    res.json(
      tx(() => {
        const u = req.me,
          d = req.body || {},
          act = d.act,
          id = Number(d.id || 0),
          a = u.role === "admin";
        const allow = (...r) => check(r.includes(u.role), denied, 403);
        const admin = () => allow("admin");
        const activeBank = () => {
          const b = bank(Number(d.bank));
          check(b?.active, "المركز غير متاح");
          return b;
        };
        let target = id,
          detail = "";
        if (act === "logout") {
          run("DELETE FROM sessions WHERE key=?", req.key);
          return { ok: true };
        }
        if (act === "config") {
          admin();
          flow.edit(d);
          detail = d.group;
        } else if (
          [
            "saveProduct",
            "addOption",
            "toggleProduct",
            "toggleOption",
          ].includes(act)
        ) {
          admin();
          target = products.edit(d, id);
        } else if (act === "setWhatsApp") {
          admin();
          const value = str(d.number, 30)
            .replace(/[\s()+-]/g, "")
            .replace(/^00/, "")
            .replace(/^0(?=1\d{9}$)/, "20");
          check(
            /^[1-9]\d{7,14}$/.test(value) &&
              (!value.startsWith("20") || /^201[0125]\d{8}$/.test(value)),
            "أدخل رقم موبايل مصري صحيح أو رقمًا دوليًا بكود الدولة",
          );
          run("UPDATE settings SET value=? WHERE name='whatsapp'", value);
          target = u.id;
        } else if (act === "password") {
          const old = one(
            "SELECT password FROM users WHERE id=?",
            u.id,
          ).password;
          check(
            hash(str(d.old, 128), old.split(":")[0]) === old,
            "راجع كلمة المرور الحالية",
          );
          check(str(d.password, 128).length >= 12, "استخدم 12 حرفًا على الأقل");
          run("UPDATE users SET password=? WHERE id=?", hash(d.password), u.id);
          run("DELETE FROM sessions WHERE uid=? AND key<>?", u.id, req.key);
          target = u.id;
        } else if (act === "inquiry") {
          target = run(
            "INSERT INTO inquiries(owner,service) VALUES(?,?)",
            u.id,
            str(d.service),
          ).lastInsertRowid;
        } else if (act === "resolve") {
          admin();
          run("UPDATE inquiries SET done=1 WHERE id=?", id);
        } else if (act === "user") {
          admin();
          target = create(d, d.role);
          detail = d.role;
        } else if (act === "toggleUser" || act === "role") {
          admin();
          check(id !== u.id && user(id), "لا يمكنك تعديل صلاحيات حسابك الحالي");
          if (act === "toggleUser") {
            run("UPDATE users SET active=1-active WHERE id=?", id);
            detail = String(user(id).active);
          } else {
            check(roles.includes(d.role));
            run(
              "UPDATE users SET role=?,bank=? WHERE id=?",
              d.role,
              d.role === "bank" ? activeBank().id : null,
              id,
            );
            detail = d.role;
          }
          run("DELETE FROM sessions WHERE uid=?", id);
        } else if (act === "bank") {
          admin();
          check(["in", "out"].includes(d.direction));
          const values = [
            str(d.name),
            str(d.city),
            String(d.contact || "")
              .trim()
              .slice(0, 60),
            d.direction,
            cents(d.fee),
          ];
          if (id) {
            check(bank(id));
            run(
              "UPDATE banks SET name=?,city=?,contact=?,direction=?,fee=? WHERE id=?",
              ...values,
              id,
            );
          } else
            target = run(
              "INSERT INTO banks(name,city,contact,direction,fee) VALUES(?,?,?,?,?)",
              ...values,
            ).lastInsertRowid;
          detail = d.direction + " " + values[4];
        } else if (act === "toggleBank") {
          admin();
          check(bank(id));
          check(
            !one(
              "SELECT id FROM orders WHERE bank=? AND status='accepted'",
              id,
            ),
            "أتم الطلبات المقبولة قبل الإيقاف",
          );
          run("UPDATE banks SET active=1-active WHERE id=?", id);
          detail = String(bank(id).active);
        } else if (["pay", "approve", "reject"].includes(act)) {
          allow("admin", "finance");
          const payment =
            act === "pay" ? null : one("SELECT * FROM payments WHERE id=?", id);
          if (act !== "pay")
            check(
              payment?.status === "pending" && payment.author !== u.id,
              "المراجعة تتطلب دفعة معلقة وحسابًا آخر",
            );
          const o = one(
            "SELECT * FROM orders WHERE id=? AND status='done'",
            payment?.oid || id,
          );
          check(o);
          if (!payment) {
            const amount = cents(d.amount),
              sum = one(
                "SELECT coalesce(sum(amount),0) total FROM payments WHERE oid=? AND status!='rejected'",
                id,
              ).total;
            check(
              amount > 0 && amount + sum <= o.fee,
              "المبلغ يتجاوز الرصيد المتاح أو يساوي صفرًا",
            );
            check(["نقدي", "تحويل بنكي", "محفظة إلكترونية"].includes(d.method));
            target = run(
              "INSERT INTO payments(oid,amount,method,ref,author) VALUES(?,?,?,?,?)",
              id,
              amount,
              d.method,
              str(d.ref),
              u.id,
            ).lastInsertRowid;
          } else {
            run(
              "UPDATE payments SET status=?,reviewer=?,reviewed=CURRENT_TIMESTAMP WHERE id=?",
              act === "approve" ? "approved" : "rejected",
              u.id,
              id,
            );
            if (act === "approve") {
              const incoming = o.direction === "in";
              run(
                "INSERT INTO ledger(oid,payment,debit,credit,amount) VALUES(?,?,?,?,?)",
                o.id,
                id,
                incoming ? payment.method : "مستحقات المركز",
                incoming ? "ذمم المركز" : payment.method,
                payment.amount,
              );
            }
          }
          flow.event(o.id, u.id, act);
          detail = "AK-" + o.id;
        } else {
          const o = one("SELECT * FROM orders WHERE id=?", id);
          check(
            o && o.version === Number(d.version),
            "الطلب تغيّر، حدّث الصفحة",
            409,
          );
          if (act === "case") {
            check(one("SELECT oid FROM cases WHERE oid=?", id));
            flow.change(o, u, d);
            run("UPDATE orders SET version=version+1 WHERE id=?", id);
            log(u.id, act, id, d.kind);
            return { ok: true, id };
          }
          if (act === "accept" || act === "decline") {
            allow("admin", "bank");
            check(o.bank && (a || u.bank === o.bank), denied, 403);
          }
          if (["route", "accept", "decline", "finish", "cancel"].includes(act))
            flow.change(o, u, d);
          let next,
            b = bank(o.bank);
          if (act === "cancel") {
            check(o.owner === u.id || a, denied, 403);
            check(["waiting", "declined"].includes(o.status));
            next = "cancelled";
          } else if (act === "route") {
            allow("coordinator", "admin");
            check(["waiting", "declined"].includes(o.status));
            b = activeBank();
            check(b.id !== o.bank);
            next = "waiting";
          } else {
            allow("admin", "bank", "coordinator");
            check(
              b?.active && (u.role !== "bank" || u.bank === o.bank),
              denied,
              403,
            );
            if (act === "finish") {
              check(o.status === "accepted");
              next = "done";
              if (o.fee) {
                const incoming = o.direction === "in";
                run(
                  "INSERT INTO ledger(oid,debit,credit,amount) VALUES(?,?,?,?)",
                  id,
                  incoming ? "ذمم المركز" : "تكلفة التنسيق",
                  incoming ? "إيراد التنسيق" : "مستحقات المركز",
                  o.fee,
                );
              }
            } else {
              allow("admin", "bank");
              check(
                o.status === "waiting" && ["accept", "decline"].includes(act),
              );
              next = act === "accept" ? "accepted" : "declined";
            }
          }
          run(
            "UPDATE orders SET bank=?,status=?,direction=?,fee=?,version=version+1 WHERE id=?",
            b?.id ?? null,
            next,
            act === "route" ? b.direction : o.direction,
            act === "route" ? b.fee : o.fee,
            id,
          );
          detail = String(b?.id ?? "");
        }
        log(u.id, act, target, detail);
        return { ok: true, id: target };
      }),
    ),
  );
  app.use("/api", (req, res) => res.sendStatus(404));
  app.use(express.static("dist", { dotfiles: "deny" }));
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
