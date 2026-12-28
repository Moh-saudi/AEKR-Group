import { stages } from "./workflow-schema.mjs";
// What the phone app needs beyond the site: progress for the requests saved on
// one device, and the chat between a client and the coordinator on a request.
// The receipt key made on the device proves who is asking; a request number and
// phone alone only ever show the status (see /api/receipt).
export function mobile({ app, db, one, all, run, tx, check, str, limit, flow, client, contactNumber, log }) {
  db.exec(`CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,oid INTEGER NOT NULL REFERENCES orders,staff INTEGER NOT NULL,author INTEGER REFERENCES users,body TEXT NOT NULL,file INTEGER REFERENCES case_files,nonce TEXT UNIQUE,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS message_order ON messages(oid,id);`);
  const pick = "SELECT id,staff,body,file IS NOT NULL file,created FROM messages WHERE oid=? ORDER BY id";
  const thread = (oid) => all(pick, oid);
  const open = (oid) => {
    const o = one("SELECT status FROM orders WHERE id=?", oid);
    return o && o.status !== "cancelled" && one("SELECT stage FROM cases WHERE oid=?", oid)?.stage !== "closed";
  };
  function add(oid, { text, file, nonce, staff, author }) {
    check(open(oid), "المحادثة مقفولة لهذا الطلب / This chat is closed", 409);
    if (nonce) {
      check(/^[a-f0-9]{16,64}$/.test(nonce));
      if (one("SELECT 1 FROM messages WHERE nonce=? AND oid=?", nonce, oid)) return;
    }
    const body = typeof text === "string" && text.trim() ? str(text, 1000) : "";
    check(body || file, "اكتب رسالة أو أرفق ملفًا / Write a message or attach a file");
    check(one("SELECT count(*) n FROM messages WHERE oid=?", oid).n < 500, "المحادثة طويلة جدًا، اتصل بنا / This chat is full, please call us");
    let id = null;
    if (file) {
      check(one("SELECT count(*) n FROM messages WHERE oid=? AND file IS NOT NULL", oid).n < 20, "وصلت للحد الأقصى للمرفقات / Attachment limit reached");
      id = flow.attach(oid, { ar: "من المحادثة", en: "From the chat" }, file);
    }
    run("INSERT INTO messages(oid,staff,author,body,file,nonce) VALUES(?,?,?,?,?,?)", oid, Number(staff), author ?? null, body, id, nonce ?? null);
  }
  function view(oid) {
    const o = one("SELECT id,status,hospital,blood,units,created FROM orders WHERE id=?", oid);
    const c = one("SELECT stage,info FROM cases WHERE oid=?", oid);
    const info = c ? JSON.parse(c.info) : {};
    const p = one("SELECT ar,en FROM order_products WHERE oid=?", oid);
    const name = (r) => (r ? { ar: r.ar, en: r.en } : null);
    return {
      id: o.id,
      status: o.status,
      stage: c?.stage ?? null,
      created: o.created,
      client: client.summary(oid, true),
      hospital: o.hospital,
      blood: o.blood,
      units: o.units,
      product: name(p),
      unit: name(info.unit),
      priority: name(info.priority),
      urgent: info.priority?.mode === "urgent",
      appointment: info.appointment ?? null,
      // Only what is addressed to the client: stage changes, and what is missing.
      events: all("SELECT id,kind,note,created FROM case_events WHERE oid=? ORDER BY id", oid)
        .filter((e) => Object.hasOwn(stages, e.kind) || ["clientApprove", "clientReject"].includes(e.kind))
        .map((e) => ({ id: e.id, kind: e.kind, created: e.created, note: e.kind === "missing" ? e.note : "" })),
      // Part of the quantity came from one center; these follow the remainder.
      rest: all("SELECT id,status,units FROM orders WHERE parent=? ORDER BY id", oid),
      chat: {
        open: open(oid),
        last: one(pick + " DESC LIMIT 1", oid) ?? null,
        replies: one("SELECT coalesce(max(id),0) id FROM messages WHERE oid=? AND staff=1", oid).id,
      },
    };
  }
  // Asked again every few seconds while a request is on screen.
  app.post("/api/app", limit(120), (req, res) => {
    const keys = req.body?.keys;
    check(Array.isArray(keys) && keys.length <= 30 && keys.every((k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k)));
    res.json({
      number: contactNumber(),
      requests: keys.map((key) => {
        try {
          return view(client.locate({ key }));
        } catch (e) {
          if (!e.status) throw e;
          return null;
        }
      }),
    });
  });
  app.post("/api/chat", limit(120), (req, res) => {
    const d = req.body || {};
    check(d.key);
    const oid = client.locate({ key: d.key });
    if (d.text || d.file) tx(() => add(oid, { text: d.text, file: d.file, nonce: d.nonce, staff: false }));
    res.json({ open: open(oid), messages: thread(oid) });
  });
  return {
    reply(oid, d, u) {
      check(one("SELECT 1 FROM intake WHERE request_id=?", oid), "الطلب غير موجود", 404);
      check(!one("SELECT parent FROM orders WHERE id=?", oid).parent, "المحادثة على الطلب الأصلي");
      add(oid, { text: d.text, staff: true, author: u.id });
    },
    thread,
  };
}
