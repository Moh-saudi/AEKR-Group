import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../server.mjs";
import { LEARN } from "../mobile/learn.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";

test("a hospital or center appears in the app only after its number is confirmed", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "aekr-places-"));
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
  const password = "isolated-suite-only";
  for (const [who, role] of [["boss", "admin"], ["coord", "coordinator"], ["member", "member"]]) {
    const r = await call("guest", "register", { name: who, email: who + "@example.invalid", password });
    tokens[who] = r.token;
    app.locals.db.prepare("UPDATE users SET role=? WHERE id=?").run(role, r.me.id);
  }
  // The listed centers wait for a call; the public sees none of them.
  assert.deepEqual(await call("guest", "places"), []);
  assert.equal((await call("coord", "data")).places.length, 8);
  assert.deepEqual((await call("member", "data")).places, []);

  const entry = { act: "place", kind: "hospital", ar: "مستشفى تجريبي", en: "Test hospital", gov: "cairo", address: "", phone: "٠٢ ١٢٣٤٥٦٧٨" };
  await call("member", "action", entry, 403);
  await call("coord", "action", { ...entry, gov: "mars" }, 400);
  await call("coord", "action", { ...entry, phone: "call us" }, 400);
  const { id } = await call("coord", "action", entry);
  assert.deepEqual(await call("guest", "places"), []);
  await call("coord", "action", { act: "togglePlace", id });
  const [p] = await call("guest", "places");
  assert.equal(p.phone, "0212345678");
  assert.match(p.checked, /^\d{4}-\d\d-\d\d$/);
  // Changing the name keeps it visible; a new number needs a new call.
  await call("coord", "action", { ...entry, id, en: "Renamed" });
  assert.equal((await call("guest", "places"))[0].en, "Renamed");
  await call("coord", "action", { ...entry, id, phone: "16000" });
  assert.deepEqual(await call("guest", "places"), []);
  await call("coord", "action", { act: "deletePlace", id }, 403);
  await call("boss", "action", { act: "deletePlace", id });
  await call("boss", "action", { act: "togglePlace", id }, 404);
});

test("every awareness article is in both languages and names its WHO source", () => {
  for (const a of LEARN) {
    assert.match(a.source, /^https:\/\/www\.who\.int\//);
    const phrases = [a.title, a.text, a.intro, ...a.parts.flatMap(([h, list]) => [h, ...list])];
    for (const p of phrases) assert.ok(p.length === 2 && p[0] && p[1], a.id);
  }
});
