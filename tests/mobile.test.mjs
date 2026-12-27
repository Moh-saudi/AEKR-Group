import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("the phone app follows its requests and chats with the coordinator", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-app-"));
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

  const mine = await request();
  const other = await request("guest", "01000000009");
  const app1 = (keys, status) => call("guest", "app", { keys }, status);

  // The key on the device opens the whole request; number and phone only the status.
  const [full, nothing] = (await app1([mine.key, "f".repeat(64)])).requests;
  const basic = await call("guest", "receipt", { ref: "AK-" + mine.id, phone: "01000000000" });
  await call("guest", "receipt", { ref: String(mine.id), phone: "01000000009" }, 404);
  assert.equal(full.hospital, "H");
  assert.equal(full.events[0].kind, "received");
  assert.equal(full.chat.open, true);
  assert.equal(nothing, null);
  assert.equal(basic.id, mine.id);
  assert.equal(basic.hospital, undefined);
  assert.equal(basic.chat, undefined);
  assert.equal(JSON.stringify(full).includes("01000000000"), false);
  await app1("x", 400);
  await app1([mine.id], 400);
  await app1(Array(31).fill(mine.key), 400);

  // Staff notes stay private; what is missing is addressed to the client.
  await step("coordinator", "case", mine.id, { kind: "note", note: "internal remark" });
  await step("coordinator", "case", mine.id, { kind: "missing", note: "ختم المستشفى" });
  const seen = (await app1([mine.key])).requests[0];
  assert.equal(JSON.stringify(seen).includes("internal remark"), false);
  assert.equal(seen.events.at(-1).note, "ختم المستشفى");

  // Chat: only with the device key, never mixed between requests, retries stored once.
  await call("guest", "chat", { ref: String(mine.id), phone: "01000000000", text: "hi" }, 400);
  await call("guest", "chat", { key: "f".repeat(64), text: "hi" }, 404);
  const nonce = "ab".repeat(16);
  await call("guest", "chat", { key: mine.key, text: "أهلًا", nonce });
  await call("guest", "chat", { key: mine.key, text: "أهلًا", nonce });
  await call("guest", "chat", { key: mine.key, file: Buffer.from("%PDF-1.4").toString("base64") });
  await call("guest", "chat", { key: mine.key, file: Buffer.from("<script>").toString("base64") }, 400);
  await act("bank", "chat", { id: mine.id, text: "x" }, 403);
  await act("member", "chat", { id: mine.id, text: "x" }, 403);
  await act("coordinator", "chat", { id: mine.id, text: "وصلت، شكرًا" });
  const { messages } = await call("guest", "chat", { key: mine.key });
  assert.deepEqual(messages.map((m) => [m.staff, m.file]), [[0, 0], [0, 1], [1, 0]]);
  assert.equal(messages.some((m) => "author" in m), false);
  assert.equal((await call("guest", "chat", { key: other.key })).messages.length, 0);
  const order = (await call("coordinator", "data")).orders.find((o) => o.id === mine.id);
  assert.equal(order.chat.length, 3);
  assert.equal(order.case.files.length, 2);
  assert.equal((await call("bank", "data")).orders.some((o) => o.chat), false);
  assert.equal((await call("finance", "data")).orders.some((o) => o.chat), false);

  // A cancelled request closes its chat.
  await step("boss", "cancel", mine.id);
  await call("guest", "chat", { key: mine.key, text: "late" }, 409);
  assert.equal((await call("guest", "chat", { key: mine.key })).open, false);
});
