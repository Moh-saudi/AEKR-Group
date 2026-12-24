import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("donors join the list or volunteer for one request", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-donors-"));
  const app = createApp({ folder });
  const db = app.locals.db;
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(folder, { recursive: true });
  });
  const tokens = {};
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
  db.prepare("UPDATE users SET role='admin' WHERE id=?").run(boss.me.id);
  const mk = async (name) => (await act("boss", "bank", { name, city: "Cairo", contact: "1", direction: "in", fee: "0" })).id;
  const center = await mk("One"),
    other = await mk("Two");
  for (const [name, role, bank] of [["coordinator", "coordinator", 0], ["finance", "finance", 0], ["bank", "bank", center], ["rival", "bank", other], ["member", "member", 0]]) {
    await act("boss", "user", { name, email: name + "@example.invalid", password: pw, role, bank });
    tokens[name] = (await call("guest", "login", { email: name + "@example.invalid", password: pw })).token;
  }
  const order = (status) => Number(db.prepare("INSERT INTO orders(bank,hospital,blood,units,status) VALUES(?,'H','A +',1,?)").run(center, status).lastInsertRowid);
  const open = order("accepted"),
    closed = order("done");
  const donor = { name: "متبرع", phone: "01000000000", abo: "A", rh: "+", city: "القاهرة", last: "2020-01-01", adult: "yes", consent: "yes" };

  await call("guest", "donate", { ...donor, consent: undefined }, 400);
  await call("guest", "donate", { ...donor, adult: undefined }, 400);
  await call("guest", "donate", { ...donor, last: "2999-01-01" }, 400);
  await call("guest", "donate", { ...donor, last: "2020-02-31" }, 400);
  await call("guest", "donate", { ...donor, ref: "AK-" + closed }, 404);
  assert.equal(db.prepare("SELECT count(*) n FROM donors").get().n, 0, "a failed sign-up stores nothing");

  // Joining the list, then volunteering for a request, keeps one entry.
  await call("guest", "donate", donor);
  await call("guest", "donate", { ...donor, name: " متبرع ", abo: "?", last: "", ref: "AK-" + open });
  let list = (await call("coordinator", "data")).donors;
  assert.equal(list.donors.length, 1);
  const d = list.donors[0];
  assert.deepEqual([d.abo, d.last_donation, d.phone], ["A", "2020-01-01", "201000000000"]);
  assert.deepEqual(list.donations.map((g) => [g.oid, g.status]), [[open, "agreed"]]);

  // Staff entry and linking.
  await act("member", "donorAdd", { ...donor, source: "phone" }, 403);
  const second = (await act("coordinator", "donorAdd", { ...donor, name: "Second", source: "phone" })).id;
  await act("coordinator", "donorLink", { id: open, donor: second });
  await act("coordinator", "donorLink", { id: closed, donor: second }, 404);
  list = (await call("coordinator", "data")).donors;
  const asked = list.donations.find((g) => g.donor === second),
    agreed = list.donations.find((g) => g.donor === d.id);

  // Donor details stay with operations; a center sees only who agreed for its own request.
  for (const who of ["finance", "member"]) assert.equal((await call(who, "data")).donors, null);
  assert.deepEqual((await call("rival", "data")).donors, { donors: [], donations: [] });
  assert.deepEqual((await call("bank", "data")).donors.donations.map((g) => g.id), [agreed.id]);
  await act("rival", "donorStatus", { id: agreed.id, status: "donated" }, 403);
  await act("bank", "donorStatus", { id: asked.id, status: "donated" }, 403);
  await act("bank", "donorStatus", { id: agreed.id, status: "donated" });
  await act("bank", "donorStatus", { id: agreed.id, status: "donated" }, 403);
  await act("coordinator", "donorStatus", { id: asked.id, status: "declined" });
  await act("coordinator", "donorLink", { id: open, donor: second });

  await act("coordinator", "donorGave", { id: second, on: "2021-05-05" });
  await act("coordinator", "donorToggle", { id: second });
  await act("coordinator", "donorLink", { id: open, donor: second }, 400);
  list = (await call("coordinator", "data")).donors;
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(list.donors.find((x) => x.id === d.id).last_donation, today);
  assert.equal(list.donors.find((x) => x.id === second).last_donation, "2021-05-05");
  assert.equal(list.donors.find((x) => x.id === second).active, 0);
});
