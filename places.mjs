// Hospitals and blood centers the app shows to people. Sending a patient to a
// wrong number costs time, so a place appears only after someone on the team
// has called it, and the date of that call is kept and shown.
import { governorates } from "./governorates.mjs";

// Numbers listed by the national blood service, still to be confirmed by phone:
// they start hidden. https://smc.gov.eg/nationalbloodtransfu/departments/bloodBank
const listed = [
  ["sharqia", "الزقازيق", "Zagazig", "0552380742"], ["damietta", "دمياط", "Damietta", "0572328982"],
  ["beheira", "دمنهور", "Damanhour", "0453337097"], ["aswan", "أسوان", "Aswan", "0972418629"],
  ["ismailia", "الإسماعيلية", "Ismailia", "0643103835"], ["fayoum", "الفيوم", "Fayoum", "0842170311"],
  ["assiut", "أسيوط", "Assiut", "0882370016"], ["luxor", "الأقصر", "Luxor", "0952283578"],
];

export function places({ db, one, all, run, check, str, denied }) {
  db.exec("CREATE TABLE IF NOT EXISTS places(id INTEGER PRIMARY KEY,kind TEXT NOT NULL,ar TEXT NOT NULL,en TEXT NOT NULL,gov TEXT NOT NULL,address TEXT,phone TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 0,checked TEXT)");
  if (!one("SELECT 1 FROM settings WHERE name='places'")) {
    for (const [gov, ar, en, phone] of listed)
      run("INSERT INTO places(kind,ar,en,gov,phone) VALUES('center',?,?,?,?)", "مركز نقل الدم - " + ar, "Blood transfusion center - " + en, gov, phone);
    run("INSERT INTO settings(name,value) VALUES('places','listed')");
  }
  const get = (id) => one("SELECT * FROM places WHERE id=?", id);
  // Landlines and short hotlines, which the mobile-number check would refuse.
  function phone(v) {
    const n = String(v ?? "").replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632).replace(/[\s()-]/g, "");
    check(/^\+?\d{3,15}$/.test(n), "راجع رقم الهاتف");
    return n;
  }
  const acts = ["place", "togglePlace", "deletePlace"];
  function act(name, id, d, u) {
    check(name === "deletePlace" ? u.role === "admin" : ["admin", "coordinator"].includes(u.role), denied, 403);
    const old = id ? get(id) : null;
    check(!id || old, "المكان غير موجود", 404);
    if (name === "place") {
      check(["hospital", "center"].includes(d.kind), "اختر نوع المكان");
      check(Object.hasOwn(governorates, d.gov), "اختر المحافظة");
      const v = [d.kind, str(d.ar), str(d.en), d.gov, d.address ? str(d.address, 200) : "", phone(d.phone)];
      if (!id) return { target: Number(run("INSERT INTO places(kind,ar,en,gov,address,phone) VALUES(?,?,?,?,?,?)", ...v).lastInsertRowid) };
      run("UPDATE places SET kind=?,ar=?,en=?,gov=?,address=?,phone=? WHERE id=?", ...v, id);
      // A new number has not been called yet.
      if (v[5] !== old.phone) run("UPDATE places SET active=0,checked=NULL WHERE id=?", id);
      return { target: id };
    }
    check(old, "المكان غير موجود", 404);
    if (name === "deletePlace") run("DELETE FROM places WHERE id=?", id);
    else if (old.active) run("UPDATE places SET active=0 WHERE id=?", id);
    else run("UPDATE places SET active=1,checked=date('now') WHERE id=?", id);
    return { target: id, detail: name === "togglePlace" ? String(1 - old.active) : old.ar };
  }
  return {
    acts, act,
    all: () => all("SELECT * FROM places ORDER BY kind,gov,ar"),
    shown: () => all("SELECT id,kind,ar,en,gov,address,phone,checked FROM places WHERE active=1 ORDER BY gov,ar"),
  };
}
