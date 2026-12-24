// Blood donors: a standby list coordinators search, and links between a donor and
// a request. Eligibility is the center's medical decision; we only record facts.
export const donationStates = ["asked", "agreed", "donated", "declined"];

export function donations({ db, one, all, run, check, str, phoneNumber, event, log }) {
  db.exec(`CREATE TABLE IF NOT EXISTS donors(id INTEGER PRIMARY KEY,name TEXT NOT NULL,phone TEXT NOT NULL,abo TEXT NOT NULL,rh TEXT NOT NULL,city TEXT NOT NULL,last_donation TEXT,active INTEGER NOT NULL DEFAULT 1,source TEXT DEFAULT 'web',author INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS donor_person ON donors(phone,name);
CREATE TABLE IF NOT EXISTS donations(id INTEGER PRIMARY KEY,donor INTEGER NOT NULL REFERENCES donors,oid INTEGER REFERENCES orders,status TEXT NOT NULL,donated_on TEXT,author INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS donor_order ON donations(donor,oid) WHERE oid IS NOT NULL AND status!='declined';`);

  const open = (oid) => one("SELECT id FROM orders WHERE id=? AND status IN ('waiting','declined','accepted')", oid);
  // A past or present calendar day, or nothing. One day of slack covers time zones.
  function day(v) {
    if (!v) return null;
    check(
      typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v + "T00:00:00Z").toJSON()?.slice(0, 10) === v && v >= "1940-01-01" && Date.parse(v) <= Date.now() + 86400000,
      "راجع تاريخ التبرع / Check the donation date",
    );
    return v;
  }
  // The same person registering again updates their entry instead of adding a second one.
  function register(d, { source, author }) {
    check(["A", "B", "AB", "O", "?"].includes(d.abo) && ["+", "-", "?"].includes(d.rh), "اختر فصيلة الدم / Choose a blood type");
    check(d.adult === "yes", "التبرع لمن أتم 18 سنة / Donors must be 18 or older");
    check(d.consent === "yes", "الموافقة على التواصل مطلوبة / Consent to contact is required");
    const name = str(d.name).replace(/\s+/g, " "),
      phone = phoneNumber(d.phone),
      city = str(d.city),
      last = day(d.last);
    const old = one("SELECT * FROM donors WHERE phone=? AND name=?", phone, name);
    if (!old)
      return Number(
        run(
          "INSERT INTO donors(name,phone,abo,rh,city,last_donation,source,author) VALUES(?,?,?,?,?,?,?,?)",
          name, phone, d.abo, d.rh, city, last, source, author,
        ).lastInsertRowid,
      );
    run(
      "UPDATE donors SET abo=?,rh=?,city=?,last_donation=?,active=1,updated=CURRENT_TIMESTAMP WHERE id=?",
      d.abo === "?" ? old.abo : d.abo,
      d.rh === "?" ? old.rh : d.rh,
      city,
      [last, old.last_donation].filter(Boolean).sort().pop() ?? null,
      old.id,
    );
    return old.id;
  }
  function link(donor, oid, author, status = "asked") {
    check(one("SELECT 1 FROM donors WHERE id=? AND active=1", donor), "المتبرع غير متاح / Donor unavailable");
    check(open(oid), "الطلب غير موجود أو اكتمل / Request not found or already completed", 404);
    const old = one("SELECT id FROM donations WHERE donor=? AND oid=? AND status!='declined'", donor, oid);
    if (old) return old.id;
    const id = run("INSERT INTO donations(donor,oid,status,author) VALUES(?,?,?,?)", donor, oid, status, author).lastInsertRowid;
    event(oid, author, "donor");
    return Number(id);
  }
  // Public sign-up, optionally for one request. Volunteering for it counts as agreeing.
  function submit(d, me) {
    const staff = me?.active && ["admin", "coordinator"].includes(me.role);
    const author = me?.active ? me.id : null;
    const id = register(d, { source: "web", author });
    const ref = String(d.ref ?? "").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/\D/g, "");
    if (ref) link(id, Number(ref), author, staff ? "asked" : "agreed");
    log(author, "donorAdd", id, "web");
  }
  function donated(id, on, u) {
    const row = one("SELECT * FROM donations WHERE id=?", id);
    const date = day(on) || new Date().toISOString().slice(0, 10);
    run("UPDATE donations SET status='donated',donated_on=?,updated=CURRENT_TIMESTAMP WHERE id=?", date, id);
    run("UPDATE donors SET last_donation=max(coalesce(last_donation,''),?),updated=CURRENT_TIMESTAMP WHERE id=?", date, row.donor);
    if (row.oid) event(row.oid, u.id, "donated");
  }
  // A center may only confirm a donation for its own request, after the donor agreed.
  function status(id, d, u, denied) {
    const row = one("SELECT d.*,o.bank FROM donations d LEFT JOIN orders o ON o.id=d.oid WHERE d.id=?", id);
    check(row);
    if (u.role === "bank")
      check(row.bank && row.bank === u.bank && one("SELECT active FROM banks WHERE id=?", u.bank)?.active && row.status === "agreed" && d.status === "donated", denied, 403);
    check(["asked", "agreed"].includes(row.status) && ["agreed", "donated", "declined"].includes(d.status) && d.status !== row.status);
    if (d.status === "donated") donated(id, d.on, u);
    else run("UPDATE donations SET status=?,updated=CURRENT_TIMESTAMP WHERE id=?", d.status, id);
    return row.donor;
  }
  // A donation at a center that was not for a particular request.
  function general(donor, d, u) {
    check(one("SELECT 1 FROM donors WHERE id=?", donor));
    const id = run("INSERT INTO donations(donor,status,author) VALUES(?,'agreed',?)", donor, u.id).lastInsertRowid;
    donated(Number(id), d.on, u);
  }
  function toggle(id) {
    check(one("SELECT 1 FROM donors WHERE id=?", id));
    run("UPDATE donors SET active=1-active,updated=CURRENT_TIMESTAMP WHERE id=?", id);
  }
  const cols = "d.id,d.donor,d.oid,d.status,d.donated_on,d.created";
  const report = () => ({
    donors: all("SELECT id,name,phone,abo,rh,city,last_donation,active,source,created FROM donors ORDER BY coalesce(last_donation,''),id"),
    donations: all("SELECT " + cols + " FROM donations d ORDER BY d.id DESC"),
  });
  // What a center sees: only people who agreed to donate for its own requests.
  const forCenter = (bank) =>
    all(
      "SELECT " + cols + ",p.name,p.phone,p.abo,p.rh FROM donations d JOIN donors p ON p.id=d.donor JOIN orders o ON o.id=d.oid WHERE o.bank=? AND d.status IN ('agreed','donated') AND EXISTS(SELECT 1 FROM banks WHERE id=o.bank AND active=1) ORDER BY d.id DESC",
      bank,
    );
  return { register, link, submit, status, general, toggle, report, forCenter };
}
