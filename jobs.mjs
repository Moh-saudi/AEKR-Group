// Merchants and service providers for every sector except blood (which has its
// centers). A client's request can go to several providers for offers; the
// coordinator agrees one with the client, and only then does that provider see
// the client's name and phone.
const live = "('sent','offered','agreed')";

export function jobs({ db, one, all, run, check, str, phoneNumber, sectors, denied }) {
  db.exec(`CREATE TABLE IF NOT EXISTS providers(id INTEGER PRIMARY KEY,name TEXT NOT NULL,sector TEXT NOT NULL,city TEXT NOT NULL,contact TEXT,phone TEXT NOT NULL,services TEXT,active INTEGER NOT NULL DEFAULT 1,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS provider_name ON providers(sector,name);
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,inquiry INTEGER NOT NULL REFERENCES inquiries,provider INTEGER NOT NULL REFERENCES providers,status TEXT NOT NULL DEFAULT 'sent',brief TEXT NOT NULL,price INTEGER,offer TEXT,version INTEGER NOT NULL DEFAULT 1,author INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS job_live ON jobs(inquiry,provider) WHERE status IN ${live};
CREATE UNIQUE INDEX IF NOT EXISTS job_agreed ON jobs(inquiry) WHERE status='agreed';
CREATE TABLE IF NOT EXISTS job_events(id INTEGER PRIMARY KEY,job INTEGER NOT NULL REFERENCES jobs,actor INTEGER REFERENCES users,kind TEXT NOT NULL,note TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS job_event_job ON job_events(job,id);`);
  try {
    db.exec("ALTER TABLE users ADD COLUMN provider INTEGER REFERENCES providers");
  } catch {}

  const provider = (id) => one("SELECT * FROM providers WHERE id=?", id);
  const event = (job, actor, kind, note = "") => run("INSERT INTO job_events(job,actor,kind,note) VALUES(?,?,?,?)", job, actor, kind, note);
  const text = (v, max) => (typeof v === "string" && v.trim() ? str(v, max) : "");
  // Solar plants and fit-outs run into the millions, so this allows more than a blood fee does.
  function price(v) {
    check(/^\d{1,10}(\.\d{1,2})?$/.test(String(v)) && Number(v) > 0, "راجع قيمة العرض");
    return Math.round(Number(v) * 100);
  }
  function move(j, status, actor, kind, note = "") {
    run("UPDATE jobs SET status=?,version=version+1,updated=CURRENT_TIMESTAMP WHERE id=?", status, j.id);
    event(j.id, actor, kind, note);
  }

  function save(d, id) {
    check(sectors.includes(d.sector) && d.sector !== "blood", "اختر القطاع");
    const v = [str(d.name), d.sector, str(d.city), text(d.contact, 90), phoneNumber(d.phone), text(d.services, 300)];
    check(!one("SELECT 1 FROM providers WHERE sector=? AND name=? AND id!=?", v[1], v[0], id || 0), "الاسم مسجل من قبل في هذا القطاع", 409);
    if (!id) return Number(run("INSERT INTO providers(name,sector,city,contact,phone,services) VALUES(?,?,?,?,?,?)", ...v).lastInsertRowid);
    const old = provider(id);
    check(old, "مقدم الخدمة غير موجود", 404);
    check(old.sector === d.sector || !one(`SELECT 1 FROM jobs WHERE provider=? AND status IN ${live}`, id), "أنهِ طلباته المفتوحة قبل تغيير القطاع");
    run("UPDATE providers SET name=?,sector=?,city=?,contact=?,phone=?,services=? WHERE id=?", ...v, id);
    return id;
  }
  // Pausing takes back what was not agreed yet; agreed work must be settled first.
  function toggle(id, u) {
    const p = provider(id);
    check(p, "مقدم الخدمة غير موجود", 404);
    if (p.active) {
      check(!one("SELECT 1 FROM jobs WHERE provider=? AND status='agreed'", id), "عنده طلبات متفق عليها. أتمها أو ألغِها قبل الإيقاف");
      for (const j of all(`SELECT * FROM jobs WHERE provider=? AND status IN ${live}`, id)) move(j, "cancelled", u.id, "cancelled", "تم إيقاف مقدم الخدمة");
    }
    run("UPDATE providers SET active=1-active WHERE id=?", id);
  }
  function send(d, u) {
    const q = one("SELECT * FROM inquiries WHERE id=?", Number(d.inquiry));
    check(q, "الطلب غير موجود", 404);
    check(!q.done, "الطلب مقفول. أعد فتحه أولًا", 409);
    check(q.sector !== "blood", "طلبات الدم تُحوَّل للمراكز من قسم خدمات الدم");
    const p = provider(Number(d.provider));
    check(p?.active, "مقدم الخدمة غير متاح");
    check(!q.sector || q.sector === p.sector, "مقدم الخدمة من قطاع آخر");
    check(!one("SELECT 1 FROM jobs WHERE inquiry=? AND status='agreed'", q.id), "العميل اتفق مع مقدم خدمة بالفعل", 409);
    check(!one(`SELECT 1 FROM jobs WHERE inquiry=? AND provider=? AND status IN ${live}`, q.id, p.id), "الطلب عند مقدم الخدمة هذا بالفعل", 409);
    const id = Number(run("INSERT INTO jobs(inquiry,provider,brief,author) VALUES(?,?,?,?)", q.id, p.id, str(d.brief, 1000), u.id).lastInsertRowid);
    event(id, u.id, "sent");
    run("UPDATE inquiries SET status='progress',sector=coalesce(sector,?),updated=datetime('now') WHERE id=?", p.sector, q.id);
    return id;
  }
  // Closing a client's request takes back every open offer with it.
  function closeInquiry(id, u) {
    check(!one("SELECT 1 FROM jobs WHERE inquiry=? AND status='agreed'", id), "فيه اتفاق جارٍ مع مقدم خدمة. أتمه أو ألغِه أولًا", 409);
    for (const j of all(`SELECT * FROM jobs WHERE inquiry=? AND status IN ${live}`, id)) move(j, "cancelled", u.id, "cancelled", "تم إغلاق طلب العميل");
  }

  function act(name, id, d, u) {
    const ops = ["admin", "coordinator"].includes(u.role);
    if (name === "provider") {
      check(u.role === "admin", denied, 403);
      const target = save(d, id);
      return { target };
    }
    if (name === "toggleProvider") {
      check(u.role === "admin", denied, 403);
      toggle(id, u);
      return { target: id, detail: String(provider(id).active) };
    }
    if (name === "jobSend") {
      check(ops, denied, 403);
      return { target: send(d, u), detail: "#" + Number(d.inquiry) };
    }
    const j = one("SELECT * FROM jobs WHERE id=?", id);
    const own = u.role === "provider" && u.provider && j?.provider === u.provider && provider(u.provider)?.active;
    check(j && (ops || own), denied, 403);
    if (name === "jobNote") {
      check(!["cancelled", "declined"].includes(j.status), "الطلب مقفول", 409);
      event(id, u.id, "note", str(d.note, 1000));
      return { target: id };
    }
    check(j.version === Number(d.version), "الطلب تغيّر، حدّث الصفحة", 409);
    if (name === "jobOffer") {
      check(["sent", "offered"].includes(j.status), "لا يمكن تعديل العرض الآن", 409);
      const value = price(d.price), offer = str(d.offer, 1000);
      run("UPDATE jobs SET price=?,offer=? WHERE id=?", value, offer, id);
      move(j, "offered", u.id, "offered", (value / 100).toFixed(2));
    } else if (name === "jobDecline") {
      // Also after an agreement: things break, and the coordinator must know at once.
      check(["sent", "offered", "agreed"].includes(j.status), "الطلب مقفول", 409);
      move(j, "declined", u.id, "declined", str(d.note, 400));
    } else if (name === "jobAgree") {
      check(ops, denied, 403);
      check(j.status === "offered", "انتظر عرض مقدم الخدمة أولًا", 409);
      check(!one("SELECT done FROM inquiries WHERE id=?", j.inquiry).done, "الطلب مقفول. أعد فتحه أولًا", 409);
      for (const other of all("SELECT * FROM jobs WHERE inquiry=? AND id!=? AND status IN ('sent','offered')", j.inquiry, id)) move(other, "cancelled", u.id, "cancelled", "العميل اختار عرضًا آخر");
      move(j, "agreed", u.id, "agreed");
    } else if (name === "jobCancel") {
      check(ops, denied, 403);
      check(["sent", "offered", "agreed"].includes(j.status), "الطلب مقفول", 409);
      move(j, "cancelled", u.id, "cancelled", str(d.note, 400));
    } else {
      check(name === "jobDone" && j.status === "agreed", "يكتمل التنفيذ بعد اتفاق العميل فقط", 409);
      move(j, "done", u.id, "done", text(d.note, 400));
    }
    return { target: id, detail: "#" + j.inquiry };
  }

  function report(u) {
    const ops = ["admin", "coordinator"].includes(u.role);
    if (!ops && !(u.role === "provider" && provider(u.provider)?.active)) return { providers: [], jobs: [] };
    const events = new Map();
    for (const e of all("SELECT e.job,e.kind,e.note,e.created,e.actor,u.name,u.role FROM job_events e LEFT JOIN users u ON u.id=e.actor" + (ops ? "" : " JOIN jobs j ON j.id=e.job WHERE j.provider=?") + " ORDER BY e.id", ...(ops ? [] : [u.provider]))) {
      const row = { kind: e.kind, note: e.note, created: e.created, name: ops ? e.name : e.role === "provider" ? e.name : null, provider: e.role === "provider" };
      events.has(e.job) ? events.get(e.job).push(row) : events.set(e.job, [row]);
    }
    const rows = all(
      "SELECT j.id,j.inquiry,j.provider,j.status,j.brief,j.price,j.offer,j.version,j.created,j.updated,i.service,coalesce(i.sector,p.sector) sector,coalesce(i.name,c.name) client,i.phone FROM jobs j JOIN inquiries i ON i.id=j.inquiry JOIN providers p ON p.id=j.provider LEFT JOIN users c ON c.id=i.owner" + (ops ? "" : " WHERE j.provider=?") + " ORDER BY j.id DESC",
      ...(ops ? [] : [u.provider]),
    );
    for (const j of rows) {
      j.events = events.get(j.id) || [];
      if (!ops && !["agreed", "done"].includes(j.status)) {
        delete j.client;
        delete j.phone;
      }
    }
    return { providers: ops ? all("SELECT * FROM providers ORDER BY active DESC,name") : [provider(u.provider)], jobs: rows };
  }
  const acts = ["provider", "toggleProvider", "jobSend", "jobNote", "jobOffer", "jobDecline", "jobAgree", "jobCancel", "jobDone"];
  return { acts, act, provider, closeInquiry, report };
}
