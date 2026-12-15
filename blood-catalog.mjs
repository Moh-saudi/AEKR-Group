export function bloodCatalog({ db, all, one, run, tx, check, str }) {
  tx(() => {
    db.exec(`CREATE TABLE IF NOT EXISTS blood_types(
 id INTEGER PRIMARY KEY,ar TEXT NOT NULL,en TEXT NOT NULL COLLATE NOCASE,
 presets TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS order_products(
 oid INTEGER PRIMARY KEY REFERENCES orders(id), type_id INTEGER NOT NULL REFERENCES blood_types(id),
 ar TEXT NOT NULL,en TEXT NOT NULL,variant_ar TEXT NOT NULL,variant_en TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS blood_options(
 id INTEGER PRIMARY KEY, parent INTEGER NOT NULL REFERENCES blood_types(id),ar TEXT NOT NULL,en TEXT NOT NULL COLLATE NOCASE,active INTEGER NOT NULL DEFAULT 1);`);
    if (!one("SELECT 1 FROM settings WHERE name='bloodCatalog1'")) {
      for (const [ar, en, presets] of [
        ["دم", "Blood", ""],
        ["صفائح دموية", "Platelets", "6,12,18,24,36,48"],
        ["بلازما", "Plasma", ""],
        ["كرايو", "Cryoprecipitate", ""],
      ])
        run(
          "INSERT INTO blood_types(ar,en,presets) VALUES(?,?,?)",
          ar,
          en,
          presets,
        );
      for (const [ar, en] of [
        ["مكثف", "Packed"],
        ["مشع", "Irradiated"],
        ["مفلتر", "Filtered"],
        ["مغسول", "Washed"],
      ])
        run("INSERT INTO blood_options(parent,ar,en) VALUES(1,?,?)", ar, en);
      run("INSERT INTO settings VALUES('bloodCatalog1','1')");
    }
  });
  tx(() => {
    if (!one("SELECT 1 FROM settings WHERE name='specs2'")) {
      for (const [parent, ar, en] of [
        [1, "CMV سالب", "CMV negative"],
        [2, "متعددة المتبرعين", "Pooled platelets"],
        [2, "متبرع واحد بالفصل", "Single-donor apheresis"],
        [2, "CMV سالب", "CMV negative"],
        [3, "بلازما طازجة مجمدة", "Fresh frozen plasma (FFP)"],
      ])
        if (
          !one(
            "SELECT 1 FROM blood_options WHERE parent=? AND (ar=? OR en=?)",
            parent,
            ar,
            en,
          )
        )
          run(
            "INSERT INTO blood_options(parent,ar,en) VALUES(?,?,?)",
            parent,
            ar,
            en,
          );
      run("INSERT INTO settings VALUES('specs2','1')");
    }
  });
  function catalog(admin) {
    return all(
      "SELECT * FROM blood_types " +
        (admin ? "" : "WHERE active=1") +
        " ORDER BY id",
    ).map((t) => ({
      ...t,
      options: all(
        "SELECT * FROM blood_options WHERE parent=? " +
          (admin ? "" : "AND active=1") +
          " ORDER BY id",
        t.id,
      ),
    }));
  }
  function edit(d, id) {
    const option = d.act.endsWith("Option"),
      table = option ? "blood_options" : "blood_types";
    if (d.act.startsWith("toggle")) {
      const r = run(
        "UPDATE " +
          table +
          " SET active=1-active" +
          (option ? "" : ",version=version+1") +
          " WHERE id=? AND active=?",
        id,
        Number(d.version),
      );
      check(r.changes === 1);
      return id;
    }
    const ar = str(d.ar, 80),
      en = str(d.en, 80);
    check(
      !one(
        "SELECT id FROM " +
          table +
          " WHERE (ar=? OR en=?) AND id<>? " +
          (option ? "AND parent=?" : ""),
        ar,
        en,
        id,
        ...(option ? [Number(d.parent)] : []),
      ),
    );
    if (option) {
      check(
        !id &&
          one(
            "SELECT id FROM blood_types WHERE id=? AND active=1",
            Number(d.parent),
          ),
      );
      return run(
        "INSERT INTO blood_options(parent,ar,en) VALUES(?,?,?)",
        Number(d.parent),
        ar,
        en,
      ).lastInsertRowid;
    }
    const nums = String(d.presets ?? "")
      .trim()
      .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
      .split(/[,،\s]+/)
      .filter(Boolean);
    check(nums.length <= 24 && nums.every((n) => /^[1-9]\d{0,2}$/.test(n)));
    const presets = [...new Set(nums)].join(",");
    if (!id)
      return run(
        "INSERT INTO blood_types(ar,en,presets) VALUES(?,?,?)",
        ar,
        en,
        presets,
      ).lastInsertRowid;
    check(
      run(
        "UPDATE blood_types SET ar=?,en=?,presets=?,version=version+1 WHERE id=? AND version=?",
        ar,
        en,
        presets,
        id,
        Number(d.version),
      ).changes === 1,
    );
    return id;
  }
  function save(oid, d) {
    const type = one(
      "SELECT * FROM blood_types WHERE id=? AND active=1",
      Number(d.product || 0),
    );
    check(type && Number(d.productVersion) === type.version);
    const ids = d.variants ?? (d.variant ? [d.variant] : []);
    check(
      Array.isArray(ids) &&
        ids.length <= 40 &&
        new Set(ids.map(Number)).size === ids.length,
    );
    const opts = ids.map((id) =>
      one(
        "SELECT * FROM blood_options WHERE id=? AND parent=? AND active=1",
        Number(id),
        type.id,
      ),
    );
    check(opts.every(Boolean));
    run(
      "INSERT INTO order_products VALUES(?,?,?,?,?,?)",
      oid,
      type.id,
      type.ar,
      type.en,
      opts.map((o) => o.ar).join("، "),
      opts.map((o) => o.en).join(", "),
    );
  }
  return { catalog, edit, save };
}
