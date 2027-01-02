import { workflow } from "./workflow.mjs";
import { intake } from "./intake.mjs";
import { bloodCatalog } from "./blood-catalog.mjs";
import { clientPayments, clientMethods } from "./client-payments.mjs";
import { donations } from "./donations.mjs";
import { mobile } from "./mobile-api.mjs";
import { jobs } from "./jobs.mjs";
import { places } from "./places.mjs";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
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
export function email(v) {
  const s = str(v, 150).toLowerCase();
  check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s), "راجع البريد الإلكتروني");
  return s;
}
function cents(v) {
  check(/^\d{1,7}(\.\d{1,2})?$/.test(String(v)), "راجع قيمة المبلغ");
  return Math.round(Number(v) * 100);
}
const roles = ["member", "coordinator", "bank", "provider", "finance", "admin"];
const denied = "لا تملك صلاحية هذا الإجراء";
const sectors = ["tourism", "energy", "marketplace", "healthcare", "living", "blood"];
const sources = ["web", "phone", "whatsapp", "visit", "email"];
const statuses = ["new", "progress", "done", "lost"];
// Egyptian and international numbers, Arabic digits accepted; stored as 2010…
export function phoneNumber(v) {
  const p = str(v, 32)
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[\s()+-]/g, "")
    .replace(/^00/, "")
    .replace(/^01/, "201");
  check(/^[1-9]\d{7,14}$/.test(p), "راجع رقم الهاتف");
  return p;
}
const optional = (v, max) => (typeof v === "string" && v.trim() ? str(v, max) : null);
export function registerAPI(app, db, limit) {
  const all = (sql, ...a) => db.prepare(sql).all(...a),
    one = (sql, ...a) => db.prepare(sql).get(...a),
    run = (sql, ...a) => {
      writes++;
      return db.prepare(sql).run(...a);
    };
  // Lets an open console ask "anything new?" without loading everything again.
  const boot = token().slice(0, 12);
  let writes = 0;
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
    "CREATE TABLE IF NOT EXISTS settings(name TEXT PRIMARY KEY,value TEXT NOT NULL);INSERT OR IGNORE INTO settings VALUES('whatsapp','201208983666');UPDATE settings SET value='201208983666' WHERE name='whatsapp' AND value='201001242884'",
  );
  db.exec("CREATE TABLE IF NOT EXISTS partners(id INTEGER PRIMARY KEY AUTOINCREMENT,ar TEXT NOT NULL,en TEXT NOT NULL,image TEXT NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS testimonials(id INTEGER PRIMARY KEY AUTOINCREMENT,name_ar TEXT NOT NULL,name_en TEXT NOT NULL,sector TEXT NOT NULL,quote_ar TEXT NOT NULL,quote_en TEXT NOT NULL,image TEXT NOT NULL,video TEXT,active INTEGER NOT NULL DEFAULT 1,created TEXT DEFAULT CURRENT_TIMESTAMP)");
  for (const col of ["created TEXT", "last_login TEXT"])
    try {
      db.exec("ALTER TABLE users ADD COLUMN " + col);
    } catch {}
  // Every request is recorded, whatever channel it came through: a visitor on
  // the site, or staff typing in a call, a WhatsApp chat or a visit.
  for (const col of [
    "name TEXT",
    "phone TEXT",
    "message TEXT",
    "sector TEXT",
    "source TEXT DEFAULT 'web'",
    "author INTEGER REFERENCES users",
    "status TEXT DEFAULT 'new'",
    "note TEXT",
    "updated TEXT",
  ])
    try {
      db.exec("ALTER TABLE inquiries ADD COLUMN " + col);
    } catch {}
  db.exec("UPDATE inquiries SET status='done' WHERE done=1 AND status='new'");
  try {
    db.exec("ALTER TABLE orders ADD COLUMN parent INTEGER REFERENCES orders");
  } catch {}
  const work = jobs({ db, one, all, run, check, str, phoneNumber, sectors, denied });
  const nearby = places({ db, one, all, run, check, str, denied });
  const contactNumber = () =>
    one("SELECT value FROM settings WHERE name='whatsapp'").value;

  function tx(fn) {
    if (db.transactionSync) return db.transactionSync(fn);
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
  // Everything the console reads per request, so it stays quick with years of them.
  const index = () =>
    db.exec(`CREATE INDEX IF NOT EXISTS event_order ON case_events(oid,id);
CREATE INDEX IF NOT EXISTS file_order ON case_files(oid);
CREATE INDEX IF NOT EXISTS client_payment_order ON client_payments(oid);
CREATE INDEX IF NOT EXISTS payment_order ON payments(oid);
CREATE INDEX IF NOT EXISTS order_parent ON orders(parent);
CREATE INDEX IF NOT EXISTS order_owner ON orders(owner);
CREATE INDEX IF NOT EXISTS order_bank ON orders(bank);
CREATE INDEX IF NOT EXISTS inquiry_owner ON inquiries(owner);
CREATE INDEX IF NOT EXISTS inquiry_phone ON inquiries(phone);
CREATE INDEX IF NOT EXISTS job_provider ON jobs(provider);`);
  const products = bloodCatalog({ db, all, one, run, tx, check, str });
  const userCols = "id,name,email,role,bank,provider,active,created,last_login";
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
  // Center staff belong to one center and merchants to one business; nobody else has either.
  function workplace(d, role) {
    if (role === "bank") check(bank(Number(d.bank))?.active, "اختر مركزًا نشطًا");
    if (role === "provider") check(work.provider(Number(d.provider))?.active, "اختر مقدم خدمة نشطًا");
    return [role === "bank" ? Number(d.bank) : null, role === "provider" ? Number(d.provider) : null];
  }
  function create(d, role) {
    check(roles.includes(role));
    const place = workplace(d, role);
    check(
      typeof d.password === "string" &&
        d.password.length >= 12 &&
        d.password.length <= 128,
      "كلمة المرور من 12 إلى 128 حرفًا",
    );
    return run(
      "INSERT INTO users(name,email,password,role,bank,provider,created) VALUES(?,?,?,?,?,?,datetime('now'))",
      str(d.name),
      email(d.email),
      hash(d.password),
      role,
      ...place,
    ).lastInsertRowid;
  }
  // A center often has part of the quantity. It accepts what it has, and the rest
  // becomes a request of its own, ready to route, with no second fee.
  function split(o, value, u) {
    check(/^[1-9]\d{0,2}$/.test(String(value)) && Number(value) <= o.units, "راجع عدد الوحدات المتاحة");
    const rest = o.units - Number(value);
    if (!rest) return;
    const id = Number(run("INSERT INTO orders(owner,hospital,blood,units,status,parent,client_fee) VALUES(?,?,?,?,'waiting',?,0)", o.owner, o.hospital, o.blood, rest, o.parent || o.id).lastInsertRowid);
    const copy = (table, key, cols) => run(`INSERT INTO ${table}(${key},${cols}) SELECT ?,${cols} FROM ${table} WHERE ${key}=?`, id, o.id);
    copy("order_products", "oid", "type_id,ar,en,variant_ar,variant_en");
    run("INSERT INTO cases(oid,info,stage) SELECT ?,info,'reviewed' FROM cases WHERE oid=?", id, o.id);
    copy("case_files", "oid", "label,mime,content");
    run("INSERT INTO intake(request_id,doctor,requester,relationship,phone,donors,lang,receipt,wa,consent,source) SELECT ?,doctor,requester,relationship,phone,donors,lang,?,'off',consent,source FROM intake WHERE request_id=?", id, digest(token()), o.id);
    run("UPDATE orders SET units=? WHERE id=?", Number(value), o.id);
    flow.event(o.id, u.id, "split", `AK-${id} · ${rest}`);
    flow.event(id, u.id, "reviewed", `AK-${o.id}`);
  }
  const flow = workflow({ one, run, all, db, check, str, log, clientSettled: (o) => client.settled(o) });
  const client = clientPayments({ db, one, all, run, check, str, cents, phoneNumber, digest, event: flow.event, log });
  const donation = donations({ db, one, all, run, check, str, phoneNumber, event: flow.event, log });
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
  app.get("/api/places", (_req, res) => res.json(nearby.shown()));
  app.get("/api/partners", (_req,res) => res.json(all("SELECT * FROM partners ORDER BY id")));
  // A lost answer or a second tap sends the same request twice; keep one.
  const repeated = (service, phone, message, minutes) =>
    one(
      "SELECT id FROM inquiries WHERE service=? AND phone=? AND coalesce(message,'')=? AND done=0 AND created>datetime('now',?) ORDER BY id DESC LIMIT 1",
      service, phone, message || "", `-${minutes} minutes`,
    )?.id;
  const stories = (admin) =>
    all(
      "SELECT id,name_ar,name_en,sector,quote_ar,quote_en,image,video,active FROM testimonials" +
        (admin ? "" : " WHERE active=1") +
        " ORDER BY id DESC",
    );
  app.get("/api/testimonials", (_req, res) => res.json(stories(false)));
  app.get("/api/testimonials/all", (req, res) => {
    check(req.me?.role === "admin", denied, 403);
    res.json(stories(true));
  });
  app.get("/api/whatsapp", (req, res) => res.json({ number: contactNumber() }));
  app.post("/api/inquire", limit(), (req, res) => {
    const d = req.body || {};
    const id = tx(() => {
      const again = repeated(str(d.service), phoneNumber(d.phone), optional(d.message, 1000), 10);
      if (again) return again;
      const target = run(
        "INSERT INTO inquiries(owner,service,name,phone,message,sector,source,status,updated) VALUES(?,?,?,?,?,?,'web','new',datetime('now'))",
        req.me?.active ? req.me.id : null,
        str(d.service),
        str(d.name),
        phoneNumber(d.phone),
        optional(d.message, 1000),
        sectors.includes(d.sector) ? d.sector : null,
      ).lastInsertRowid;
      log(req.me?.active ? req.me.id : null, "inquiry", target, "web");
      return target;
    });
    res.json({ id, number: contactNumber() });
  });

  intake({
    limit,
    flow,
    client,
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
  index();
  const chat = mobile({ app, db, one, all, run, tx, check, str, limit, flow, client, contactNumber, log });
  app.post("/api/donate", limit(), (req, res) => {
    tx(() => donation.submit(req.body || {}, req.me));
    res.json({ ok: true });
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
        run("UPDATE users SET last_login=datetime('now') WHERE id=?", u.id);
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
  app.get("/api/pulse", (_req, res) => res.json({ v: boot + writes }));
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
  app.post("/api/order", (req, res) => {
    check(["admin", "coordinator"].includes(req.me.role), denied, 403);
    const o = { id: Number(req.body?.id) };
    check(one("SELECT 1 FROM orders WHERE id=?", o.id), "الطلب غير موجود", 404);
    flow.read(o, true, false);
    res.json({ case: o.case, since: o.since, chat: chat.thread(o.id) });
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
          : "id,bank,status,hospital,blood,units,created,version,owner,parent") +
        (a ? ",hospital,blood,units,owner,parent" : "") +
        (fin && !a ? "" : ",ar,en,variant_ar,variant_en,type_id") +
        (ops
          ? ",doctor,requester,relationship,phone,donors,lang,wa,consent,source"
          : "") +
        " FROM orders LEFT JOIN order_products ON oid=orders.id " +
        (ops ? " LEFT JOIN intake ON request_id=orders.id " : "") +
        scope +
        " ORDER BY id DESC",
      ...(ops || fin ? [] : staff ? [u.bank, u.bank] : [u.id]),
    );
    if (!staff && (!fin || a)) for (const o of orders) o.client = client.summary(o.id, o.owner === u.id);
    // The full file of an old finished request is fetched when someone opens it.
    let finished = 0;
    if (ops) for (const o of orders) o.brief = ["done", "cancelled"].includes(o.status) && ++finished > 50;
    if (ops) for (const o of orders) if (!o.brief) o.chat = chat.thread(o.id);
    if (!fin || a) for (const o of orders) flow.read(o, ops, staff);
    else
      for (const o of orders)
        o.stage = one("SELECT stage FROM cases WHERE oid=?", o.id)?.stage;
    res.json({
      v: boot + writes,
      config: ops ? flow.config() : null,
      me: u,
      whatsapp: contactNumber(),
      banks,
      products: fin && !a ? [] : products.catalog(a),
      orders,
      users: a
        ? all(
            "SELECT " + userCols + ",(SELECT count(*) FROM sessions s WHERE s.uid=users.id AND s.expires>?) sessions FROM users ORDER BY id DESC",
            Date.now(),
          )
        : [],
      audit: a ? all("SELECT * FROM audit ORDER BY id DESC LIMIT 200") : [],
      payments: fin ? all("SELECT * FROM payments ORDER BY id DESC") : [],
      ...work.report(u),
      places: ops ? nearby.all() : [],
      donors: ops ? donation.report() : staff ? { donors: [], donations: donation.forCenter(u.bank) } : null,
      billing: ops ? client.billing() : null,
      clients: fin ? client.report() : null,
      ledger: fin ? all("SELECT * FROM ledger ORDER BY id DESC") : [],
      inquiries: ops
        ? all(
            "SELECT i.*,u.email,coalesce(i.name,u.name) name,w.name author_name FROM inquiries i LEFT JOIN users u ON u.id=i.owner LEFT JOIN users w ON w.id=i.author ORDER BY i.id DESC",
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
        const lastAdmin = (id) =>
          check(
            one(
              "SELECT count(*) n FROM users WHERE role='admin' AND active=1 AND id!=?",
              id,
            ).n > 0,
            "لا يمكن إيقاف أو تغيير دور آخر مدير نشط",
          );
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
        } else if (act === "addPartner") {
          admin();
          const image = str(d.image, 160000);
          check(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(image));
          check(one("SELECT count(*) n FROM partners").n < 50, "الحد الأقصى 50 شريكًا");
          target = run("INSERT INTO partners(ar,en,image) VALUES(?,?,?)",str(d.ar),str(d.en),image).lastInsertRowid;
        } else if (act === "deletePartner") {
          admin();
          check(one("SELECT id FROM partners WHERE id=?",id));
          run("DELETE FROM partners WHERE id=?",id);
        } else if (act === "addTestimonial") {
          admin();
          const image = str(d.image, 240000);
          check(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image), "اختر صورة صالحة");
          check(sectors.includes(d.sector), "اختر المجال");
          check(one("SELECT count(*) n FROM testimonials").n < 60, "الحد الأقصى 60 تجربة");
          target = run(
            "INSERT INTO testimonials(name_ar,name_en,sector,quote_ar,quote_en,image) VALUES(?,?,?,?,?,?)",
            str(d.name_ar), str(d.name_en), d.sector, str(d.quote_ar, 600), str(d.quote_en, 700), image,
          ).lastInsertRowid;
        } else if (act === "toggleTestimonial" || act === "deleteTestimonial") {
          admin();
          check(one("SELECT id FROM testimonials WHERE id=?", id));
          if (act === "deleteTestimonial") run("DELETE FROM testimonials WHERE id=?", id);
          else run("UPDATE testimonials SET active=1-active WHERE id=?", id);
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
        } else if (act === "record") {
          allow("admin", "coordinator");
          check(sectors.includes(d.sector) || d.sector === "general", "اختر القطاع");
          check(sources.includes(d.source) && d.source !== "web", "اختر مصدر الطلب");
          target = repeated(optional(d.service, 90) || "استفسار عام", phoneNumber(d.phone), optional(d.message, 1000), 2) || run(
            "INSERT INTO inquiries(owner,service,name,phone,message,sector,source,author,status,updated) VALUES(NULL,?,?,?,?,?,?,?,'new',datetime('now'))",
            optional(d.service, 90) || "استفسار عام",
            str(d.name),
            phoneNumber(d.phone),
            optional(d.message, 1000),
            d.sector === "general" ? null : d.sector,
            d.source,
            u.id,
          ).lastInsertRowid;
          detail = d.source;
        } else if (act === "inquiryStatus") {
          allow("admin", "coordinator");
          check(statuses.includes(d.status), "اختر الحالة");
          const q = one("SELECT * FROM inquiries WHERE id=?", id);
          check(q, "الطلب غير موجود", 404);
          check(d.status !== "lost" || optional(d.note, 1000), "اكتب سبب عدم إتمام الطلب");
          const over = ["done", "lost"].includes(d.status);
          if (over) work.closeInquiry(id, u);
          const move = d.sector && d.sector !== (q.sector || "general");
          if (move) {
            check(sectors.includes(d.sector) || d.sector === "general", "اختر القطاع");
            check(!one("SELECT 1 FROM jobs WHERE inquiry=? AND status IN ('sent','offered','agreed')", id), "الطلب عند مقدم خدمة. اسحبه قبل تغيير القطاع", 409);
          }
          run(
            "UPDATE inquiries SET status=?,done=?,sector=?,note=coalesce(?,note),updated=datetime('now') WHERE id=?",
            d.status,
            Number(over),
            move ? (d.sector === "general" ? null : d.sector) : q.sector,
            optional(d.note, 1000),
            id,
          );
          detail = d.status;
        } else if (nearby.acts.includes(act)) {
          const r = nearby.act(act, id, d, u);
          target = r.target;
          detail = r.detail || "";
        } else if (work.acts.includes(act)) {
          const r = work.act(act, id, d, u);
          target = r.target;
          detail = r.detail || "";
        } else if (act === "resolve") {
          allow("admin", "coordinator");
          work.closeInquiry(id, u);
          run("UPDATE inquiries SET done=1,status='done',updated=datetime('now') WHERE id=?", id);
        } else if (act === "user") {
          admin();
          target = create(d, d.role);
          detail = d.role;
        } else if (act === "editUser") {
          admin();
          const t = user(id);
          check(t, "الحساب غير موجود", 404);
          const self = id === u.id;
          const role = self ? t.role : d.role;
          check(roles.includes(role), "اختر دورًا صحيحًا");
          if (!self && t.role === "admin" && role !== "admin") lastAdmin(id);
          const mail = email(d.email);
          check(
            !one("SELECT 1 FROM users WHERE email=? AND id!=?", mail, id),
            "البريد مستخدم في حساب آخر",
          );
          run(
            "UPDATE users SET name=?,email=?,role=?,bank=?,provider=? WHERE id=?",
            str(d.name),
            mail,
            role,
            ...(self ? [t.bank, t.provider] : workplace(d, role)),
            id,
          );
          detail = role;
          const now = user(id);
          if (!self && (role !== t.role || mail !== t.email || now.bank !== t.bank || now.provider !== t.provider))
            run("DELETE FROM sessions WHERE uid=?", id);
        } else if (act === "resetPassword") {
          admin();
          check(id !== u.id && user(id), "غيّر كلمة مرورك من صفحة حسابك");
          check(
            typeof d.password === "string" &&
              d.password.length >= 12 &&
              d.password.length <= 128,
            "كلمة المرور من 12 إلى 128 حرفًا",
          );
          run("UPDATE users SET password=? WHERE id=?", hash(d.password), id);
          run("DELETE FROM sessions WHERE uid=?", id);
        } else if (act === "endSessions") {
          admin();
          check(id !== u.id && user(id), "لا يمكنك إنهاء جلستك الحالية من هنا");
          run("DELETE FROM sessions WHERE uid=?", id);
        } else if (act === "toggleUser" || act === "role") {
          admin();
          check(id !== u.id && user(id), "لا يمكنك تعديل صلاحيات حسابك الحالي");
          if (
            user(id).role === "admin" &&
            (act === "toggleUser" ? user(id).active : d.role !== "admin")
          )
            lastAdmin(id);
          if (act === "toggleUser") {
            run("UPDATE users SET active=1-active WHERE id=?", id);
            detail = String(user(id).active);
          } else {
            check(roles.includes(d.role));
            run(
              "UPDATE users SET role=?,bank=?,provider=? WHERE id=?",
              d.role,
              ...workplace(d, d.role),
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
        } else if (act === "billing") {
          admin();
          detail = String(client.setBilling(d).fee);
        } else if (act === "donorAdd") {
          allow("admin", "coordinator");
          check(["phone", "whatsapp", "visit", "email"].includes(d.source));
          target = donation.register(d, { source: d.source, author: u.id });
          detail = d.source;
        } else if (act === "donorLink") {
          allow("admin", "coordinator");
          donation.link(Number(d.donor), id, u.id);
          detail = "AK-" + id;
        } else if (act === "donorStatus") {
          allow("admin", "coordinator", "bank");
          target = donation.status(id, d, u, denied);
          detail = d.status;
        } else if (act === "donorGave") {
          allow("admin", "coordinator");
          donation.general(id, d, u);
        } else if (act === "donorToggle") {
          allow("admin", "coordinator");
          donation.toggle(id);
        } else if (act === "chat") {
          allow("admin", "coordinator");
          chat.reply(id, d, u);
        } else if (act === "clientPay") {
          allow("admin", "finance", "coordinator");
          check(clientMethods.includes(d.method));
          client.add(id, cents(d.amount), d.method, str(d.ref, 64), u.id);
          return { ok: true, id };
        } else if (act === "clientRefund") {
          allow("admin", "finance");
          detail = "AK-" + client.refund(id, u, str(d.ref, 64));
        } else if (["clientApprove", "clientReject"].includes(act)) {
          allow("admin", "finance");
          detail = "AK-" + client.review(id, u, act === "clientApprove");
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
          if (["route", "accept", "decline", "withdraw", "finish", "cancel"].includes(act))
            flow.change(o, u, d);
          let next,
            b = bank(o.bank);
          if (act === "cancel") {
            const ops = a || u.role === "coordinator";
            check(o.owner === u.id || ops, denied, 403);
            // After a center accepted, only the team can call it off, and says why.
            check(["waiting", "declined"].includes(o.status) || (ops && o.status === "accepted"));
            if (o.status === "accepted") str(d.note, 400);
            client.cancelled(o);
            next = "cancelled";
          } else if (act === "route") {
            allow("coordinator", "admin");
            check(["waiting", "declined"].includes(o.status));
            b = activeBank();
            // A center that could not supply may have stock again later.
            check(b.id !== o.bank || o.status === "declined", "الطلب عند هذا المركز بالفعل");
            next = "waiting";
          } else {
            allow("admin", "bank", "coordinator");
            check(
              b?.active && (u.role !== "bank" || u.bank === o.bank),
              denied,
              403,
            );
            if (act === "withdraw") {
              check(o.status === "accepted");
              str(d.note, 400);
              next = "declined";
            } else if (act === "finish") {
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
              if (act === "accept") {
                client.accepted(o);
                if (d.units !== undefined && d.units !== "") split(o, d.units, u);
              }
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
}
