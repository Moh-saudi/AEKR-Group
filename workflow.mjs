import { initial, checks, labels } from "./workflow-schema.mjs";
import { randomUUID } from "node:crypto";
export function workflow({ one, run, all, db, check, str, log, clientSettled }) {
  db.exec(`CREATE TABLE IF NOT EXISTS cases(oid INTEGER PRIMARY KEY REFERENCES orders,info TEXT,stage TEXT,verification TEXT DEFAULT 'pending');
 CREATE TABLE IF NOT EXISTS case_events(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,actor INTEGER,kind TEXT,note TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS case_files(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,label TEXT,mime TEXT,content BLOB);`);
  run(
    "INSERT OR IGNORE INTO settings VALUES('workflow',?)",
    JSON.stringify(initial()),
  );
  const config = () => ({
    ...initial(),
    ...JSON.parse(
      one("SELECT value FROM settings WHERE name='workflow'").value,
    ),
  });
  const lookup = (c, k, id) => {
    const row = c[k].find((x) => x.active && x.id === id);
    check(row);
    return row;
  };
  function edit(d) {
    const c = config(),
      k = d.group;
    check(
      Object.hasOwn(labels, k) && Number(d.version) === c.version,
      "حدّث الإعدادات / Refresh settings",
      409,
    );
    let r = c[k].find((x) => x.id === d.item);
    if (!r) {
      check(
        !d.item &&
          ["units", "hospitals", "docs", "priorities", "fields"].includes(k),
      );
      r = { id: randomUUID(), active: true, extra: k === "fields" };
      c[k].push(r);
    }
    if (d.toggle) {
      check(!["messages", "templates", "core"].includes(k));
      r.active = !r.active;
    } else {
      for (const l of ["ar", "en"]) {
        if (k === "templates") {
          check(typeof d[l] === "string" && /^[a-z0-9_]{0,128}$/.test(d[l]));
          r[l] = d[l];
        } else r[l] = str(d[l], k === "messages" ? 400 : 120);
        if (k === "messages") check(r[l].includes("{ref}"));
      }
      if (["fields", "docs"].includes(k)) r.required = d.required === "yes";
      if (k === "priorities") {
        check(
          ["date", "urgent", "normal"].includes(d.mode) &&
            /^[1-9]\d?$/.test(d.rank),
        );
        Object.assign(r, { mode: d.mode, rank: Number(d.rank) });
      }
    }
    if (["units", "priorities"].includes(k)) check(c[k].some((x) => x.active));
    c.version++;
    run("UPDATE settings SET value=? WHERE name='workflow'", JSON.stringify(c));
  }
  const event = (id, actor, kind, note = "") =>
    run(
      "INSERT INTO case_events(oid,actor,kind,note) VALUES(?,?,?,?)",
      id,
      actor,
      kind,
      note,
    );
  function file(id, label, data) {
    const buf = Buffer.from(str(data, 4300000), "base64");
    const mime =
      buf.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : buf.subarray(0, 3).toString("hex") === "ffd8ff"
          ? "image/jpeg"
          : buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
            ? "image/png"
            : null;
    check(mime && buf.length <= 3145728, "ملف غير صالح / Invalid attachment");
    return Number(
      run(
        "INSERT INTO case_files(oid,label,mime,content) VALUES(?,?,?,?)",
        id,
        JSON.stringify(label),
        mime,
        buf,
      ).lastInsertRowid,
    );
  }
  function save(id, d, actor) {
    const c = config();
    check(
      Number(d.configVersion) === c.version,
      "تغيّرت الإعدادات، حدّث الصفحة / Refresh the form",
      409,
    );
    check(
      d.privacy === "yes" &&
        ["A", "B", "AB", "O", "?"].includes(d.abo) &&
        ["+", "-", "?"].includes(d.rh),
    );
    const priority = lookup(c, "priorities", d.priority),
      unit = lookup(c, "units", d.unit);
    const info = {
      priority,
      unit,
      abo: d.abo,
      rh: d.rh,
      privacy: true,
      fields: [],
      docs: c.docs.filter((x) => x.active),
    };
    if (priority.mode === "date") {
      check(
        /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d.appointment) &&
          Number.isFinite(Date.parse(d.appointment)),
      );
      info.appointment = d.appointment;
    }
    for (const r of c.fields.filter((x) => x.active)) {
      const k = r.id;
      if (
        (k === "relationship" && d.requester !== "family") ||
        (k === "delivered" && d.sample !== "yes") ||
        (k === "donorCount" && d.donors !== "yes")
      )
        continue;
      if (!d[k] && !r.required) continue;
      let v = str(d[k], k === "diagnosis" ? 500 : 90);
      if (["sample", "delivered", "donors"].includes(k))
        check(["yes", "no", "unknown"].includes(v));
      if (k === "age") {
        check(
          /^\d{1,3}$/.test(v) &&
            ["years", "months", "days"].includes(d.ageUnit),
        );
        info.ageUnit = d.ageUnit;
      }
      if (k === "donorCount") check(/^[1-9]\d{0,2}$/.test(v));
      if (k === "backup") check(/^[+0-9 ()-]{8,32}$/.test(v));
      info.fields.push({ ...r, value: v });
    }
    let total = 0;
    for (const r of info.docs) {
      const data = d.files?.[r.id];
      if (data) {
        total += Buffer.byteLength(data, "base64");
        check(total <= 6291456);
        file(id, r, data);
      } else check(!r.required, "مستند مطلوب / Required document");
    }
    run(
      "INSERT INTO cases(oid,info,stage) VALUES(?,?,'received')",
      id,
      JSON.stringify(info),
    );
    event(id, actor, "received");
  }
  function read(o, ops, staff) {
    const r = one("SELECT * FROM cases WHERE oid=?", o.id);
    if (!r) return;
    const info = JSON.parse(r.info);
    // When it last moved, so the console can point at requests left waiting.
    o.since = one("SELECT max(created) at FROM case_events WHERE oid=? AND kind NOT IN ('note','file','donor')", o.id).at || o.created;
    o.case = {
      stage: r.stage,
      verification: r.verification,
      priority: info.priority,
      unit: info.unit,
      appointment: info.appointment,
    };
    if (staff)
      o.case.sampleInfo = info.fields.filter((r) =>
        ["sample", "delivered"].includes(r.id),
      );
    // Reports only need how long each center took to answer.
    if (ops && o.brief)
      o.case.history = all("SELECT kind,created,note FROM case_events WHERE oid=? AND kind IN ('technical','accepted','declined') ORDER BY id DESC", o.id);
    else if (ops)
      Object.assign(o.case, info, {
        files: all("SELECT id,label FROM case_files WHERE oid=?", o.id).map(
          (f) => ({ ...f, label: JSON.parse(f.label) }),
        ),
        history: all(
          "SELECT e.kind,e.created,e.note,u.name FROM case_events e LEFT JOIN users u ON u.id=e.actor WHERE e.oid=? ORDER BY e.id DESC",
          o.id,
        ),
      });
  }
  function change(o, u, d) {
    const r = one("SELECT * FROM cases WHERE oid=?", o.id);
    if (!r) return;
    const act = d.act,
      ops = ["admin", "coordinator"].includes(u.role),
      staff =
        u.role === "bank" &&
        o.bank === u.bank &&
        one("SELECT active FROM banks WHERE id=?", u.bank)?.active;
    let stage = {
      route: "technical",
      accept: "accepted",
      decline: "declined",
      withdraw: "declined",
      finish: "done",
      cancel: "cancelled",
    }[act];
    let verification = r.verification;
    if (act === "route") {
      check(
        ["reviewed", "declined", "technical", "verified"].includes(r.stage),
        "راجع الطلب أولًا / Review first",
      );
      verification = "pending";
    }
    if (act === "finish") check(ops, "غير مصرح / Access denied", 403);
    if (act === "withdraw") verification = "pending";
    if (act === "accept")
      check(
        r.stage === "verified",
        "مراجعة المركز مطلوبة / Center review required",
      );
    if (act === "case") {
      const k = d.kind;
      check(
        ops || staff || (u.role === "finance" && k === "closed"),
        "غير مصرح / Access denied",
        403,
      );
      if (k === "note" || k === "file") {
        check(ops && r.stage !== "closed");
        if (k === "file")
          file(o.id, lookup(JSON.parse(r.info), "docs", d.document), d.file);
        event(o.id, u.id, k, k === "note" ? str(d.note, 400) : "");
        return;
      }
      if (k === "verified") {
        check(
          (staff || u.role === "admin") &&
            o.bank &&
            o.status === "waiting" &&
            ["technical", "verified"].includes(r.stage) &&
            Object.hasOwn(checks, d.verification),
        );
        verification = d.verification;
        stage = ["complete", "na"].includes(verification)
          ? "verified"
          : "technical";
      } else if (k === "closed") {
        check(clientSettled(o), "رسوم العميل لم تُسدد بالكامل / The client fee is not settled");
        check(
          ["admin", "finance"].includes(u.role) &&
            o.status === "done" &&
            r.stage === "done" &&
            one(
              "SELECT coalesce(sum(amount),0) total FROM payments WHERE oid=? AND status='approved'",
              o.id,
            ).total === (o.fee || 0),
        );
        stage = k;
      } else {
        check(
          ops &&
            ["missing", "reviewed"].includes(k) &&
            ["received", "missing", "reviewed", "declined"].includes(r.stage),
        );
        stage = k;
      }
    }
    check(stage);
    run(
      "UPDATE cases SET stage=?,verification=? WHERE oid=?",
      stage,
      verification,
      o.id,
    );
    event(
      o.id,
      u.id,
      stage,
      act === "route"
        ? "#" + Number(d.bank)
        : d.kind === "verified"
          ? verification
          : d.note
            ? str(d.note, 400)
            : "",
    );
  }
  return { config, edit, save, read, event, change, attach: file };
}
