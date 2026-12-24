import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("a client pays the coordination fee after a center accepts", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-client-pay-"));
  const app = createApp({ folder });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
    rmSync(folder, { recursive: true });
  });
  const tokens = {};
  let hits = 0;
  async function call(who, path, data, status = 200) {
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (tokens[who] || "") },
      body: data ? JSON.stringify(data) : undefined,
    });
    const out = await res.json();
    assert.equal(res.status, status, who + " " + (data?.act || path) + " " + out.error);
    return out;
  }
  const act = (who, name, values = {}, status) => call(who, "action", { act: name, ...values }, status);
  const pw = "isolated-suite-only";
  const boss = await call("guest", "register", { name: "Boss", email: "boss@example.invalid", password: pw });
  tokens.boss = boss.token;
  app.locals.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(boss.me.id);
  const center = (await act("boss", "bank", { name: "Center", city: "Cairo", contact: "1", direction: "in", fee: "0" })).id;
  for (const role of ["coordinator", "finance", "bank", "member"]) {
    await act("boss", "user", { name: role, email: role + "@example.invalid", password: pw, role, bank: center });
    tokens[role] = (await call("guest", "login", { email: role + "@example.invalid", password: pw })).token;
  }

  async function request(who = "guest", phone = "01000000000") {
    const c = await call(who, "components");
    const key = (++hits).toString(16).padStart(64, "0");
    const p = c.products[0];
    const { id } = await call(who, "intake", {
      key, configVersion: c.config.version, privacy: "yes", product: p.id, productVersion: p.version, variants: [],
      abo: "A", rh: "+", units: "1", unit: c.config.units[0].id, priority: c.config.priorities.find((x) => x.mode === "normal").id,
      hospital: "H", requester: "self", phone, patient: "P", age: "30", ageUnit: "years", diagnosis: "D", region: "R", city: "C",
      department: "D", doctor: "Dr", sample: "no", donors: "no", contactName: "N", backup: "01000000001",
      files: Object.fromEntries(c.config.docs.map((d) => [d.id, Buffer.from("%PDF-1.4\n%%EOF").toString("base64")])),
    });
    return { id, key };
  }
  const version = async (id) => (await call("boss", "data")).orders.find((o) => o.id === id).version;
  const step = async (who, name, id, values = {}) => act(who, name, { id, version: await version(id), ...values });
  async function accept(id) {
    await step("coordinator", "case", id, { kind: "reviewed" });
    await step("coordinator", "route", id, { bank: center });
    await step("bank", "case", id, { kind: "verified", verification: "complete" });
    await step("bank", "accept", id);
  }

  // Before a fee is set nothing is charged.
  const free = await request();
  assert.equal((await call("guest", "receipt", { key: free.key })).client, null);

  // Only an admin sets the fee, and it needs a way to pay.
  const billing = { fee: "250", instapay: "aekr@instapay", wallet: "01200000000", cash: "" };
  await act("finance", "billing", billing, 403);
  await act("boss", "billing", { fee: "250", instapay: "", wallet: "", cash: "" }, 400);
  await act("boss", "billing", billing);
  assert.equal((await call("guest", "components")).fee, 25000);
  assert.equal((await call("guest", "receipt", { key: free.key })).client, null);

  // Quoted at request time, payable only after acceptance.
  const a = await request();
  await act("boss", "billing", { ...billing, fee: "900" });
  let r = await call("guest", "receipt", { key: a.key });
  assert.equal(r.client.fee, 25000);
  assert.equal(r.client.due, false);
  assert.equal(r.client.ways, undefined);
  await call("guest", "client-pay", { key: a.key, method: "instapay", reference: "T1" }, 400);
  await accept(a.id);

  // Found again by number and phone; a wrong phone reveals nothing.
  await call("guest", "receipt", { ref: "AK-" + a.id, phone: "01099999999" }, 404);
  const who = { ref: "AK-" + a.id, phone: "٠١٠٠٠٠٠٠٠٠٠" };
  r = await call("guest", "receipt", who);
  assert.equal(r.client.due, true);
  assert.deepEqual(r.client.ways, { instapay: "aekr@instapay", wallet: "201200000000", cash: "" });

  // Card is not offered; cash is hidden without instructions; a client cannot pay twice.
  await call("guest", "client-pay", { ...who, method: "card", reference: "T1" }, 400);
  await call("guest", "client-pay", { ...who, method: "cash" }, 400);
  r = await call("guest", "client-pay", { ...who, method: "instapay", reference: "T1" });
  assert.equal(r.pending, 25000);
  await call("guest", "client-pay", { ...who, method: "instapay", reference: "T2" }, 400);

  // Finance rejects, the client resends, finance approves.
  let c = (await call("finance", "data")).clients;
  assert.equal(c.payments.length, 1);
  await act("coordinator", "clientApprove", { id: c.payments[0].id }, 403);
  await act("finance", "clientReject", { id: c.payments[0].id });
  assert.equal((await call("guest", "receipt", who)).client.rejected, true);
  await call("guest", "client-pay", { ...who, method: "instapay", reference: "T1" });
  await step("coordinator", "finish", a.id);
  // The case stays open until the client's fee is approved.
  await act("finance", "case", { id: a.id, version: await version(a.id), kind: "closed" }, 400);
  c = (await call("finance", "data")).clients;
  await act("finance", "clientApprove", { id: c.payments[0].id });
  await act("finance", "clientApprove", { id: c.payments[0].id }, 400);
  await act("finance", "case", { id: a.id, version: await version(a.id), kind: "closed" });
  c = (await call("finance", "data")).clients;
  assert.deepEqual(c.ledger.map((l) => l.amount), [25000, 25000]);

  // Member account: choose cash, staff record it, the recorder cannot approve.
  await act("boss", "billing", { ...billing, cash: "المقر" });
  const m = await request("member");
  await accept(m.id);
  await call("bank", "client-pay", { id: m.id, method: "cash" }, 404);
  assert.equal((await call("member", "client-pay", { id: m.id, method: "cash" })).method, "cash");
  await act("bank", "clientPay", { id: m.id, amount: "250", method: "cash", ref: "R1" }, 403);
  await act("finance", "clientPay", { id: m.id, amount: "251", method: "cash", ref: "R1" }, 400);
  await act("finance", "clientPay", { id: m.id, amount: "250", method: "cash", ref: "R1" });
  c = (await call("boss", "data")).clients;
  await act("finance", "clientApprove", { id: c.payments[0].id }, 400);
  await act("boss", "clientApprove", { id: c.payments[0].id });
  assert.equal((await call("member", "data")).orders[0].client.paid, 25000);

  // The center never sees client money.
  const b = await call("bank", "data");
  assert.equal(b.clients, null);
  assert.equal(b.orders[0].client, undefined);
});
