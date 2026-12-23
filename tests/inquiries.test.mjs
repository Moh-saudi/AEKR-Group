import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("every request is recorded: visitors without an account and staff entering calls", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-inquiries-"));
  const app = createApp({ folder });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    app.locals.db.close();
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
  const pw = "isolated-suite-only";
  const boss = await call("guest", "register", { name: "Boss", email: "boss@example.invalid", password: pw });
  tokens.boss = boss.token;
  app.locals.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(boss.me.id);
  await call("boss", "action", { act: "user", name: "Coord", email: "coord@example.invalid", password: pw, role: "coordinator", bank: 0 });
  await call("boss", "action", { act: "user", name: "Member", email: "member@example.invalid", password: pw, role: "member", bank: 0 });
  tokens.coord = (await call("guest", "login", { email: "coord@example.invalid", password: pw })).token;
  tokens.member = (await call("guest", "login", { email: "member@example.invalid", password: pw })).token;

  // A visitor asks without an account; the phone is normalised, Arabic digits included.
  await call("guest", "inquire", { service: "حجز طيران", name: "سارة", phone: "123" }, 400);
  await call("guest", "inquire", { service: "حجز طيران", phone: "01000000000" }, 400);
  const web = await call("guest", "inquire", { service: "حجز طيران", name: "سارة", phone: "٠١٠٠٠٠٠٠٠٠٠", message: "رحلة لشخصين", sector: "tourism" });

  // Staff record a call; members and the guest cannot.
  const entry = { act: "record", sector: "healthcare", service: "رعاية تمريضية", name: "محمد", phone: "+20 100 111 2222", message: "زيارة منزلية", source: "phone" };
  await call("member", "action", entry, 403);
  await call("coord", "action", { ...entry, source: "web" }, 400);
  await call("coord", "action", { ...entry, sector: "space" }, 400);
  const manual = await call("coord", "action", entry);

  const rows = (await call("coord", "data")).inquiries;
  const a = rows.find((q) => q.id === web.id),
    b = rows.find((q) => q.id === manual.id);
  assert.equal(a.phone, "201000000000");
  assert.equal(a.source, "web");
  assert.equal(a.sector, "tourism");
  assert.equal(a.status, "new");
  assert.equal(b.source, "phone");
  assert.equal(b.phone, "201001112222");
  assert.equal(b.author_name, "Coord");

  // Status moves new → progress → done, keeping the note and the old done flag in step.
  await call("member", "action", { act: "inquiryStatus", id: b.id, status: "done" }, 403);
  await call("coord", "action", { act: "inquiryStatus", id: b.id, status: "lost" }, 400);
  await call("coord", "action", { act: "inquiryStatus", id: b.id, status: "progress", note: "اتصلنا وحددنا موعد" });
  await call("boss", "action", { act: "inquiryStatus", id: b.id, status: "done" });
  const after = (await call("boss", "data")).inquiries.find((q) => q.id === b.id);
  assert.equal(after.status, "done");
  assert.equal(after.done, 1);
  assert.equal(after.note, "اتصلنا وحددنا موعد");

  // A member only ever sees their own inquiries.
  assert.deepEqual((await call("member", "data")).inquiries, []);
});
