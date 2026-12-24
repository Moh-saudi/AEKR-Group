export function intake({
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
}) {
  db.exec(`CREATE TABLE IF NOT EXISTS intake(
 request_id INTEGER PRIMARY KEY REFERENCES orders(id), doctor TEXT NOT NULL,
 requester TEXT NOT NULL,relationship TEXT NOT NULL,phone TEXT NOT NULL,
 donors INTEGER NOT NULL,lang TEXT NOT NULL,receipt TEXT UNIQUE NOT NULL,
 wa TEXT NOT NULL,consent INTEGER NOT NULL);`);
  // Where the request came from. Staff typing in a call or chat set it; the site is "web".
  try {
    db.exec("ALTER TABLE intake ADD COLUMN source TEXT DEFAULT 'web'");
  } catch {}
  function publicConfig() {
    const { templates, messages, ...c } = flow.config();
    for (const k of Object.keys(c))
      if (Array.isArray(c[k])) c[k] = c[k].filter((x) => x.active);
    return c;
  }
  app.get("/api/components", (req, res) =>
    res.json({
      products: products.catalog(false),
      config: publicConfig(),
      me: req.me?.active ? req.me : null,
      fee: client.billing().fee,
    }),
  );
  app.post("/api/receipt", limit(), (req, res) => {
    const oid = client.locate(req.body, req.me);
    const row = one(
      "SELECT id,status,bank IS NULL unassigned FROM orders WHERE id=?",
      oid,
    );
    res.json({
      ...row,
      stage: one("SELECT stage FROM cases WHERE oid=?", row.id)?.stage,
      client: client.summary(oid, true),
      number: contactNumber(),
    });
  });
  app.post("/api/client-pay", limit(), (req, res) =>
    res.json(tx(() => client.submit(req.body, req.me))),
  );
  app.post("/api/intake", limit(), (req, res) => {
    const d = req.body || {};
    check(typeof d.key === "string" && /^[a-f0-9]{64}$/.test(d.key));
    const receipt = digest(d.key);
    const owner =
      req.me?.active && ["member", "coordinator", "admin"].includes(req.me.role)
        ? req.me.id
        : null;
    const result = tx(() => {
      const existing = one(
        "SELECT request_id id FROM intake WHERE receipt=?",
        receipt,
      );
      if (existing) return existing;
      check(/^[1-9]\d{0,2}$/.test(d.units));
      check(["self", "family"].includes(d.requester));
      const phone = str(d.phone, 32)
        .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
        .replace(/[\s()+-]/g, "")
        .replace(/^00/, "")
        .replace(/^01/, "201");
      check(/^[1-9]\d{7,14}$/.test(phone), "راجع رقم الهاتف");
      const id = run(
        "INSERT INTO orders(owner,hospital,blood,units,status) VALUES(?,?,?,?,'waiting')",
        owner,
        str(d.hospital),
        d.abo + " " + d.rh,
        Number(d.units),
      ).lastInsertRowid;
      flow.save(id, d, owner);
      products.save(id, d);
      client.quote(id);
      const lang = d.lang === "en" ? "en" : "ar";
      const consent = d.consent === "yes";
      const staff = ["coordinator", "admin"].includes(req.me?.role);
      const source =
        staff && ["phone", "whatsapp", "visit", "email"].includes(d.source)
          ? d.source
          : "web";
      run(
        "INSERT INTO intake(request_id,doctor,requester,relationship,phone,donors,lang,receipt,wa,consent,source) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        id,
        d.doctor ? str(d.doctor) : "",
        d.requester,
        d.requester === "family" && d.relationship ? str(d.relationship) : "",
        phone,
        ["yes", "no"].includes(d.donors) ? Number(d.donors === "yes") : -1,
        lang,
        receipt,
        consent ? "manual" : "off",
        Number(consent),
        source,
      );
      log(owner, "request", id, source === "web" ? "" : source);
      return { id, send: consent, phone, lang };
    });
    res.json({ id: result.id, number: contactNumber() });
    if (result.send) void dispatch(result);
  });
  async function dispatch({ id, phone, lang }) {
    const {
      WA_TOKEN,
      WA_PHONE_ID,
      WA_GRAPH_VERSION,
      WA_TEMPLATE: baseTemplate,
    } = process.env;
    const WA_TEMPLATE = flow.config().templates[0][lang] || baseTemplate;
    if (
      !WA_TOKEN ||
      !/^\d+$/.test(WA_PHONE_ID) ||
      !/^v\d+\.\d+$/.test(WA_GRAPH_VERSION) ||
      !WA_TEMPLATE
    )
      return;
    const set = (s) => run("UPDATE intake SET wa=? WHERE request_id=?", s, id);
    set("pending");
    try {
      const r = await fetch(
        "https://graph.facebook.com/" +
          WA_GRAPH_VERSION +
          "/" +
          WA_PHONE_ID +
          "/messages",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + WA_TOKEN,
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phone,
            type: "template",
            template: {
              name: WA_TEMPLATE,
              language: { code: lang },
              components: [
                {
                  type: "body",
                  parameters: [{ type: "text", text: "AK-" + id }],
                },
              ],
            },
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const data = await r.json();
      set(r.ok && data.messages?.[0]?.id ? "accepted" : "failed");
    } catch {
      set("failed");
    }
  }
}
