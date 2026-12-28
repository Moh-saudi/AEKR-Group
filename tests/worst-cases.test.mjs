import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

async function start(t) {
  const folder = mkdtempSync(join(tmpdir(), "aekr-worst-"));
  const app = createApp({ folder });
  const db = app.locals.db;
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
    rmSync(folder, { recursive: true });
  });
  const tokens = {};
  async function call(who, path, data, status = 200) {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/${path}`, {
      method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (tokens[who] || "") },
      body: data ? JSON.stringify(data) : undefined,
    });
    const out = await res.json();
    assert.equal(res.status, status, `${who} ${data?.act || path}: ${out.error}`);
    return out;
  }
  const act = (who, name, values = {}, status) => call(who, "action", { act: name, ...values }, status);
  const password = "isolated-suite-only";
  const boss = await call("guest", "register", { name: "Boss", email: "boss@example.invalid", password });
  tokens.boss = boss.token;
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(boss.me.id);
  async function join_(name, role, more = {}) {
    const { id } = await act("boss", "user", { name, email: name + "@example.invalid", password, role, ...more });
    tokens[name] = (await call("guest", "login", { email: name + "@example.invalid", password })).token;
    return id;
  }
  await join_("coordinator", "coordinator");
  await join_("finance", "finance");
  return { call, act, db, join: join_ };
}
const live = async (s, who, id) => (await s.call(who, "data")).jobs.find((j) => j.id === id);

test("a client's request goes to merchants, one offer wins, and details stay private until then", async (t) => {
  const s = await start(t);
  const add = async (name, sector) => (await s.act("boss", "provider", { name, sector, city: "Cairo", phone: "01000000001" })).id;
  const [one, two, other] = [await add("One", "energy"), await add("Two", "energy"), await add("Trips", "tourism")];
  await s.act("boss", "provider", { name: "One", sector: "energy", city: "Giza", phone: "01000000002" }, 409);
  await s.act("boss", "provider", { name: "Blood", sector: "blood", city: "Giza", phone: "01000000002" }, 400);
  await s.act("coordinator", "provider", { name: "X", sector: "energy", city: "Giza", phone: "01000000002" }, 403);
  await s.act("boss", "user", { name: "x", email: "x@example.invalid", password: "isolated-suite-only", role: "provider" }, 400);
  await s.join("first", "provider", { provider: one });
  await s.join("second", "provider", { provider: two });

  const ask = { service: "Solar", name: "Client Name", phone: "01012345678", message: "10 kW", sector: "energy" };
  const { id: inquiry } = await s.call("guest", "inquire", ask);
  assert.equal((await s.call("guest", "inquire", ask)).id, inquiry, "a repeated tap is one request");
  await s.act("coordinator", "jobSend", { inquiry, provider: other, brief: "b" }, 400);
  await s.act("first", "jobSend", { inquiry, provider: one, brief: "b" }, 403);
  const a = (await s.act("coordinator", "jobSend", { inquiry, provider: one, brief: "10 kW roof" })).id;
  const b = (await s.act("coordinator", "jobSend", { inquiry, provider: two, brief: "10 kW roof" })).id;
  await s.act("boss", "jobSend", { inquiry, provider: one, brief: "again" }, 409);

  let mine = await s.call("first", "data");
  assert.equal(mine.jobs.length, 1);
  assert.equal(mine.providers.length, 1);
  assert.ok(!JSON.stringify(mine).includes("201012345678") && !JSON.stringify(mine).includes("Client Name"));
  assert.deepEqual([mine.orders, mine.users, mine.inquiries, mine.audit, mine.payments].map((x) => x.length), [0, 0, 0, 0, 0]);
  for (const path of ["queue"]) await s.call("first", path, undefined, 403);
  await s.act("first", "record", { sector: "energy", source: "phone", name: "n", phone: "01000000000" }, 403);
  await s.act("first", "jobOffer", { id: b, version: 1, price: "5", offer: "steal" }, 403);
  await s.act("first", "jobOffer", { id: a, version: 1, price: "0", offer: "x" }, 400);
  await s.act("first", "jobOffer", { id: a, version: 1, price: "12500000", offer: "All in" });
  await s.act("first", "jobOffer", { id: a, version: 1, price: "1", offer: "stale tab" }, 409);
  await s.act("first", "jobAgree", { id: a, version: 2 }, 403);
  await s.act("first", "jobDone", { id: a, version: 2 }, 409);
  await s.act("coordinator", "jobAgree", { id: a, version: 2 });
  assert.equal((await live(s, "coordinator", b)).status, "cancelled");
  await s.act("second", "jobOffer", { id: b, version: 2, price: "1", offer: "late" }, 409);
  assert.equal((await live(s, "first", a)).phone, "201012345678");
  assert.ok(!JSON.stringify(await s.call("second", "data")).includes("201012345678"));

  // Agreed work blocks closing and pausing; falling through frees the request again.
  await s.act("coordinator", "inquiryStatus", { id: inquiry, status: "done" }, 409);
  await s.act("coordinator", "resolve", { id: inquiry }, 409);
  await s.act("boss", "toggleProvider", { id: one }, 400);
  await s.act("first", "jobDecline", { id: a, version: 3 }, 400);
  await s.act("first", "jobDecline", { id: a, version: 3, note: "No stock" });
  assert.equal((await live(s, "first", a)).phone, undefined);
  const c = (await s.act("coordinator", "jobSend", { inquiry, provider: two, brief: "again" })).id;
  await s.act("coordinator", "jobOffer", { id: c, version: 1, price: "900", offer: "by phone" });
  await s.act("coordinator", "jobAgree", { id: c, version: 2 });
  await s.act("second", "jobDone", { id: c, version: 3 });
  await s.act("coordinator", "inquiryStatus", { id: inquiry, status: "done" });
  await s.act("coordinator", "jobSend", { inquiry, provider: one, brief: "closed" }, 409);

  // Pausing a merchant takes back open requests and empties their console.
  const { id: next } = await s.act("coordinator", "record", { sector: "energy", source: "phone", name: "n", phone: "01000000000" });
  const d = (await s.act("coordinator", "jobSend", { inquiry: next, provider: one, brief: "b" })).id;
  await s.act("coordinator", "inquiryStatus", { id: next, status: "progress", sector: "tourism" }, 409);
  await s.act("boss", "toggleProvider", { id: one });
  assert.deepEqual((await s.call("first", "data")).jobs, []);
  assert.equal((await live(s, "boss", d)).status, "cancelled");
  await s.act("first", "jobNote", { id: d, note: "hi" }, 403);
  await s.act("coordinator", "inquiryStatus", { id: next, status: "progress", sector: "tourism" });
  await s.act("coordinator", "inquiryStatus", { id: next, status: "lost" }, 400);
  await s.act("coordinator", "inquiryStatus", { id: next, status: "lost", note: "Client changed their mind" });
});

test("blood: a center falls through, supplies part, or the client cancels after paying", async (t) => {
  const s = await start(t);
  const center = async (name) => (await s.act("boss", "bank", { name, city: "Cairo", contact: "1", direction: "in", fee: "100" })).id;
  const [one, two] = [await center("One"), await center("Two")];
  await s.join("staff1", "bank", { bank: one });
  await s.join("staff2", "bank", { bank: two });
  await s.act("boss", "billing", { fee: "250", instapay: "aekr@instapay", wallet: "", cash: "" });
  const c = await s.call("guest", "components");
  const p = c.products[0], key = "a".repeat(64);
  const { id } = await s.call("guest", "intake", {
    key, configVersion: c.config.version, privacy: "yes", product: p.id, productVersion: p.version, variants: [], abo: "A", rh: "+", units: "3",
    unit: c.config.units[0].id, priority: c.config.priorities.find((x) => x.mode === "urgent").id, hospital: "H", requester: "self", phone: "01000000000",
    patient: "P", age: "30", ageUnit: "years", diagnosis: "D", region: "R", city: "C", department: "D", doctor: "Dr", sample: "no", donors: "no", contactName: "N", backup: "01000000001",
    files: Object.fromEntries(c.config.docs.map((d) => [d.id, Buffer.from("%PDF-1.4\n%%EOF").toString("base64")])),
  });
  const order = async (n = id) => (await s.call("boss", "data")).orders.find((o) => o.id === n);
  const step = async (who, name, values = {}, status, n = id) => s.act(who, name, { id: n, version: (await order(n)).version, ...values }, status);
  const through = async (bank, staff, n = id, units) => {
    await step("coordinator", "route", { bank }, undefined, n);
    await step(staff, "case", { kind: "verified", verification: "complete" }, undefined, n);
    await step(staff, "accept", units ? { units } : {}, undefined, n);
  };
  await step("coordinator", "case", { kind: "reviewed" });
  await through(one, "staff1");
  await s.call("guest", "client-pay", { key, method: "instapay", reference: "R1" });
  const payment = (await s.call("finance", "data")).clients.payments[0].id;
  await s.act("finance", "clientApprove", { id: payment });
  await s.act("finance", "clientRefund", { id: payment, ref: "x" }, 400);

  // Accepted, then impossible: back to the coordinator, never stuck, charged once.
  await step("staff2", "withdraw", { note: "x" }, 403);
  await step("staff1", "withdraw", {}, 400);
  await step("staff1", "withdraw", { note: "Bag failed the test" });
  assert.equal((await order()).status, "declined");
  await through(one, "staff1"); // the only center has stock again
  await step("coordinator", "withdraw", { note: "again" });
  await step("coordinator", "route", { bank: two });
  await step("staff2", "case", { kind: "verified", verification: "complete" });
  await step("staff2", "accept", { units: "4" }, 400);
  await step("staff2", "accept", { units: "2" });
  const app = (await s.call("guest", "app", { keys: [key] })).requests[0];
  assert.equal(app.units, 2);
  assert.equal(app.client.paid, 25000);
  assert.deepEqual(app.rest.map((r) => [r.status, r.units]), [["waiting", 1]]);
  const rest = app.rest[0].id;
  assert.equal((await order(rest)).client, null, "no second fee for the remainder");
  assert.equal((await order(rest)).case.stage, "reviewed");
  await s.act("coordinator", "chat", { id: rest, text: "hi" }, 400);
  await through(one, "staff1", rest);
  await step("coordinator", "finish", {}, undefined, rest);
  await step("finance", "cancel", { note: "no" }, 403);
  await step("staff2", "cancel", { note: "no" }, 403);

  // Cancelled after payment: revenue reversed, refund owed, then recorded once.
  await step("coordinator", "cancel", {}, 400);
  await step("coordinator", "cancel", { note: "Surgery postponed" });
  let money = (await s.call("finance", "data")).clients;
  assert.equal(money.orders.find((o) => o.id === id).refund, 25000);
  await s.act("coordinator", "clientRefund", { id: payment, ref: "B1" }, 403);
  await s.act("finance", "clientRefund", { id: payment, ref: "B1" });
  await s.act("finance", "clientRefund", { id: payment, ref: "B1" }, 400);
  money = (await s.call("finance", "data")).clients;
  const owed = money.ledger.reduce((n, l) => n + (l.debit === "ذمم العملاء" ? l.amount : 0) - (l.credit === "ذمم العملاء" ? l.amount : 0), 0);
  const revenue = money.ledger.reduce((n, l) => n + (l.credit === "إيراد التنسيق" ? l.amount : 0) - (l.debit === "إيراد التنسيق" ? l.amount : 0), 0);
  assert.deepEqual([owed, revenue], [0, 0], "the books return to zero");
});

test("two people acting at once: only the first one lands", async (t) => {
  const s = await start(t);
  const provider = (await s.act("boss", "provider", { name: "One", sector: "living", city: "Cairo", phone: "01000000001" })).id;
  const { id: inquiry } = await s.act("boss", "record", { sector: "living", source: "phone", name: "n", phone: "01000000000" });
  const sent = await Promise.allSettled([1, 2, 3, 4].map(() => s.act("coordinator", "jobSend", { inquiry, provider, brief: "b" })));
  assert.equal(sent.filter((r) => r.status === "fulfilled").length, 1);
  const { jobs } = await s.call("coordinator", "data");
  const offers = await Promise.allSettled([10, 20, 30].map((price) => s.act("boss", "jobOffer", { id: jobs[0].id, version: 1, price, offer: "o" })));
  assert.equal(offers.filter((r) => r.status === "fulfilled").length, 1);
});
