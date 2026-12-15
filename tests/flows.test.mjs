import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
test("AEKR shared API", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-check-"));
  const app = createApp({ folder });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    rmSync(folder, { recursive: true });
  });
  const sessions = {};
  async function call(role, path, data, status = 200) {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method: data ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + (sessions[role] || ""),
        },
        body: JSON.stringify(data),
      },
    );
    const out = await res.json();
    assert.equal(
      res.status,
      status,
      role + " " + (data?.act || path) + " " + out.error,
    );
    return out;
  }
  const data = (r) => call(r, "data");
  const act = (r, act, values = {}, code) =>
    call(r, "action", { act, ...values }, code);

  assert.equal(
    app.locals.db.prepare("SELECT count(*) n FROM users").get().n,
    0,
  );
  assert.equal(
    app.locals.db.prepare("SELECT count(*) n FROM banks").get().n,
    0,
  );
  const credentials = (role) => ({
    name: role,
    email: role + "@example.invalid",
    password: "isolated-suite-only",
  });
  const first = await call("guest", "register", credentials("admin"));
  app.locals.db
    .prepare("UPDATE users SET role='admin' WHERE id=?")
    .run(first.me.id);
  sessions.admin = first.token;
  for (const [name, direction, fee] of [
    ["A", "in", 125],
    ["B", "out", 80],
  ])
    await act("admin", "bank", { name, direction, fee, city: "City" });
  for (const role of ["finance", "member", "bank", "coordinator"]) {
    await act("admin", "user", { ...credentials(role), role, bank: 1 });
    sessions[role] = (await call(role, "login", credentials(role))).token;
  }
  await t.test("admin controls public WhatsApp", async () => {
    await act("member", "setWhatsApp", { number: "01001242884" }, 403);
    await act("admin", "setWhatsApp", { number: "123" }, 400);
    await act("admin", "setWhatsApp", { number: "01001242884" });
    assert.equal((await call("guest", "whatsapp")).number, "201001242884");
    assert.equal((await data("admin")).whatsapp, "201001242884");
  });

  const item = {
    product: 1,
    productVersion: 1,
    bank: 1,
    hospital: "اختبار",
    blood: "A+",
    units: 2,
  };

  const submit = async (role, values, status = 200) => {
    const order = await call(
      role,
      "intake",
      {
        ...values,
        configVersion: values.configVersion || 1,
        files: values.configVersion
          ? { order: Buffer.from("%PDF-1.4").toString("base64") }
          : undefined,
        privacy: "yes",
        priority: "normal",
        unit: "unit",
        abo: "A",
        rh: "+",
        donors: "no",
        requester: "self",
        doctor: "Doctor",
        phone: "01000000000",
        key: crypto.randomUUID().replaceAll("-", "").repeat(2),
      },
      status,
    );
    if (status !== 200) return;
    await act("coordinator", "case", {
      id: order.id,
      version: 1,
      kind: "reviewed",
    });
    await act("coordinator", "route", { id: order.id, version: 2, bank: 1 });
    return order;
  };
  await t.test("registration and isolation", async () => {
    await call("guest", "data", undefined, 401);
    const signed = await call("other", "register", {
      name: "test",
      email: "test@example.org",
      password: "example test 2026",
      role: "admin",
    });
    assert.equal(signed.me.role, "member");
    sessions.other = signed.token;
    await act("member", "bank", {}, 403);
    const catalog = (await data("member")).products;
    assert.equal(catalog.length, 4);
    assert.equal(catalog[1].presets, "6,12,18,24,36,48");
    await submit("member", { ...item, product: 0 }, 400);
    await submit("member", { ...item, units: 0 }, 400);
    await submit("member", item);
    assert.equal((await data("other")).orders.length, 0);
    assert.equal((await data("member")).users.length, 0);
    await act("other", "cancel", { id: 1, version: 3 }, 403);
    await act("bank", "request", item, 409);
    await act("member", "inquiry", { service: "المراكز" });
    await act("admin", "resolve", { id: 1 });
    assert.equal((await data("member")).inquiries[0].done, 1);
  });
  await t.test("decline, reroute and reject stale state", async () => {
    await act("bank", "decline", { id: 1, version: 3 });
    await act("coordinator", "route", { id: 1, version: 4, bank: 2 });
    assert.equal((await data("bank")).orders.length, 0);
    await act("admin", "case", {
      id: 1,
      kind: "verified",
      verification: "na",
      version: 5,
    });
    await act("bank", "accept", { id: 1, version: 6 }, 403);
    await act("admin", "accept", { id: 1, version: 4 }, 409);
    await act("admin", "accept", { id: 1, version: 6 });
    await act("coordinator", "finish", { id: 1, version: 7 });
    await act("coordinator", "finish", { id: 1, version: 7 }, 409);
    const financial = await data("finance");
    assert.equal(financial.ledger[0].credit, "مستحقات المركز");
    assert.equal(financial.ledger[0].amount, 8000);
    assert.equal(financial.orders[0].hospital, undefined);
  });
  await t.test(
    "manual review, rejection, reserved balance, unique receipts",
    async () => {
      const part = {
        id: 1,
        amount: "50.17",
        method: "تحويل بنكي",
        ref: "REF1",
      };
      await act("finance", "pay", part);
      await act("finance", "approve", { id: 1 }, 400);
      await act("finance", "pay", { ...part, ref: "REF2" }, 400);
      await act("admin", "reject", { id: 1 });
      await act("finance", "pay", part);
      await act("admin", "approve", { id: 2 });
      await act("admin", "approve", { id: 2 }, 400);
      await act("finance", "pay", { ...part, amount: "29.83" }, 409);
      await act("finance", "pay", { ...part, amount: "29.83", ref: "REF2" });
      await act("admin", "approve", { id: 3 });
      const ledger = (await data("finance")).ledger;
      assert.equal(ledger.length, 3);
      assert.equal(ledger[0].amount + ledger[1].amount, ledger[2].amount);
    },
  );
  await t.test("agreement snapshot and incoming payment", async () => {
    await submit("coordinator", item);
    await act("admin", "bank", {
      id: 1,
      name: "one",
      city: "Cairo",
      fee: "999",
      direction: "out",
    });
    await act("bank", "case", {
      id: 2,
      version: 3,
      kind: "verified",
      verification: "complete",
    });
    await act("bank", "accept", { id: 2, version: 4 });
    await act("admin", "toggleBank", { id: 1 }, 400);
    await act("coordinator", "finish", { id: 2, version: 5 });
    const l = (await data("finance")).ledger[0];
    assert.equal(l.debit, "ذمم المركز");
    assert.equal(l.amount, 12500);
    await act("admin", "pay", {
      id: 2,
      amount: "125",
      method: "نقدي",
      ref: "R3",
    });
    await act("finance", "approve", { id: 4 });
    assert.equal((await data("finance")).ledger[0].credit, "ذمم المركز");
  });
  await t.test("product catalog, snapshots and authorization", async () => {
    const values = { ar: "نوع", en: "Item", presets: "٦، ١٢" };
    await act("member", "saveProduct", values, 403);
    const { id } = await act("admin", "saveProduct", values);
    const option = await act("admin", "addOption", {
      parent: id,
      ar: "صفة",
      en: "Option",
    });
    await submit("member", { ...item, variant: option.id }, 400);
    const order = await submit("member", {
      ...item,
      product: id,
      variant: option.id,
    });
    await act("admin", "toggleOption", { id: option.id, version: 1 });
    await submit("member", { ...item, product: id, variant: option.id }, 400);
    await act("admin", "saveProduct", {
      ...values,
      id,
      version: 1,
      en: "Changed",
    });
    await submit("member", { ...item, product: id }, 400);
    await act("admin", "toggleProduct", { id, version: 1 });
    await submit("member", { ...item, product: id, productVersion: 3 }, 400);
    assert.equal(
      (await data("member")).products.some((p) => p.id === id),
      false,
    );
    const saved = (await data("bank")).orders.find((o) => o.id === order.id);
    assert.equal(saved.en, "Item");
    assert.equal(saved.variant_ar, "صفة");
    await act("admin", "toggleProduct", { id, version: 0 });
    assert.equal(
      (await data("member")).products.find((p) => p.id === id).presets,
      "6,12",
    );
  });
  await t.test("guest intake, private receipt and routing", async () => {
    const d = {
      ...item,
      key: "a".repeat(64),
      phone: "01000000000",
      doctor: "Doctor",
      files: { order: Buffer.from("%PDF-1.4\n%%EOF").toString("base64") },
      configVersion: 1,
      privacy: "yes",
      priority: "normal",
      unit: "unit",
      abo: "A",
      rh: "+",
      donors: "no",
      requester: "family",
      consent: "",
    };
    await call("guest", "intake", d, 400);
    d.relationship = "parent";
    const { id } = await call("guest", "intake", d);
    assert.equal((await call("guest", "intake", d)).id, id);
    const receipt = await call("guest", "receipt", { key: d.key });
    assert.equal(receipt.unassigned, 1);
    assert.equal(receipt.phone, undefined);
    assert.equal(
      (await data("bank")).orders.some((x) => x.id === id),
      false,
    );
    const order = (await data("coordinator")).orders.find((x) => x.id === id);
    const fileId = order.case.files[0].id;
    assert.equal(
      (await call("coordinator", "document", { id: fileId })).mime,
      "application/pdf",
    );
    await call("guest", "document", { id: fileId }, 401);
    for (const role of ["member", "finance", "bank"])
      await call(role, "document", { id: fileId }, 403);
    await act("coordinator", "route", { id, bank: 1, version: 1 }, 400);
    assert.equal(order.bank, null);
    assert.equal(order.relationship, "parent");
    await act("admin", "accept", { id, version: 1 }, 403);
    await act("coordinator", "case", { id, kind: "reviewed", version: 1 });
    await act("coordinator", "route", { id, version: 2, bank: 1 });
    const b = (await data("bank")).orders.find((x) => x.id === id);
    assert.equal(b.phone, undefined);
    assert.equal(b.bank, 1);
    assert.equal(b.case.fields, undefined);
    await act("bank", "accept", { id, version: 3 }, 400);
    await act("bank", "case", {
      id,
      version: 3,
      kind: "verified",
      verification: "complete",
    });
    await act("bank", "accept", { id, version: 4 });
    await act("coordinator", "finish", { id, version: 5 });
    await act("finance", "case", { id, version: 6, kind: "closed" }, 400);
    const due = (await data("finance")).orders.find((o) => o.id === id).fee;
    const payment = await act("finance", "pay", {
      id,
      method: "نقدي",
      ref: "FULL-TEST",
      amount: due / 100,
    });
    await act("admin", "approve", { id: payment.id });
    await act("finance", "case", { id, version: 6, kind: "closed" });
    assert.equal(
      (await call("guest", "receipt", { key: d.key })).stage,
      "closed",
    );
    const other = await call("guest", "intake", {
      ...d,
      key: "b".repeat(64),
      requester: "self",
      consent: "",
    });
    await act("admin", "cancel", { id: other.id, version: 1 });
  });
  await t.test(
    "bilingual admin configuration, stale edits and required uploads",
    async () => {
      const d = {
        group: "docs",
        item: "order",
        version: 1,
        ar: "طلب مختوم",
        en: "Stamped request",
        required: "yes",
      };
      await act("member", "config", d, 403);
      await act("admin", "config", d);
      await act("admin", "config", d, 409);
      const c = (await call("guest", "components")).config;
      assert.equal(c.docs[0].en, d.en);
      assert.equal(c.docs[0].required, true);
      assert.equal(c.templates, undefined);
      const body = {
        ...item,
        phone: "01000000000",
        key: "f".repeat(64),
        doctor: "Doctor",
        configVersion: 2,
        privacy: "yes",
        priority: "normal",
        unit: "unit",
        abo: "A",
        rh: "+",
        donors: "no",
        requester: "self",
      };
      const before = app.locals.db
        .prepare("SELECT count(*) n FROM orders")
        .get().n;
      await call("guest", "intake", body, 400);
      await call(
        "guest",
        "intake",
        { ...body, files: { order: "bm90IGEgcGRm" } },
        400,
      );
      assert.equal(
        app.locals.db.prepare("SELECT count(*) n FROM orders").get().n,
        before,
      );
    },
  );
  await t.test("cancellation, disabled center, revoked sessions", async () => {
    const { id } = await submit("member", { ...item, configVersion: 2 });
    await act("member", "cancel", { id, version: 3 });
    await act("bank", "accept", { id, version: 4 }, 400);
    await act("admin", "toggleBank", { id: 1 });
    assert.equal(
      (await data("member")).banks.find((b) => b.id === 1).active,
      0,
    );
    const uid = (await data("member")).me.id;
    await act("admin", "toggleUser", { id: uid });
    await call("member", "data", undefined, 401);
    await act("other", "logout");
    await call("other", "data", undefined, 401);
  });
});
