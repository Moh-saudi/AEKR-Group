// What the client pays AEKR for a blood request: one coordination fee, quoted when
// the request is made and payable once a center accepts it. Separate from the
// center settlements (payments/ledger), which follow each center's agreement.
export const clientMethods = ["instapay", "wallet", "cash"];
const names = { instapay: "إنستاباي", wallet: "محفظة إلكترونية", cash: "نقدي" };

export function clientPayments({ db, one, all, run, check, str, cents, phoneNumber, digest, event, log }) {
  for (const col of ["client_fee INTEGER DEFAULT 0", "client_method TEXT"])
    try {
      db.exec("ALTER TABLE orders ADD COLUMN " + col);
    } catch {}
  db.exec(`CREATE TABLE IF NOT EXISTS client_payments(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,amount INTEGER,method TEXT,ref TEXT COLLATE NOCASE,author INTEGER REFERENCES users,status TEXT DEFAULT 'pending',reviewer INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP,reviewed TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS client_refs ON client_payments(method,ref) WHERE status!='rejected';
CREATE TABLE IF NOT EXISTS client_ledger(id INTEGER PRIMARY KEY,oid INTEGER REFERENCES orders,payment INTEGER UNIQUE REFERENCES client_payments,debit TEXT,credit TEXT,amount INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
DROP INDEX IF EXISTS client_accrual;
CREATE UNIQUE INDEX IF NOT EXISTS client_revenue ON client_ledger(oid) WHERE payment IS NULL AND credit='إيراد التنسيق';`);

  try {
    db.exec("ALTER TABLE client_payments ADD COLUMN refund TEXT");
  } catch {}

  const billing = () => ({
    fee: 0,
    instapay: "",
    wallet: "",
    cash: "",
    ...JSON.parse(one("SELECT value FROM settings WHERE name='billing'")?.value || "{}"),
  });
  function setBilling(d) {
    const text = (v, max) => (typeof v === "string" && v.trim() ? str(v, max) : "");
    const next = {
      fee: cents(d.fee),
      instapay: text(d.instapay, 80),
      wallet: text(d.wallet, 32) ? phoneNumber(d.wallet) : "",
      cash: text(d.cash, 200),
    };
    check(
      !next.fee || clientMethods.some((k) => next[k]),
      "أضف طريقة دفع واحدة على الأقل / Add at least one payment method",
    );
    run(
      "INSERT INTO settings VALUES('billing',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value",
      JSON.stringify(next),
    );
    return next;
  }

  // The price is fixed when the request is made, so a later change never surprises a client.
  const quote = (oid) => run("UPDATE orders SET client_fee=? WHERE id=?", billing().fee, oid);
  const accrued = (oid) => one("SELECT 1 FROM client_ledger WHERE oid=? AND payment IS NULL AND credit='إيراد التنسيق'", oid);
  // A second center may accept after the first one fell through; the fee is due once.
  function accepted(o) {
    if (o.client_fee && !accrued(o.id))
      run(
        "INSERT INTO client_ledger(oid,debit,credit,amount) VALUES(?,'ذمم العملاء','إيراد التنسيق',?)",
        o.id,
        o.client_fee,
      );
  }
  // A cancelled request earns nothing, so the revenue is reversed. What the client
  // already paid stays on the books as owed back until finance records the refund.
  function cancelled(o) {
    if (o.client_fee && accrued(o.id))
      run("INSERT INTO client_ledger(oid,debit,credit,amount) VALUES(?,'إيراد التنسيق','ذمم العملاء',?)", o.id, o.client_fee);
  }
  function refund(id, u, ref) {
    const p = one("SELECT p.*,o.status state FROM client_payments p JOIN orders o ON o.id=p.oid WHERE p.id=?", id);
    check(p?.status === "approved" && p.state === "cancelled", "الرد متاح لدفعة معتمدة على طلب ملغي");
    run("UPDATE client_payments SET status='refunded',refund=?,reviewer=?,reviewed=CURRENT_TIMESTAMP WHERE id=?", ref, u.id, id);
    run("INSERT INTO client_ledger(oid,debit,credit,amount) VALUES(?,'ذمم العملاء',?,?)", p.oid, names[p.method], p.amount);
    event(p.oid, u.id, "clientRefund");
    return p.oid;
  }
  const sum = (oid, status) =>
    one("SELECT coalesce(sum(amount),0) n FROM client_payments WHERE oid=? AND status=?", oid, status).n;
  const settled = (o) => sum(o.id, "approved") === (o.client_fee || 0);

  function summary(oid, instructions = false) {
    const o = one("SELECT id,status,client_fee fee,client_method method FROM orders WHERE id=?", oid);
    if (!o?.fee) return null;
    const rows = all("SELECT status,amount FROM client_payments WHERE oid=? ORDER BY id", oid);
    const of = (s) => rows.reduce((n, p) => n + (p.status === s ? p.amount : 0), 0);
    const paid = of("approved"),
      pending = of("pending");
    const due = ["accepted", "done"].includes(o.status);
    const out = {
      fee: o.fee,
      paid,
      pending,
      remaining: o.fee - paid - pending,
      method: o.method,
      due,
      rejected: rows.at(-1)?.status === "rejected",
      refund: o.status === "cancelled" ? paid : 0,
      refunded: of("refunded"),
    };
    if (instructions && due && out.remaining > 0) {
      const { instapay, wallet, cash } = billing();
      out.ways = { instapay, wallet, cash };
    }
    return out;
  }

  function add(oid, amount, method, ref, author) {
    const s = summary(oid);
    check(s?.due, "الدفع متاح بعد موافقة المركز / Payment opens once a center accepts");
    check(amount > 0 && amount <= s.remaining, "المبلغ يتجاوز المتبقي أو مسجل بالفعل / Amount exceeds the balance or is already recorded");
    check(
      !one("SELECT 1 FROM client_payments WHERE method=? AND ref=? AND status!='rejected'", method, ref),
      "رقم العملية مسجل من قبل / This reference is already recorded",
      409,
    );
    const id = run(
      "INSERT INTO client_payments(oid,amount,method,ref,author) VALUES(?,?,?,?,?)",
      oid,
      amount,
      method,
      ref,
      author,
    ).lastInsertRowid;
    run("UPDATE orders SET client_method=? WHERE id=?", method, oid);
    event(oid, author, "clientPay");
    log(author, "clientPay", Number(id), "AK-" + oid);
    return id;
  }

  // A client proves who they are with the receipt key from their own device, the
  // request number and the phone on it, or the account that made the request.
  function locate(d, me) {
    let row;
    if (d?.key) row = one("SELECT request_id id FROM intake WHERE receipt=?", digest(str(d.key, 64)));
    else if (d?.phone)
      row = one(
        "SELECT request_id id FROM intake WHERE request_id=? AND phone=?",
        Number(String(d.ref ?? "").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/\D/g, "")) || 0,
        phoneNumber(d.phone),
      );
    else if (me?.active && d?.id) row = one("SELECT id FROM orders WHERE id=? AND owner=?", Number(d.id), me.id);
    check(row, "الطلب غير موجود. راجع رقم الطلب والهاتف. / Request not found. Check the number and phone.", 404);
    return row.id;
  }
  function submit(d, me) {
    const oid = locate(d, me);
    const s = summary(oid, true);
    check(s?.due, "الدفع متاح بعد موافقة المركز / Payment opens once a center accepts");
    check(clientMethods.includes(d.method) && s.ways?.[d.method], "طريقة الدفع غير متاحة / Payment method unavailable");
    if (d.method === "cash") run("UPDATE orders SET client_method='cash' WHERE id=?", oid);
    else add(oid, s.remaining, d.method, str(d.reference, 64), me?.active ? me.id : null);
    return summary(oid, true);
  }

  function review(id, u, approve) {
    const p = one("SELECT * FROM client_payments WHERE id=?", id);
    check(p?.status === "pending" && p.author !== u.id, "المراجعة تتطلب دفعة معلقة وحسابًا آخر");
    run(
      "UPDATE client_payments SET status=?,reviewer=?,reviewed=CURRENT_TIMESTAMP WHERE id=?",
      approve ? "approved" : "rejected",
      u.id,
      id,
    );
    if (approve)
      run(
        "INSERT INTO client_ledger(oid,payment,debit,credit,amount) VALUES(?,?,?,'ذمم العملاء',?)",
        p.oid,
        id,
        names[p.method],
        p.amount,
      );
    event(p.oid, u.id, approve ? "clientApprove" : "clientReject");
    return p.oid;
  }

  // Finance sees every request a client owes or paid for, without patient details.
  const report = () => ({
    orders: all("SELECT id,status,client_fee,created FROM orders WHERE client_fee>0 AND (status IN ('accepted','done') OR EXISTS(SELECT 1 FROM client_payments p WHERE p.oid=orders.id AND p.status IN ('approved','pending'))) ORDER BY id DESC").map(
      ({ client_fee, ...o }) => ({ ...o, ...summary(o.id) }),
    ),
    payments: all("SELECT p.*,u.name author_name FROM client_payments p LEFT JOIN users u ON u.id=p.author ORDER BY p.id DESC"),
    ledger: all("SELECT * FROM client_ledger ORDER BY id DESC"),
  });
  return { billing, setBilling, quote, accepted, cancelled, refund, settled, summary, add, submit, locate, review, report };
}
